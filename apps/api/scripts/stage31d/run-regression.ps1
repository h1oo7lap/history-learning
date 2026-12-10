# Stage31D-1: read-only code gate + tests; integration tests write ONLY to explicitly opted-in disposable DB.
param([switch]$SkipDatabaseTests)
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '../..'))
$testGroups = @(
  @{ Name='Stage27-29 mock/HTTP'; Files=@('src/quizzes/quizzes.stage27b.spec.ts','src/revisions/admin-revisions.stage28c.spec.ts','src/revisions/admin-revisions.stage28e.http.spec.ts','src/gamification/campaign-reward.stage29a.spec.ts') },
  @{ Name='Stage30-31 mock/HTTP'; Files=@('src/integration/learning-ownership.stage30a.http.spec.ts','src/integration/learning-ownership.stage30b.service.spec.ts','src/integration/reward-claims.stage30c.http.spec.ts','src/integration/reward-claims.stage31a.real-jwt.http.spec.ts','src/integration/reward-claims.stage31c.appmodule.spec.ts') }
)
$dbFiles = @('src/quizzes/quizzes.stage27e.integration.spec.ts','src/revisions/admin-revisions.stage28d.integration.spec.ts','src/gamification/campaign-reward.stage29bc.integration.spec.ts','src/gamification/campaign-reward.stage29d.integration.spec.ts','src/integration/reward-claims.stage30d.integration.spec.ts','src/integration/reward-claims.stage31b.node.integration.spec.ts')
Write-Host 'Stage31D: TypeScript compile check'
& npx tsc --noEmit -p tsconfig.json
if ($LASTEXITCODE -ne 0) { throw 'TypeScript gate failed' }
foreach ($group in $testGroups) {
  $missing = @($group.Files | Where-Object { -not (Test-Path $_) })
  if ($missing.Count) { throw "Missing tests in $($group.Name): $($missing -join ', ')" }
  Write-Host "Running $($group.Name)"
  $vitestArgs = @('vitest', 'run') + @($group.Files) + @('--maxWorkers=1')
  & npx @vitestArgs
  if ($LASTEXITCODE -ne 0) { throw "Regression failed: $($group.Name)" }
}
if (-not $SkipDatabaseTests) {
  if ($env:STAGE27_ALLOW_DISPOSABLE_TEST -ne 'YES') { throw 'Set STAGE27_ALLOW_DISPOSABLE_TEST=YES only for the disposable database' }
  $expected = 'postgresql://stage27:stage27_local_only@localhost:55427/history_stage27_test'
  if ($env:STAGE27_DISPOSABLE_DATABASE_URL -ne $expected) { throw 'Disposable database URL mismatch; refusing DB tests' }
  $missing = @($dbFiles | Where-Object { -not (Test-Path $_) })
  if ($missing.Count) { throw "Missing DB tests: $($missing -join ', ')" }
  foreach ($file in $dbFiles) {
    Write-Host "Running DB regression: $file"
    & npx vitest run $file --maxWorkers=1
    if ($LASTEXITCODE -ne 0) { throw "DB regression failed: $file" }
  }
}
Write-Host 'Stage31D-1 PASS: all selected regression suites passed.'
