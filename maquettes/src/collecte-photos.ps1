# Télécharge les photos libres (Unsplash, licence gratuite) listées dans des fichiers "theme|recherche|id id id".
# Les listes d'id viennent des pages de recherche Unsplash consultées dans le navigateur.
# Usage : powershell -File maquettes\src\collecte-photos.ps1 liste1.txt liste2.txt
$base = Join-Path $PSScriptRoot '..\photos\banque'
$csv = Join-Path $base 'sources.csv'
New-Item -ItemType Directory -Force $base | Out-Null
if (-not (Test-Path $csv)) { 'theme,fichier,recherche,url' | Set-Content $csv -Encoding utf8 }
$vu = @{}; $total = 0
foreach ($liste in $args) {
  foreach ($ligne in Get-Content $liste) {
    $t, $q, $ids = $ligne -split '\|'
    if (-not $ids) { continue }
    $dir = Join-Path $base $t; New-Item -ItemType Directory -Force $dir | Out-Null
    $i = 0
    foreach ($id in ($ids -split ' ')) {
      if ($vu[$id]) { continue }; $vu[$id] = 1; $i++
      $nom = '{0}-{1:00}.jpg' -f $q, $i; $f = Join-Path $dir $nom
      if (Test-Path $f) { continue }
      try {
        Invoke-WebRequest "https://images.unsplash.com/$id`?w=900&q=72&fm=jpg" -OutFile $f -UseBasicParsing -TimeoutSec 30
        Add-Content $csv "$t,$nom,$q,https://images.unsplash.com/$id" -Encoding utf8; $total++
      } catch { "! $id : $($_.Exception.Message)" }
    }
  }
}
"Téléchargées : $total"
