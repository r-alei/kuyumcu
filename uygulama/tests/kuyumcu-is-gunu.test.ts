import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import type { Fis } from '../src/shared/tipler';
import type { MalAlisGirdisi } from '../src/shared/malAlisi';
import type { CariMutabakat } from '../src/shared/cariMutabakat';

let m: Magaza;
let app: FastifyInstance;
let tedarikci: string;
let musteri: string;
const ilkGun = '2026-10-05';
const sonrakiGun = '2026-10-06';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(ilkGun + 'T09:00:00Z'));
  m = new Magaza(':memory:');
  app = uygulamaKur(m);
  tedarikci = m.cariEkle({ ad: 'Senaryo tedarikçisi', tur: 'toptanci' }).id;
  musteri = m.cariEkle({ ad: 'Senaryo müşterisi', tur: 'musteri' }).id;
  m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '10000', aciklama: 'Senaryo başlangıcı' });
});
afterEach(async () => { await app.close(); m.kapat(); vi.useRealTimers(); });

async function yaz<T = Fis>(yol: string, payload: unknown): Promise<T> {
  const r = await app.inject({ method: 'POST', url: '/api/' + yol, payload: payload as object, headers: { 'idempotency-key': randomUUID() } });
  expect(r.statusCode, r.body).toBe(200);
  return r.json<T>();
}
async function oku<T>(yol: string): Promise<T> {
  const r = await app.inject({ url: '/api/' + yol });
  expect(r.statusCode, r.body).toBe(200);
  return r.json<T>();
}
const urunIds = (f: Fis) => (f.ozet.satirlar as { urunId: string }[]).map(s => s.urunId);
function alis(kalemler: MalAlisGirdisi['kalemler'], ek: Partial<MalAlisGirdisi> = {}) {
  return yaz('fis/mal-alis', { cariId: tedarikci, birim: 'TRY', kalemler, odeme: '0', odemeYontemi: 'nakit', masrafTL: '0', masrafHesap: 'KASA', belgeNo: 'SENARYO-A1', aciklama: 'Senaryo alışı', ...ek });
}
const parca = (ad: string, bedel: string, deger: string) => ({ ad, grupId: null, ayar: '22', gram: '5', bedel, iscilik: '0', yontem: 'sabit' as const, deger });

