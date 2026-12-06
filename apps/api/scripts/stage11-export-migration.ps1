# Run from api/ directory, using the existing installed Prisma CLI.
# Generates a REVIEW-ONLY SQL file. No database connection/migration is executed.
$ErrorActionPreference = 'Stop'
$api = Split-Path -Parent $PSScriptRoot
Set-Location $api
$old = 'prisma/review/schema.before_campaign.prisma'
$new = 'prisma/schema.prisma'
$outDir = 'prisma/review'
$out = Join-Path $outDir 'stage11_schema_diff.review.sql'
if (!(Test-Path $old) -or !(Test-Path $new)) { throw 'Missing original or current schema.' }
if (!(Test-Path 'node_modules/.bin/prisma.cmd')) { throw 'Prisma CLI missing; use the previously installed Stage 9 workspace.' }
Write-Host 'Validating old schema...'
& pnpm exec prisma validate --schema $old
if ($LASTEXITCODE -ne 0) { throw 'Old schema validation failed.' }
Write-Host 'Validating new schema...'
& pnpm exec prisma validate --schema $new
if ($LASTEXITCODE -ne 0) { throw 'New schema validation failed.' }
Write-Host 'Checking Prisma migrate diff CLI options...'
$helpText = (& pnpm exec prisma migrate diff --help 2>&1 | Out-String)
if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect prisma migrate diff CLI.' }
if ($helpText -notmatch '--from-schema' -or $helpText -notmatch '--to-schema') {
  Write-Host $helpText
  throw 'This Prisma CLI does not advertise --from-schema and --to-schema. Stop; do not guess flags.'
}
Write-Host 'Exporting review-only SQL (no DB operations)...'
# Capture standard output as text, and write only after a successful exit.
$sql = (& pnpm exec prisma migrate diff --from-schema $old --to-schema $new --script 2>&1 | Out-String)
if ($LASTEXITCODE -ne 0) { Write-Host $sql; throw 'Prisma migrate diff failed. SQL not written.' }
$header = "-- REVIEW ONLY. Do not execute on a database.`n-- Generated from two schema files, not from the live database.`n-- Existing migrations, data, extensions, custom indexes and triggers need separate review.`n`n"
[System.IO.File]::WriteAllText((Join-Path $api $out), $header + $sql, [System.Text.UTF8Encoding]::new($false))
Write-Host "Created: $out"
Write-Host 'No migration or db push was run.'
