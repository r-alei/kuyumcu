"""Uygulama görsellerini üretir ve kullanım türevlerini hazırlar.

Kullanım (proje kökünden):
  python uygulama/scripts/gorsel-uret.py            # eksik kaynakları üretir, tümünü keser
  python uygulama/scripts/gorsel-uret.py ozet-banka # yalnız seçilenleri yeniden üretir

Üretim BytePlus ModelArk Seedream görsel modeliyle yapılır (ARK_API_KEY ortam değişkeni).
Mevcut sayfa görselleri stil referansı olarak gönderilir; böylece yeni görseller aynı gümüş/altın
3B ürün çizimi dilinde kalır. Kaynak JPEG'ler output/gorsel-uretim/kaynaklar/ altında Git dışında
tutulur; uygulamaya yalnız kesilmiş, şeffaf WebP türevleri girer.
"""
import base64, http.client, io, json, os, sys, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

KOK = Path(__file__).resolve().parents[2]
GORSELLER = KOK / 'uygulama/src/web/assets/gorseller'
KAYNAK = KOK / 'output/gorsel-uretim/kaynaklar'
MANIFEST = Path(__file__).with_name('gorsel-istemleri.json')
UC = 'https://ark.ap-southeast.bytepluses.com/api/v3/images/generations'


def referans_veri(ad: str) -> str:
    im = Image.open(GORSELLER / f'{ad}.webp').convert('RGBA')
    zemin = Image.new('RGBA', im.size, (255, 255, 255, 255))
    zemin.alpha_composite(im)
    tampon = io.BytesIO()
    zemin.convert('RGB').resize((768, 768), Image.LANCZOS).save(tampon, 'PNG')
    return 'data:image/png;base64,' + base64.b64encode(tampon.getvalue()).decode()


def uret(model: str, istem: str, referanslar: list[str]) -> bytes:
    anahtar = os.environ.get('ARK_API_KEY')
    if not anahtar:
        sys.exit('ARK_API_KEY tanımlı değil.')
    govde = json.dumps({'model': model, 'prompt': istem, 'size': '2048x2048', 'response_format': 'b64_json',
                        'watermark': False, 'sequential_image_generation': 'disabled', 'image': referanslar}).encode()
    istek = urllib.request.Request(UC, govde, {'Content-Type': 'application/json', 'Authorization': f'Bearer {anahtar}'})
    for deneme in range(3):
        try:
            with urllib.request.urlopen(istek, timeout=180) as yanit:
                veri = json.load(yanit)
            break
        except (OSError, http.client.HTTPException) as hata:
            if deneme == 2:
                raise
            print('  ağ hatası, yeniden deneniyor:', hata, flush=True)
    if 'data' not in veri:
        raise RuntimeError(json.dumps(veri)[:400])
    return base64.b64decode(veri['data'][0]['b64_json'])


def kes(kaynak: Path, hedef: Path, boyut: int) -> None:
    """Kenara bağlı beyaz zemini şeffaf yapar; hafif temas gölgesini yarı saydam gri olarak korur."""
    im = Image.open(kaynak).convert('RGB')
    g, h = im.size
    piks = im.load()
    maske = Image.new('L', im.size, 0)
    mp = maske.load()
    for y in range(h):
        for x in range(g):
            r, gg, b = piks[x, y]
            if min(r, gg, b) >= 226 and max(r, gg, b) - min(r, gg, b) <= 16:
                mp[x, y] = 255
    for tohum in [(0, 0), (g - 1, 0), (0, h - 1), (g - 1, h - 1), (g // 2, 0), (g // 2, h - 1), (0, h // 2), (g - 1, h // 2)]:
        if mp[tohum] == 255:
            ImageDraw.floodfill(maske, tohum, 128)
    alfa = Image.new('L', im.size, 255)
    ap = alfa.load()
    cikti = im.copy().convert('RGBA')
    cp = cikti.load()
    for y in range(h):
        for x in range(g):
            if mp[x, y] == 128:
                r, gg, b = piks[x, y]
                koyuluk = 255 - (r + gg + b) / 3
                a = max(0, min(150, int((koyuluk - 3) * 4.2)))
                ap[x, y] = a
                cp[x, y] = (70, 68, 64, a)
    alfa = alfa.filter(ImageFilter.GaussianBlur(0.8))
    cikti.putalpha(alfa)
    kutu = alfa.point(lambda v: 255 if v > 10 else 0).getbbox()
    if not kutu:
        raise RuntimeError(f'{kaynak.name}: nesne bulunamadı')
    x0, y0, x1, y1 = kutu
    kenar = max(x1 - x0, y1 - y0)
    pay = int(kenar * 0.06)
    kare = kenar + 2 * pay
    tuval = Image.new('RGBA', (kare, kare), (0, 0, 0, 0))
    tuval.alpha_composite(cikti.crop(kutu), ((kare - (x1 - x0)) // 2, (kare - (y1 - y0)) // 2))
    tuval.resize((boyut, boyut), Image.LANCZOS).save(hedef, 'WEBP', quality=90, method=6)


def main() -> None:
    m = json.loads(MANIFEST.read_text(encoding='utf-8'))
    secili = set(sys.argv[1:])
    KAYNAK.mkdir(parents=True, exist_ok=True)
    referanslar = [referans_veri(r) for r in m['referanslar']]
    for g in m['gorseller']:
        kaynak = KAYNAK / f"{g['ad']}.jpg"
        if g['ad'] in secili or not kaynak.exists():
            print('üretiliyor', g['ad'], flush=True)
            kaynak.write_bytes(uret(m['model'], f"{g['istem']} {m['stil']}", referanslar))
        if secili and g['ad'] not in secili:
            continue
        kes(kaynak, GORSELLER / f"{g['ad']}.webp", g['boyut'])
        print('hazır', g['ad'], (GORSELLER / f"{g['ad']}.webp").stat().st_size, 'bayt', flush=True)


if __name__ == '__main__':
    main()
