# Stage 25A: synthetic legacy fixture validation only. NEVER accesses a live database.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$files = @{
  preflight = Join-Path $PSScriptRoot '../stage24/clone-preflight.READ_ONLY.sql'
  fixture25 = Join-Path $PSScriptRoot 'stage25a-fixture.sql'
  validate25 = Join-Path $PSScriptRoot 'stage25a-validate.READ_ONLY.sql'
  setup25d = Join-Path $PSScriptRoot 'stage25d-setup.sql'
  verify25d = Join-Path $PSScriptRoot 'stage25d-verify.sql'
  sessionA = Join-Path $PSScriptRoot 'stage25d-session-a.sql'
  sessionB = Join-Path $PSScriptRoot 'stage25d-session-b.sql'
  stage12 = Join-Path $PSScriptRoot '../stage14/stage12_migration.REVIEW_ONLY.sql'
  stage13 = Join-Path $PSScriptRoot '../stage14/stage13_guards.REVIEW_ONLY.sql'
  stage17 = Join-Path $PSScriptRoot '../stage17/stage17_fixture.sql'
  stage19b = Join-Path $PSScriptRoot '../stage19b/stage19b_fixture.sql'
}
foreach ($key in $files.Keys) { if (-not (Test-Path -LiteralPath $files[$key])) { throw "Missing $key : $($files[$key])" } }
$migrations = Join-Path $root 'prisma/migrations'
if (-not (Test-Path $migrations)) { throw 'Missing prisma/migrations' }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker not installed' }
docker info --format '{{.ServerVersion}}' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker daemon unavailable' }
$name = 'history-stage25d-disposable'
if (docker ps -a --format '{{.Names}}' | Where-Object { $_ -eq $name }) { throw "Container $name already exists; refusing to overwrite" }
function Run-Sql([string]$path) {
  Get-Content -LiteralPath $path -Raw -Encoding UTF8 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage25d_test
  if ($LASTEXITCODE -ne 0) { throw "SQL failed: $path" }
}
Write-Host 'Stage 25D: creating disposable PostgreSQL, random localhost-only port, no bind mounts.'
docker run -d --name $name -p '127.0.0.1::5432' -e POSTGRES_PASSWORD=stage25d_only -e POSTGRES_DB=stage25d_test pgvector/pgvector:pg16 | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker run failed' }
try {
  $ready = $false
  for ($i=0; $i -lt 60; $i++) {
    $exitCode = 1
    $saved = $ErrorActionPreference
    try {
      $ErrorActionPreference = 'Continue'
      $probe = 'SELECT 1;' | docker exec -i $name psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d stage25d_test 2>$null
      $exitCode = $LASTEXITCODE
    } catch {} finally { $ErrorActionPreference = $saved }
    if ($exitCode -eq 0 -and ($probe | Out-String).Trim() -eq '1') { $ready = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw 'Disposable PostgreSQL not ready' }
  foreach ($folder in (Get-ChildItem $migrations -Directory | Sort-Object Name)) {
    $sql = Join-Path $folder.FullName 'migration.sql'
    if (Test-Path $sql) { Write-Host "Baseline: $($folder.Name)"; Run-Sql $sql | Out-Null }
  }
  Write-Host 'Applying Stage 12/13 to disposable database only...'
  Run-Sql $files.stage12 | Out-Null
  Run-Sql $files.stage13 | Out-Null
  Write-Host 'Loading synthetic Stage 17/19B fixtures...'
  Run-Sql $files.stage17 | Out-Null
  Run-Sql $files.stage19b | Out-Null
  Write-Host 'Stage 25D preflight (read-only):'
  Run-Sql $files.preflight
  Write-Host 'Loading Stage 25A legacy fixture into disposable database...'
  Run-Sql $files.fixture25
  Write-Host 'Validating Stage 25A fixture (read-only)...'
  Run-Sql $files.validate25
  Write-Host 'Preparing Stage 25D legacy fixture and row-level historical snapshots...'
  Run-Sql $files.setup25d
  docker cp $files.sessionA "${name}:/tmp/stage25d-a.sql" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'docker cp session A failed' }
  docker cp $files.sessionB "${name}:/tmp/stage25d-b.sql" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'docker cp session B failed' }
  Write-Host 'Launching session A and waiting for its advisory transaction lock...'
  $jobA = Start-Job -ScriptBlock {
    param($n)
    $output = & docker exec $n psql -X -v ON_ERROR_STOP=1 -U postgres -d stage25d_test -f /tmp/stage25d-a.sql 2>&1
    [pscustomobject]@{ ExitCode=$LASTEXITCODE; Output=($output | Out-String) }
  } -ArgumentList $name
  $jobB = $null
  try {
    $held = $false
    for ($i=0; $i -lt 60; $i++) {
      $q = "SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND granted AND classid=0 AND objid=8725125;"
      $raw = $q | docker exec -i $name psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d stage25d_test
      if ($LASTEXITCODE -ne 0) { throw 'Failed to inspect advisory lock' }
      if (($raw | Out-String).Trim() -eq '1') { $held=$true; break }
      if ($jobA.State -eq 'Completed' -or $jobA.State -eq 'Failed') { break }
      Start-Sleep -Milliseconds 250
    }
    if (-not $held) { throw 'Session A did not acquire advisory lock in time' }
    Write-Host 'Session A holds lock; launching concurrent session B...'
    $jobB = Start-Job -ScriptBlock {
      param($n)
      $output = & docker exec $n psql -X -v ON_ERROR_STOP=1 -U postgres -d stage25d_test -f /tmp/stage25d-b.sql 2>&1
      [pscustomobject]@{ ExitCode=$LASTEXITCODE; Output=($output | Out-String) }
    } -ArgumentList $name
    Wait-Job -Job $jobA,$jobB | Out-Null
    $resA = Receive-Job $jobA
    $resB = Receive-Job $jobB
    Write-Host 'Session A output:'; Write-Host $resA.Output
    Write-Host 'Session B output:'; Write-Host $resB.Output
    if ($resA.ExitCode -ne 0 -or $resB.ExitCode -ne 0) { throw 'Concurrent SQL session failed' }
    Write-Host 'Validating revision counts and complete historical row snapshots...'
    Run-Sql $files.verify25d
  } finally {
    if ($jobB) { Remove-Job $jobB -Force -ErrorAction SilentlyContinue }
    if ($jobA) { Remove-Job $jobA -Force -ErrorAction SilentlyContinue }
  }
  Write-Host 'NOTE: _prisma_migrations is intentionally not required; fixture baseline SQL was applied directly.'
  Write-Host 'PASS: Stage 25D advisory-lock concurrency and historical integrity checks completed.'
  Write-Host 'NOTE: synthetic fixtures cannot establish real-data backfill feasibility or migration drift.'
} finally {
  Write-Host 'Removing disposable container and ephemeral data...'
  docker rm -f -v $name | Out-Null
}
