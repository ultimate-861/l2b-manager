# Construit le catalogue des vrais sons et clips de L2B (chaîne officielle) pour le jeu.
# Entrée : src/recu/yt-metadata.txt (id|date|vues|durée s|titre|sous-titres|crédits)
# Sorties : maquettes/catalogue-l2b.csv (lisible) et src/catalogue.js (données du jeu)
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$thumbs = @{}
foreach ($d in 'youtube', 'debuts', 'medias') {
  foreach ($f in Get-ChildItem "$root\photos\l2b\$d" -File -Filter *.jpg -ErrorAction SilentlyContinue) {
    if ($f.BaseName -match '([\w-]{11})$') { $thumbs[$Matches[1]] = "photos/l2b/$d/$($f.Name)" }
  }
}
function Credit([string]$c, [string]$re) { if ($c -match $re) { $Matches[1].Trim(' ', '/') } else { '' } }
$rows = foreach ($l in [IO.File]::ReadAllLines("$PSScriptRoot\recu\yt-metadata.txt", [Text.Encoding]::UTF8)) {
  $p = $l -split '\|'; if ($p.Count -lt 5) { continue }
  $id, $date, $vues, $duree, $titre = $p[0..4]; $cred = ($p[6..($p.Count - 1)] -join '|')
  $type = switch -Regex ($titre) {
    'VLOG|coulisses|MAKING OF|Bangkok' { 'coulisses'; break }
    'concert|LIVE \|' { 'concert'; break }
    'Arena le|Plénitude|^Short' { 'annonce'; break }
    'EN LIVE' { 'tournage'; break }
    'Visualizer|Tracklist|présentent' { 'visualizer'; break }
    'Freestyle' { 'freestyle'; break }
    default { 'clip' }
  }
  $artiste = if ($titre -match '^(KLN|IDS|D2)\b') { $Matches[1] } else { 'L2B' }
  $son = $titre -replace '^(L2B GANG|L2B Gang|L2B|KLN|IDS|D2)( \((L2B|L2B Gang)\))? - ', '' -replace ' \((Clip Officiel|Official Visualizer|Visualizer|Clip Offi.*|Gucci Gang Remix)\)', '' -replace ' \(Vidéo Tracklist Officielle\)', ''
  $feat = if ($son -match ' feat\. (.+)$') { $Matches[1] } else { '' }
  $son = $son -replace ' feat\. .+$', ''
  [pscustomobject]@{
    id = $id; date = $date; annee = [int]$date.Substring(0, 4); type = $type; artiste = $artiste; son = $son.Trim(); feat = $feat
    vues = [long]$vues; duree = [int]$duree
    prod = Credit $cred '(?:Prod (?:by|By\.)|Produit par(?! :)|Titre réalisé par|Beatmaker :)\s*([^/]+)'
    realisation = Credit $cred '(?<!Titre )(?:Clip réalisé par|Clip Réalisé par|Réalisé par|Realisé par|Réalisation|Réalisateur|Visual by|Vidéo réalisée par)\s*:?\s*([^/]+)'
    mix = Credit $cred 'Mixé par\s*([^/]+)'; master = Credit $cred 'Masterisé par\s*([^/]+)'
    label = if ($cred -match 'O-VNEE|O-vnee') { 'O-Vnee Music x 172 Records' } elseif ($cred -match '172') { '172 Records' } elseif ($cred -match 'Kyoh') { 'Kyoh Productions' } else { '' }
    miniature = $thumbs[$id]
  }
}
$rows = $rows | Sort-Object date
$rows | Export-Csv "$root\catalogue-l2b.csv" -NoTypeInformation -Encoding utf8 -Delimiter ';'
$js = 'window.L2B_CATALOGUE=' + ($rows | ConvertTo-Json -Compress -Depth 3) + ';'
[IO.File]::WriteAllText("$PSScriptRoot\catalogue.js", $js, (New-Object Text.UTF8Encoding $false))
"{0} vidéos · {1} sans miniature" -f $rows.Count, @($rows | ? { -not $_.miniature }).Count
$rows | Group-Object type | % { "  {0} : {1}" -f $_.Name, $_.Count }
