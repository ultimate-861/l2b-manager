# Petit serveur local pour prévisualiser les maquettes : http://localhost:8765/
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$l = New-Object Net.HttpListener; $l.Prefixes.Add('http://localhost:8765/'); $l.Start()
Write-Output "Serveur prêt sur http://localhost:8765/"
while ($l.IsListening) {
  $c = $l.GetContext(); $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath.TrimStart('/'))
  $c.Response.AddHeader('Access-Control-Allow-Origin', '*'); $c.Response.AddHeader('Access-Control-Allow-Private-Network', 'true')
  if ($c.Request.HttpMethod -eq 'OPTIONS') { $c.Response.AddHeader('Access-Control-Allow-Headers', '*'); $c.Response.Close(); continue }
  if ($c.Request.HttpMethod -eq 'POST' -and $p -match '^recu/([\w-]+)$') {
    # Reçoit une liste extraite d'une page (ids de vidéos, liens d'images) et l'enregistre dans src/recu/
    $d = Join-Path $PSScriptRoot 'recu'; New-Item -ItemType Directory -Force $d | Out-Null
    $txt = (New-Object IO.StreamReader($c.Request.InputStream, [Text.Encoding]::UTF8)).ReadToEnd()
    [IO.File]::WriteAllText((Join-Path $d "$($Matches[1]).txt"), $txt, (New-Object Text.UTF8Encoding $false))
    $c.Response.Close(); continue
  }
  if (-not $p) { $p = '03-prototype.html' }
  $f = Join-Path $root $p
  if ((Test-Path $f -PathType Leaf) -and ((Resolve-Path $f).Path.StartsWith($root))) {
    $b = [IO.File]::ReadAllBytes($f)
    $c.Response.ContentType = @{'.html'='text/html; charset=utf-8';'.jpg'='image/jpeg';'.png'='image/png';'.webp'='image/webp';'.js'='text/javascript';'.css'='text/css'}[[IO.Path]::GetExtension($f)]
    $c.Response.OutputStream.Write($b, 0, $b.Length)
  } else { $c.Response.StatusCode = 404 }
  $c.Response.Close()
}
