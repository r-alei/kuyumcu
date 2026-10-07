import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import type { MalAlisGirdisi } from '../src/shared/malAlisi';
import { Yedekler } from '../src/server/yedek';
import { urunOlcusu } from '../src/shared/urunOlcu';

let m: Magaza; let app: FastifyInstance; let cariId: string;
beforeEach(() => {
  m = new Magaza(':memory:'); app = uygulamaKur(m);
  cariId = m.cariEkle({ ad: 'Tedarikçi', tur: 'toptanci' }).id;
});
afterEach(async () => { await app.close(); m.kapat(); vi.useRealTimers(); });
const girdi = (ek: Partial<MalAlisGirdisi> = {}): MalAlisGirdisi => ({ cariId, birim: 'TRY',
  kalemler: [
    { ad: 'Bilezik', grupId: null, ayar: '22', gram: '5', yontem: 'sabit', deger: '1400', bedel: '900', iscilik: '100' },
    { ad: 'Yüzük', grupId: null, ayar: '14', gram: '4', yontem: 'sabit', deger: '2600', bedel: '1800', iscilik: '200' },
  ], odeme: '500', odemeYontemi: 'nakit', masrafTL: '30', masrafHesap: 'KASA', belgeNo: 'TED-123', aciklama: 'Vitrin alışı', ...ek });
const sat = (urunId: string, tutar = '1400') => m.satis({ cariId: null, kalemler: [{ urunId }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: tutar }], kalanBirimi: 'TRY' });

