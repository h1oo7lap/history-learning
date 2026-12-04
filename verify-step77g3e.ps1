$ErrorActionPreference = 'Stop'
Set-Location D:\history\history-learning
$report = 'D:\history\A266g-step77g3e-verification.txt'
$stamp = Get-Date -Format yyyyMMdd-HHmmss
if(Test-Path $report){Copy-Item $report "$report.$stamp.bak"}
'===== STEP 77G3E =====' | Out-File $report -Encoding utf8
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
$oldAllow=$env:HL_E2E_ALLOW_TEST; $oldTag=$env:HL_E2E_RUN_ID
try{
$u=[uri]$env:DATABASE_URL
if($u.Scheme -ne 'postgresql' -or $u.Host -ne 'localhost' -or $u.Port -ne 5432 -or $u.AbsolutePath -ne '/history_learning_test' -or ($u.UserInfo -split ':')[0] -ne 'history' -or $u.Query -ne '?schema=public'){throw 'Invalid TEST DATABASE_URL'}
foreach($p in 3002,4002){if(!(Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)){throw "Port $p not listening"}}
if((Read-Host 'Confirm backend 4002 uses TEST database. Type YES') -cne 'YES'){throw 'Safety confirmation rejected'}
$env:HL_E2E_ALLOW_TEST='YES'; $env:HL_E2E_RUN_ID='hl-e2e-g3e-'+[guid]::NewGuid().ToString('N'); Log "RUN ID: $env:HL_E2E_RUN_ID"
$m=Audit 'history_learning'; $t=Audit 'history_learning_test'
if($m.migrations -ne '13' -or $t.migrations -ne '15' -or $m.unfinished -ne '0' -or $t.unfinished -ne '0' -or $m.balance_mismatch -ne '0' -or $t.balance_mismatch -ne '0' -or $m.e2e_users -ne '0' -or $t.scoped -ne '0'){throw 'Baseline integrity failed'}
Log 'SAFETY GATE PASS'
foreach($port in 4002,3002){
 $http = & curl.exe -sS -o NUL -w '%{http_code}' --max-time 10 "http://localhost:$port/api/auth/me"
 if($LASTEXITCODE -ne 0 -or $http -ne '401'){throw "Runtime check failed: $port HTTP $http"}
 Log "Runtime $port HTTP $http PASS"
}
foreach($path in @('apps/web/app/(user)/campaigns/page.tsx','apps/web/app/lessons/page.tsx')){Log "SOURCE $path $((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash)"}
$source='apps/web/e2e/timed-recovery.e2e.ts'
$raw=Get-Content -LiteralPath $source -Raw -Encoding UTF8
if(!$raw.Contains('__hlTimedAbortProbe') -or !$raw.Contains('14000')){throw 'Verified E2.2 abort probe missing'}
$raw=$raw.Replace('hl-e2e-e2-','hl-e2e-g3e-')
$raw=$raw.Replace("test('R01-R12 timed recovery',", 'for (const width of [360,1024]) test(`G3E ${width} timed recovery`,')
$raw=$raw.Replace('test.setTimeout(180000);','test.setTimeout(180000); await page.setViewportSize({width,height:800});')
$raw=$raw.Replace('const setup=async', 'let userIndex=0; const setup=async')
$raw=$raw.Replace('registerAndLogin(c,createUserFixture())','registerAndLogin(c,{...createUserFixture(),email:`${tag}-${browserName}-${width}-${++userIndex}@example.com`})')
$raw=$raw.Replace("const log=(r:string)=>console.log('RECOVERY PASS',browserName,r);", "const log=async(r:string)=>{await check(page); console.log('G3E PASS',browserName,width,r);};")
$raw=$raw.Replace("const active=", "const check=async(p:typeof page)=>{await p.evaluate(async()=>{await document.fonts.ready;}); await expect.poll(()=>p.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);}; const active=")
$raw=[regex]::Replace($raw, "(?<![\w.])log\(", 'await log(')
if($raw.Contains('console.await') -or !$raw.Contains("console.log('G3E PASS'")){throw 'Invalid log transformation'}
$raw=$raw.Replace('const tab=await context.newPage();','const tab=await context.newPage(); await tab.setViewportSize({width,height:800});')
$raw=$raw.Replace('await tab.close();','await check(tab); await tab.close();')
if(!$raw.Contains('G3E PASS') -or !$raw.Contains('await check(page)') -or !$raw.Contains('userIndex=0') -or !$raw.Contains('setViewportSize({width,height:800})')){throw 'Source transformation mismatch'}
[IO.File]::WriteAllText((Join-Path (Get-Location) 'apps/web/e2e/timed-responsive.e2e.ts'),$raw,(New-Object System.Text.UTF8Encoding($false)))
Run 'API TYPECHECK'  'pnpm --filter api exec tsc --noEmit'
Run 'TYPECHECK' 'pnpm --filter web typecheck'
Run 'DISCOVERY' 'pnpm --filter web exec playwright test timed-responsive.e2e.ts --list'
$a='D:\history\A266g-browser-artifacts'; if(Test-Path $a){Move-Item $a "$a-before-g3b-$stamp"}
Run 'CREATE FIXTURE' 'pnpm --filter api exec tsx e2e-tools/step77g3e.ts create'
$failure=$null
try{Run 'BROWSER TESTS' 'pnpm --filter web exec playwright test timed-responsive.e2e.ts --retries=0 --workers=1 --reporter=list --max-failures=0'}catch{$failure=$_.Exception.Message}
$m2=Audit 'history_learning'; $t2=Audit 'history_learning_test'
foreach($k in $m.Keys){if($m[$k] -ne $m2[$k]){throw "MAIN changed: $k"}}
foreach($k in $t.Keys){if($k -notin @('users','e2e_users','scoped','enrollments','progress','attempts','sessions') -and $t[$k] -ne $t2[$k]){throw "TEST unexpected change: $k"}}
if($failure){
 $artifact='D:\history\A266g-browser-artifacts'
 if(Test-Path $artifact){
  $bundle="D:\history\A266g-g3e-failure-artifacts-$stamp.zip"
  Compress-Archive -Path "$artifact\*" -DestinationPath $bundle -Force
  Log "FAILURE ARTIFACTS: $bundle"
 }
 throw $failure
}
foreach($k in @('users','e2e_users','scoped')){if(([int]$t2[$k]-[int]$t[$k]) -ne 12){throw "Unexpected delta: $k"}}
$content=Get-Content $report -Raw
foreach($b in @('chromium','firefox','webkit')){foreach($w in @('360','1024')){foreach($r in 1..12){$marker='R{0:D2}' -f $r; if(!$content.Contains("G3E PASS $b $w $marker")){throw "Missing $b $w $marker"}}}}
foreach($k in @('enrollments','progress')){if(([int]$t2[$k]-[int]$t[$k]) -ne 12){throw "Unexpected delta: $k"}}
if(([int]$t2.attempts-[int]$t.attempts) -ne 12){throw 'Unexpected attempt delta'}
if(([int]$t2.sessions-[int]$t.sessions) -ne 18){throw 'Unexpected session delta'}
Run 'SCOPED AUDIT' 'pnpm --filter api exec tsx e2e-tools/step77g3e.ts audit'
Log '===== STEP 77G3E VERIFICATION PASS ====='
}catch{$failed=$true;Log "FAIL: $($_.Exception.Message)"; Log '===== STEP 77G3E VERIFICATION FAIL ====='}finally{$env:HL_E2E_ALLOW_TEST=$oldAllow;$env:HL_E2E_RUN_ID=$oldTag;Write-Host "REPORT: $report"}

if($failed){exit 1}
exit 0
