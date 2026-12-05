param(
  [string]$OutputPath = ".\stage26a-source-audit.json"
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$targets = @(
  'prisma/schema.prisma',
  'SPEC.md',
  'prisma.config.ts',
  'src/lessons',
  'src/quizzes',
  'src/campaigns',
  'src/gamification',
  'src/ai',
  'prisma/seed'
)
$patterns = @(
  'contentHash','createHash','sha256','sha-256','md5','stableStringify',
  'canonical','JSON.stringify','LessonRevision','QuizRevision',
  'RevisionQuestion','RevisionAnswer','currentRevisionId',
  'quizRevisionId','advisory_xact_lock','pg_advisory',
  'ON CONFLICT','upsert','Serializable','isolationLevel'
)
$results = [System.Collections.Generic.List[object]]::new()
$missing = [System.Collections.Generic.List[string]]::new()
foreach ($relative in $targets) {
  $full = Join-Path $root $relative
  if (-not (Test-Path -LiteralPath $full)) { $missing.Add($relative); continue }
  $files = if (Test-Path -LiteralPath $full -PathType Leaf) { @(Get-Item -LiteralPath $full) } else {
    @(Get-ChildItem -LiteralPath $full -Recurse -File -ErrorAction Stop | Where-Object {
      $_.Extension -in @('.ts','.tsx','.js','.prisma','.sql','.md') -and
      $_.FullName -notmatch '[\\/](node_modules|generated|dist|coverage)[\\/]'
    })
  }
  foreach ($file in $files) {
    $lines = @(Get-Content -LiteralPath $file.FullName -Encoding UTF8)
    for ($i=0; $i -lt $lines.Count; $i++) {
      $matched = @($patterns | Where-Object { $lines[$i].IndexOf($_,[StringComparison]::OrdinalIgnoreCase) -ge 0 })
      if ($matched.Count) {
        $relPath = $file.FullName.Substring($root.Length).TrimStart('\','/')
        $results.Add([pscustomobject]@{
          file=$relPath; line=$i+1; terms=$matched
          excerpt=($lines[$i].Trim() -replace '(?i)(password|secret|token|api[_-]?key)\s*[:=]\s*["''][^"'']+["'']','$1=[REDACTED]')
        })
      }
    }
  }
}
$schema = Join-Path $root 'prisma/schema.prisma'
$schemaSha = if (Test-Path -LiteralPath $schema) { (Get-FileHash -LiteralPath $schema -Algorithm SHA256).Hash.ToLowerInvariant() } else { $null }
$report = [ordered]@{
 stage='26A'
 generatedAtUtc=(Get-Date).ToUniversalTime().ToString('o')
 root=$root
 mode='LOCAL_SOURCE_ONLY_NO_DB'
 schemaSha256=$schemaSha
 missingPaths=@($missing)
 findings=@($results)
 notes=@(
   'Matches are candidates, not proof of canonical hash implementation.',
   'Review referenced source code manually before production backfill.',
   'This script never reads .env or DATABASE_URL, never runs Prisma, Docker or SQL.'
 )
}
$dest = if ([IO.Path]::IsPathRooted($OutputPath)) { $OutputPath } else { Join-Path $root $OutputPath }
$report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $dest -Encoding UTF8
Write-Host "Stage 26A source audit completed: $dest"
Write-Host "Schema SHA256: $schemaSha"
Write-Host "Matching source lines: $($results.Count)"
Write-Host "Missing target paths: $($missing.Count)"
Write-Host 'NOTE: Report contains code excerpts. Review and redact secrets before sharing.'
