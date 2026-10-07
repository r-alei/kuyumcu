import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { uygulamaKur } from '../src/server/app';
import { Magaza } from '../src/server/magaza';

let magaza: Magaza;
let app: FastifyInstance;

async function api(method: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown) {
  const r = await app.inject({ method, url, payload: payload as any, headers: { 'idempotency-key': randomUUID() } });
  const govde = r.json();
  return { durum: r.statusCode, govde };
}
async function tamam(method: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown) {
  const r = await api(method, url, payload);
  if (r.durum !== 200) throw new Error(`${url} → ${r.durum}: ${JSON.stringify(r.govde)}`);
  return r.govde;
}

beforeEach(async () => {
  magaza = new Magaza(':memory:');
  app = uygulamaKur(magaza);
  await tamam('PUT', '/api/kurlar', {
    kurlar: [
      { kod: 'HAS', alis: '3950', satis: '4000' },
      { kod: 'USD', alis: '41', satis: '41,50' },
      { kod: 'CEYREK', alis: '6400', satis: '6600' },
    ],
  });
});
afterEach(async () => {
  await app.close();
  magaza.kapat();
});

describe('uçtan uca: bilezik + hurda + nakit + dolar + kalanı has olarak cariye', () => {
  it('stok, kasa, cari ve rapor birbirini tutar; iptal her şeyi geri alır', async () => {
    const ayse = await tamam('POST', '/api/cariler', { ad: 'Ayşe Örnek', tur: 'musteri' });
    const toptanci = await tamam('POST', '/api/cariler', { ad: 'Örnek Toptancı', tur: 'toptanci' });

    const { urun: bilezik } = await tamam('POST', '/api/urunler', { ad: '22 ayar bilezik', grupId: 'bilezik', ayar: '22', gram: '10' });
    expect(bilezik.barkod).toBe('KY000001');
    expect(bilezik.miktar).toBe('1');

    // Toptancıdan has borçla yüzük alışı
    await tamam('POST', '/api/urunler', { ad: '14 ayar yüzük', grupId: 'yuzuk', ayar: '14', gram: '3', borc: { cariId: toptanci.id, birim: 'HAS', miktar: '2.1' } });

    // Okutma
    const okut = await tamam('GET', '/api/barkod/ky000001');
    expect(okut.fiyat.tutar).toBe('38000.00');

    const fis = await tamam('POST', '/api/fis/satis', {
      cariId: ayse.id,
      kalemler: [{ urunId: bilezik.id, beklenenTutar: okut.fiyat.tutar }],
      hurdalar: [{ ayar: '22', gram: '8', beklenenTutar: '28756.00' }],
      odemeler: [
        { yontem: 'nakit', birim: 'TRY', miktar: '5000' },
        { yontem: 'nakit', birim: 'USD', miktar: '100', beklenenTutar: '4100.00' },
      ],
      kalanBirimi: 'HAS',
      beklenenHasSatis: '4000.00',
    });
    expect(fis.no).toBe(3);
    expect(fis.ozet.toplam).toBe('38000.00');
    expect(fis.ozet.odenen).toBe('37856.00'); // 28.756 hurda + 5.000 + 4.100
    expect(fis.ozet.kalanYazilan).toEqual({ birim: 'HAS', miktar: '0.036' });

    const ekstre = await tamam('GET', `/api/cariler/${ayse.id}`);
    expect(ekstre.bakiye).toEqual({ HAS: '0.036' }); // TL net sıfır, kalan has olarak duruyor

    const rapor = await tamam('GET', '/api/rapor');
    expect(rapor.kasa).toEqual({ TRY: '5000.00', USD: '100.00' });
    // Stok: yüzük 3 × 0,585 = 1,755 + hurda 8 × 0,910 = 7,280 → 9,035
    expect(rapor.stok.toplamHas).toBe('9.035');
    // Pozisyon: 9,035 + 0,036 (Ayşe) − 2,1 (toptancı) = 6,971
    expect(rapor.altinPozisyonu).toBe('6.971');
    expect(rapor.eksikKur).toBe(false);

    const urunler = await tamam('GET', '/api/urunler');
    expect(urunler.find((u: any) => u.barkod === 'KY000001').miktar).toBe('0');
    expect(urunler.find((u: any) => u.barkod === 'HURDA-22-910').miktar).toBe('8');

    // Aynı ürün ikinci kez satılamaz
    const tekrar = await api('POST', '/api/fis/satis', { cariId: ayse.id, kalemler: [{ urunId: bilezik.id }], hurdalar: [], odemeler: [], kalanBirimi: 'TRY' });
    expect(tekrar.durum).toBe(400);
    expect(tekrar.govde.hata).toMatch(/stokta yok/);

    // İptal
    const ters = await tamam('POST', `/api/fis/${fis.id}/ters`, {});
    expect(ters.tur).toBe('ters');
    const sonra = await tamam('GET', '/api/rapor');
    expect(sonra.kasa).toEqual({});
    expect((await tamam('GET', `/api/cariler/${ayse.id}`)).bakiye).toEqual({});
    const u2 = await tamam('GET', '/api/urunler');
    expect(u2.find((u: any) => u.barkod === 'KY000001').miktar).toBe('1');
    expect(u2.find((u: any) => u.barkod === 'HURDA-22-910').miktar).toBe('0');

    // İkinci iptal reddedilir
    expect((await api('POST', `/api/fis/${fis.id}/ters`, {})).durum).toBe(400);
  });
});

