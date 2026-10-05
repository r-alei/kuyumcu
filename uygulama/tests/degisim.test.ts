import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
let m:Magaza; let id:string; let ikinci:string;
beforeEach(()=>{ m=new Magaza(':memory:'); id=m.urunler().find(u=>u.birim==='CEYREK')!.id; ikinci=m.urunler().find(u=>u.birim==='YARIM')!.id;
  m.kurKaydet([{kod:'CEYREK',alis:'90',satis:'100'},{kod:'YARIM',alis:'190',satis:'200'}],'Kur');
  m.stokDuzeltme({urunId:id,miktar:'3',aciklama:'Açılış'}); m.stokDuzeltme({urunId:ikinci,miktar:'2',aciklama:'Açılış'});
}); afterEach(()=>m.kapat());
const sat=(u=id,miktar='1',cariId:string|null=null)=>m.satis({cariId,kalemler:[{urunId:u,miktar}],hurdalar:[],odemeler:[{yontem:'nakit',birim:'TRY',miktar:u===id?'100':'200'}],kalanBirimi:'TRY'});
const degis=(f:string,u=ikinci,odeme='100',cariId:string|null=null)=>({iade:{satisFisId:f,kalemler:[{urunId:id,miktar:'1'}],aciklama:'Değişim'},satis:{cariId,kalemler:[{urunId:u,miktar:'1'}],hurdalar:[],odemeler:odeme==='0'?[]:[{yontem:'nakit' as const,birim:'TRY' as const,miktar:odeme}],kalanBirimi:'TRY' as const}});
describe('tek transaction ile ürün değişimi',()=>{
  it('yalnız farkı tahsil eder ve bütün değişimi birlikte iptal eder',()=>{
    const f=sat(); const once=m.rapor().kasa; const r=m.degisim(degis(f.id));
    expect(r.farkTL).toBe('100.00'); expect(m.rapor().kasa.TRY).toBe('200.00');
    expect(m.fis(r.iade.id).degisimId).toBe(r.id); expect(m.fis(r.satis.id).degisimId).toBe(r.id);
    expect(()=>m.ters(r.iade.id)).toThrow(/tamamını birlikte/); expect(()=>m.ters(r.satis.id)).toThrow(/tamamını birlikte/);
    m.degisimIptal(r.id,'Yanlış ürün'); expect(m.rapor().kasa).toEqual(once); expect(m.urun(id).miktar).toBe('2'); expect(m.urun(ikinci).miktar).toBe('2');
    expect(()=>m.degisimIptal(r.id,'Tekrar')).toThrow(/zaten iptal/);
  });
  it('aynı ürün geri alınıp yeniden satıldığında giriş bağı iptalde çözülür',()=>{
    const f=sat(); const r=m.degisim(degis(f.id,id,'0')); expect(m.urun(id).miktar).toBe('2');
    m.degisimIptal(r.id,'İptal'); expect(m.urun(id).miktar).toBe('2'); expect(m.rapor().kasa.TRY).toBe('100.00');
  });
  it('eksik ödeme veya stokta olmayan yeni üründe iadeyi de geri alır',()=>{
    const f=sat(); const once=m.fisler().length; const stok=m.urun(id).miktar;
    expect(()=>m.degisim(degis(f.id,ikinci,'0'))).toThrow(/ödenmedi/);
    expect(m.fisler()).toHaveLength(once); expect(m.urun(id).miktar).toBe(stok);
    const g=degis(f.id); g.satis.kalemler[0].urunId='olmayan'; expect(()=>m.degisim(g)).toThrow(/bulunamadı/);
    expect(m.fisler()).toHaveLength(once); expect(m.db.prepare('SELECT COUNT(*) AS n FROM iade_bag').get()?.n).toBe(0);
  });
  it('cari olan tamamen ödenmiş satışta ucuz ürün farkını kasadan öder, cari borcu üretmez',()=>{
    const c=m.cariEkle({ad:'Müşteri',tur:'musteri'}); const f=sat(ikinci,'1',c.id);
    const g=degis(f.id,id,'0',c.id); g.iade.kalemler[0].urunId=ikinci;
    const r=m.degisim(g); expect(r.farkTL).toBe('-100.00'); expect(m.rapor().kasa.TRY).toBe('100.00');
    expect(m.cariEkstre(c.id).bakiye).toEqual({}); expect(r.satis.cariId).toBe(c.id);
  });
  it('API mükerrer değişimde yalnız iki bağlı fiş oluşturur',async()=>{
    const f=sat(); const app=uygulamaKur(m); const headers={'idempotency-key':randomUUID()}; const payload=degis(f.id);
    try { const a=await app.inject({method:'POST',url:'/api/fis/degisim',payload,headers}); expect(a.statusCode).toBe(200);
      const b=await app.inject({method:'POST',url:'/api/fis/degisim',payload,headers}); expect(b.json()).toEqual(a.json());
      expect(m.db.prepare('SELECT COUNT(*) AS n FROM degisim_bag').get()?.n).toBe(1);
      expect((await app.inject({method:'POST',url:`/api/fis/degisim/${a.json().id}/iptal`,payload:{aciklama:'İptal'},headers:{'idempotency-key':randomUUID()}})).statusCode).toBe(200);
    }finally{await app.close();}
  });
  it('boş hurda partisi tekrar tanımda çoğalmaz, stok/bakiye üretmez',()=>{
    const once=m.fisler().length; const a=m.hurdaPartisi({ayar:'22',milyem:'915'}),b=m.hurdaPartisi({ayar:'22',milyem:'915.000'});
    expect(a.id).toBe(b.id); expect(a.miktar).toBe('0'); expect(m.fisler()).toHaveLength(once);
    expect(()=>m.hurdaPartisi({ayar:'olmayan',milyem:'915'})).toThrow(/Tanımlı/);
    expect(()=>m.hurdaPartisi({ayar:'22',milyem:'1001'})).toThrow(/1000/);
  });
});
