import { afterEach, beforeEach, expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import type { Cari, Fis } from '../src/shared/tipler';
import { yetkili } from '../src/server/kimlik';

let m: Magaza, app: ReturnType<typeof uygulamaKur>, c: Cari, satis: Fis, urunId: string;
beforeEach(() => {
  m = new Magaza(':memory:'); app = uygulamaKur(m);
  m.kurKaydet([{ kod: 'HAS', alis: '3900', satis: '4000' }], 'Test');
  c = m.cariEkle({ ad: 'Ayşe', tur: 'musteri' });
  urunId = m.urunEkle({ ad: 'Yüzük', grupId: null, ayar: '22', gram: '1', yontem: 'sabit', deger: '1000' }).urun.id;
  satis = m.satis({ cariId: c.id, kalemler: [{ urunId }], hurdalar: [], odemeler: [
    { yontem: 'nakit', birim: 'TRY', miktar: '100' }, { yontem: 'banka', birim: 'TRY', miktar: '300' },
  ], kalanBirimi: 'TRY' });
});
afterEach(async () => { await app.close(); m.kapat(); });

it('satış sırasında alınan karşılığı, sonraki gerçek parayı ve fiziksel altın teslimini ayrı birimlerle gösterir', async () => {
  m.cariIslem({ cariId: c.id, yon: 'al', tur: 'para', birim: 'TRY', miktar: '200', yontem: 'banka' });
  m.cariIslem({ cariId: c.id, yon: 'ver', tur: 'para', birim: 'TRY', miktar: '50', yontem: 'nakit' });
  m.cariIslem({ cariId: c.id, yon: 'al', tur: 'para', birim: 'USD', miktar: '0.1', yontem: 'nakit' });
  m.cariIslem({ cariId: c.id, yon: 'al', tur: 'para', birim: 'USD', miktar: '0.2', yontem: 'nakit' });
  m.cariIslem({ cariId: c.id, yon: 'al', tur: 'altin', birim: 'HAS', miktar: '0.5' });
  m.cariIslem({ cariId: c.id, yon: 'ver', tur: 'altin', birim: 'HAS', miktar: '0.2' });
  m.cariIslem({ cariId: c.id, yon: 'al', tur: 'hurda', ayar: '22', milyem: '916', miktar: '1' });
  m.cariIslem({ cariId: c.id, yon: 'al', tur: 'altin', birim: 'CEYREK', miktar: '1' });
  const fisSayisi = m.fisler().length, bakiyeler = m.bakiyeler();
  const r = await app.inject({ url: `/api/cariler/${c.id}/odeme-ozeti` });
  expect(r.statusCode).toBe(200);
  expect(r.json()).toEqual({ cariId: c.id, satisAdedi: 1, satisAnindaAlinanTL: '400.00', degisimIadeKarsiligiTL: '0.00', paraUstuTL: '0.00',
    sonrakiParaHareketleri: [{ birim: 'TRY', tahsilat: '200.00', odeme: '50.00' }, { birim: 'USD', tahsilat: '0.30', odeme: '0.00' }],
    sonrakiAltinTeslimleri: [{ birim: 'HAS', alinan: '1.416', verilen: '0.200' }, { birim: 'CEYREK', alinan: '1', verilen: '0' }],
  });
  expect(m.fisler()).toHaveLength(fisSayisi); expect(m.bakiyeler()).toEqual(bakiyeler);
});

it('iptal ve ters fişi iki kez saymaz; diğer müşterinin ödemesini dahil etmez', () => {
  const alinan = m.cariIslem({ cariId: c.id, yon: 'al', tur: 'para', birim: 'TRY', miktar: '200', yontem: 'nakit' });
  m.ters(alinan.id, 'Tahsilat iptali'); m.ters(satis.id, 'Satış iptali');
  const diger = m.cariEkle({ ad: 'Diğer', tur: 'musteri' });
  m.cariIslem({ cariId: diger.id, yon: 'al', tur: 'para', birim: 'TRY', miktar: '999', yontem: 'nakit' });
  expect(m.cariOdemeOzeti(c.id)).toEqual({ cariId: c.id, satisAdedi: 0, satisAnindaAlinanTL: '0.00', degisimIadeKarsiligiTL: '0.00', paraUstuTL: '0.00', sonrakiParaHareketleri: [], sonrakiAltinTeslimleri: [] });
});

it('mahsup ve cari iadeyi yeni para tahsilatı/ödemesi sanmaz; özgün satış tutarını değiştirmez', () => {
  const alinan = m.cariIslem({ cariId: c.id, yon: 'al', tur: 'para', birim: 'TRY', miktar: '200', yontem: 'banka' });
  const once = m.cariOdemeOzeti(c.id);
  m.mahsupKaydet({ pozitifFisId: satis.id, negatifFisId: alinan.id, birim: 'TRY', miktar: '200', aciklama: 'Satış tahsisi' });
  m.iade({ satisFisId: satis.id, kalemler: [{ urunId, miktar: '1' }], hesap: 'CARI', aciklama: 'Ürün iadesi' });
  expect(m.cariOdemeOzeti(c.id)).toEqual(once);
});

it('satış karşılığına hurdanın fiş anındaki TL değerini katar; güncel kurla yeniden fiyatlamaz', () => {
  m.ters(satis.id, 'Yeni senaryo');
  m.satis({ cariId: c.id, kalemler: [{ urunId }], hurdalar: [{ ayar: '22', gram: '0.2', milyem: '1000', beklenenTutar: '780' }],
    odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '220' }], kalanBirimi: 'TRY' });
  m.kurKaydet([{ kod: 'HAS', alis: '5000', satis: '5100' }], 'Yeni kur');
  expect(m.cariOdemeOzeti(c.id)).toMatchObject({ satisAdedi: 1, satisAnindaAlinanTL: '1000.00', sonrakiAltinTeslimleri: [], sonrakiParaHareketleri: [] });
});