describe('kurallar', () => {
  it('kur değiştiyse okutulan fiyatla satış reddedilir', async () => {
    const { urun } = await tamam('POST', '/api/urunler', { ad: 'Bilezik', grupId: 'bilezik', ayar: '22', gram: '10' });
    await tamam('PUT', '/api/kurlar', { kurlar: [{ kod: 'HAS', alis: '3960', satis: '4010' }] });
    const r = await api('POST', '/api/fis/satis', {
      cariId: null, kalemler: [{ urunId: urun.id, beklenenTutar: '38000.00' }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '40000' }], kalanBirimi: 'TRY',
    });
    expect(r.durum).toBe(400);
    expect(r.govde.hata).toMatch(/fiyatı değişti/);
  });

  it('perakende satışta eksik ödeme reddedilir, fazla ödemede para üstü kasadan çıkar', async () => {
    const { urun } = await tamam('POST', '/api/urunler', { ad: 'Yüzük', grupId: 'yuzuk', ayar: '14', gram: '2', yontem: 'sabit', deger: '9000' });
    const eksik = await api('POST', '/api/fis/satis', { cariId: null, kalemler: [{ urunId: urun.id }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '8000' }], kalanBirimi: 'TRY' });
    expect(eksik.durum).toBe(400);
    expect(eksik.govde.hata).toMatch(/1000.00 TL ödenmedi/);

    const fis = await tamam('POST', '/api/fis/satis', { cariId: null, kalemler: [{ urunId: urun.id }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '10000' }], kalanBirimi: 'TRY' });
    expect(fis.ozet.paraUstu).toBe('1000.00');
    expect((await tamam('GET', '/api/rapor')).kasa).toEqual({ TRY: '9000.00' });
  });

  it('kart ödemesi bankaya, ziynet ödemesi stoka gider', async () => {
    const c = await tamam('POST', '/api/cariler', { ad: 'Müşteri', tur: 'musteri' });
    const { urun } = await tamam('POST', '/api/urunler', { ad: 'Kolye', grupId: 'kolye', ayar: '18', gram: '5' });
    // 5 × 0.800 × 4000 = 16.000; 1 çeyrek = 6.400, kart 9.600
    await tamam('POST', '/api/fis/satis', {
      cariId: c.id, kalemler: [{ urunId: urun.id }], hurdalar: [],
      odemeler: [{ yontem: 'nakit', birim: 'CEYREK', miktar: '1', beklenenTutar: '6400.00' }, { yontem: 'banka', birim: 'TRY', miktar: '9600' }], kalanBirimi: 'TRY',
    });
    const r = await tamam('GET', '/api/rapor');
    expect(r.banka).toEqual({ TRY: '9600.00' });
    expect(r.stok.ziynet).toEqual([{ ad: 'Çeyrek altın', adet: '1', has: '1.607' }]);
    expect((await tamam('GET', `/api/cariler/${c.id}`)).bakiye).toEqual({});
  });

  it('cari al/ver: emanet has, ziynet borcu ve stok kontrolü', async () => {
    const c = await tamam('POST', '/api/cariler', { ad: 'Toptancı', tur: 'toptanci' });
    // Toptancıdan 10 çeyrek aldık → ona 10 çeyrek borçluyuz, stok 10
    await tamam('POST', '/api/fis/cari', { cariId: c.id, yon: 'al', tur: 'altin', birim: 'CEYREK', miktar: '10' });
    // 12 çeyrek geri vermeye çalış → stok yetersiz
    const fazla = await api('POST', '/api/fis/cari', { cariId: c.id, yon: 'ver', tur: 'altin', birim: 'CEYREK', miktar: '12' });
    expect(fazla.durum).toBe(400);
    expect(fazla.govde.hata).toMatch(/stok yetersiz/);
    // Hurda gönder: 20 g 22 ayar, stok milyemi (910) → 18,20 has borcumuzdan düşer
    await tamam('POST', '/api/fis/cari', { cariId: c.id, yon: 'al', tur: 'hurda', ayar: '22', miktar: '20', milyem: '910' });
    await tamam('POST', '/api/fis/cari', { cariId: c.id, yon: 'ver', tur: 'hurda', ayar: '22', miktar: '20' });
    const e = await tamam('GET', `/api/cariler/${c.id}`);
    // al hurda: −18,200 has; ver hurda: +18,200 has → net sıfır; çeyrek −10
    expect(e.bakiye).toEqual({ CEYREK: '-10' });
    // Para tahsilatı
    await tamam('POST', '/api/fis/cari', { cariId: c.id, yon: 'ver', tur: 'para', birim: 'TRY', miktar: '500', yontem: 'nakit' });
    expect((await tamam('GET', '/api/rapor')).kasa).toEqual({ TRY: '-500.00' });
  });

  it('kasa gideri ve gün sonu', async () => {
    await tamam('POST', '/api/fis/kasa', { tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '10000', aciklama: 'Devir' });
    await tamam('POST', '/api/fis/kasa', { tur: 'gider', hesap: 'KASA', birim: 'TRY', miktar: '250', aciklama: 'Çay ocağı' });
    const g = await tamam('GET', '/api/gunsonu');
    expect(g.hesaplar.KASA.TRY).toEqual({ giris: '10000.00', cikis: '250.00', net: '9750.00' });
    expect(g.guncelKasa).toEqual({ TRY: '9750.00' });
    const bos = await api('POST', '/api/fis/kasa', { tur: 'gider', hesap: 'KASA', birim: 'TRY', miktar: '1', aciklama: '' });
    expect(bos.durum).toBe(400);
  });

  it('defter hareketleri veritabanında değiştirilemez', async () => {
    await tamam('POST', '/api/fis/kasa', { tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '100', aciklama: 'Devir' });
    expect(() => magaza.db.exec(`UPDATE hareket SET miktar = '999'`)).toThrow(/değiştirilemez/);
    expect(() => magaza.db.exec(`DELETE FROM hareket`)).toThrow(/silinemez/);
  });

  it('aynı barkod iki kez kaydedilemez; satılmış ürünün stok girişi iptal edilemez', async () => {
    const { urun, fis } = await tamam('POST', '/api/urunler', { barkod: 'ab-1', ad: 'Küpe', grupId: 'kupe', ayar: '14', gram: '1.5' });
    expect(urun.barkod).toBe('AB-1');
    expect((await api('POST', '/api/urunler', { barkod: 'AB-1', ad: 'X', ayar: '14', gram: '1' })).durum).toBe(400);
    await tamam('POST', '/api/fis/satis', { cariId: null, kalemler: [{ urunId: urun.id }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '99999' }], kalanBirimi: 'TRY' });
    const r = await api('POST', `/api/fis/${fis.id}/ters`, {});
    expect(r.durum).toBe(400);
    expect(r.govde.hata).toMatch(/stok yetersiz/);
  });

  it('ayarlar doğrulanır ve kaydedilir', async () => {
    const a = await tamam('GET', '/api/ayarlar');
    a.ayarlar[1].satisMilyem = 960;
    const kayit = await tamam('PUT', '/api/ayarlar', a);
    expect(kayit.ayarlar[1].satisMilyem).toBe(960);
    a.ayarlar[1].milyem = 2000;
    expect((await api('PUT', '/api/ayarlar', a)).durum).toBe(400);
  });
});
