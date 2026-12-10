# Stage 17: isolated PostgreSQL concurrent reward-grant tests.
# SQL is piped through stdin to preserve quoted camelCase identifiers on Windows.
# Requires Docker Desktop running. Does not use DATABASE_URL or prisma.config.ts.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$migrations = Join-Path $root 'prisma/migrations'
$stage12 = Join-Path $PSScriptRoot '../stage14/stage12_migration.REVIEW_ONLY.sql'
$stage13 = Join-Path $PSScriptRoot '../stage14/stage13_guards.REVIEW_ONLY.sql'
$stage15 = Join-Path $PSScriptRoot '../stage15/stage15_behavior_tests.sql'
$stage16 = Join-Path $PSScriptRoot '../stage16/stage16_behavior_tests.sql'
$fixture = Join-Path $PSScriptRoot 'stage17_fixture.sql'
foreach ($p in @($migrations,$stage12,$stage13,$stage15,$stage16,$fixture)) { if (-not (Test-Path $p)) { throw "Missing required path: $p" } }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker CLI not found. Install/start Docker Desktop, or use the SQL files with a disposable PostgreSQL database.' }
docker info --format '{{.ServerVersion}}' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker daemon is not available.' }
$name = 'history-stage17-isolated'
$exists = docker ps -a --format '{{.Names}}' | Where-Object { $_ -eq $name }
if ($exists) { throw "Container $name already exists; refusing to reuse or overwrite it." }
Write-Host 'Creating a NEW isolated PostgreSQL 16 + pgvector container (no host port, no bind mounts).'
docker run -d --name $name -e POSTGRES_PASSWORD=stage17_only -e POSTGRES_DB=stage17_test pgvector/pgvector:pg16 | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Unable to create isolated container.' }
try {
  $ready = $false
  for ($i=0; $i -lt 45; $i++) {
    docker exec $name pg_isready -U postgres -d stage17_test 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw 'PostgreSQL did not become ready.' }
  # pg_isready can briefly succeed while the entrypoint is restarting PostgreSQL.
  # Require an actual SQL query to succeed before applying migrations.
  $sqlReady = $false
  for ($i=0; $i -lt 60; $i++) {
    $probe = & docker exec $name psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d stage17_test -c 'SELECT 1;' 2>$null
    if ($LASTEXITCODE -eq 0 -and ($probe | Out-String).Trim() -eq '1') { $sqlReady = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $sqlReady) { throw 'PostgreSQL did not accept SQL queries within 60 seconds.' }
  Write-Host 'PostgreSQL is accepting SQL queries.'
  $ordered = Get-ChildItem $migrations -Directory | Sort-Object Name
  foreach ($folder in $ordered) {
    $sql = Join-Path $folder.FullName 'migration.sql'
    if (-not (Test-Path $sql)) { continue }
    Write-Host "Applying baseline: $($folder.Name)"
    Get-Content -Raw -Encoding UTF8 $sql | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage17_test | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Baseline failed: $($folder.Name)" }
  }
  Write-Host 'Applying Stage 12 draft in disposable DB...'
  Get-Content -Raw -Encoding UTF8 $stage12 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage17_test | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Stage 12 failed.' }
  Write-Host 'Compiling Stage 13 triggers in disposable DB...'
  Get-Content -Raw -Encoding UTF8 $stage13 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage17_test | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Stage 13 failed.' }
  $count = docker exec $name psql -X -A -t -U postgres -d stage17_test -c "SELECT count(*) FROM pg_trigger WHERE tgname LIKE 'stage13_%' AND NOT tgisinternal;"
  Write-Host "PASS: Baseline + Stage 12 + Stage 13 compiled. Stage13 triggers: $count"
  Write-Host 'Running Stage 15 behavioral assertions...'
  Get-Content -Raw -Encoding UTF8 $stage15 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage17_test
  if ($LASTEXITCODE -ne 0) { throw 'Stage 15 behavioral assertions FAILED.' }
  Write-Host 'PASS: Stage 15 targeted assertions.'
  Write-Host 'Running Stage 16 behavioral assertions...'
  Get-Content -Raw -Encoding UTF8 $stage16 | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage17_test
  if ($LASTEXITCODE -ne 0) { throw 'Stage 16 behavioral assertions FAILED.' }
  Write-Host 'PASS: Stage 16 targeted assertions.'
  Write-Host 'Loading Stage 17 committed fixture...'
  Get-Content -Raw -Encoding UTF8 $fixture | docker exec -i $name psql -X -v ON_ERROR_STOP=1 -U postgres -d stage17_test | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Stage 17 fixture FAILED.' }

  function Invoke-RewardRace([string]$scope, [string]$identity, [string]$policy1, [string]$policy2) {
    $idSql1 = if ($scope -eq 'NODE') { "'s16_identity'" } else { 'NULL' }
    $scopeSql = "'$scope'"
    $sql1 = "BEGIN; INSERT INTO `"reward_grants`" (`"id`",`"userId`",`"campaignId`",`"releaseId`",`"nodeIdentityId`",`"scope`",`"policyId`",`"grantedExp`") VALUES ('s17_${identity}_first','s16_user','s16_campaign','s16_release1',$idSql1,$scopeSql,'$policy1',10); SELECT pg_sleep(3); COMMIT;"
    $sql2 = "INSERT INTO `"reward_grants`" (`"id`",`"userId`",`"campaignId`",`"releaseId`",`"nodeIdentityId`",`"scope`",`"policyId`",`"grantedExp`") VALUES ('s17_${identity}_second','s16_user','s16_campaign','s16_release2',$idSql1,$scopeSql,'$policy2',10);"
    $jobScript = {
      param($container,$sql)
      $output = $sql | & docker exec -i $container psql -X -v ON_ERROR_STOP=1 -U postgres -d stage17_test 2>&1
      [pscustomobject]@{ Code = $LASTEXITCODE; Output = ($output | Out-String) }
    }
    $a = Start-Job -ScriptBlock $jobScript -ArgumentList $name,$sql1
    $b = $null
    try {
      Start-Sleep -Milliseconds 700
      $b = Start-Job -ScriptBlock $jobScript -ArgumentList $name,$sql2
      $done = @($a,$b) | Wait-Job -Timeout 25
      if (@($done).Count -ne 2) { throw "Race $scope timed out." }
      $r1 = Receive-Job $a
      $r2 = Receive-Job $b
      if ($r1.Code -ne 0) { throw "First $scope insert failed: $($r1.Output)" }
      if ($r2.Code -eq 0 -or $r2.Output -notmatch 'duplicate key value violates unique constraint') {
        throw "Second $scope insert was not rejected by unique constraint: $($r2.Output)"
      }
      $countSql = if ($scope -eq 'NODE') {
        'SELECT count(*) FROM "reward_grants" WHERE "userId"=''s16_user'' AND "campaignId"=''s16_campaign'' AND "scope"=''NODE'' AND "nodeIdentityId"=''s16_identity'';'
      } else {
        'SELECT count(*) FROM "reward_grants" WHERE "userId"=''s16_user'' AND "campaignId"=''s16_campaign'' AND "scope"=''CAMPAIGN'';'
      }
      $count = ($countSql | & docker exec -i $name psql -X -A -t -v ON_ERROR_STOP=1 -U postgres -d stage17_test | Out-String).Trim()
      if ($LASTEXITCODE -ne 0 -or $count -ne '1') { throw "Expected exactly 1 $scope grant, got: $count" }
      Write-Host "PASS: $scope concurrent requests across releases: one grant committed, duplicate rejected."
    } finally {
      @($a,$b) | Where-Object { $null -ne $_ } | Stop-Job -ErrorAction SilentlyContinue
      @($a,$b) | Where-Object { $null -ne $_ } | Remove-Job -Force -ErrorAction SilentlyContinue
    }
  }
  Invoke-RewardRace 'NODE' 'node' 's16_policy_n1' 's16_policy_n2'
  Invoke-RewardRace 'CAMPAIGN' 'campaign' 's16_policy_c1' 's16_policy_c2'
  Write-Host 'PASS: Stage 17 concurrent uniqueness tests. EXP/Card side-effect atomicity remains untested.'
}
finally {
  Write-Host 'Removing isolated test container and its ephemeral data...'
  docker rm -f -v $name | Out-Null
}
