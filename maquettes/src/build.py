# Équivalent Python de build.ps1 : assemble les pages en un seul fichier (photos en base64, données, moteur).
# Usage : python3 build.py            -> construit 03-prototype et 04-jeu
import re, base64, io, os, json, hashlib
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
photos = os.path.join(here, '..', 'photos')
lire = lambda f: open(os.path.join(here, f), encoding='utf-8-sig').read()
cache = {}
def photo(name):
    if name not in cache:
        hd = os.path.join(photos, 'hd', name + '.jpg')  # version agrandie par IA (EDSR x2) si elle existe
        im = Image.open(hd if os.path.exists(hd) else os.path.join(photos, name + '.jpg')).convert('RGB')
        s = min(1, 1600 / max(im.size)); w, h = round(im.width * s), round(im.height * s)
        buf = io.BytesIO(); im.resize((w, h), Image.LANCZOS).save(buf, 'JPEG', quality=80, optimize=True, progressive=True)
        cache[name] = 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
    return cache[name]
def pochettes():
    ids = sorted(set(re.findall(r'"id":"([A-Za-z0-9_-]{11})"', lire('donnees.js'))))
    base = os.path.join(photos, 'l2b'); fichiers = [os.path.join(d, f) for d in os.listdir(base) for f in os.listdir(os.path.join(base, d))]
    m = {}
    for i in ids:
        f = next((x for x in fichiers if x[:-4].endswith(i)), None)
        if not f: continue
        im = Image.open(os.path.join(base, f)).convert('RGB')
        bb = im.convert('L').point(lambda v: 255 if v > 22 else 0).getbbox()  # bandes noires en haut et en bas
        if bb and bb[3] - bb[1] > im.height * .5: im = im.crop((0, bb[1], im.width, bb[3]))
        r = im.width / im.height  # recadrage centré en 16:9
        if r > 16 / 9: w = int(im.height * 16 / 9); x = (im.width - w) // 2; im = im.crop((x, 0, x + w, im.height))
        else: h = int(im.width * 9 / 16); y = (im.height - h) // 2; im = im.crop((0, y, im.width, y + h))
        im = im.resize((480, 270), Image.LANCZOS); buf = io.BytesIO(); im.save(buf, 'JPEG', quality=74, optimize=True, progressive=True)
        m[i] = 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
    print('pochettes : %d / %d' % (len(m), len(ids)))
    hd_dir = os.path.join(here, '..', '..', 'en-ligne', 'pochettes')  # pochettes 1280x720 servies à côté du jeu en ligne
    hd = sorted(f[:-4] for f in os.listdir(hd_dir)) if os.path.isdir(hd_dir) else []
    return 'const POCHETTES=' + json.dumps(m, separators=(',', ':')) + ';const POCH_HD=new Set(' + json.dumps(hd) + ');'
def construire(src, out):
    html = lire(src)
    if '/*POCHETTES*/' in html: html = html.replace('/*POCHETTES*/', pochettes())
    if '/*INTERFACE*/' in html: html = html.replace('/*INTERFACE*/', lire('interface.js'))
    if '/*MONDE*/' in html: html = html.replace('/*MONDE*/', lire('monde.js'))
    if '/*MOMENTS*/' in html: html = html.replace('/*MOMENTS*/', lire('moments.js'))
    if '/*ENLIGNE*/' in html: html = html.replace('/*ENLIGNE*/', lire('enligne.js').replace("/*VERSION*/''", repr(VERSION)))
    noms = sorted(set(re.findall(r'\{\{([a-z0-9/-]+)\}\}', html)))
    for n in noms: html = html.replace('{{%s}}' % n, photo(n))
    for marque, f in (('<!--CATALOGUE-->', 'catalogue.js'), ('<!--DONNEES-->', 'donnees.js'), ('<!--MOTEUR-->', 'moteur.js')):
        if marque in html: html = html.replace(marque, '<script>%s</script>' % lire(f).replace('</script', '<\\/script'))
    if '/*PROTEGE-DEBUT*/' in html:  # version de test (non publiée) : variables accessibles pour les tests automatiques
        open(os.path.join(here, '..', out.replace('.html', '.test.html')), 'w', encoding='utf-8').write(html.replace('/*PROTEGE-DEBUT*/', '').replace('/*PROTEGE-FIN*/', ''))
        html = html.replace('/*PROTEGE-DEBUT*/', '(()=>{').replace('/*PROTEGE-FIN*/', '})();')  # anti-triche : rien n'est accessible depuis la console
    p = os.path.join(here, '..', out)
    open(p, 'w', encoding='utf-8').write(html)
    print('%s : %d photos, %d Ko' % (out, len(noms), os.path.getsize(p) // 1024))
# Version du moteur : le serveur anti-triche rejoue les parties avec exactement le même moteur et les mêmes données
VERSION = hashlib.sha1((lire('moteur.js') + lire('donnees.js')).encode('utf-8')).hexdigest()[:12]
srv = os.path.join(here, '..', '..', 'serveur', 'moteur-serveur.js')
open(srv, 'w', encoding='utf-8').write('// Généré par maquettes/src/build.py (copie du moteur et des données du jeu) : ne pas modifier à la main.\n'
    'export const VERSION = %r;\n' % VERSION +
    'export function creerMoteur() { const root = {}; (function (window, globalThis, module) {\n' + lire('donnees.js') + '\n;\n' + lire('moteur.js') +
    '\n})(root, root, undefined); return root.Moteur; }\n')
print('moteur serveur : version', VERSION)
construire('03-prototype.src.html', '03-prototype.html')
construire('04-jeu.src.html', '04-jeu.html')
# Page admin publiée avec le jeu (financialife.tech/admin) : même page que celle du serveur, elle appelle son API
_w = open(os.path.join(here, '..', '..', 'serveur', 'worker.js'), encoding='utf-8').read()
_a = _w.index('const ADMIN_HTML = `') + len('const ADMIN_HTML = `'); _b = _w.rindex('`;')
_adm = os.path.join(here, '..', '..', 'en-ligne', 'admin'); os.makedirs(_adm, exist_ok=True)
open(os.path.join(_adm, 'index.html'), 'w', encoding='utf-8').write(_w[_a:_b].replace('\\\\', '\\'))
print('admin : en-ligne/admin/index.html')
