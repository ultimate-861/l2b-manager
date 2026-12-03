# Télécharge des photos de presse de L2B (nom|url image|page source par ligne) dans photos/l2b/presse. Usage privé uniquement.
param([string]$Liste)
$dir = Join-Path $PSScriptRoot '..\photos\l2b\presse'; New-Item -ItemType Directory -Force $dir | Out-Null
$csv = Join-Path $dir 'sources.csv'; if (-not (Test-Path $csv)) { 'fichier,image,page' | Set-Content $csv -Encoding utf8 }
$ua = @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36' }
$n = 0
foreach ($l in Get-Content $Liste -Encoding UTF8) {
  $nom, $img, $page = $l -split '\|', 3; if (-not $img) { continue }
  $ext = if ($img -match '\.png') { 'png' } elseif ($img -match '\.webp') { 'webp' } else { 'jpg' }
  $f = Join-Path $dir "$nom.$ext"; if (Test-Path $f) { continue }
  try { Invoke-WebRequest $img -Headers $ua -OutFile $f -UseBasicParsing -TimeoutSec 30
        if ((Get-Item $f).Length -lt 5000) { Remove-Item $f; "! trop petit : $nom"; continue }
        Add-Content $csv "$nom.$ext,$img,$page" -Encoding utf8; $n++ } catch { "! $nom : $($_.Exception.Message)" }
}
"Photos presse : $n"
