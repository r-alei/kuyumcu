import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { cikisMaliyeti } from '../src/server/partiMaliyeti';
import type { MalAlisGirdisi } from '../src/shared/malAlisi';
let m: Magaza; let cariId: string; let ziynetId: string;
beforeEach(() => { m = new Magaza(':memory:'); cariId = m.cariEkle({ ad: 'Toptancı', tur: 'toptanci' }).id; ziynetId = m.urunler().find(u => u.birim === 'CEYREK')!.id; m.kurKaydet([{ kod: 'CEYREK', alis: '59', satis: '60' }], 'Kur'); });
afterEach(() => m.kapat());
const al = (miktar: string, bedel: string, id = ziynetId) => m.malAlis({ cariId, birim: 'TRY', kalemler: [{ stokUrunId: id, miktar, ad: 'Parti', grupId: null, ayar: '', gram: '0', bedel, iscilik: '0' }], odeme: '0', odemeYontemi: 'nakit', masrafTL: '0', masrafHesap: 'KASA', belgeNo: '', aciklama: 'Parti alışı' } as MalAlisGirdisi);
const sat = (miktar: string) => m.satis({ cariId: null, kalemler: [{ urunId: ziynetId, miktar }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: String(Number(miktar) * 60) }], kalanBirimi: 'TRY' });

describe('parti FIFO ve maliyet koruması', () => {
  it('iki alıştan satış miktarına göre maliyet taşır, iptal FIFO katmanlarını geri getirir', () => {
    al('10', '100'); al('10', '200'); const f = sat('12');
    const k = (f.ozet.satirlar as any[])[0]; expect(k.maliyet.toplamTL).toBe('140.00');
    expect(k.maliyetTahsisleri.map((t: any) => t.miktar)).toEqual(['10', '2']);
    expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('580.00');
    m.ters(f.id); expect(m.urun(ziynetId).miktar).toBe('20');
    expect((sat('1').ozet.satirlar as any[])[0].maliyet.toplamTL).toBe('10.00');
  });
  it('tüketilmiş alışın iptalinde diğer partinin stokunu kullanmaz', () => {
    const ilk = al('10', '100'); al('10', '200'); sat('10');
    expect(m.urun(ziynetId).miktar).toBe('10');
    expect(() => m.ters(ilk.id)).toThrow(/kendi partisi/);
    expect(m.fis(ilk.id).tersFisId).toBeNull(); expect(m.urun(ziynetId).miktar).toBe('10');
  });
  it('eski bilinmeyen giriş sırada kalır, yeni bilinen giriş onu ezmez', () => {
    m.stokDuzeltme({ urunId: ziynetId, miktar: '5', aciklama: 'Eski stok' }); al('10', '200');
    expect((sat('6').ozet.satirlar as any[])[0].maliyet).toBeNull();
    expect(m.maliyetRaporu().eksikSatir).toBe(1);
    expect((sat('9').ozet.satirlar as any[])[0].maliyet.toplamTL).toBe('180.00');
  });
  it('gram partisinin kısmi maliyetini ve kalan kuruşu korur', () => {
    const id = m.urunler().find(u => u.barkod === 'HAS-ALTIN')!.id; al('3', '100', id);
    expect(cikisMaliyeti(m.db, id, '1').toplamTL).toBe('33.33');
    m.cariIslem({ cariId, tur: 'altin', birim: 'HAS', yon: 'ver', miktar: '1' });
    expect(cikisMaliyeti(m.db, id, '2').toplamTL).toBe('66.67');
    expect(m.db.prepare('SELECT count(*) AS n FROM stok_maliyet').get()!.n).toBe(1);
    expect(() => m.db.exec("UPDATE stok_maliyet SET ozet='[]'")).toThrow(/değiştirilemez/);
  });
});