it('var olmayan cari ve geçersiz sorguyu reddeder; muhasebe yetkisi sınırını korur', async () => {
  expect((await app.inject({ url: '/api/cariler/YOK/odeme-ozeti' })).statusCode).toBe(400);
  expect((await app.inject({ url: `/api/cariler/${c.id}/odeme-ozeti?bilinmeyen=1` })).statusCode).toBe(400);
  expect(yetkili({ id: 'k', ad: 'Kasiyer', giris: 'k', rol: 'kasiyer', aktif: true }, 'GET', `/api/cariler/${c.id}/odeme-ozeti`)).toBe(false);
  expect(yetkili({ id: 'm', ad: 'Muhasebe', giris: 'm', rol: 'muhasebe', aktif: true }, 'GET', `/api/cariler/${c.id}/odeme-ozeti`)).toBe(true);
});

it('ürün değişiminde kullanılan iade bedelini gerçek yeni ödeme karşılığından ayırır', () => {
  m.ters(satis.id, 'Tam ödenmiş satış senaryosu');
  const asil = m.satis({ cariId: c.id, kalemler: [{ urunId }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '1000' }], kalanBirimi: 'TRY' });
  const yeni = m.urunEkle({ ad: 'Yeni yüzük', grupId: null, ayar: '22', gram: '1', yontem: 'sabit', deger: '1500' }).urun;
  const degisim = m.degisim({ iade: { satisFisId: asil.id, kalemler: [{ urunId, miktar: '1' }], aciklama: 'Model değişti' },
    satis: { cariId: c.id, kalemler: [{ urunId: yeni.id }], hurdalar: [], odemeler: [{ yontem: 'banka', birim: 'TRY', miktar: '500' }], kalanBirimi: 'TRY' } });
  expect(degisim.satis.ozet.odenen).toBe('1500.00');
  expect(degisim.satis.ozet.degisimIadeKarsiligiTL).toBe('1000.00');
  expect(m.fisler().find(f => f.id === degisim.satis.id)!.ozet.degisimIadeKarsiligiTL).toBe('1000.00');
  const kayitli = JSON.parse(String(m.db.prepare('SELECT ozet FROM fis WHERE id=?').get(degisim.satis.id)!.ozet));
  expect(kayitli.degisimIadeKarsiligiTL).toBeUndefined();
  expect(kayitli.odenen).toBe('1500.00');
  expect(m.bakiyeler()).toMatchObject({ KASA: { TRY: '1000.00' }, BANKA: { TRY: '500.00' } });
  expect(m.cariOdemeOzeti(c.id)).toMatchObject({ satisAdedi: 2, satisAnindaAlinanTL: '1500.00', degisimIadeKarsiligiTL: '1000.00' });
  m.degisimIptal(degisim.id, 'Değişim iptali');
  expect(m.cariOdemeOzeti(c.id)).toMatchObject({ satisAdedi: 1, satisAnindaAlinanTL: '1000.00', degisimIadeKarsiligiTL: '0.00' });
});
