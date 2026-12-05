# Read-only schema validation. Run from the API directory with workspace dependencies installed.
$ErrorActionPreference = 'Stop'
$apiRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $apiRoot
try {
  if (-not (Test-Path 'node_modules/.bin/prisma.cmd')) {
    throw 'Prisma CLI not found in api/node_modules. Install monorepo dependencies with pnpm first; do not run migrations.'
  }
  & './node_modules/.bin/prisma.cmd' validate --schema 'prisma/schema.campaign.proposal.prisma'
  if ($LASTEXITCODE -ne 0) { throw "Prisma validate failed (exit $LASTEXITCODE)" }
  Write-Host 'Prisma proposal validated. No migrations were run.'
} finally { Pop-Location }