describe('mal alışı, maliyet ve satış zinciri', () => {
  it('çoklu mal girişini tek fişle stok/cari/kasa ve maliyete kaydeder', () => {
    m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '5000', aciklama: 'Devir' });
    const f = m.malAlis(girdi());
    expect(f.tur).toBe('malAlis'); expect(f.ozet.toplam).toBe('3000'); expect(f.ozet.toplamTL).toBe('3030.00');
    expect(m.cariEkstre(cariId).bakiye).toEqual({ TRY: '-2500.00' }); expect(m.rapor().kasa.TRY).toBe('4470.00');
    const satirlar = f.ozet.satirlar as any[];
    expect(satirlar.map(k => k.barkod)).toEqual(['KY000001', 'KY000002']);
    expect(satirlar.map(k => k.masrafPayiTL)).toEqual(['10.00', '20.00']);
    expect(satirlar.map(k => k.toplamTL)).toEqual(['1010.00', '2020.00']);
    for (const k of satirlar) { expect(m.urun(k.urunId).miktar).toBe('1'); expect(m.urunAlisMaliyeti(k.urunId)!.kaynakFisId).toBe(f.id); }
    expect(m.fisler().length).toBe(2);
  });

  it('satış maliyetini fiyat ve kur değişse de sabit tutar; iptal/yeniden satışta korur', () => {
    const alis = m.malAlis(girdi({ odeme: '0' })); const id = (alis.ozet.satirlar as any[])[0].urunId;
    const f = sat(id);
    expect((f.ozet.satirlar as any[])[0].maliyet.toplamTL).toBe('1010.00');
    expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('390.00');
    expect(()=>m.urunGuncelle(id, { gram: '6', deger: '1700' })).toThrow(/stoktaki/);
    expect(m.urun(id).deger).toBe('1400');
    m.urunGuncelle(id, { deger: '1700' });
    m.kurKaydet([{ kod: 'HAS', alis: '5000', satis: '5100' }], 'Yeni kur');
    expect((m.fis(f.id).ozet.satirlar as any[])[0].maliyet.toplamTL).toBe('1010.00');
    expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('390.00');
    m.ters(f.id); expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('0.00');
    expect(m.urunAlisMaliyeti(id)!.toplamTL).toBe('1010.00');
    m.urunGuncelle(id,{gram:'6',olcuDuzeltme:{aciklama:'Terazi kaydı düzeltildi',beklenen:urunOlcusu(m.urun(id))}});
    expect(m.urunAlisMaliyeti(id)!.toplamTL).toBe('1010.00');
    sat(id, '1700'); expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('690.00');
  });

  it('kuru alış anında saklar; döviz borcunu TL’ye dönüştürmez', () => {
    m.kurKaydet([{ kod: 'USD', alis: '41', satis: '42' }], 'Alış kuru');
    const f = m.malAlis(girdi({ birim: 'USD', odeme: '10', odemeYontemi: 'banka', masrafTL: '0', kalemler: [{ ...girdi().kalemler[0], bedel: '20', iscilik: '1' }] }));
    expect(m.cariEkstre(cariId).bakiye).toEqual({ USD: '-11.00' }); expect(m.rapor().banka.USD).toBe('-10.00');
    const id = (f.ozet.satirlar as any[])[0].urunId;
    expect(m.urunAlisMaliyeti(id)!.toplamTL).toBe('882.00');
    m.kurKaydet([{ kod: 'USD', alis: '49', satis: '50' }], 'Sonraki kur');
    sat(id); expect(m.maliyetRaporu().bilinenMaliyetTL).toBe('882.00'); expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('518.00');
  });

  it('hasla mal alışı borcunu ve fiziksel has ödemesini ayrı kaydeder', () => {
    m.kurKaydet([{ kod: 'HAS', alis: '3950', satis: '4000' }], 'Kur');
    m.cariIslem({ cariId, yon: 'al', tur: 'altin', birim: 'HAS', miktar: '1' });
    const f = m.malAlis(girdi({ birim: 'HAS', odeme: '0.5', masrafTL: '0', kalemler: [{ ...girdi().kalemler[0], bedel: '2', iscilik: '0' }] }));
    expect(f.ozet.kalan).toBe('1.5'); expect(f.ozet.toplamTL).toBe('8000.00');
    expect(m.cariEkstre(cariId).bakiye).toEqual({ HAS: '-2.500' });
    expect(m.urunler().find(u => u.barkod === 'HAS-ALTIN')!.miktar).toBe('0.5');
  });

  it('maliyeti bilinmeyen eski stok için tam kâr toplamı üretmez', () => {
    const { urun } = m.urunEkle({ ad: 'Eski yüzük', grupId: null, ayar: '14', gram: '3', yontem: 'sabit', deger: '1400' });
    const f = sat(urun.id); expect((f.ozet.satirlar as any[])[0].maliyet).toBeNull();
    expect(m.maliyetRaporu().eksikSatir).toBe(1); expect(m.maliyetRaporu().tamBrutFarkTL).toBeNull();
    expect(m.maliyetRaporu().eksikGelirTL).toBe('1400.00');
    expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('0.00');
  });

  it('bayat kur ve yetersiz fiziksel has ödemesinde alışın tamamını geri alır', () => {
    m.kurKaydet([{ kod: 'USD', alis: '41', satis: '42' }], 'Eski kur', '2020-01-01T10:00:00Z');
    expect(() => m.malAlis(girdi({ birim: 'USD', odeme: '0' }))).toThrow(/güncellenmiş/);
    m.kurKaydet([{ kod: 'HAS', alis: '3950', satis: '4000' }], 'Geçerli kur');
    expect(() => m.malAlis(girdi({ birim: 'HAS', odeme: '0.5', kalemler: [{ ...girdi().kalemler[0], bedel: '2', iscilik: '0' }] }))).toThrow(/stok yetersiz/);
    expect(m.fisler().length).toBe(0); expect(m.urunler().filter(u => u.tur === 'tekil').length).toBe(0);
    expect(m.cariEkstre(cariId).bakiye).toEqual({});
  });

  it('satılmış ürünün alışını iptal etmez; satış geri alındığında alış tam terslenir', () => {
    const alis = m.malAlis(girdi()); const id = (alis.ozet.satirlar as any[])[0].urunId; const satis = sat(id);
    const once = m.fisler().length;
    expect(() => m.ters(alis.id)).toThrow(/stok yetersiz/); expect(m.fisler().length).toBe(once); expect(m.fis(alis.id).tersFisId).toBeNull();
    m.ters(satis.id); m.ters(alis.id);
    expect(m.cariEkstre(cariId).bakiye).toEqual({}); expect(m.rapor().kasa).toEqual({});
    for (const k of alis.ozet.satirlar as any[]) expect(m.urun(k.urunId).miktar).toBe('0');
  });

  it('sonraki gün satış iptalini o günün negatif maliyeti olarak raporlar', () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-10-05T10:00:00Z'));
    const alis = m.malAlis(girdi({ odeme: '0' })); const f = sat((alis.ozet.satirlar as any[])[0].urunId);
    vi.setSystemTime(new Date('2026-10-06T10:00:00Z')); m.ters(f.id);
    expect(m.maliyetRaporu('2026-10-05', '2026-10-05').bilinenBrutFarkTL).toBe('390.00');
    expect(m.maliyetRaporu('2026-10-06', '2026-10-06').bilinenBrutFarkTL).toBe('-390.00');
    expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('0.00');
  });

  it('ikinci satırda hata olursa ürün/cari/kasa/maliyet ve fişin tamamını geri alır', () => {
    const g = girdi(); g.kalemler[1].gram = '0';
    expect(() => m.malAlis(g)).toThrow(); expect(m.fisler().length).toBe(0); expect(m.cariEkstre(cariId).bakiye).toEqual({});
    expect(m.urunler().filter(u => u.tur === 'tekil').length).toBe(0);
    expect(m.db.prepare('SELECT count(*) AS n FROM alis_maliyeti').get()!.n).toBe(0);
    expect(() => m.malAlis(girdi({ odeme: '3001' }))).toThrow(/aşamaz/);
    expect(m.urunler().filter(u => u.tur === 'tekil').length).toBe(0);
  });

  it('aynı alış isteği iki kez geldiğinde tek fiş ve tek maliyet seti yazar', async () => {
    const headers = { 'idempotency-key': randomUUID() }; const payload = girdi();
    const [a, b] = await Promise.all([app.inject({ method: 'POST', url: '/api/fis/mal-alis', payload, headers }), app.inject({ method: 'POST', url: '/api/fis/mal-alis', payload, headers })]);
    expect(a.statusCode).toBe(200); expect(b.json()).toEqual(a.json()); expect(m.fisler().length).toBe(1);
    expect(m.db.prepare('SELECT count(*) AS n FROM alis_maliyeti').get()!.n).toBe(2);
    const bozuk = await app.inject({ method: 'POST', url: '/api/fis/mal-alis', payload: { ...payload, birim: 'CEYREK' }, headers: { 'idempotency-key': randomUUID() } }); expect(bozuk.statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/api/maliyet-raporu?baslangic=2026-10-06&bitis=2026-10-05' })).statusCode).toBe(400);
  });

  it('satır masraf dağılımı kuruş farkıyla dahi toplamı tam tutar', () => {
    const k = girdi().kalemler[0];
    const f = m.malAlis(girdi({ kalemler: [1, 2, 3].map(i => ({ ...k, ad: `Ürün ${i}`, bedel: '1', iscilik: '0' })), odeme: '0', masrafTL: '0.02' }));
    expect(f.ozet.toplamTL).toBe('3.02'); expect((f.ozet.satirlar as any[]).map(k => k.masrafPayiTL)).toEqual(['0.01', '0.01', '0.00']);
    expect((f.ozet.satirlar as any[]).map(k => k.toplamTL)).toEqual(['1.01', '1.01', '1.00']);
  });

  it('manuel stoktan tekrar giren ürüne eski maliyeti otomatik taşımaz', () => {
    const f = m.malAlis(girdi({ odeme: '0' })); const id = (f.ozet.satirlar as any[])[0].urunId;
    m.stokDuzeltme({ urunId: id, miktar: '-1', aciklama: 'Çıkış sayımı' });
    m.stokDuzeltme({ urunId: id, miktar: '1', aciklama: 'Yeni sayım girişi' });
    expect(m.urunAlisMaliyeti(id)).toBeNull(); sat(id); expect(m.maliyetRaporu().eksikSatir).toBe(1);
  });

  it('alış maliyeti veritabanında değiştirilemez/silinemez', () => {
    m.malAlis(girdi({ odeme: '0' }));
    expect(() => m.db.exec("UPDATE alis_maliyeti SET ozet='{}'")).toThrow(/değiştirilemez/);
    expect(() => m.db.exec('DELETE FROM alis_maliyeti')).toThrow(/silinemez/);
  });

  it('v3 yedek ve kurtarma satış maliyetlerini korur', () => {
    const kok = mkdtempSync(join(tmpdir(), 'kuyumcu-maliyet-')); const disk = new Magaza(join(kok, 'kuyumcu.db'));
    try {
      const c = disk.cariEkle({ ad: 'Toptancı', tur: 'toptanci' }); const f = disk.malAlis(girdi({ cariId: c.id, odeme: '0' }));
      const id = (f.ozet.satirlar as any[])[0].urunId;
      disk.satis({ cariId: null, kalemler: [{ urunId: id }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '1400' }], kalanBirimi: 'TRY' });
      const yedekler = new Yedekler(disk); const yedek = yedekler.olustur(); expect(yedek.kontrol.surum).toBe(15); expect(yedek.kontrol.ozet.alisMaliyeti).toBe(2);
      const kopya = new Magaza(yedekler.kurtar(yedek.ad).dosya);
      try { expect(kopya.maliyetRaporu().bilinenBrutFarkTL).toBe('390.00'); expect(kopya.cariEkstre(c.id).bakiye).toEqual({ TRY: '-3000.00' }); }
      finally { kopya.kapat(); }
    } finally { disk.kapat(); rmSync(kok, { recursive: true, force: true }); }
  });
});
