import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { uygulamaKur } from '../src/server/app';
import { Magaza } from '../src/server/magaza';
import type { SatisGirdisi } from '../src/shared/fis';

let m: Magaza, app: ReturnType<typeof uygulamaKur>, urunId: string;
const satis = (ek: Partial<SatisGirdisi> = {}): SatisGirdisi => ({
  cariId: null, kalemler: [{ urunId, beklenenTutar: '1000.00' }], hurdalar: [],
  odemeler: [{ yontem: 'banka', birim: 'TRY', miktar: '1000' }], kalanBirimi: 'TRY', ...ek,
});
async function gonder(g: SatisGirdisi, anahtar = randomUUID()) {
  return app.inject({ method: 'POST', url: '/api/fis/satis', payload: g, headers: { 'idempotency-key': anahtar } });
}
beforeEach(() => {
  m = new Magaza(':memory:'); app = uygulamaKur(m);
  m.kurKaydet([{ kod: 'HAS', alis: '3900', satis: '4000' }], 'Test');
  urunId = m.urunEkle({ ad: 'Satış yüzüğü', grupId: null, ayar: '22', gram: '1', yontem: 'sabit', deger: '1000' }).urun.id;
});
afterEach(async () => { await app.close(); m.kapat(); });

it('cari açmadan isim, telefon ve notu karma ödemeli kalıcı satış fişinde saklar', async () => {
  const r = await gonder(satis({ musteri: { ad: '  Ayşe Yılmaz  ', telefon: ' 0532 000 00 00 ' }, aciklama: ' Teslim edildi ', odemeler: [
    { yontem: 'nakit', birim: 'TRY', miktar: '250' }, { yontem: 'banka', birim: 'TRY', miktar: '750' },
  ] }));
  expect(r.statusCode).toBe(200);
  const f = r.json();
  expect(f.cariId).toBeNull(); expect(m.cariler()).toHaveLength(0);
  expect(f.ozet.musteri).toEqual({ ad: 'Ayşe Yılmaz', telefon: '0532 000 00 00' });
  expect(f.aciklama).toBe('Teslim edildi'); expect(f.ozet.dukkanAdi).toBe(m.ayarlar().dukkanAdi);
  expect(f.ozet.odenen).toBe('1000.00'); expect(f.ozet.kalanYazilan).toBeNull();
  const oku = await app.inject({ method: 'GET', url: '/api/fis/' + f.id });
  expect(oku.json()).toEqual(f);
  expect(m.bakiyeler()).toMatchObject({ KASA: { TRY: '250.00' }, BANKA: { TRY: '750.00' } });
});

it('kısmi ödemede tek transaction ve tekrar anahtarıyla bir müşteri hesabı ve bir fiş yaratır', async () => {
  const g = satis({ hizliCari: { ad: 'Mehmet Kaya', telefon: '555' }, odemeler: [{ yontem: 'banka', birim: 'TRY', miktar: '300' }] });
  const anahtar = randomUUID(), ilk = await gonder(g, anahtar), tekrar = await gonder(g, anahtar);
  expect(ilk.statusCode).toBe(200); expect(tekrar.json()).toEqual(ilk.json());
  const f = ilk.json();
  expect(m.cariler()).toHaveLength(1); expect(m.fisler().filter(f => f.tur === 'satis')).toHaveLength(1);
  expect(m.cari(f.cariId)).toMatchObject({ ad: 'Mehmet Kaya', tur: 'musteri', telefon: '555' });
  expect(m.cariEkstre(f.cariId).bakiye).toEqual({ TRY: '700.00' });
  expect(f.ozet.kalanYazilan).toEqual({ birim: 'TRY', miktar: '700.00' });
  expect(m.urun(urunId).miktar).toBe('0');
  await app.inject({ method: 'POST', url: `/api/fis/${f.id}/ters`, payload: { aciklama: 'Vazgeçildi' }, headers: { 'idempotency-key': randomUUID() } });
  expect(m.cariEkstre(f.cariId).bakiye).toEqual({}); expect(m.urun(urunId).miktar).toBe('1');
  expect(m.cari(f.cariId).ad).toBe('Mehmet Kaya');
});

