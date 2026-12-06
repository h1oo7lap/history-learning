# Stage 16: ISOLATED PostgreSQL migration compilation smoke test.
# Requires Docker Desktop running. Does not use DATABASE_URL or prisma.config.ts.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$migrations = Join-Path $root 'prisma/migrations'
$stage12 = Join-Path $PSScriptRoot '../stage14/stage12_migration.REVIEW_ONLY.sql'
$stage13 = Join-Path $PSScriptRoot '../stage14/stage13_guards.REVIEW_ONLY.sql'
$stage15 = Join-Path $PSScriptRoot '../stage15/stage15_behavior_tests.sql'
$stage16 = Join-Path $PSScriptRoot 'stage16_behavior_tests.sql'
foreach ($p in @($migrations,$stage12,$stage13,$stage15,$stage16)) { if (-not (Test-Path $p)) { throw "Missing required path: $p" } }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker CLI not found. Install/start Docker Desktop, or use the SQL files with a disposable PostgreSQL database.' }
docker info --format '{{.ServerVersion}}' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker daemon is not available.' }
$name = 'history-stage16-isolated'
$exists = docker ps -a --format '{{.Names}}' | Where-Object { $_ -eq $name }
if ($exists) { throw "Container $name already exists; refusing to reuse or overwrite it." }
Write-Host 'Creating a NEW isolated PostgreSQL 16 + pgvector container (no host port, no bind mounts).'
docker run -d --name $name -e POSTGRES_PASSWORD=stage16_only -e POSTGRES_DB=stage16_test pgvector/pgvector:pg16 | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Unable to create isolated container.' }
try {
  $ready = $false
  for ($i=0; $i -lt 45; $i++) {
    docker exec $name pg_isready -U postgres -d stage16_test 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw 'PostgreSQL did not become ready.' }
  $ordered = Get-ChildItem $migrations -Directory | Sort-Object Name
  foreach ($folder in $ordered) {
    $sql = Join-Path $folder.FullName 'migration.sql'
    if (-not (Test-Path $sql)) { continue }
    Write-Host "Applying baseline: $($folder.Name)"
    Get-Content -Raw -Encoding UTF8 $sql | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage16_test | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Baseline failed: $($folder.Name)" }
  }
  Write-Host 'Applying Stage 12 draft in disposable DB...'
  Get-Content -Raw -Encoding UTF8 $stage12 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage16_test | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Stage 12 failed.' }
  Write-Host 'Compiling Stage 13 triggers in disposable DB...'
  Get-Content -Raw -Encoding UTF8 $stage13 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage16_test | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Stage 13 failed.' }
  $count = docker exec $name psql -X -A -t -U postgres -d stage16_test -c "SELECT count(*) FROM pg_trigger WHERE tgname LIKE 'stage13_%' AND NOT tgisinternal;"
  Write-Host "PASS: Baseline + Stage 12 + Stage 13 compiled. Stage13 triggers: $count"
  Write-Host 'Running Stage 15 behavioral assertions...'
  Get-Content -Raw -Encoding UTF8 $stage15 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage16_test
  if ($LASTEXITCODE -ne 0) { throw 'Stage 15 behavioral assertions FAILED.' }
  Write-Host 'PASS: Stage 15 targeted assertions.'
  Write-Host 'Running Stage 16 behavioral assertions...'
  Get-Content -Raw -Encoding UTF8 $stage16 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage16_test
  if ($LASTEXITCODE -ne 0) { throw 'Stage 16 behavioral assertions FAILED.' }
  Write-Host 'PASS: Stage 16 targeted assertions. Concurrency remains untested.'
}
finally {
  Write-Host 'Removing isolated test container and its ephemeral data...'
  docker rm -f -v $name | Out-Null
}
