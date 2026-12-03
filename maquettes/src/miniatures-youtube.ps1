# Télécharge la miniature HD de chaque vidéo listée (id titre par ligne) dans photos/l2b/youtube. Usage privé uniquement.
param([string]$Liste, [string]$Dossier = 'youtube')
$dir = Join-Path $PSScriptRoot "..\photos\l2b\$Dossier"; New-Item -ItemType Directory -Force $dir | Out-Null
$n = 0
foreach ($l in Get-Content $Liste -Encoding UTF8) {
  if ($l -notmatch '^([\w-]{11})\s+(.+)$') { continue }
  $id = $Matches[1]; $titre = $Matches[2]
  $slug = ($titre -replace '[^\w\s-]', '' -replace '\s+', '-').ToLower(); if ($slug.Length -gt 60) { $slug = $slug.Substring(0, 60) }
  $f = Join-Path $dir "$slug-$id.jpg"; if (Test-Path $f) { continue }
  foreach ($q in 'maxresdefault', 'sddefault', 'hqdefault') {
    try { Invoke-WebRequest "https://i.ytimg.com/vi/$id/$q.jpg" -OutFile $f -UseBasicParsing -TimeoutSec 20; if ((Get-Item $f).Length -gt 3000) { $n++; break } } catch {}
  }
}
"Miniatures : $n"
