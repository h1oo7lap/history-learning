$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot 'apps/web/public/history/commons'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$target = Join-Path $dir 'long-doi-son.jpg'
$tmp = "$target.part"
try {
  Invoke-WebRequest -Uri 'https://commons.wikimedia.org/wiki/Special:FilePath/Long_Doi_Son_Bronze_Drum_a.jpg' -UserAgent 'HistoryLearningThesis/1.0 (educational image import)' -OutFile $tmp
  $bytes = [System.IO.File]::ReadAllBytes($tmp)
  if ($bytes.Length -lt 10000 -or $bytes[0] -ne 255 -or $bytes[1] -ne 216) { throw 'Invalid JPEG' }
  Move-Item -LiteralPath $tmp -Destination $target -Force
  Write-Host 'COMMONS PHOTO PASS' -ForegroundColor Green
} finally { if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Force } }
