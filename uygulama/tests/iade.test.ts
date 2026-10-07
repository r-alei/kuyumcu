import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
let m: Magaza; let id: string; let tedarikci: string;
beforeEach(() => {
  m = new Magaza(':memory:'); tedarikci = m.cariEkle({ ad: 'Toptancı', tur: 'toptanci' }).id;
  id = m.urunler().find(u => u.birim === 'CEYREK')!.id;
  m.kurKaydet([{ kod: 'CEYREK', alis: '90', satis: '100' }, { kod: 'HAS', alis: '3950', satis: '4000' }], 'Kur');
  m.malAlis({ cariId: tedarikci, birim: 'TRY', kalemler: [{ stokUrunId: id, miktar: '3', ad: 'Çeyrek', grupId: null, ayar: '', gram: '0', bedel: '100', iscilik: '0' }], odeme: '0', odemeYontemi: 'nakit', masrafTL: '0', masrafHesap: 'KASA', belgeNo: '', aciklama: 'Alış' });
});
afterEach(() => { m.kapat(); vi.useRealTimers(); });
const sat = (miktar = '3', cariId: string | null = null, kalanBirimi: 'TRY' | 'HAS' = 'TRY') => m.satis({ cariId, kalemler: [{ urunId: id, miktar }], hurdalar: [], odemeler: cariId ? [] : [{ yontem: 'nakit', birim: 'TRY', miktar: String(Number(miktar) * 100) }], kalanBirimi, beklenenHasSatis: kalanBirimi === 'HAS' ? m.kurlar().HAS!.satis : undefined });
const iade = (satisFisId: string, miktar = '1', hesap: 'KASA' | 'BANKA' | 'CARI' = 'KASA') => m.iade({ satisFisId, kalemler: [{ urunId: id, miktar }], hesap, aciklama: 'Müşteri iadesi' });

