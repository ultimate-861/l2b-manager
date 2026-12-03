# Cherche des photos réelles sous licence libre sur Wikimedia Commons et liste titre, licence, auteur, miniature.
# Usage : powershell -File commons-cherche.ps1 -Out liste.csv "requête 1" "requête 2" ...
param([string]$Out, [int]$Par = 30, [Parameter(ValueFromRemainingArguments)] [string[]]$Q)
$ua = @{ 'User-Agent' = 'L2BFanGame/0.1 (private prototype)' }
$res = @()
foreach ($q in $Q) {
  Start-Sleep -Seconds 5   # Commons limite le nombre de requêtes
  $u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=' + $Par +
       '&gsrsearch=' + [Uri]::EscapeDataString("$q filetype:bitmap") + '&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=900'
  try { $j = Invoke-RestMethod $u -Headers $ua -TimeoutSec 30 } catch { "! $q : $($_.Exception.Message)"; continue }
  if (-not $j.query) { "$q : 0"; continue }
  $n = 0
  foreach ($p in $j.query.pages.PSObject.Properties.Value) {
    $ii = $p.imageinfo[0]; $m = $ii.extmetadata
    $res += [pscustomobject]@{ requete = $q; titre = $p.title; licence = $m.LicenseShortName.value
      auteur = ($m.Artist.value -replace '<[^>]+>', '').Trim(); date = $m.DateTimeOriginal.value -replace '<[^>]+>', ''
      thumb = $ii.thumburl; page = $ii.descriptionurl; w = $ii.width; h = $ii.height }
    $n++
  }
  "$q : $n"
}
$res | Export-Csv $Out -NoTypeInformation -Encoding utf8
