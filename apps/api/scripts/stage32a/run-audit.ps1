# Stage32A: static, read-only audit. Never reads .env values, connects to DB or installs packages.
param([switch]$SkipTypecheck)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
Set-Location $root
$results = New-Object System.Collections.Generic.List[object]
function Add-Check([string]$name,[string]$state,[string]$note) {
  $results.Add([pscustomobject]@{ Check=$name; Result=$state; Detail=$note })
}
function Has-Text([string]$path,[string]$pattern) {
  if (-not (Test-Path $path)) { return $false }
  return [bool](Select-String -LiteralPath $path -Pattern $pattern -Quiet)
}
if (-not (Test-Path 'package.json')) { throw 'Run from an API project containing package.json' }
$main = 'src/main.ts'
Add-Check 'Nest bootstrap' $(if(Test-Path $main){'FOUND'}else{'REVIEW'}) 'Inspect current main.ts'
Add-Check 'Helmet' $(if(Has-Text $main 'app\.use\(helmet\('){'FOUND'}else{'REVIEW'}) 'Static evidence only'
Add-Check 'CORS' $(if(Has-Text $main 'enableCors'){ 'FOUND' }else{'REVIEW'}) 'Verify production WEB_ORIGIN and credentials policy manually'
Add-Check 'Global error filter' $(if(Has-Text $main 'useGlobalFilters'){ 'FOUND' }else{'REVIEW'}) 'Verify error responses via HTTP tests'
Add-Check 'Swagger production gate' $(if(Has-Text $main "NODE_ENV.*production"){ 'FOUND' }else{'REVIEW'}) 'Verify docs not exposed on deployed host'
Add-Check 'Rate limiter' $(if((Get-ChildItem src -Recurse -File -Filter '*.ts' | Select-String -Pattern 'ThrottlerModule|ThrottlerGuard' -Quiet)){ 'FOUND' }else{'REVIEW'}) 'Confirm global/per-route protection'
Add-Check 'Prisma migrations' $(if(Test-Path 'prisma/migrations'){ 'FOUND' }else{'REVIEW'}) 'Listing only; never apply migrations'
Add-Check 'Env template' $(if(Test-Path '.env.example'){ 'FOUND' }else{'REVIEW'}) 'Do not print secrets or inspect .env'
Add-Check 'Health route' $(if((Get-ChildItem src -Recurse -File -Filter '*.ts' | Select-String -Pattern 'health' -Quiet)){ 'FOUND' }else{'REVIEW'}) 'Check DB readiness separately without production writes'
if (-not $SkipTypecheck) {
  & npx --no-install tsc --noEmit -p tsconfig.json
  Add-Check 'TypeScript' $(if($LASTEXITCODE -eq 0){'PASS'}else{'FAIL'}) 'No dependencies installed'
}
$results | Format-Table -AutoSize | Out-String -Width 220 | Write-Host
if ($results.Result -contains 'FAIL') { throw 'Stage32A check failed' }
Write-Host 'Stage32A static audit completed. FOUND does not mean production-ready.'
