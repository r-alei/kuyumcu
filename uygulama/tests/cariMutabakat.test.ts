import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
let m: Magaza; let c: string;
beforeEach(()=>{ m=new Magaza(':memory:'); c=m.cariEkle({ad:'Cari',tur:'ikisi'}).id; });
afterEach(()=>m.kapat());
const borc=(miktar='100',yon:'alacak'|'borc'='alacak',birim:'TRY'|'USD'|'HAS'='TRY')=>m.cariAcilis({cariId:c,birim,yon,miktar,aciklama:'Devir'});
const odeme=(miktar='40',yon:'al'|'ver'='al')=>m.cariIslem({cariId:c,tur:'para',yon,birim:'TRY',miktar,yontem:'nakit',aciklama:'Ödeme'});
const esle=(p:string,n:string,miktar='40')=>m.mahsupKaydet({pozitifFisId:p,negatifFisId:n,birim:'TRY',miktar,aciklama:'Mahsup'});
describe('cari vade, ödeme tahsisi ve avans',()=>{
  it('kısmi tahsis bakiyeyi değiştirmez, fazla tahsilat açık avans kalır',()=>{
    const a=borc(); const b=odeme('150'); esle(a.id,b.id,'100');
    const r=m.cariMutabakat(c); expect(r.kalemler.map(a=>a.kalan)).toEqual(['0.00','-50.00']);
    expect(r.bakiye).toEqual(m.cariEkstre(c).bakiye); expect(r.bakiye.TRY).toBe('-50.00');
    expect(m.rapor().kasa.TRY).toBe('150.00');
    expect(()=>esle(a.id,b.id,'1')).toThrow(/aktif alacak/);
  });
  it('ödeme veya mahsup iptali kalan fişi açar; geçmiş silinmez',()=>{
    const a=borc(); const b=odeme(); const t=esle(a.id,b.id);
    m.mahsupIptal(t.id,'Yanlış eşleşme'); expect(m.cariMutabakat(c).kalemler[0].kalan).toBe('100.00');
    expect(()=>m.mahsupIptal(t.id,'Tekrar')).toThrow(/Aktif mahsup/);
    const t2=esle(a.id,b.id); m.ters(b.id,'Ödeme iptali');
    const r=m.cariMutabakat(c); expect(r.bakiye).toEqual(m.cariEkstre(c).bakiye);
    expect(r.kalemler).toHaveLength(1); expect(r.kalemler[0].kalan).toBe('100.00');
    expect(r.tahsisler.find(t=>t.id===t2.id)?.aktif).toBe(false);
    expect(m.db.prepare('SELECT COUNT(*) AS n FROM cari_tahsis').get()?.n).toBe(2);
  });
  it('tedarikçi borcunu ödeme ile kısmen kapatır',()=>{
    const a=borc('200','borc'); const b=odeme('75','ver'); esle(b.id,a.id,'75');
    expect(m.cariMutabakat(c).kalemler[0].kalan).toBe('-125.00');
    expect(m.cariMutabakat(c).bakiye).toEqual(m.cariEkstre(c).bakiye);
  });
  it('farklı cari/birim, fazla miktar ve hassasiyeti reddeder',()=>{
    const a=borc(); const b=odeme(); const d=borc('50','borc','USD');
    expect(()=>esle(a.id,b.id,'41')).toThrow(/aşıyor/);
    expect(()=>esle(a.id,b.id,'0.001')).toThrow(/ondalık/);
    expect(()=>esle(a.id,d.id)).toThrow(/aynı birimde/i);
    const diger=m.cariEkle({ad:'Diğer',tur:'musteri'});
    const f=m.cariIslem({cariId:diger.id,tur:'para',yon:'al',birim:'TRY',miktar:'10'});
    expect(()=>esle(a.id,f.id,'10')).toThrow(/aynı cari/);
    expect(m.cariMutabakat(c).tahsisler).toHaveLength(0);
  });
  it('fişle birlikte tahsis başarısızsa ödeme hareketini de geri alır',()=>{
    const a=borc(); const once=m.fisler().length;
    expect(()=>m.cariIslem({cariId:c,tur:'para',yon:'al',birim:'TRY',miktar:'10',tahsisler:[{fisId:a.id,miktar:'11'}]})).toThrow(/aşıyor/);
    expect(m.fisler()).toHaveLength(once); expect(m.rapor().kasa).toEqual({});
    m.cariIslem({cariId:c,tur:'para',yon:'al',birim:'TRY',miktar:'10',tahsisler:[{fisId:a.id,miktar:'10'}]});
    expect(m.cariMutabakat(c).kalemler[0].kalan).toBe('90.00');
  });
  it('vade son kayıtla değişir, önceki vade denetim geçmişinde kalır',()=>{
    const a=borc(); m.vadeKaydet({fisId:a.id,birim:'TRY',tarih:a.tarih,aciklama:'İlk vade'});
    m.vadeKaydet({fisId:a.id,birim:'TRY',tarih:'2100-01-01',aciklama:'Uzatma'});
    expect(m.cariMutabakat(c).kalemler[0].vade).toBe('2100-01-01'); expect(m.cariMutabakat(c).vadeler).toHaveLength(2);
    expect(()=>m.vadeKaydet({fisId:a.id,birim:'TRY',tarih:'2026-02-30',aciklama:'Yanlış'})).toThrow(/geçerli/);
    expect(()=>m.vadeKaydet({fisId:a.id,birim:'TRY',tarih:'2000-01-01',aciklama:'Önce'})).toThrow(/önce/);
    m.ters(a.id); expect(()=>m.vadeKaydet({fisId:a.id,birim:'TRY',tarih:'2100-01-01',aciklama:'İptal'})).toThrow(/açık/);
  });
  it('API mükerrer mahsup ve vade isteğini bir kez yazar; hatalı gövdeyi reddeder',async()=>{
    const a=borc(),b=odeme(); const app=uygulamaKur(m); const headers={'idempotency-key':randomUUID()};
    const payload={pozitifFisId:a.id,negatifFisId:b.id,birim:'TRY',miktar:'40',aciklama:'Mahsup'};
    try {
      const r=await app.inject({method:'POST',url:'/api/fis/mahsup',payload,headers}); expect(r.statusCode).toBe(200);
      const t=await app.inject({method:'POST',url:'/api/fis/mahsup',payload,headers}); expect(t.json()).toEqual(r.json());
      expect(m.cariMutabakat(c).tahsisler).toHaveLength(1);
      const v={fisId:a.id,birim:'TRY',tarih:'2100-01-01',aciklama:'Vade'}; const hv={'idempotency-key':randomUUID()};
      for(let i=0;i<2;i++) expect((await app.inject({method:'POST',url:'/api/fis/vade',payload:v,headers:hv})).statusCode).toBe(200);
      expect(m.cariMutabakat(c).vadeler).toHaveLength(1);
      expect((await app.inject({method:'POST',url:'/api/fis/vade',payload:{...v,tarih:'2026-02-30'},headers:{'idempotency-key':randomUUID()}})).statusCode).toBe(400);
      expect((await app.inject({url:`/api/cariler/${c}/mutabakat`})).json().bakiye).toEqual(m.cariEkstre(c).bakiye);
    } finally { await app.close(); }
  });
});
