# Équivalent Python de build.ps1 : assemble les pages en un seul fichier (photos en base64, données, moteur).
# Usage : python3 build.py            -> construit 03-prototype et 04-jeu
import re, base64, io, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
photos = os.path.join(here, '..', 'photos')
lire = lambda f: open(os.path.join(here, f), encoding='utf-8-sig').read()
cache = {}
def photo(name):
    if name not in cache:
        im = Image.open(os.path.join(photos, name + '.jpg')).convert('RGB')
        w = min(1170, im.width); h = int(im.height * w / im.width)
        buf = io.BytesIO(); im.resize((w, h), Image.LANCZOS).save(buf, 'JPEG', quality=82, optimize=True, progressive=True)
        cache[name] = 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
    return cache[name]
def construire(src, out):
    html = lire(src)
    if '/*INTERFACE*/' in html: html = html.replace('/*INTERFACE*/', lire('interface.js'))
    if '/*MONDE*/' in html: html = html.replace('/*MONDE*/', lire('monde.js'))
    if '/*MOMENTS*/' in html: html = html.replace('/*MOMENTS*/', lire('moments.js'))
    noms = sorted(set(re.findall(r'\{\{([a-z0-9/-]+)\}\}', html)))
    for n in noms: html = html.replace('{{%s}}' % n, photo(n))
    for marque, f in (('<!--CATALOGUE-->', 'catalogue.js'), ('<!--DONNEES-->', 'donnees.js'), ('<!--MOTEUR-->', 'moteur.js')):
        if marque in html: html = html.replace(marque, '<script>%s</script>' % lire(f).replace('</script', '<\\/script'))
    p = os.path.join(here, '..', out)
    open(p, 'w', encoding='utf-8').write(html)
    print('%s : %d photos, %d Ko' % (out, len(noms), os.path.getsize(p) // 1024))
construire('03-prototype.src.html', '03-prototype.html')
construire('04-jeu.src.html', '04-jeu.html')