describe('genel kuyumcu iş günü: bağımsız tutarlarla kabul incelemesi', () => {
  it('iki günlük alış, karma satış, tahsilat, POS yatışı, iade ve kapanışı birlikte tutturur', async () => {
    // Maliyet: 1000+10 ve 2000+20. Satış: 1400+2600.
    const a = await alis([parca('Bilezik', '1000', '1400'), parca('Yüzük', '2000', '2600')], { odeme: '500', masrafTL: '30' });
    const [bilezik, yuzuk] = urunIds(a);
    expect(m.cariEkstre(tedarikci).bakiye).toEqual({ TRY: '-2500.00' });
    await yaz('fis/cari', { cariId: tedarikci, yon: 'ver', tur: 'para', birim: 'TRY', miktar: '2500', yontem: 'nakit', tahsisler: [{ fisId: a.id, miktar: '2500' }], aciklama: 'Alış borcu ödendi' });
    const pos = m.posTerminalKaydet({ ad: 'Senaryo POS', bankaId: 'BANKA', komisyon: '2', blokeGun: 1, aktif: true });
    const s = await yaz('fis/satis', { cariId: musteri, kalemler: [{ urunId: bilezik }, { urunId: yuzuk }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '1000' }, { yontem: 'pos', posTerminalId: pos.id, birim: 'TRY', miktar: '1500' }], kalanBirimi: 'TRY' });
    expect(m.cariEkstre(musteri).bakiye).toEqual({ TRY: '1500.00' });
    await yaz('fis/cari', { cariId: musteri, yon: 'al', tur: 'para', birim: 'TRY', miktar: '1500', yontem: 'banka', tahsisler: [{ fisId: s.id, miktar: '1500' }], aciklama: 'Satış borcu tahsil edildi' });
    await yaz('fis/gelir-gider', { kategoriId: 'KIRA', hesapId: 'KASA', birim: 'TRY', miktar: '100', belgeNo: 'SENARYO-G1', belgeTarihi: ilkGun, aciklama: 'Senaryo gideri' });
    expect(m.rapor()).toMatchObject({ kasa: { TRY: '7870.00' }, banka: { TRY: '1500.00' }, posBekleyenTL: '1500.00' });
    expect(m.karRaporu(ilkGun, ilkGun)).toMatchObject({ satisGeliriTL: '4000.00', bilinenMaliyetTL: '3030.00', giderTL: '100.00', posKomisyonTL: '0.00', tamFaaliyetSonucuTL: '870.00' });
    const k = await yaz<ReturnType<Magaza['kapanisKaydet']>>('fis/kapanis', { baslangic: ilkGun, bitis: ilkGun, sayim: [{ hesap: 'KASA', birim: 'TRY', miktar: '7870' }, { hesap: 'BANKA', birim: 'TRY', miktar: '1500' }], aciklama: 'İlk gün kapanışı', farkAciklama: '' });
    expect(k.snapshot.mutabakat.map(s => s.fark)).toEqual(['0.00', '0.00']);

    vi.setSystemTime(new Date(sonrakiGun + 'T09:00:00Z'));
    await yaz('fis/pos-yatis', { taksitId: m.posTaksitleri()[0].id, bankaId: 'BANKA', brut: '1500', komisyon: '30', aciklama: 'POS ekstresi' });
    const i = await yaz('fis/iade', { satisFisId: s.id, kalemler: [{ urunId: bilezik, miktar: '1' }], hesap: 'CARI', aciklama: 'Tahsil edilmiş ürün iadesi' });
    expect(m.cariEkstre(musteri).bakiye).toEqual({ TRY: '-1400.00' });
    await yaz('fis/cari', { cariId: musteri, yon: 'ver', tur: 'para', birim: 'TRY', miktar: '1400', yontem: 'banka', tahsisler: [{ fisId: i.id, miktar: '1400' }], aciklama: 'İade bedeli ödendi' });
    expect(m.cariEkstre(musteri).bakiye).toEqual({});
    expect(m.cariEkstre(tedarikci).bakiye).toEqual({});
    expect(m.cariMutabakat(musteri).kalemler.every(k => Number(k.kalan) === 0)).toBe(true);
    expect(m.urun(bilezik).miktar).toBe('1');
    expect(m.urun(yuzuk).miktar).toBe('0');
    expect((i.ozet.satirlar as { maliyet: { toplamTL: string } }[])[0].maliyet.toplamTL).toBe('1010.00');
    expect(m.rapor()).toMatchObject({ kasa: { TRY: '7870.00' }, banka: { TRY: '1570.00' }, posBekleyenTL: '0.00' });
    expect(m.karRaporu(sonrakiGun, sonrakiGun)).toMatchObject({ satisGeliriTL: '-1400.00', bilinenMaliyetTL: '-1010.00', posKomisyonTL: '30.00', tamFaaliyetSonucuTL: '-420.00' });
    expect(m.karRaporu(ilkGun, sonrakiGun).tamFaaliyetSonucuTL).toBe('450.00');
    // Son nakit+banka 9440, kalan maliyet 1010; başlangıç 10000 üstündeki fark 450.
    expect(7870 + 1570 + 1010 - 10000).toBe(450);
    expect(m.kapanis(k.id).snapshot).toEqual(k.snapshot);
    const son = await yaz<ReturnType<Magaza['kapanisKaydet']>>('fis/kapanis', { baslangic: sonrakiGun, bitis: sonrakiGun, sayim: [{ hesap: 'KASA', birim: 'TRY', miktar: '7870' }, { hesap: 'BANKA', birim: 'TRY', miktar: '1570' }], aciklama: 'İkinci gün kapanışı', farkAciklama: '' });
    expect(son.snapshot.mutabakat.every(s => s.fark === '0.00')).toBe(true);
    vi.setSystemTime(new Date('2026-10-07T09:00:00Z'));
    const tekrar = await yaz('fis/satis', { cariId: null, kalemler: [{ urunId: bilezik }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '1400' }], kalanBirimi: 'TRY' });
    expect((tekrar.ozet.satirlar as { maliyet: { toplamTL: string } }[])[0].maliyet.toplamTL).toBe('1010.00');
    expect(m.karRaporu('2026-10-07', '2026-10-07').tamFaaliyetSonucuTL).toBe('390.00');
  });

  it('tahsilatın bakiyeyi kapatmasıyla vadeli satışın açık kaleminin kapanmasını ayırır', async () => {
    const a = await alis([parca('Vadeli ürün', '800', '1000')]);
    const s = await yaz('fis/satis', { cariId: musteri, kalemler: [{ urunId: urunIds(a)[0] }], hurdalar: [], odemeler: [], kalanBirimi: 'TRY' });
    await yaz('fis/vade', { fisId: s.id, birim: 'TRY', tarih: ilkGun, aciklama: 'Senaryo vadesi' });
    const t = await yaz('fis/cari', { cariId: musteri, yon: 'al', tur: 'para', birim: 'TRY', miktar: '1000', yontem: 'nakit', aciklama: 'Normal form gibi tahsissiz tahsilat' });
    vi.setSystemTime(new Date(sonrakiGun + 'T09:00:00Z'));
    const once = await oku<CariMutabakat>(`cariler/${musteri}/mutabakat`);
    expect(once.bakiye).toEqual({});
    expect(once.kalemler.find(k => k.fisId === s.id)).toMatchObject({ kalan: '1000.00', gecikmis: true });
    expect(once.kalemler.find(k => k.fisId === t.id)?.kalan).toBe('-1000.00');
    const bakiyeler = m.bakiyeler();
    await yaz('fis/mahsup', { pozitifFisId: s.id, negatifFisId: t.id, birim: 'TRY', miktar: '1000', aciklama: 'Tahsilatın satışa tahsisi' });
    expect(m.cariMutabakat(musteri).kalemler.every(k => k.kalan === '0.00' && !k.gecikmis)).toBe(true);
    expect(m.bakiyeler()).toEqual(bakiyeler);
    expect(m.karRaporu().tamFaaliyetSonucuTL).toBe('200.00');
  });

  it('HAS borcu kur değişse de sabit kalır, fiziksel tahsilat ve iade özgün miktarı korur', async () => {
    m.kurKaydet([{ kod: 'HAS', alis: '2990', satis: '3000' }], 'Senaryo kuru');
    const a = await alis([parca('Has vadeli ürün', '2400', '3000')]);
    const id = urunIds(a)[0];
    const s = await yaz('fis/satis', { cariId: musteri, kalemler: [{ urunId: id }], hurdalar: [], odemeler: [], kalanBirimi: 'HAS', beklenenHasSatis: '3000.00' });
    expect(m.cariEkstre(musteri).bakiye).toEqual({ HAS: '1.000' });
    vi.setSystemTime(new Date(sonrakiGun + 'T09:00:00Z'));
    m.kurKaydet([{ kod: 'HAS', alis: '5990', satis: '6000' }], 'İkinci gün kuru');
    await yaz('fis/cari', { cariId: musteri, yon: 'al', tur: 'altin', birim: 'HAS', miktar: '1', tahsisler: [{ fisId: s.id, miktar: '1' }], aciklama: 'Fiziksel has tahsilatı' });
    const i = await yaz('fis/iade', { satisFisId: s.id, kalemler: [{ urunId: id, miktar: '1' }], hesap: 'CARI', aciklama: 'Has vadeli ürün geri geldi' });
    expect(i.ozet.miktar).toBe('1');
    expect(m.cariEkstre(musteri).bakiye).toEqual({ HAS: '-1.000' });
    await yaz('fis/cari', { cariId: musteri, yon: 'ver', tur: 'altin', birim: 'HAS', miktar: '1', tahsisler: [{ fisId: i.id, miktar: '1' }], aciklama: 'Aynı has miktarı iade edildi' });
    expect(m.cariEkstre(musteri).bakiye).toEqual({});
    expect(m.urunler().find(u => u.barkod === 'HAS-ALTIN')?.miktar).toBe('0');
    expect(m.urun(id).miktar).toBe('1');
    expect(m.rapor().kasa.TRY).toBe('10000.00');
    expect(m.karRaporu().tamFaaliyetSonucuTL).toBe('0.00');
  });

  it('HAS borcuna TL tahsilatın otomatik dönüşüm olmadığını ve aynı birim mahsup sınırını kanıtlar', async () => {
    m.kurKaydet([{ kod: 'HAS', alis: '2990', satis: '3000' }], 'Satış kuru');
    const a = await alis([parca('TL ile kapatılmak istenen HAS borcu', '2400', '3000')]);
    const s = await yaz('fis/satis', { cariId: musteri, kalemler: [{ urunId: urunIds(a)[0] }], hurdalar: [], odemeler: [], kalanBirimi: 'HAS', beklenenHasSatis: '3000.00' });
    vi.setSystemTime(new Date(sonrakiGun + 'T09:00:00Z'));
    m.kurKaydet([{ kod: 'HAS', alis: '5990', satis: '6000' }], 'Tahsilat günü kuru');
    const t = await yaz('fis/cari', { cariId: musteri, yon: 'al', tur: 'para', birim: 'TRY', miktar: '6000', yontem: 'nakit', aciklama: '1 has borcu için TL alındı' });
    // Bu kayıt bir döviz/altın mahsup komutu değildir: iki ayrı birim açık kalır.
    expect(m.cariEkstre(musteri).bakiye).toEqual({ HAS: '1.000', TRY: '-6000.00' });
    expect(m.rapor().kasa.TRY).toBe('16000.00');
    const once = m.cariMutabakat(musteri);
    const r = await app.inject({ method: 'POST', url: '/api/fis/mahsup', headers: { 'idempotency-key': randomUUID() }, payload: { pozitifFisId: s.id, negatifFisId: t.id, birim: 'HAS', miktar: '1', aciklama: 'Birimler arası kapama denemesi' } });
    expect(r.statusCode).toBe(400);
    expect(r.body).toContain('Aynı birimde');
    expect(m.cariMutabakat(musteri)).toEqual(once);
    expect(m.karRaporu().tamFaaliyetSonucuTL).toBe('600.00');
  });

  it('hurda/döviz/nakit takasını tutturur; hurda çıkışının satış kapsamı sınırını görünür kılar', async () => {
    m.kurKaydet([{ kod: 'HAS', alis: '4000', satis: '4100' }, { kod: 'USD', alis: '40', satis: '41' }], 'Senaryo kuru');
    const a = await alis([parca('Takas ürünü', '8000', '10000')]);
    await yaz('fis/satis', { cariId: null, kalemler: [{ urunId: urunIds(a)[0] }], hurdalar: [{ ayar: '22', gram: '2', milyem: '910', beklenenTutar: '7280.00' }], odemeler: [{ yontem: 'nakit', birim: 'USD', miktar: '50', beklenenTutar: '2000.00' }, { yontem: 'nakit', birim: 'TRY', miktar: '720' }], kalanBirimi: 'TRY' });
    // 2 × 0,910 × 4000 + 50 × 40 + 720 = 10000.
    expect(m.rapor().kasa).toEqual({ TRY: '10720.00', USD: '50.00' });
    const hurda = m.urunler().find(u => u.tur === 'gram' && u.miktar === '2')!;
    expect(hurda.milyem).toBe(910);
    expect(m.karRaporu().tamFaaliyetSonucuTL).toBe('2000.00');
    expect(m.urunAlisMaliyeti(hurda.id)).toBeNull();
    const once = m.fisler().length;
    const satis = await app.inject({ method: 'POST', url: '/api/fis/satis', headers: { 'idempotency-key': randomUUID() }, payload: { cariId: tedarikci, kalemler: [{ urunId: hurda.id, miktar: '2' }], hurdalar: [], odemeler: [], kalanBirimi: 'TRY' } });
    expect(satis.statusCode).toBe(400);
    expect(satis.body).toContain('Hurda / has partisi tezgâhtan satılmaz');
    expect(m.fisler()).toHaveLength(once);
    expect(m.urun(hurda.id).miktar).toBe('2');
    // Mevcut alternatif: fiziksel çıkış ve ayrı HAS cari alacağı; TL satış geliri değildir.
    await yaz('fis/cari', { cariId: tedarikci, yon: 'ver', tur: 'hurda', ayar: '22', stokUrunId: hurda.id, miktar: '2', aciklama: 'Toptancıya hurda teslimi' });
    expect(m.urun(hurda.id).miktar).toBe('0');
    expect(m.cariEkstre(tedarikci).bakiye).toEqual({ TRY: '-8000.00', HAS: '1.820' });
    expect(m.karRaporu()).toMatchObject({ satisGeliriTL: '10000.00', eksikMaliyetSatir: 0, tamFaaliyetSonucuTL: '2000.00' });
  });
});