describe('kısmi iade ve özgün satış mutabakatı', () => {
  it('ara iade iptalinden sonra aynı boşluğun maliyet kuruşunu geri kullanır', () => {
    const f=sat(); const a=iade(f.id), b=iade(f.id), c=iade(f.id);
    m.ters(b.id); const d=iade(f.id);
    expect((d.ozet.satirlar as any[])[0].maliyet.toplamTL).toBe('33.34');
    expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('0.00');
    expect([a,c,d].reduce((s,f)=>s+Number((f.ozet.satirlar as any[])[0].maliyet.toplamTL),0)).toBe(100);
  });
  it('has caride üç kısmi iade tam satışın has toplamına eşittir', () => {
    m.kurKaydet([{kod:'HAS',alis:'2990',satis:'3000'}],'Kur');
    const c=m.cariEkle({ad:'Müşteri',tur:'musteri'}), f=sat('3',c.id,'HAS');
    const iadeler=[iade(f.id,'1','CARI'),iade(f.id,'1','CARI'),iade(f.id,'1','CARI')];
    expect(iadeler.map(f=>f.ozet.miktar)).toEqual(['0.033','0.034','0.033']);
    expect(m.cariEkstre(c.id).bakiye).toEqual({});
  });
  it('farklı ürün satırlarının has yuvarlaması toplam cari kalıntısı bırakmaz', () => {
    m.kurKaydet([{kod:'HAS',alis:'5990',satis:'6000'}],'Kur');
    const u=m.urunEkle({ad:'Sabit yüzük',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun;
    const c=m.cariEkle({ad:'Müşteri',tur:'musteri'});
    const f=m.satis({cariId:c.id,kalemler:[{urunId:id,miktar:'1'},{urunId:u.id}],hurdalar:[],odemeler:[],kalanBirimi:'HAS',beklenenHasSatis:'6000.00'});
    expect(m.cariEkstre(c.id).bakiye.HAS).toBe('0.033');
    const a=iade(f.id,'1','CARI');
    const b=m.iade({satisFisId:f.id,kalemler:[{urunId:u.id,miktar:'1'}],hesap:'CARI',aciklama:'İade'});
    expect([a.ozet.miktar,b.ozet.miktar]).toEqual(['0.017','0.016']);
    expect(m.cariEkstre(c.id).bakiye).toEqual({});
  });
  it('üç kısmi iadede miktar, bedel ve maliyet kuruş toplamını tam geri alır', () => {
    const f = sat(); const iadeler = [iade(f.id), iade(f.id), iade(f.id)];
    expect(iadeler.map(f => (f.ozet.satirlar as any[])[0].maliyet.toplamTL)).toEqual(['33.33', '33.34', '33.33']);
    expect(m.urun(id).miktar).toBe('3'); expect(m.rapor().kasa).toEqual({});
    expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('0.00'); expect(m.gunSonu().satisToplam).toBe('0.00');
    expect(() => iade(f.id)).toThrow(/aşıyor/);
  });
  it('aktif iadesi olan satışın tümden iptalini engeller', () => {
    const f = sat(); const geri = iade(f.id);
    expect(() => m.ters(f.id)).toThrow(/aktif iadeleri/);
    m.ters(geri.id); expect(m.urun(id).miktar).toBe('0');
    expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('200.00');
    m.ters(f.id); expect(m.maliyetRaporu().bilinenBrutFarkTL).toBe('0.00');
  });
  it('iade sonrası yeniden satılan partide maliyeti korur; tüketilen iadeyi iptal etmez', () => {
    const f = sat(); const geri = iade(f.id); const tekrar = sat('1');
    expect((tekrar.ozet.satirlar as any[])[0].maliyet.toplamTL).toBe('33.33');
    expect(() => m.ters(geri.id)).toThrow(/stok yetersiz/);
    expect(m.fis(geri.id).tersFisId).toBeNull();
    m.ters(tekrar.id);
    // Yeniden satışın iptali miktarı geri getirir, aynı iade girişinin tüketimini çözer.
    expect(m.urun(id).miktar).toBe('1');
    m.ters(geri.id); expect(m.urun(id).miktar).toBe('0');
  });
  it('TL ve has caride özgün satışın birimini ve kurunu kullanır', () => {
    const c = m.cariEkle({ ad: 'Müşteri', tur: 'musteri' }); const f = sat('1', c.id);
    iade(f.id, '1', 'CARI'); expect(m.cariEkstre(c.id).bakiye).toEqual({});
    const h = sat('1', c.id, 'HAS'); expect(m.cariEkstre(c.id).bakiye.HAS).toBe('0.025');
    m.kurKaydet([{ kod: 'HAS', alis: '7900', satis: '8000' }], 'Yeni kur');
    const geri = iade(h.id, '1', 'CARI'); expect(geri.ozet.birim).toBe('HAS'); expect(geri.ozet.miktar).toBe('0.025');
    expect(m.cariEkstre(c.id).bakiye).toEqual({});
  });
  it('iade gününü geçmiş satış gününden ayırır', () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-10-05T10:00:00Z'));
    m.kurKaydet([{ kod: 'CEYREK', alis: '90', satis: '100' }], 'Kur'); const f = sat();
    vi.setSystemTime(new Date('2026-10-06T10:00:00Z')); iade(f.id);
    expect(m.gunSonu('2026-10-05').satisToplam).toBe('300.00'); expect(m.gunSonu('2026-10-06').satisToplam).toBe('-100.00');
    expect(m.maliyetRaporu('2026-10-06', '2026-10-06').bilinenBrutFarkTL).toBe('-66.67');
  });
  it('mükerrer API isteğinde yalnız bir iade kaydeder ve aşan miktarı reddeder', async () => {
    const f = sat(); const app = uygulamaKur(m); const headers = { 'idempotency-key': randomUUID() };
    const payload = { satisFisId: f.id, kalemler: [{ urunId: id, miktar: '1' }], hesap: 'KASA', aciklama: 'İade' };
    try {
      const [a,b] = await Promise.all([app.inject({ method: 'POST', url: '/api/fis/iade', payload, headers }), app.inject({ method: 'POST', url: '/api/fis/iade', payload, headers })]);
      expect(a.statusCode).toBe(200); expect(b.json()).toEqual(a.json()); expect(m.urun(id).miktar).toBe('1');
      const once = m.fisler().length;
      const bad = await app.inject({ method: 'POST', url: '/api/fis/iade', payload: { ...payload, kalemler: [{ urunId: id, miktar: '3' }] }, headers: { 'idempotency-key': randomUUID() } });
      expect(bad.statusCode).toBe(400); expect(m.fisler().length).toBe(once);
    } finally { await app.close(); }
  });
});
