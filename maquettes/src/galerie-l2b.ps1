# Génère maquettes/galerie-l2b.html : photos réelles de L2B, vidéos (lecture intégrée) et vrais lieux. Usage privé.
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$sb = New-Object Text.StringBuilder
function Add([string]$s) { [void]$sb.Append($s) }
function Esc([string]$s) { [Net.WebUtility]::HtmlEncode($s) }
function Label([string]$n) { $n = $n -replace '-[\w-]{11}$', '' -replace '---', ' · ' -replace '-', ' '; (Get-Culture).TextInfo.ToTitleCase($n) }
Add @'
<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>L2B · Ressources réelles</title><style>
:root{--bg:#0b0b0d;--fg:#f2f2f2;--mut:#8a8a90;--card:#18181b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px -apple-system,Segoe UI,sans-serif;padding:16px}
h1{font-size:22px;margin:4px 0}p.s{color:var(--mut);margin:0 0 12px}
nav{position:sticky;top:0;background:var(--bg);padding:8px 0;display:flex;gap:6px;flex-wrap:wrap;z-index:3}
nav a{color:var(--fg);text-decoration:none;background:#222;border-radius:99px;padding:5px 11px;font-size:13px}
h2{font-size:18px;margin:26px 0 4px}h3{font-size:14px;color:var(--mut);margin:16px 0 6px;font-weight:600}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.g.v{grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}
figure{margin:0;background:var(--card);border-radius:10px;overflow:hidden;cursor:pointer}
figure img{width:100%;aspect-ratio:1/1;object-fit:cover;display:block;background:#222}
.v figure img{aspect-ratio:16/9}
figcaption{font-size:11.5px;padding:6px 8px;line-height:1.3;color:#ddd}
.v figure{position:relative}.v figure:after{content:"▶";position:absolute;left:8px;top:8px;background:rgba(0,0,0,.65);border-radius:99px;width:28px;height:28px;display:grid;place-items:center;font-size:12px}
#lb{position:fixed;inset:0;background:rgba(0,0,0,.92);display:none;place-items:center;z-index:9;padding:16px}
#lb.on{display:grid}#lb img{max-width:100%;max-height:85vh;border-radius:8px}#lb iframe{width:min(960px,100%);aspect-ratio:16/9;border:0;border-radius:8px}
#lb small{display:block;color:var(--mut);margin-top:8px;text-align:center;max-width:900px}
</style></head><body>
<h1>L2B · Ressources réelles</h1><p class="s">Usage privé. Touche une photo pour l'agrandir, une vidéo pour la lire.</p>
<nav><a href="#presse">Photos L2B</a><a href="#officiel">Vidéos officielles</a><a href="#medias">Interviews & médias</a><a href="#debuts">Débuts 2017-2019</a><a href="#lieux">Vrais lieux</a></nav>
'@
function Photos($dir, $rel) {
  Add '<div class="g">'
  foreach ($f in Get-ChildItem $dir -File | ? { $_.Extension -in '.jpg', '.png', '.webp' } | Sort-Object Name) {
    Add ("<figure data-img='{0}/{1}'><img loading='lazy' src='{0}/{1}' alt=''><figcaption>{2}</figcaption></figure>" -f $rel, $f.Name, (Esc (Label $f.BaseName)))
  }
  Add '</div>'
}
function Videos($dir, $rel) {
  Add '<div class="g v">'
  foreach ($f in Get-ChildItem $dir -File -Filter *.jpg | Sort-Object Name) {
    if ($f.BaseName -notmatch '([\w-]{11})$') { continue }
    Add ("<figure data-yt='{0}'><img loading='lazy' src='{1}/{2}' alt=''><figcaption>{3}</figcaption></figure>" -f $Matches[1], $rel, $f.Name, (Esc (Label $f.BaseName)))
  }
  Add '</div>'
}
Add '<h2 id="presse">Photos de L2B</h2><h3>Presse, salles, labels</h3>'; Photos "$root\photos\l2b\presse" 'photos/l2b/presse'
Add '<h3>Sur scène (Wikimedia Commons)</h3>'; Photos "$root\photos\reel\l2b" 'photos/reel/l2b'
Add '<h2 id="officiel">Vidéos officielles</h2>'; Videos "$root\photos\l2b\youtube" 'photos/l2b/youtube'
Add '<h2 id="medias">Interviews, médias, concerts filmés</h2>'; Videos "$root\photos\l2b\medias" 'photos/l2b/medias'
Add '<h2 id="debuts">Les débuts (2017-2019)</h2>'; Videos "$root\photos\l2b\debuts" 'photos/l2b/debuts'
$noms = [ordered]@{ champigny = 'Champigny · Bois-l''Abbé'; studios = 'Studios'; bercy = 'Bercy · Accor Arena'; zenith = 'Zénith de Paris'; olympia = 'Olympia'; cigale = 'La Cigale'; bataclan = 'Bataclan'; trianon = 'Le Trianon'; 'defense-arena' = 'Paris La Défense Arena'; 'stade-de-france' = 'Stade de France (concerts)'; festivals = 'Festivals' }
Add '<h2 id="lieux">Vrais lieux (photos Wikimedia Commons, crédits dans photos/reel/credits.csv)</h2>'
foreach ($k in $noms.Keys) { if (Test-Path "$root\photos\reel\$k") { Add "<h3>$(Esc $noms[$k])</h3>"; Photos "$root\photos\reel\$k" "photos/reel/$k" } }
Add @'
<div id="lb"><div id="lbc"></div></div>
<script>
const lb=document.getElementById('lb'),c=document.getElementById('lbc');
document.addEventListener('click',e=>{const f=e.target.closest('figure');if(f){const cap=f.querySelector('figcaption').textContent;
 c.innerHTML=f.dataset.yt?'<iframe allow="autoplay; encrypted-media; fullscreen" allowfullscreen src="https://www.youtube-nocookie.com/embed/'+f.dataset.yt+'?autoplay=1&rel=0"></iframe><small>'+cap+'</small>':'<img src="'+f.dataset.img+'"><small>'+cap+'</small>';lb.classList.add('on');return}
 if(e.target===lb||e.target===c){lb.classList.remove('on');c.innerHTML=''}});
</script></body></html>
'@
[IO.File]::WriteAllText("$root\galerie-l2b.html", $sb.ToString(), (New-Object Text.UTF8Encoding $false))
"ok : " + (Get-ChildItem "$root\photos\l2b", "$root\photos\reel" -Recurse -File | ? { $_.Extension -in '.jpg', '.png', '.webp' }).Count + " images"
