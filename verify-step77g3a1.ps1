$ErrorActionPreference = 'Stop'
Set-Location D:\history\history-learning
$report = 'D:\history\A266g-step77g3a1-verification.txt'
$stamp = Get-Date -Format yyyyMMdd-HHmmss
if(Test-Path $report){Copy-Item $report "$report.$stamp.bak"}
'===== STEP 77G3A1 =====' | Out-File $report -Encoding utf8
function Log($s){Write-Host $s; $s | Out-File $report -Append -Encoding utf8}
function Run($title,$command){Log "===== $title ====="; $out=@(cmd.exe /d /c "$command 2>&1"); $code=$LASTEXITCODE; $out | ForEach-Object {Log "$_"}; Log "EXIT CODE: $code"; if($code -ne 0){throw "$title FAILED"}}
function Audit($db){
$sql=@'
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'database|'||current_database();
SELECT 'users|'||count(*) FROM users;
SELECT 'e2e_users|'||count(*) FROM users WHERE email LIKE 'hl-e2e-%@example.com';
SELECT 'scoped|'||count(*) FROM users WHERE email LIKE '__TAG__-%@example.com';
SELECT 'migrations|'||count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL;
SELECT 'unfinished|'||count(*) FROM "_prisma_migrations" WHERE finished_at IS NULL AND rolled_back_at IS NULL;
SELECT 'enrollments|'||count(*) FROM campaign_enrollments;
SELECT 'progress|'||count(*) FROM node_progress;
SELECT 'attempts|'||count(*) FROM activity_attempts;
SELECT 'rewards|'||count(*) FROM reward_grants;
SELECT 'ledger|'||count(*) FROM exp_transactions;
SELECT 'exp|'||coalesce(sum("totalExp"),0) FROM users;
SELECT 'balance_mismatch|'||count(*) FROM users u LEFT JOIN (SELECT "userId",sum(amount) balance FROM exp_transactions GROUP BY "userId") t ON t."userId"=u.id WHERE u."totalExp" IS DISTINCT FROM coalesce(t.balance,0);
SELECT 'sessions|'||count(*) FROM timed_activity_sessions;
SELECT 'cards|'||count(*) FROM user_cards;
ROLLBACK;
'@
$out=@($sql.Replace('__TAG__',$env:HL_E2E_RUN_ID) | cmd.exe /d /c "docker exec -i hl-postgres psql -X -q -A -t -U history -d $db -v ON_ERROR_STOP=1 2>&1")
if($LASTEXITCODE -ne 0){throw "Audit failed: $db $out"}
$m=@{}; foreach($line in $out){Log "$db $line"; if($line -match '^([^|]+)\|(.*)$'){$m[$Matches[1]]=$Matches[2]}}
if($m.Count -ne 15 -or $m.database -ne $db){throw "Invalid audit $db"}; return $m
}
$oldAllow=$env:HL_E2E_ALLOW_TEST; $oldTag=$env:HL_E2E_RUN_ID
try{
$u=[uri]$env:DATABASE_URL
if($u.Scheme -ne 'postgresql' -or $u.Host -ne 'localhost' -or $u.Port -ne 5432 -or $u.AbsolutePath -ne '/history_learning_test' -or ($u.UserInfo -split ':')[0] -ne 'history' -or $u.Query -ne '?schema=public'){throw 'Invalid TEST DATABASE_URL'}
foreach($p in 3002,4002){if(!(Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)){throw "Port $p not listening"}}
if((Read-Host 'Confirm backend 4002 uses TEST database. Type YES') -cne 'YES'){throw 'Safety confirmation rejected'}
$env:HL_E2E_ALLOW_TEST='YES'; $env:HL_E2E_RUN_ID='hl-e2e-g3a-'+[guid]::NewGuid().ToString('N'); Log "RUN ID: $env:HL_E2E_RUN_ID"
$m=Audit 'history_learning'; $t=Audit 'history_learning_test'
if($m.migrations -ne '13' -or $t.migrations -ne '15' -or $m.unfinished -ne '0' -or $t.unfinished -ne '0' -or $m.balance_mismatch -ne '0' -or $t.balance_mismatch -ne '0' -or $m.e2e_users -ne '0' -or $t.scoped -ne '0'){throw 'Baseline integrity failed'}
Log 'SAFETY GATE PASS'
$target = '.\apps\web\app\(user)\profile\page.tsx'
$source = Join-Path $PSScriptRoot 'g3a1-profile.tsx'
$normalized = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $target).Path).Replace("`r`n","`n")
$sha = [Security.Cryptography.SHA256]::Create()
$actual = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($normalized))).Replace('-','')
if($actual -ne '899243F75BA44F2CA19914F194E09F33549E6660F85252E7C27382CB8751471D' -and (Get-FileHash -LiteralPath $target).Hash -ne (Get-FileHash -LiteralPath $source).Hash){throw 'Unexpected profile source baseline; do not overwrite'}
Copy-Item -LiteralPath $target -Destination "D:\history\A266g-profile-before-g3a1-$stamp.tsx"
Copy-Item -LiteralPath $source -Destination $target -Force
Log 'PROFILE PATCH INSTALLED'

Run 'TYPECHECK' 'pnpm --filter web typecheck'
Run 'DISCOVERY' 'pnpm --filter web exec playwright test authenticated-responsive.e2e.ts --list'
$a='D:\history\A266g-browser-artifacts'; if(Test-Path $a){Move-Item $a "$a-before-g3a1-$stamp"}
$failure=$null
try{Run 'BROWSER TESTS' 'pnpm --filter web exec playwright test authenticated-responsive.e2e.ts --retries=0 --workers=1'}catch{$failure=$_.Exception.Message}
$m2=Audit 'history_learning'; $t2=Audit 'history_learning_test'
foreach($k in $m.Keys){if($m[$k] -ne $m2[$k]){throw "MAIN changed: $k"}}
foreach($k in $t.Keys){if($k -notin @('users','e2e_users','scoped') -and $t[$k] -ne $t2[$k]){throw "TEST unexpected change: $k"}}
if($failure){throw $failure}
foreach($k in @('users','e2e_users','scoped')){if(([int]$t2[$k]-[int]$t[$k]) -ne 18){throw "Unexpected delta: $k"}}
$content=Get-Content $report -Raw
foreach($b in @('chromium','firefox','webkit')){foreach($s in @('360x800','390x844','768x1024','1024x768','1440x900','1920x1080')){if(!$content.Contains("G3A PASS $b $s")){throw "Missing $b $s"}}}
Log '===== STEP 77G3A1 VERIFICATION PASS ====='
}catch{Log "FAIL: $($_.Exception.Message)"; Log '===== STEP 77G3A1 VERIFICATION FAIL ====='}finally{$env:HL_E2E_ALLOW_TEST=$oldAllow;$env:HL_E2E_RUN_ID=$oldTag;Write-Host "REPORT: $report"}
