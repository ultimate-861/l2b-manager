# Télécharge les photos réelles Wikimedia Commons retenues, classées par lieu, avec auteur et licence (crédits obligatoires).
param([string[]]$Csv, [int]$Max = 24)
$base = Join-Path $PSScriptRoot '..\photos\reel'
$ua = @{ 'User-Agent' = 'L2BFanGame/0.1 (private prototype)' }
$lieux = [ordered]@{
  'l2b'             = @{ in = 'L2B au Beauregard' }
  'bercy'           = @{ in = 'Concert SCH Palais|Concert Saez|Palais Omnisports Paris Bercy - Paris XII \(FR75\) - 2026-08-18|Intérieur Palais Omnisports|AccorHotels Arena|Palais Omnisports de Paris-Bercy 0|Beyoncé bercy|Daft Punk.*Bercy|Linkin Park - Paris Bercy|Boulevard des Airs' }
  'stade-de-france' = @{ in = 'Stade de France|Concert The Weeknd Paris'; out = 'Police-|McGuinness|Equipe ONE' }
  'defense-arena'   = @{ in = 'Concert Kaaris' }
  'zenith'          = @{ in = 'Zénith de Paris|Zénith Paris|Zénith 2016|Chemin vers Le Zenith' }
  'olympia'         = @{ in = 'Olympia'; out = 'Recueil|Affiche|AFF|1913|MONTAGNES|Bestanddeel|Cartaz|LIP|ASSASSIN|Rochereau|Gertrude|Fausto|Lluís|Paul Simon|Mccartney' }
  'cigale'          = @{ in = 'Cigale'; out = 'Lyon|Nantes|fourmi|Quadrille|Recueil|affiche|AFF|poster|Eugénie|autochrome|btv|Concert de la Cigale\.|Madrilène' }
  'bataclan'        = @{ in = 'Bataclan'; out = 'Belval|1865|Billet|Café-concert|Catherine' }
  'trianon'         = @{ in = 'Le Trianon Paris|Trianon, 80|Salle du Trianon|Salle de bal du trianon|Le Trianon en 2017|Le trianon facade|Paris 18e Le Trianon|Dark\) Trianon' }
  'studios'         = @{ in = 'Au studio Ferber|Cmc studio Paris|Desk at Studio 250|Iconica|3rd Nada|Mixdown at Studio 51|Muscle Shoals|Shirt Party recording|Drum set in a music studio|Microphone poised|Bell x-1' }
  'champigny'       = @{ in = 'Bois Abbé|fort-bois-l-abbe|Champigny-sur-Marne \(FR94\)|Hôtel ville Champigny|Champigny Marne 500|Champigny-sur-Marne - Mall|Second-hand market in Champigny'; out = 'Plaque Rue (?!Bois)|Michelin|Oies|Porte Accès' }
  'festivals'       = @{ in = 'Solidays|Dour festival 2012|Berwyn - Dour|Ascendant Vierge Dour|Les Ardentes 20|Le Poto Rico|Baloji - Les Ardentes 2016\.jpg|Alonzo' }
}
$rows = foreach ($c in ($Csv -split ',')) { Import-Csv $c.Trim() }
$rows = $rows | Sort-Object titre -Unique | ? { $_.thumb }
$credits = Join-Path $base 'credits.csv'
New-Item -ItemType Directory -Force $base | Out-Null
$out = @(); if (Test-Path $credits) { $out = @(Import-Csv $credits) }
foreach ($k in $lieux.Keys) {
  $r = $lieux[$k]; $sel = $rows | ? { $_.titre -match $r.in -and (-not $r.out -or $_.titre -notmatch $r.out) } | Select-Object -First $Max
  $dir = Join-Path $base $k; New-Item -ItemType Directory -Force $dir | Out-Null
  $i = 0
  foreach ($x in $sel) {
    $i++; $nom = '{0}-{1:00}.jpg' -f $k, $i; $f = Join-Path $dir $nom
    if (-not (Test-Path $f)) {
      Start-Sleep -Seconds 4
      try { Invoke-WebRequest $x.thumb -Headers $ua -OutFile $f -UseBasicParsing -TimeoutSec 40 } catch { "! $($x.titre) : $($_.Exception.Message)"; continue }
    }
    $out += [pscustomobject]@{ lieu = $k; fichier = $nom; titre = ($x.titre -replace '^File:', ''); auteur = $x.auteur; licence = $x.licence; date = $x.date; page = $x.page }
  }
  "{0} : {1}" -f $k, $i
}
$out | Sort-Object lieu, fichier -Unique | Export-Csv $credits -NoTypeInformation -Encoding utf8

