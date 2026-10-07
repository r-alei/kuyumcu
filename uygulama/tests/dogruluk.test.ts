import { afterEach, beforeEach, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import type { SatisGirdisi } from '../src/shared/fis';

let m: Magaza;
beforeEach(() => { m = new Magaza(':memory:'); m.kurKaydet([{ kod: 'HAS', alis: '3950', satis: '4000' }, { kod: 'USD', alis: '40', satis: '41' }], 'Test'); });
afterEach(() => m.kapat());
const urun = (ek: Record<string, unknown> = {}) => m.urunEkle({ ad: 'Yüzük', ayar: '22', gram: '1', grupId: null, yontem: 'sabit', deger: '10000', ...ek }).urun;
const satis = (id: string, ek: Partial<SatisGirdisi> = {}): SatisGirdisi => ({ cariId: null, kalemler: [{ urunId: id, beklenenTutar: '10000.00' }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '10000' }], kalanBirimi: 'TRY', ...ek });

it('negatif işçilik ürün oluşturma/düzenleme ve grup ayarında reddedilir, sıfır işçilik kabul edilir', () => {
  const once = m.fisler().length;
  expect(() => urun({ yontem: 'gramTl', deger: '-10000' })).toThrow(/negatif/);
  expect(m.fisler()).toHaveLength(once);
  const u = urun({ yontem: 'gramTl', deger: '0' });
  expect(() => m.urunGuncelle(u.id, { deger: '-1' })).toThrow(/negatif/);
  expect(m.urun(u.id).deger).toBe('0');
  const a = m.ayarlar(); a.gruplar[0].yontem = 'gramTl'; a.gruplar[0].deger = '-1';
  expect(() => m.ayarlarKaydet(a)).toThrow(/negatif/);
});

it('eski kayıtta negatif işçilik bulunursa satış stok/kasa/fiş değiştirmeden reddedilir', () => {
  const u = urun();
  m.db.prepare("UPDATE urun SET yontem='gramTl',deger='-10000' WHERE id=?").run(u.id);
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '10000', aciklama: 'Açılış' });
  const once = m.fisler().length;
  expect(() => m.satis(satis(u.id, { kalemler: [{ urunId: u.id }], odemeler: [] }))).toThrow(/negatif/);
  expect(m.urun(u.id).miktar).toBe('1'); expect(m.bakiyeler().KASA.TRY).toBe('10000.00'); expect(m.fisler()).toHaveLength(once);
});

it('pozitif ama kuruşta sıfıra yuvarlanan satış fiyatını reddeder', () => {
  const u = urun({ deger: '0.001' });
  const once = m.fisler().length;
  expect(() => m.satis(satis(u.id, { kalemler: [{ urunId: u.id }], odemeler: [] }))).toThrow(/0,01/);
  expect(m.urun(u.id).miktar).toBe('1'); expect(m.fisler()).toHaveLength(once);
});

it('otomatik barkod yalnız sayısal seriyi izler; özel KY kodu veya basamak geçişi seriyi bozmaz', () => {
  urun({ barkod: 'KY1-OZEL' }); urun({ barkod: 'KY999999' }); urun({ barkod: 'KY1000000' });
  expect(urun().barkod).toBe('KY1000001');
  expect(urun().barkod).toBe('KY1000002');
});

it('barkod serisi sayı hassasiyetini kaybetmez ve 32 karakter sınırında açık hata verir', () => {
  urun({ barkod: 'KY9007199254740992' });
  expect(urun().barkod).toBe('KY9007199254740993');
  urun({ barkod: 'KY' + '9'.repeat(30) });
  expect(() => urun()).toThrow(/seri.*doldu/i);
});

it('barkod API negatif eski fiyat için hata döndürür ve finansal mutasyona izin vermez', async () => {
  const u = urun(); m.db.prepare("UPDATE urun SET yontem='gramTl',deger='-10000' WHERE id=?").run(u.id);
  const app = uygulamaKur(m);
  try {
    const okut = await app.inject({ url: '/api/barkod/' + u.barkod });
    expect(okut.json().fiyat).toBeNull(); expect(okut.json().fiyatHata).toMatch(/negatif/);
    const kayit = await app.inject({ method: 'POST', url: '/api/fis/satis', headers: { 'idempotency-key': randomUUID() }, payload: satis(u.id) });
    expect(kayit.statusCode).toBe(400); expect(m.urun(u.id).miktar).toBe('1');
  } finally { await app.close(); }
});

