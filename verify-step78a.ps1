$ErrorActionPreference = 'Stop'
Set-Location D:\history\history-learning
$report = 'D:\history\A266g-step78a-verification.txt'
$sql = Get-Content -LiteralPath '.\audit-step78a.sql' -Raw -Encoding UTF8
'===== STEP 78A =====' | Out-File $report -Encoding utf8
foreach ($db in @('history_learning','history_learning_test')) {
  "===== $db =====" | Tee-Object -FilePath $report -Append
  $sql | docker exec -i hl-postgres psql -X -A -t -U history -d $db -v ON_ERROR_STOP=1 2>&1 | Tee-Object -FilePath $report -Append
  if ($LASTEXITCODE -ne 0) { throw "SQL audit failed: $db" }
}
'===== COLLECTION COMPLETE =====' | Tee-Object -FilePath $report -Append
