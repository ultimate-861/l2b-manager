# Génère maquettes/galerie.html : la banque d'images classée par thème (à ouvrir via le serveur local).
$b = Join-Path $PSScriptRoot '..\photos\banque'
$noms = [ordered]@{ studio='Studio'; scene='Scène & concerts'; cites='Cités'; ville='Paris & Île-de-France'; ecole='École (2016)'; vie='Vie du groupe'; voyage='Voyages & vacances'; business='Business & argent'; media='Médias' }
$rows = Import-Csv "$b\sources.csv"
$sb = New-Object Text.StringBuilder
[void]$sb.Append(@'
<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Banque d'images</title><style>
:root{--bg:#0b0b0d;--fg:#f2f2f2;--mut:#8a8a90}
body{margin:0;background:var(--bg);color:var(--fg);font:15px -apple-system,Segoe UI,sans-serif;padding:16px}
h1{font-size:22px;margin:4px 0 2px} p{color:var(--mut);margin:0 0 14px}
nav{position:sticky;top:0;background:var(--bg);padding:8px 0;display:flex;gap:6px;flex-wrap:wrap;z-index:2}
nav a{color:var(--fg);text-decoration:none;background:#222;border-radius:99px;padding:5px 11px;font-size:13px}
h2{font-size:17px;margin:22px 0 8px} h2 small{color:var(--mut);font-weight:400}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px}
.g figure{margin:0;position:relative} .g img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:8px;display:block;background:#1a1a1a}
.g figcaption{position:absolute;left:5px;bottom:5px;font-size:10.5px;background:rgba(0,0,0,.6);padding:1px 5px;border-radius:5px}
</style></head><body>
<h1>Banque d'images · L2B Manager</h1><p>Photos libres Unsplash, triées par thème. La liste des sources est dans photos/banque/sources.csv.</p><nav>
'@)
foreach ($k in $noms.Keys) { $n = @($rows | ? theme -eq $k).Count; if ($n) { [void]$sb.Append("<a href='#$k'>$($noms[$k]) · $n</a>") } }
[void]$sb.Append('</nav>')
foreach ($k in $noms.Keys) {
  $r = @($rows | ? theme -eq $k | Sort-Object fichier); if (-not $r.Count) { continue }
  [void]$sb.Append("<h2 id='$k'>$($noms[$k]) <small>$($r.Count) photos</small></h2><div class='g'>")
  foreach ($x in $r) { [void]$sb.Append("<figure><img loading='lazy' src='photos/banque/$k/$($x.fichier)' alt='$($x.recherche)'><figcaption>$($x.fichier -replace '\.jpg$','')</figcaption></figure>") }
  [void]$sb.Append('</div>')
}
[void]$sb.Append('</body></html>')
[IO.File]::WriteAllText((Join-Path $PSScriptRoot '..\galerie.html'), $sb.ToString(), (New-Object Text.UTF8Encoding $false))
"galerie : $($rows.Count) photos"
