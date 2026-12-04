$ErrorActionPreference = 'Stop'
$p = Join-Path (Get-Location) 'apps/web/components/home/HistoricalAtlas.tsx'
$s = [IO.File]::ReadAllText($p)
$anchor = '</article><footer>'
if ($s.Contains('<AtlasRelationships')) { Write-Host 'Already applied'; exit 0 }
if (!$s.Contains($anchor) -or !$s.Contains("import './historical-atlas.css';")) { throw 'Atlas source differs; no changes made.' }
$s = $s.Replace("import './historical-atlas.css';", "import './historical-atlas.css';`nimport { AtlasRelationships } from './AtlasRelationships';")
$s = $s.Replace($anchor, '{selected.people && <AtlasRelationships key={selected.name+selected.start} people={selected.people} person={person} portraits={portraits} onSelect={p=>choose(selected,p)}/>}</article><footer>')
[IO.File]::WriteAllText($p,$s,[Text.UTF8Encoding]::new($false))
Write-Host 'G4B2 integration applied; existing layout settings preserved.'
