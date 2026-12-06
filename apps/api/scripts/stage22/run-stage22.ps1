# Stage 22 - full AppModule using disposable DB only. Localhost-only ephemeral port, no bind mounts.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$migrations = Join-Path $root 'prisma/migrations'
$stage12 = Join-Path $PSScriptRoot '../stage14/stage12_migration.REVIEW_ONLY.sql'
$stage13 = Join-Path $PSScriptRoot '../stage14/stage13_guards.REVIEW_ONLY.sql'
$stage17 = Join-Path $PSScriptRoot '../stage17/stage17_fixture.sql'
$fixture = Join-Path $PSScriptRoot '../stage19b/stage19b_fixture.sql'
$runner = Join-Path $PSScriptRoot 'stage22.full-app.integration.ts'
foreach ($p in @($migrations,$stage12,$stage13,$stage17,$fixture,$runner)) { if (-not (Test-Path $p)) { throw "Missing: $p" } }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker not found' }
docker info --format '{{.ServerVersion}}' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker daemon unavailable' }
$name = 'history-stage22-isolated'
if (docker ps -a --format '{{.Names}}' | Where-Object { $_ -eq $name }) { throw "Container $name exists; refusing to overwrite" }
Write-Host 'Building real NestJS app (no migrations on live DB)...'
Push-Location $root
try {
  pnpm exec nest build
  if ($LASTEXITCODE -ne 0) { throw 'Nest build failed' }
} finally { Pop-Location }
Write-Host 'Creating disposable PostgreSQL; random localhost-only TCP port; no bind mounts.'
docker run -d --name $name -p '127.0.0.1::5432' -e POSTGRES_PASSWORD=stage22_only -e POSTGRES_DB=stage22_test pgvector/pgvector:pg16 | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker run failed' }
$previousUrl = [Environment]::GetEnvironmentVariable('STAGE22_DATABASE_URL','Process')
try {
  $ready = $false
  # PostgreSQL may temporarily reject connections while Docker initializes it.
  # Under Windows PowerShell, native stderr can become a terminating error when
  # ErrorActionPreference is Stop. Treat these expected startup failures as retries.
  for ($i=0; $i -lt 60; $i++) {
    $probe = $null
    $probeExit = 1
    $savedErrorAction = $ErrorActionPreference
    try {
      $ErrorActionPreference = 'Continue'
      $probe = 'SELECT 1;' | docker exec -i $name psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d stage22_test 2>$null
      $probeExit = $LASTEXITCODE
    } catch {
      # Retry on expected startup connection failures; do not leak stderr.
    } finally {
      $ErrorActionPreference = $savedErrorAction
    }
    if ($probeExit -eq 0 -and ($probe | Out-String).Trim() -eq '1') { $ready = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw 'PostgreSQL not ready' }
  function Apply-Sql([string]$path) {
    Get-Content -Raw -Encoding UTF8 $path | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage22_test | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "SQL failed: $path" }
  }
  foreach ($folder in (Get-ChildItem $migrations -Directory | Sort-Object Name)) {
    $sql = Join-Path $folder.FullName 'migration.sql'
    if (Test-Path $sql) { Write-Host "Applying baseline: $($folder.Name)"; Apply-Sql $sql }
  }
  Write-Host 'Applying Stage 12 and Stage 13 in disposable database...'
  Apply-Sql $stage12
  Apply-Sql $stage13
  Write-Host 'Loading committed Stage 17 fixture and Stage 19B data...'
  Apply-Sql $stage17
  Apply-Sql $fixture
  $mapping = (docker port $name '5432/tcp' | Select-Object -First 1 | Out-String).Trim()
  if ($mapping -notmatch '127\.0\.0\.1:(\d+)$') { throw "Unexpected Docker port mapping: $mapping" }
  $port = $Matches[1]
  $env:STAGE22_DATABASE_URL = "postgresql://postgres:stage22_only@127.0.0.1:$port/stage22_test"
  Write-Host 'Running full AppModule HTTP/JWT integration with isolated PostgreSQL...'
  Push-Location $root
  try {
    pnpm exec tsx $runner
    if ($LASTEXITCODE -ne 0) { throw 'Stage 22 full-app integration runner failed' }
  } finally { Pop-Location }
} finally {
  [Environment]::SetEnvironmentVariable('STAGE22_DATABASE_URL',$previousUrl,'Process')
  Write-Host 'Removing isolated test container and its ephemeral data...'
  docker rm -f -v $name | Out-Null
}
