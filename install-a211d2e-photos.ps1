$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot 'apps/web/public'
$items = Get-Content (Join-Path $root 'history/credits-a211d2e.json') -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($item in $items) {
  $target = Join-Path $root ($item.path.TrimStart('/'))
  New-Item -ItemType Directory -Force -Path (Split-Path $target) | Out-Null
  $tmp = "$target.part"
  try {
    Invoke-WebRequest -UseBasicParsing -Uri $item.url -UserAgent 'HistoryLearningThesis/1.0 (educational image import)' -OutFile $tmp
    $b = [IO.File]::ReadAllBytes($tmp)
    if ($b.Length -lt 10000 -or $b[0] -ne 255 -or $b[1] -ne 216) { throw 'Invalid JPEG' }
    Move-Item -LiteralPath $tmp -Destination $target -Force
    Write-Host "PHOTO PASS: $($item.path)"
  } finally { if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Force } }
  Start-Sleep -Seconds 2
}
Write-Host 'A211D2E PHOTO PASS' -ForegroundColor Green
