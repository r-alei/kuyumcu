import { afterEach, describe, expect, it, vi } from 'vitest';
import { bingolderCsvCevir, BINGOLDER_URL } from '../src/shared/bingolder';
import { VARSAYILAN_AYARLAR } from '../src/shared/tipler';
import { kaynakOku, kurCek } from '../src/server/kurKaynagi';
import { Magaza } from '../src/server/magaza';

const csv = `urun,alis,satis
kur,6552,6600
has,0.983,1.012
tel,0.903,0.948
iscilikli,0.903,1.100
ondort,0.527,0.840
besli,32.85,33.95
ata,6.57,6.79
ziynet,6.38,6.64
yarım ,3.22,3.36
ceyrek,1.61,1.68
gram,0.992,1.022
ons,4134.87,4139.00
dolar,0.401,0.401
euro,0.401,0.401`;
const ayar = { ...structuredClone(VARSAYILAN_AYARLAR.kurKaynagi), tur: 'bingolder' as const, url: BINGOLDER_URL };
const zaman = '2026-10-05T10:00:00Z';
afterEach(() => vi.unstubAllGlobals());

describe('Bingöl fiyat kaynağı', () => {
  it('sayfanın katsayılarını ondalık olarak çarpar ve 5 TL’ye yuvarlar', () => {
    const r = bingolderCsvCevir(csv, ayar, zaman);
    expect(r.kurlar).toHaveLength(6);
    expect(r.kurlar.find((k) => k.kod === 'HAS')).toMatchObject({ alis: '6552.00', satis: '6600.00' });
    expect(r.satirlar.find((s) => s.ad === 'Çekme Altın')).toMatchObject({ alis: '6440.00', satis: '6680.00', kod: null });
    expect(r.satirlar.find((s) => s.ad === 'İşçilikli Ürünler')?.satis).toBe('7260.00');
    expect(r.kurlar.find((k) => k.kod === 'CEYREK')).toMatchObject({ alis: '10550.00', satis: '11090.00' });
    expect(r.kurlar.some((k) => k.kod === 'USD' || k.kod === 'EUR')).toBe(false);
  });

  it('dükkân farkını hesaplanmış TL tutarına ekler', () => {
    const r = bingolderCsvCevir(csv, { ...ayar, makas: { CEYREK: { alis: '-10', satis: '20' } } }, zaman);
    expect(r.kurlar.find((k) => k.kod === 'CEYREK')).toMatchObject({ alis: '10540.00', satis: '11110.00' });
  });

  it('eksik veya bozuk tabloyu kısmi güncelleme yapmak yerine reddeder', () => {
    expect(() => bingolderCsvCevir(csv.replace('kur,6552,6600', 'kur,0,6600'), ayar, zaman)).toThrow();
    expect(() => bingolderCsvCevir(csv.replace('gram,0.992,1.022', ''), ayar, zaman)).toThrow();
    expect(() => bingolderCsvCevir(csv.replace('ceyrek,1.61,1.68', 'ceyrek,#NUM!,1.68'), ayar, zaman)).toThrow();
  });

  it('sayfanın kullandığı açık tabloyu anahtar ve referer taklidi olmadan okur', async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response('<script>const API_URL = "https://sheets.googleapis.com/v4/spreadsheets/public-id/values/bingolder!A1:C22?key=example";</script>')).mockResolvedValueOnce(new Response(csv));
    vi.stubGlobal('fetch', f);
    expect((await kaynakOku(ayar)).kurlar).toHaveLength(6);
    expect(f.mock.calls[1][0]).toBe('https://docs.google.com/spreadsheets/d/public-id/gviz/tq?tqx=out:csv&sheet=bingolder');
  });

  it('bağlantı hatasında son kurların değerini ve zamanını korur', async () => {
    const m = new Magaza(':memory:');
    try {
      const a = m.ayarlar(); a.kurKaynagi = ayar; m.ayarlarKaydet(a);
      m.kurKaydet([{ kod: 'HAS', alis: '6500', satis: '6600' }], 'Deneme', zaman);
      const once = m.kurlar();
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Hata', { status: 503 })));
      expect((await kurCek(m)).hata).toMatch(/503/);
      expect(m.kurlar()).toEqual(once);
    } finally { m.kapat(); }
  });
});