it('aynı adlı mevcut cariye sessizce birleştirmez', async () => {
  const eski = m.cariEkle({ ad: 'Ali', tur: 'musteri' });
  const r = await gonder(satis({ hizliCari: { ad: 'Ali' }, odemeler: [] }));
  expect(r.statusCode).toBe(200); expect(r.json().cariId).not.toBe(eski.id);
  expect(m.cariler()).toHaveLength(2); expect(m.cariEkstre(eski.id).bakiye).toEqual({});
});

it('değişen ürün fiyatında yeni müşteri hesabı, tahsilat ve stok çıkışını birlikte geri alır', async () => {
  m.urunGuncelle(urunId, { deger: '1200' });
  const r = await gonder(satis({ hizliCari: { ad: 'Başarısız satış' }, odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '100' }] }));
  expect(r.statusCode).toBe(400); expect(r.json().hata).toContain('fiyatı değişti');
  expect(m.cariler()).toHaveLength(0); expect(m.fisler().filter(f => f.tur === 'satis')).toHaveLength(0);
  expect(m.bakiyeler()).toEqual({}); expect(m.urun(urunId).miktar).toBe('1');
});

it('tam ödenmiş satışta hızlı cari isteğini reddeder ve gereksiz hesap bırakmaz', async () => {
  const r = await gonder(satis({ hizliCari: { ad: 'Tam ödeyen' } }));
  expect(r.statusCode).toBe(400); expect(r.json().hata).toContain('yalnız ödenmeyen');
  expect(m.cariler()).toHaveLength(0); expect(m.bakiyeler()).toEqual({}); expect(m.urun(urunId).miktar).toBe('1');
});

it('cari kartı ve mağaza adı sonradan değişse de özgün fiş müşteri ve mağaza bilgisini korur', async () => {
  const c = m.cariEkle({ ad: 'Özgün müşteri', telefon: '111', tur: 'musteri' });
  const f = m.satis(satis({ cariId: c.id })), dukkan = m.ayarlar().dukkanAdi;
  m.cariGuncelle(c.id, { ad: 'Yeni ad', telefon: '222', tur: 'musteri' });
  m.ayarlarKaydet({ ...m.ayarlar(), dukkanAdi: 'Yeni mağaza adı' });
  expect(m.fis(f.id).ozet.musteri).toEqual({ ad: 'Özgün müşteri', telefon: '111' });
  expect(m.fis(f.id).ozet.dukkanAdi).toBe(dukkan);
});

it('adı olmayan veya çakışan müşteri girişlerini cari oluşturmadan reddeder', async () => {
  const c = m.cariEkle({ ad: 'Kayıtlı', tur: 'musteri' });
  for (const ek of [
    { musteri: { ad: '   ' } }, { hizliCari: { ad: '   ' } },
    { cariId: c.id, musteri: { ad: 'Başka' } },
    { musteri: { ad: 'İsim' }, hizliCari: { ad: 'Hızlı' } },
    { musteri: { ad: 'İsim', telefon: '0'.repeat(51) } },
  ]) expect((await gonder(satis(ek))).statusCode).toBe(400);
  expect(m.cariler()).toHaveLength(1); expect(m.urun(urunId).miktar).toBe('1');
  expect(m.fisler().filter(f => f.tur === 'satis')).toHaveLength(0);
});

it('hızlı müşteri hesabına HAS kalanını yalnız onaylanmış satış kuruyla yazar', async () => {
  const g = satis({ hizliCari: { ad: 'Has borçlu' }, odemeler: [{ yontem: 'banka', birim: 'TRY', miktar: '200' }], kalanBirimi: 'HAS', beklenenHasSatis: '4000' });
  const r = await gonder(g);
  expect(r.statusCode).toBe(200); const f = r.json();
  expect(f.ozet.kalanYazilan).toEqual({ birim: 'HAS', miktar: '0.2' });
  expect(m.cariEkstre(f.cariId).bakiye).toEqual({ HAS: '0.200' });
  expect(m.bakiyeler().BANKA).toEqual({ TRY: '200.00' });
});