it.each(['hurda', 'doviz'] as const)('%s mahsup tutarı onaydan sonra değişirse API hiçbir stok/kasa/fiş yazmaz', async tur => {
  const u = urun();
  const g = satis(u.id, tur === 'hurda' ? {
    hurdalar: [{ ayar: '22', gram: '1', milyem: '1000', beklenenTutar: '3950.00' }],
    odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '6050' }],
  } : { odemeler: [{ yontem: 'nakit', birim: 'USD', miktar: '100', beklenenTutar: '4000.00' }, { yontem: 'nakit', birim: 'TRY', miktar: '6000' }] });
  m.kurKaydet(tur === 'hurda' ? [{ kod: 'HAS', alis: '5000', satis: '5100' }] : [{ kod: 'USD', alis: '45', satis: '46' }], 'Yeni kur');
  const once = { fis: m.fisler().length, stok: m.urunler(), bakiye: m.bakiyeler() };
  const app = uygulamaKur(m);
  const headers = { 'idempotency-key': randomUUID() };
  try {
    const r = await app.inject({ method: 'POST', url: '/api/fis/satis', headers, payload: g });
    expect(r.statusCode).toBe(400); expect(r.json().hata).toMatch(/tutarı değişti/);
    expect(m.fisler()).toHaveLength(once.fis); expect(m.urunler()).toEqual(once.stok); expect(m.bakiyeler()).toEqual(once.bakiye);
    // Güncel değer açıkça yeniden kabul edilince ilk başarısız anahtar kullanılabilir.
    if (tur === 'hurda') g.hurdalar[0].beklenenTutar = '5000.00';
    else g.odemeler[0].beklenenTutar = '4500.00';
    const yeni = await app.inject({ method: 'POST', url: '/api/fis/satis', headers, payload: g });
    expect(yeni.statusCode).toBe(200); expect(m.urun(u.id).miktar).toBe('0');
    expect((await app.inject({ method: 'POST', url: '/api/fis/satis', headers, payload: g })).json().id).toBe(yeni.json().id);
    expect(m.fisler()).toHaveLength(once.fis + 1);
  } finally { await app.close(); }
});

it('TL karşılığı verilmeyen hurda/döviz satışları güvenli biçimde reddedilir', () => {
  const u = urun(); const once = m.fisler().length;
  expect(() => m.satis(satis(u.id, { hurdalar: [{ ayar: '22', gram: '1' }] }))).toThrow(/kabul edilen TL/);
  expect(() => m.satis(satis(u.id, { odemeler: [{ yontem: 'nakit', birim: 'USD', miktar: '1000' }] }))).toThrow(/kabul edilen TL/);
  expect(m.fisler()).toHaveLength(once); expect(m.urun(u.id).miktar).toBe('1');
});

it('kalan has borcunun kur değişimini de denetler; kur kopyası olmadan dönüşüm yapmaz', () => {
  const u = urun(); const c = m.cariEkle({ ad: 'Müşteri', tur: 'musteri' });
  const g = satis(u.id, { cariId: c.id, odemeler: [], kalanBirimi: 'HAS', beklenenHasSatis: '4000.00' });
  m.kurKaydet([{ kod: 'HAS', alis: '4900', satis: '5000' }], 'Yeni kur');
  const once = m.fisler().length;
  expect(() => m.satis(g)).toThrow(/dönüşüm kuru değişti/);
  expect(() => m.satis({ ...g, beklenenHasSatis: undefined })).toThrow(/kabul edilen has/);
  expect(m.fisler()).toHaveLength(once); expect(m.cariEkstre(c.id).bakiye).toEqual({}); expect(m.urun(u.id).miktar).toBe('1');
  const f = m.satis({ ...g, beklenenHasSatis: '5000.00' });
  expect(f.ozet.kalanYazilan).toEqual({ birim: 'HAS', miktar: '2' });
});

it.each(['9999.99', '10000.01'])('küçük TL farkı has hassasiyetinde sıfırlanıyorsa bakiyeyi sessizce silmez (%s TL ödeme)', miktar => {
  const u = urun(); const c = m.cariEkle({ ad: 'Müşteri', tur: 'musteri' });
  const once = m.fisler().length;
  expect(() => m.satis(satis(u.id, { cariId: c.id, odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar }], kalanBirimi: 'HAS', beklenenHasSatis: '4000.00' }))).toThrow(/has hassasiyeti/);
  expect(m.cariEkstre(c.id).bakiye).toEqual({}); expect(m.urun(u.id).miktar).toBe('1'); expect(m.fisler()).toHaveLength(once);
});
