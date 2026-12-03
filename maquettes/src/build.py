# Équivalent Python de build.ps1 (pour Linux/Mac) : intègre les photos en base64 et le catalogue.
import re, base64, io, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
photos = os.path.join(here, '..', 'photos')
html = open(os.path.join(here, '03-prototype.src.html'), encoding='utf-8-sig').read()
cache = {}
for name in sorted(set(re.findall(r'\{\{([a-z0-9-]+)\}\}', html))):
    im = Image.open(os.path.join(photos, name + '.jpg')).convert('RGB')
    w = min(460, im.width); h = int(im.height * w / im.width)
    buf = io.BytesIO(); im.resize((w, h), Image.LANCZOS).save(buf, 'JPEG', quality=62)
    cache[name] = 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
for k, v in cache.items(): html = html.replace('{{%s}}' % k, v)
cat = open(os.path.join(here, 'catalogue.js'), encoding='utf-8-sig').read()
html = html.replace('<!--CATALOGUE-->', '<script>%s</script>' % cat)
out = os.path.join(here, '..', '03-prototype.html')
open(out, 'w', encoding='utf-8').write(html)
print('Maquette assemblée : %d photos, %d Ko' % (len(cache), os.path.getsize(out) // 1024))
