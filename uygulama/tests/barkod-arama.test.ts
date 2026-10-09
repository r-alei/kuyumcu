import { afterEach, beforeEach, expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { yetkili } from '../src/server/kimlik';

let m: Magaza, app: ReturnType<typeof uygulamaKur>;
beforeEach(() => { m = new Magaza(':memory:'); app = uygulamaKur(m); });
afterEach(async () => { await app.close(); m.kapat(); });
const ekle = (barkod: string) => m.urunEkle({ barkod, ad: barkod, grupId: 'yuzuk', ayar: '22', gram: '1', yontem: 'sabit', deger: '100' }).urun;

it('tam eşleşmeyi, başı eşleşeni ve içerdiği kodu sırayla döndürür; tükeneni, arşivi ve hurdayı dışlar', async () => {
  ekle('KY1200'); ekle('XKY12'); ekle('KY12');
  const satilan = ekle('KY1201');
  m.satis({ cariId: null, kalemler: [{ urunId: satilan.id }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '100' }], kalanBirimi: 'TRY' });
  m.urunSil(ekle('KY1202').id);
  const cari = m.cariEkle({ ad: 'Fiziksel altın teslimi', tur: 'musteri' });
  m.cariIslem({ cariId: cari.id, yon: 'al', tur: 'altin', birim: 'HAS', miktar: '1.125' });
  const r = await app.inject({ url: '/api/barkod/ara?q=ky12' });
  expect(r.statusCode).toBe(200); expect(r.json().urunler.map((u: { barkod: string }) => u.barkod)).toEqual(['KY12', 'KY1200', 'XKY12']);
  expect(r.json().dahaVar).toBe(false);
  expect(m.barkodAra('HAS-ALTIN')).toEqual({ urunler: [], dahaVar: false });
});

it('sonucu 20 ile sınırlar ve daha fazla eşleşmeyi bildirir; wildcard karakterlerini düz metin sayar', async () => {
  for (let i = 0; i < 23; i++) ekle('TEST' + String(i).padStart(2, '0'));
  const r = await app.inject({ url: '/api/barkod/ara?q=TEST' });
  expect(r.json().urunler).toHaveLength(20); expect(r.json().dahaVar).toBe(true);
  const yuzde = await app.inject({ url: '/api/barkod/ara?q=%25' });
  expect(yuzde.json()).toEqual({ urunler: [], dahaVar: false });
  for (const url of ['/api/barkod/ara', '/api/barkod/ara?q=', '/api/barkod/ara?q=' + 'x'.repeat(33)]) expect((await app.inject({ url })).statusCode).toBe(400);
  expect(yetkili({ id: 'k', ad: 'Kasiyer', giris: 'k', rol: 'kasiyer', aktif: true }, 'GET', '/api/barkod/ara')).toBe(true);
});
