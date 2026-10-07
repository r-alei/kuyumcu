"""Üretilmiş kaynakları korur; arayüz için küçük, alfa kanallı WebP türevleri hazırlar.

Görsel üretmez. Pillow gerekir; proje köküne göre manifest.json kullanılır.
"""
import hashlib
import json
from pathlib import Path
import shutil

from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[2]
folder = root / 'output/gorsel-uretim'
manifest = json.loads((folder / 'manifest.json').read_text(encoding='utf-8'))
rows = []
for asset in manifest['assets']:
    source = Path(asset['source'])
    original = root / asset['original']
    web = root / asset['web']
    original.parent.mkdir(parents=True, exist_ok=True)
    web.parent.mkdir(parents=True, exist_ok=True)
    if not original.exists():
        shutil.copy2(source, original)
    elif source.exists() and hashlib.sha256(original.read_bytes()).digest() != hashlib.sha256(source.read_bytes()).digest():
        raise ValueError(f'Farklı kaynak var: {original}')
    with Image.open(original) as raw:
        img = raw.convert('RGBA')
        if img.getchannel('A').getextrema() != (0, 255):
            raise ValueError(f'Şeffaf alfa kanalı bekleniyor: {original}')
        edge = 128 if asset['id'].startswith('kategori-') else 800 if asset['id'] == 'sayfa-giris' else 384
        img.thumbnail((edge, edge), Image.Resampling.LANCZOS)
        img.save(web, 'WEBP', quality=88, method=6)
    with Image.open(web) as check:
        if check.size != img.size or check.convert('RGBA').getchannel('A').getextrema()[0] != 0:
            raise ValueError(f'Türev ölçü/alfa hatası: {web}')
    rows.append({'id': asset['id'], 'width': img.width, 'height': img.height, 'bytes': web.stat().st_size})

# Yalnız inceleme panosu: arayüzde kullanılmaz, kaynak görseller değiştirilmez.
cell_w, cell_h, columns = 230, 236, 5
board = Image.new('RGB', (cell_w * columns, cell_h * ((len(rows) + columns - 1) // columns)), '#f5f6f8')
draw = ImageDraw.Draw(board)
try:
    font = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 14)
except OSError:
    font = ImageFont.load_default()
for i, asset in enumerate(manifest['assets']):
    x, y = (i % columns) * cell_w, (i // columns) * cell_h
    with Image.open(root / asset['web']) as raw:
        thumb = raw.convert('RGBA')
        thumb.thumbnail((190, 190), Image.Resampling.LANCZOS)
        board.paste(thumb, (x + (cell_w - thumb.width) // 2, y + 10 + (190 - thumb.height) // 2), thumb)
    draw.text((x + 12, y + 207), asset['id'], fill='#30343b', font=font)
board.save(folder / 'gorsel-panosi.jpg', quality=94)
(folder / 'dosya-olculeri.json').write_text(json.dumps(rows, indent=2), encoding='utf-8')
print(json.dumps({'count': len(rows), 'web_bytes': sum(r['bytes'] for r in rows), 'max_web_bytes': max(r['bytes'] for r in rows), 'board': str(folder / 'gorsel-panosi.jpg')}))
