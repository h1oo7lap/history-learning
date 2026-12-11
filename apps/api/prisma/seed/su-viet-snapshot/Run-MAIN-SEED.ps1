param([string]$Database = 'history_learning_seed_test', [string]$Container = 'hl-postgres', [string]$User = 'history')
$ErrorActionPreference = 'Stop'
if ($Database -cnotmatch '^history_learning_seed_[a-z0-9_]+$') { throw 'Dedicated seed database required' }
$file = Join-Path $PSScriptRoot 'content-seed.sql'
$remote = '/tmp/su-viet-seed-' + [guid]::NewGuid().ToString('N') + '.sql'
$log = 'D:\history\MAIN-SEED-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.txt'
if (!(Test-Path 'D:\history')) { $log = Join-Path $PSScriptRoot ('seed-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.txt') }
try {
    docker cp $file "${Container}:$remote"
    if ($LASTEXITCODE -ne 0) { throw 'COPY FAILED' }
    docker exec -e PGCLIENTENCODING=UTF8 $Container psql -X -U $User -d $Database -v ON_ERROR_STOP=1 -f $remote 2>&1 | Tee-Object -FilePath $log
    if ($LASTEXITCODE -ne 0) { throw "SEED FAILED: $log" }
    Write-Host "MAIN-SEED PASS: $log" -ForegroundColor Green
} finally { docker exec $Container rm -f $remote | Out-Null }
