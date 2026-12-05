# Stage 25A: synthetic legacy fixture validation only. NEVER accesses a live database.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$files = @{
  preflight = Join-Path $PSScriptRoot '../stage24/clone-preflight.READ_ONLY.sql'
  fixture25 = Join-Path $PSScriptRoot 'stage25a-fixture.sql'
  validate25 = Join-Path $PSScriptRoot 'stage25a-validate.READ_ONLY.sql'
  failure25c = Join-Path $PSScriptRoot 'stage25c-failure-retry.DRY_RUN.sql'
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
$name = 'history-stage25c-disposable'
if (docker ps -a --format '{{.Names}}' | Where-Object { $_ -eq $name }) { throw "Container $name already exists; refusing to overwrite" }
function Run-Sql([string]$path) {
  Get-Content -LiteralPath $path -Raw -Encoding UTF8 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage25c_test
  if ($LASTEXITCODE -ne 0) { throw "SQL failed: $path" }
}
Write-Host 'Stage 25C: creating disposable PostgreSQL, random localhost-only port, no bind mounts.'
docker run -d --name $name -p '127.0.0.1::5432' -e POSTGRES_PASSWORD=stage25c_only -e POSTGRES_DB=stage25c_test pgvector/pgvector:pg16 | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker run failed' }
try {
  $ready = $false
  for ($i=0; $i -lt 60; $i++) {
    $exitCode = 1
    $saved = $ErrorActionPreference
    try {
      $ErrorActionPreference = 'Continue'
      $probe = 'SELECT 1;' | docker exec -i $name psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d stage25c_test 2>$null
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
  Write-Host 'Stage 25C preflight (read-only):'
  Run-Sql $files.preflight
  Write-Host 'Loading Stage 25A legacy fixture into disposable database...'
  Run-Sql $files.fixture25
  Write-Host 'Validating Stage 25A fixture (read-only)...'
  Run-Sql $files.validate25
  Write-Host 'Running Stage 25C injected failure, retry, and ROLLBACK...'
  Run-Sql $files.failure25c
  Write-Host 'NOTE: _prisma_migrations is intentionally not required; fixture baseline SQL was applied directly.'
  Write-Host 'PASS: Stage 25C failure-injection and retry checks completed.'
  Write-Host 'NOTE: synthetic fixtures cannot establish real-data backfill feasibility or migration drift.'
} finally {
  Write-Host 'Removing disposable container and ephemeral data...'
  docker rm -f -v $name | Out-Null
}
