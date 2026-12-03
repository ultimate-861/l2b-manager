# Assemble la maquette : remplace {{nom-photo}} par l'image (rÃ©duite) intÃ©grÃ©e en base64.
# NÃ©cessaire car la prÃ©visualisation locale n'affiche pas les fichiers images sÃ©parÃ©s.
param([string]$Src = "$PSScriptRoot\03-prototype.src.html", [string]$Out = "$PSScriptRoot\..\03-prototype.html")
Add-Type -AssemblyName System.Drawing
$photos = Join-Path $PSScriptRoot '..\photos'
$html = [IO.File]::ReadAllText($Src, [Text.Encoding]::UTF8)
$codec = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$ep = New-Object Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), 62L
$cache = @{}
foreach ($m in [regex]::Matches($html, '\{\{([a-z0-9-]+)\}\}')) {
  $name = $m.Groups[1].Value
  if ($cache.ContainsKey($name)) { continue }
  $img = [Drawing.Image]::FromFile((Resolve-Path (Join-Path $photos "$name.jpg")))
  $w = [Math]::Min(460, $img.Width); $h = [int]($img.Height * $w / $img.Width)
  $bmp = New-Object Drawing.Bitmap $w, $h
  $g = [Drawing.Graphics]::FromImage($bmp); $g.InterpolationMode = 'HighQualityBicubic'; $g.DrawImage($img, 0, 0, $w, $h)
  $ms = New-Object IO.MemoryStream; $bmp.Save($ms, $codec, $ep)
  $cache[$name] = 'data:image/jpeg;base64,' + [Convert]::ToBase64String($ms.ToArray())
  $g.Dispose(); $bmp.Dispose(); $img.Dispose(); $ms.Dispose()
}
foreach ($k in $cache.Keys) { $html = $html.Replace("{{$k}}", $cache[$k]) }
# Catalogue des vrais sons/clips (généré par catalogue.ps1)
$cat = [IO.File]::ReadAllText("$PSScriptRoot\catalogue.js", [Text.Encoding]::UTF8)
$html = $html.Replace('<!--CATALOGUE-->', "<script>$cat</script>")
[IO.File]::WriteAllText((Resolve-Path (Split-Path $Out)).Path + '\' + (Split-Path $Out -Leaf), $html, (New-Object Text.UTF8Encoding $false))
"Maquette assemblÃ©e : {0} photos, {1} Ko" -f $cache.Count, [int]((Get-Item $Out).Length / 1KB)

