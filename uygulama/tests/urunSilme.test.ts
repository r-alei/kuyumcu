import { afterEach, beforeEach, expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';
import { ornekVeriDoldur } from '../src/server/ornekVeri';

let m: Magaza;
beforeEach(() => { m = new Magaza(':memory:'); });
afterEach(() => m.kapat());
const urun = () => m.urunEkle({ ad: 'Silme denemesi', grupId: 'yuzuk', ayar: '14', gram: '2', yontem: 'sabit', deger: '12000' }).urun;
const satis = (id: string) => m.satis({ cariId: null, kalemler: [{ urunId: id, miktar: '1', beklenenTutar: '12000.00' }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '12000' }], kalanBirimi: 'TRY' });

it('silme stoktan çıkarır, eski kayıtları korur, tekrar çağrıda ek fiş kesmez', () => {
  const u = urun(), once = m.fisler({}).length;
  const sonuc = m.urunSil(u.id);
  expect(m.urun(u.id).miktar).toBe('0');
  expect(m.urunler().some(x => x.id === u.id)).toBe(false);
  expect(m.fisler({})).toHaveLength(once + 1);
  expect(m.fis(sonuc.fisId!).aciklama).toContain('Ürün silme');
  expect(m.urunSil(u.id)).toEqual(sonuc);
  expect(m.fisler({})).toHaveLength(once + 1);
  expect(() => m.barkodSorgu(u.barkod)).toThrow(/silinmiş/);
  expect(() => satis(u.id)).toThrow(/silinmiş/);
  expect(() => m.urunEkle({ ad: 'Yeni', barkod: u.barkod, grupId: null, ayar: '14', gram: '2' })).toThrow(/zaten kayıtlı/);
});
it('silme çıkışı iptal edilince aynı barkod ve stokla geri gelir', () => {
  const u = urun(), s = m.urunSil(u.id);
  m.ters(s.fisId!, 'Yanlışlıkla silindi');
  expect(m.urunler().find(x => x.id === u.id)?.miktar).toBe('1');
  expect(m.barkodSorgu(u.barkod).urun.id).toBe(u.id);
});
it('satılmış ürün silinse de satış geçmişi ve iade çalışır; iade ürünü geri getirir', () => {
  const u = urun(), f = satis(u.id);
  expect(m.urunSil(u.id).fisId).toBeNull();
  expect(m.fis(f.id).ozet.toplam).toBe('12000.00');
  m.iade({ satisFisId: f.id, kalemler: [{ urunId: u.id, miktar: '1' }], hesap: 'KASA', aciklama: 'İade denemesi' });
  expect(m.urunler().find(x => x.id === u.id)?.miktar).toBe('1');
});
it('açık sayım ve sabit ziynet kartında silmeyi reddeder', () => {
  const u = urun();
  m.sayimAc({ ad: 'Sayım' });
  expect(() => m.urunSil(u.id)).toThrow(/Açık stok sayımı/);
  expect(m.urun(u.id).miktar).toBe('1');
  expect(() => m.urunSil(m.urunler().find(x => x.tur === 'adet')!.id)).toThrow(/Yalnız tekil/);
});
it('silme kaydı yazılamazsa stok çıkışı ve fiş de geri alınır', () => {
  const u = urun(), once = m.fisler({}).length;
  m.db.exec("CREATE TRIGGER silme_hata BEFORE INSERT ON urun_silme BEGIN SELECT RAISE(ABORT,'Test hatası'); END;");
  expect(() => m.urunSil(u.id)).toThrow(/Test hatası/);
  expect(m.urun(u.id).miktar).toBe('1'); expect(m.urunler().some(x => x.id === u.id)).toBe(true);
  expect(m.fisler({})).toHaveLength(once);
});
it('silme API’si yöneticiye açık, kasiyere kapalıdır; gövde doğrulanır', async () => {
  const k = new Kimlik(m.db), parola = 'Deneme-parola-12345';
  const yoneticiKart = k.ekle({ ad: 'Yönetici', giris: 'yonetici', parola, rol: 'yonetici' }, null, true);
  k.ekle({ ad: 'Kasiyer', giris: 'kasiyer', parola, rol: 'kasiyer' }, yoneticiKart);
  const app = uygulamaKur(m, { kimlik: true }), u = urun();
  const giris = async (ad: string) => (await app.inject({ method: 'POST', url: '/api/oturum/giris', payload: { giris: ad, parola } })).headers['set-cookie']!.toString().split(';')[0];
  try {
    const kasiyer = await giris('kasiyer'), yonetici = await giris('yonetici');
    const sil = (cookie: string, payload = {}) => app.inject({ method: 'DELETE', url: '/api/urunler/' + u.id, headers: { cookie, 'idempotency-key': 'urun-silme-deneme-001' }, payload });
    expect((await sil(kasiyer)).statusCode).toBe(403);
    expect((await sil(yonetici, { ekAlan: true })).statusCode).toBe(400);
    const yanit = await sil(yonetici); expect(yanit.statusCode).toBe(200);
    m.ters(yanit.json().fisId, 'Test geri alma');
    expect((await sil(yonetici)).json()).toEqual(yanit.json());
    expect(m.urun(u.id).miktar).toBe('1'); // Eski ağ isteği geri alınan ürünü yeniden silmez.
    expect(k.gunluk().some(d => d.islem === 'DELETE /api/urunler/:id')).toBe(true);
  } finally { await app.close(); }
});
it('örnek paket beş ürün, iki cari ve dört fiş oluşturur; tekrar çoğaltmaz', () => {
  const s = ornekVeriDoldur(m);
  expect(s.zatenVardi).toBe(false); expect(s.urunler).toHaveLength(5); expect(s.fisler).toHaveLength(4);
  expect(m.urunler({ stokta: true }).filter(u => u.barkod.startsWith('ORNEK-'))).toHaveLength(4);
  expect(Number(m.cariler().find(c => c.id === s.musteriId)!.bakiye.TRY)).toBe(5000);
  expect(Number(m.cariler().find(c => c.id === s.toptanciId)!.bakiye.TRY)).toBe(-116500);
  expect(Number(m.paraHesaplari().find(k => k.id === s.kasaId)!.bakiye.TRY)).toBe(81500);
  expect(m.paraHesaplari().find(k => k.id === 'KASA')!.bakiye).toEqual({});
  expect(ornekVeriDoldur(m).zatenVardi).toBe(true);
  expect(m.cariler()).toHaveLength(2); expect(m.fisler({})).toHaveLength(4);
});
it('örnek paket ortasında hata olursa hiçbir örnek kart veya fiş kalmaz', () => {
  m.db.exec("CREATE TRIGGER ornek_hata BEFORE INSERT ON gider_kaydi BEGIN SELECT RAISE(ABORT,'Test hatası'); END;");
  expect(() => ornekVeriDoldur(m)).toThrow(/Test hatası/);
  expect(m.cariler()).toHaveLength(0); expect(m.fisler({})).toHaveLength(0);
  expect(m.urunler().filter(u => u.tur === 'tekil')).toHaveLength(0);
  expect(m.paraHesaplari()).toHaveLength(2);
  expect(m.db.prepare("SELECT 1 FROM ayar WHERE anahtar='ornek-veri-v1'").get()).toBeUndefined();
});
