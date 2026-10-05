import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';
import type { KapanisGirdisi } from '../src/shared/kapanis';
let m:Magaza;
beforeEach(()=>{vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-10-05T10:00:00Z'));m=new Magaza(':memory:');});
afterEach(()=>{m.kapat();vi.useRealTimers();});
const para=(miktar='100',hesap:'KASA'|'BANKA'='KASA',birim:'TRY'|'USD'='TRY')=>m.kasaIslem({tur:'acilis',hesap,birim,miktar,aciklama:'Devir'});
const g=(miktar='100'):KapanisGirdisi=>({baslangic:'2026-10-05',bitis:'2026-10-05',sayim:[{hesap:'KASA',birim:'TRY',miktar}],aciklama:'Kapanış',farkAciklama:''});
describe('gün ve dönem kapanışı',()=>{
  it('iş gününü Türkiye gece yarısında değiştirir; UTC günü aynıyken sonraki gün açıktır',()=>{
    para();m.kapanisKaydet(g());vi.setSystemTime(new Date('2026-10-05T22:00:00Z'));
    const f=para('10');expect(f.tarih).toBe('2026-10-06');
    expect(m.gunSonu('2026-10-05').tarihSonuKasa.TRY).toBe('100.00');
    expect(m.gunSonu('2026-10-06').tarihSonuKasa.TRY).toBe('110.00');
  });
  it('kapalı bugüne bütün mali komutları ve doğrudan fiş eklemeyi engeller',()=>{
    para();m.kapanisKaydet(g());const once=m.fisler().length;
    expect(()=>para('20')).toThrow(/tarih kapalı/);expect(()=>m.ters(m.fisler()[0].id,'İptal')).toThrow(/tarih kapalı/);
    const c=m.cariEkle({ad:'Müşteri',tur:'musteri'});
    expect(()=>m.cariAcilis({cariId:c.id,birim:'TRY',miktar:'30',yon:'alacak',aciklama:'Devir'})).toThrow(/tarih kapalı/);
    expect(()=>m.urunEkle({ad:'Ürün',grupId:null,ayar:'22',gram:'2'})).toThrow(/tarih kapalı/);
    expect(m.urunler().some(u=>u.ad==='Ürün')).toBe(false);expect(m.fisler()).toHaveLength(once);
    expect(()=>m.db.prepare("INSERT INTO fis(id,no,tur,cari_id,tarih,zaman,aciklama,ozet,kurlar) VALUES('deneme',99,'kasa',NULL,'2026-10-05','2026-10-05T12:00:00Z','test','{}','{}')").run()).toThrow(/Kapalı tarihe/);
  });
  it('sonraki gün iptali eski kapanışın bakiye ve rapor kopyasını değiştirmez',()=>{
    const f=para();const k=m.kapanisKaydet(g());const snapshot=JSON.stringify(k.snapshot);
    vi.setSystemTime(new Date('2026-10-06T10:00:00Z'));m.ters(f.id,'Ertesi gün iptali');
    expect(m.tarihliDefter('2026-10-05').hesapBakiyeleri.KASA.TRY).toBe('100.00');
    expect(m.tarihliDefter('2026-10-06').hesapBakiyeleri.KASA??{}).toEqual({});
    expect(m.gunSonu('2026-10-05').tarihSonuKasa.TRY).toBe('100.00');
    expect(m.gunSonu('2026-10-05').guncelKasa).toEqual({});
    expect(JSON.stringify(m.kapanislar()[0].snapshot)).toBe(snapshot);
    expect(m.kapanislar()[0].kapali).toBe(true);
  });
  it('açılış + dönem neti = kapanış; aralık tüm fişleri kapsar',()=>{
    vi.setSystemTime(new Date('2026-10-04T10:00:00Z'));para('200');
    vi.setSystemTime(new Date('2026-10-05T10:00:00Z'));para('100');
    const k=m.kapanisKaydet(g('300'));
    expect(k.snapshot.acilisHesapBakiyeleri.KASA.TRY).toBe('200.00');expect(k.snapshot.donemHareketleri.KASA.TRY).toBe('100.00');
    expect(k.snapshot.defter.hesapBakiyeleri.KASA.TRY).toBe('300.00');expect(k.snapshot.mutabakat[0].fark).toBe('0.00');
  });
  it('sayım farkı açıklama ister ve para hareketi üretmez; tüm para birimleri sayılmalı',()=>{
    para();para('50','BANKA','USD');
    expect(()=>m.kapanisKaydet(g())).toThrow(/her kasa\/banka/);
    const t={...g('90'),sayim:[...g('90').sayim,{hesap:'BANKA',birim:'USD' as const,miktar:'50'}]};
    expect(()=>m.kapanisKaydet(t)).toThrow(/gerekçesini/);
    const once=m.rapor();const k=m.kapanisKaydet({...t,farkAciklama:'Sayım eksiği inceleniyor'});
    expect(k.snapshot.mutabakat[0].fark).toBe('-10.00');expect(m.rapor()).toEqual(once);expect(m.fisler()).toHaveLength(2);
  });
  it('kapanış tekrarını, geçersiz tarih/sayım ve negatif fiziksel kasayı reddeder',()=>{
    para();expect(()=>m.kapanisKaydet({...g(),bitis:'2026-10-06'})).toThrow(/gelecekte/);
    expect(()=>m.kapanisKaydet({...g(),baslangic:'2026-02-30'})).toThrow(/geçersiz/);
    expect(()=>m.kapanisKaydet({...g(),sayim:[...g().sayim,...g().sayim]})).toThrow(/iki kez/);
    expect(()=>m.kapanisKaydet(g('-1'))).toThrow(/negatif/);
    expect(()=>m.kapanisKaydet(g('100.001'))).toThrow(/ondalık/);
    m.kapanisKaydet(g());expect(()=>m.kapanisKaydet(g())).toThrow(/zaten kapalı/);
    expect(()=>m.db.prepare('UPDATE kapanis SET snapshot=?').run('{}')).toThrow(/değiştirilemez/);
    expect(()=>m.db.prepare('DELETE FROM kapanis').run()).toThrow(/silinemez/);
  });
  it('yeniden açma geçmişi korunur; üst dönem kilidi diğer kapanış açılsa da sürer',()=>{
    para();const gun=m.kapanisKaydet(g());const ay=m.kapanisKaydet({...g(),baslangic:'2026-10-01'});
    m.kapanisAc(gun.id,'Düzeltme');expect(()=>para()).toThrow(/tarih kapalı/);
    m.kapanisAc(ay.id,'Üst dönem düzeltmesi');para('10');
    expect(m.kapanislar().every(r=>!r.kapali)).toBe(true);expect(m.kapanislar().find(r=>r.id===gun.id)?.olaylar[0].aciklama).toBe('Düzeltme');
    const yeniden=m.kapanisKaydet(g('110'));expect(yeniden.id).not.toBe(gun.id);expect(m.kapanislar().find(r=>r.id===gun.id)?.snapshot.defter.hesapBakiyeleri.KASA.TRY).toBe('100.00');
  });
  it('API mükerrer kapanışı bir kez yazar ve muhasebenin yeniden açmasını reddeder',async()=>{
    const kimlik=new Kimlik(m.db);const yonetici=kimlik.ekle({ad:'Yönetici',giris:'yonetici',parola:'Test-parola-123456',rol:'yonetici'},null,true);
    kimlik.ekle({ad:'Muhasebe',giris:'muhasebe',parola:'Test-parola-123456',rol:'muhasebe'},yonetici);const token=kimlik.giris('muhasebe','Test-parola-123456','127.0.0.1').token;
    para();const app=uygulamaKur(m,{kimlik:true});const headers={cookie:'kuyumcu-oturum='+token,'idempotency-key':randomUUID()};
    try{const a=await app.inject({method:'POST',url:'/api/fis/kapanis',payload:g(),headers});expect(a.statusCode).toBe(200);
      const b=await app.inject({method:'POST',url:'/api/fis/kapanis',payload:g(),headers});expect(b.json()).toEqual(a.json());expect(m.kapanislar()).toHaveLength(1);
      expect((await app.inject({method:'POST',url:`/api/fis/kapanis/${a.json().id}/ac`,payload:{aciklama:'Aç'},headers:{...headers,'idempotency-key':randomUUID()}})).statusCode).toBe(403);
      const adminHeaders={cookie:'kuyumcu-oturum='+kimlik.giris('yonetici','Test-parola-123456','127.0.0.1').token,'idempotency-key':randomUUID()};
      expect((await app.inject({method:'POST',url:`/api/fis/kapanis/${a.json().id}/ac`,payload:{aciklama:'Düzeltme'},headers:adminHeaders})).statusCode).toBe(200);
      expect(m.kapanislar()[0].kapali).toBe(false);expect(kimlik.gunluk().filter(r=>r.islem==='POST /api/fis/kapanis')).toHaveLength(1);
    }finally{await app.close();}
  });
});
