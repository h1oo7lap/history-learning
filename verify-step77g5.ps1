$ErrorActionPreference = 'Stop'
Set-Location D:\history\history-learning
$report = 'D:\history\A266g-step77g5-verification.txt'
$stamp = Get-Date -Format yyyyMMdd-HHmmss
if(Test-Path $report){Copy-Item $report "$report.$stamp.bak"}
'===== STEP 77G5 =====' | Out-File $report -Encoding utf8
function Log($s){Write-Host $s; $s | Out-File $report -Append -Encoding utf8}
function Run($title,$command){Log "===== $title ====="; cmd.exe /d /c "$command 2>&1" | ForEach-Object {Log "$_"}; $code=$LASTEXITCODE; Log "EXIT CODE: $code"; if($code -ne 0){throw "$title FAILED"}}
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
SELECT 'quiz_scoped|'||count(*) FROM quiz_attempts q JOIN users u ON u.id=q."userId" WHERE u.email LIKE '__TAG__-%@example.com';
SELECT 'quiz_submitted|'||count(*) FROM quiz_attempts q JOIN users u ON u.id=q."userId" WHERE u.email LIKE '__TAG__-%@example.com' AND q."submittedAt" IS NOT NULL;
SELECT 'lesson_completed|'||count(*) FROM lesson_progress p JOIN users u ON u.id=p."userId" WHERE u.email LIKE '__TAG__-%@example.com' AND p.status='COMPLETED';
ROLLBACK;
'@
$out=@($sql.Replace('__TAG__',$env:HL_E2E_RUN_ID) | cmd.exe /d /c "docker exec -i hl-postgres psql -X -q -A -t -U history -d $db -v ON_ERROR_STOP=1 2>&1")
if($LASTEXITCODE -ne 0){throw "Audit failed: $db $out"}
$m=@{}; foreach($line in $out){Log "$db $line"; if($line -match '^([^|]+)\|(.*)$'){$m[$Matches[1]]=$Matches[2]}}
if($m.Count -ne 18 -or $m.database -ne $db){throw "Invalid audit $db"}; return $m
}
$failed=$false
$oldAllow=$env:HL_E2E_ALLOW_TEST; $oldTag=$env:HL_E2E_RUN_ID; $oldApi=$env:API_INTERNAL_URL
$m=$null; $t=$null
try {
$u=[uri]$env:DATABASE_URL
if($u.Scheme -ne 'postgresql' -or $u.Host -ne 'localhost' -or $u.Port -ne 5432 -or $u.AbsolutePath -ne '/history_learning_test' -or ($u.UserInfo -split ':')[0] -ne 'history' -or $u.Query -ne '?schema=public'){throw 'Invalid TEST DATABASE_URL'}
if(Get-NetTCPConnection -LocalPort 3002 -State Listen -ErrorAction SilentlyContinue){throw 'Stop frontend dev server before build (port 3002)'}
if(!(Get-NetTCPConnection -LocalPort 4002 -State Listen -ErrorAction SilentlyContinue)){throw 'TEST API 4002 must remain running'}
if((Read-Host 'Confirm API 4002 uses TEST and frontend dev is stopped. Type YES') -cne 'YES'){throw 'Safety confirmation rejected'}
$env:HL_E2E_ALLOW_TEST='YES'; $env:HL_E2E_RUN_ID='hl-e2e-g4-'+[guid]::NewGuid().ToString('N'); $env:API_INTERNAL_URL='http://localhost:4002'
Log "RUN ID: $env:HL_E2E_RUN_ID"
$m=Audit 'history_learning'; $t=Audit 'history_learning_test'
if($m.migrations -ne '13' -or $t.migrations -ne '15' -or $m.unfinished -ne '0' -or $t.unfinished -ne '0' -or $m.balance_mismatch -ne '0' -or $t.balance_mismatch -ne '0' -or $m.e2e_users -ne '0' -or $t.scoped -ne '0'){throw 'Baseline integrity failed'}
Log 'SAFETY GATE PASS'
Run 'PRISMA VALIDATE' 'pnpm --filter api exec prisma validate'
Run 'API TYPECHECK' 'pnpm --filter api typecheck'
Run 'API UNIT TESTS' 'pnpm --filter api exec vitest run --exclude **/*.integration.spec.ts --exclude **/*.e2e-spec.ts'
Run 'WEB TYPECHECK' 'pnpm --filter web typecheck'
Run 'WEB UNIT TESTS' 'pnpm --filter web test'
# Nest build can overwrite dist used by watch mode; stop API before this phase.
if((Read-Host 'Stop API dev server in its terminal now. Type YES when stopped') -cne 'YES'){throw 'Build confirmation rejected'}
if(Get-NetTCPConnection -LocalPort 4002 -State Listen -ErrorAction SilentlyContinue){throw 'Stop API dev server before build'}
Run 'API BUILD' 'pnpm --filter api build'
Log 'Restart TEST API on 4002 in its original terminal before continuing (needed by Next build).'
if((Read-Host 'Type YES when TEST API is ready') -cne 'YES'){throw 'API restart rejected'}
$http=& curl.exe -sS -o NUL -w '%{http_code}' --max-time 10 http://localhost:4002/api/auth/me
if($LASTEXITCODE -ne 0 -or $http -ne '401'){throw 'TEST API runtime check failed'}
Run 'WEB BUILD' 'pnpm --filter web build'
Log 'Start production web in separate terminal: $env:API_INTERNAL_URL="http://localhost:4002"; pnpm --filter web exec next start --port 3002'
if((Read-Host 'Type YES when production web is ready') -cne 'YES'){throw 'Web restart rejected'}
$http=& curl.exe -sS -o NUL -w '%{http_code}' --max-time 10 http://localhost:3002/api/auth/me
if($LASTEXITCODE -ne 0 -or $http -ne '401'){throw 'Production web runtime check failed'}
$m0=Audit 'history_learning'; $t0=Audit 'history_learning_test'
foreach($k in $m.Keys){if($m[$k] -ne $m0[$k]){throw "MAIN changed before regression: $k"}}
foreach($k in $t.Keys){if($t[$k] -ne $t0[$k]){throw "TEST changed before regression: $k"}}
Run 'DISCOVERY' 'pnpm --filter web exec playwright test campaign-quiz-final.e2e.ts --list'
$a='D:\history\A266g-browser-artifacts'; if(Test-Path $a){Move-Item $a "$a-before-g5-$stamp"}
Run 'CREATE FIXTURE' 'pnpm --filter api exec tsx e2e-tools/step77g4.ts create'
Run 'PRODUCTION WEB QUIZ REGRESSION' 'pnpm --filter web exec playwright test campaign-quiz-final.e2e.ts --retries=0 --workers=1 --reporter=list --max-failures=0'
Run 'SCOPED AUDIT' 'pnpm --filter api exec tsx e2e-tools/step77g4.ts audit'
$m2=Audit 'history_learning'; $t2=Audit 'history_learning_test'
foreach($k in $m.Keys){if($m[$k] -ne $m2[$k]){throw "MAIN changed: $k"}}
$expected=@{users=6;e2e_users=6;scoped=6;quiz_scoped=6;quiz_submitted=6;lesson_completed=6;enrollments=6;progress=6;rewards=12;ledger=30;exp=1140}
foreach($k in $t.Keys){if($k -eq 'database'){continue}; $delta=0; if($expected.ContainsKey($k)){$delta=$expected[$k]}; if(([long]$t2[$k]-[long]$t[$k]) -ne $delta){throw "Unexpected TEST delta: $k"}}
$content=Get-Content $report -Raw
foreach($b in @('chromium','firefox','webkit')){foreach($w in @('360','1024')){if(!$content.Contains("G4 PASS $b $w QUIZ")){throw "Missing $b $w marker"}}}
foreach($path in @('apps/api/src/quizzes/quizzes.service.ts','apps/api/prisma/schema.prisma','apps/web/e2e/campaign-quiz-final.e2e.ts')){Log "SOURCE $path $((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash)"}
Get-ChildItem apps/api/prisma/migrations -Recurse -File | Sort-Object FullName | ForEach-Object {Log "MIGRATION $($_.Name) $((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash)"}
Log '===== STEP 77G5 VERIFICATION PASS ====='
}catch{$failed=$true;Log "FAIL: $($_.Exception.Message)"; if($null -ne $m){try{$null=Audit 'history_learning';$null=Audit 'history_learning_test'}catch{Log "Failure audit error: $($_.Exception.Message)"}}; Log '===== STEP 77G5 VERIFICATION FAIL ====='}finally{$env:HL_E2E_ALLOW_TEST=$oldAllow;$env:HL_E2E_RUN_ID=$oldTag;$env:API_INTERNAL_URL=$oldApi;Write-Host "REPORT: $report"}
if($failed){exit 1}; exit 0
