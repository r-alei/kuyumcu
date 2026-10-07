import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';
import { urunOlcusu, type OlcuDuzeltmesi } from '../src/shared/urunOlcu';

let m:Magaza;
beforeEach(()=>{vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-10-07T10:00:00Z'));m=new Magaza(':memory:');});
afterEach(()=>{m.kapat();vi.useRealTimers();});
const urun=()=>m.urunEkle({ad:'Ölçü denemesi',grupId:null,ayar:'22',gram:'10',yontem:'sabit',deger:'100'}).urun;
const duzelt=(id:string,gram='20')=>m.urunGuncelle(id,{gram,olcuDuzeltme:{aciklama:'Terazi kaydı düzeltildi',beklenen:urunOlcusu(m.urun(id))}});
it('ölçü farkını ayrı, değişmez fişte izler; adet, cari, para ve maliyet hareketi yaratmaz',()=>{
  const u=urun(),once=m.bakiyeler();duzelt(u.id);
  const f=m.fis(m.fisler()[0].id);
  expect(f.tur).toBe('urunOlcu');expect(f.ozet.olcuDuzeltme).toMatchObject({once:{gram:'10',milyem:916},sonra:{gram:'20',milyem:916},hasFark:'9.16',stokAdet:'1'});
  expect(f.hareketler).toEqual([]);expect(f.stokHareketleri).toEqual([]);
  expect(m.rapor().stok.tekilHas).toBe('18.320');expect(m.urun(u.id).miktar).toBe('1');expect(m.bakiyeler()).toEqual(once);
  expect(m.karRaporu().tamFaaliyetSonucuTL).toBe('0.00');
  expect(()=>m.db.prepare('UPDATE fis SET ozet=? WHERE id=?').run('{}',f.id)).toThrow(/değiştirilemez/);
  const ters=m.ters(f.id,'Yanlış ölçü');expect((ters.ozet.olcuDuzeltme as OlcuDuzeltmesi).hasFark).toBe('-9.16');expect(m.rapor().stok.tekilHas).toBe('9.160');
});
it('gerekçesiz ve eski ölçü onaylı değişiklikleri atomik reddeder; ad/fiyat düzeltmesi fiş kesmez',()=>{
  const u=urun();expect(()=>m.urunGuncelle(u.id,{gram:'20',ad:'Yanlış'})).toThrow(/gerekçe/);
  expect(()=>m.urunGuncelle(u.id,{gram:'20',olcuDuzeltme:{aciklama:'Kontrol',beklenen:{...urunOlcusu(u),gram:'9'}}})).toThrow(/ölçüsü değişmiş/);
  expect(m.urun(u.id)).toMatchObject({ad:u.ad,gram:'10'});expect(m.fisler()).toHaveLength(1);
  m.urunGuncelle(u.id,{ad:'Yeni ad',deger:'110'});expect(m.fisler()).toHaveLength(1);
});
it('ayar değişikliğinin has farkı da fişte tutulur',()=>{
  const u=urun();m.urunGuncelle(u.id,{ayar:'14',olcuDuzeltme:{aciklama:'Damga kontrolü',beklenen:urunOlcusu(u)}});
  expect(m.rapor().stok.tekilHas).toBe('5.850');expect(m.fisler()[0].ozet.olcuDuzeltme).toMatchObject({hasFark:'-3.31',once:{ayar:'22'},sonra:{ayar:'14'}});
});
it('açık sayımda, kapalı günde ve stok dışındaki üründe ölçüyü değiştirmez',()=>{
  const u=urun(),s=m.sayimAc({ad:'Sayım'});expect(()=>duzelt(u.id)).toThrow(/Açık sayım/);m.sayimIptal(s.id,'Test');
  m.kapanisKaydet({baslangic:'2026-10-07',bitis:'2026-10-07',sayim:[{hesap:'KASA',birim:'TRY',miktar:'0'}],aciklama:'Gün sonu',farkAciklama:''});
  expect(()=>duzelt(u.id)).toThrow(/tarih kapalı/);vi.setSystemTime(new Date('2026-10-08T10:00:00Z'));
  m.satis({cariId:null,hurdalar:[],kalemler:[{urunId:u.id,beklenenTutar:'100.00'}],odemeler:[{yontem:'nakit',birim:'TRY',miktar:'100'}],kalanBirimi:'TRY'});
  expect(()=>duzelt(u.id)).toThrow(/stoktaki/);
});
it('iptal son ölçüden geriye işler; aradaki stok hareketinden sonra eski ölçüyü zorlamaz',()=>{
  const u=urun();duzelt(u.id);const ilk=m.fisler()[0].id;duzelt(u.id,'30');const son=m.fisler()[0].id;
  expect(()=>m.ters(ilk,'Yanlış')).toThrow(/sonraki/);m.ters(son,'Son ölçü yanlış');m.ters(ilk,'İlk ölçü yanlış');expect(m.urun(u.id).gram).toBe('10');
  duzelt(u.id);const f=m.fisler()[0].id;const satis=m.satis({cariId:null,hurdalar:[],kalemler:[{urunId:u.id}],odemeler:[{yontem:'nakit',birim:'TRY',miktar:'100'}],kalanBirimi:'TRY'});m.ters(satis.id,'Deneme');
  expect(()=>m.ters(f,'Yanlış')).toThrow(/stok hareketi/);expect(m.urun(u.id).gram).toBe('20');
});
it('fiş/audit yazımı başarısızsa ürün, düzeltme ve tekrar sonucu geri alınır; ağ tekrarı tek fiş döner',async()=>{
  const u=urun(),k=new Kimlik(m.db);k.ekle({ad:'Yönetici',giris:'admin',parola:'Test-Parola-123456',rol:'yonetici'},null,true);
  const app=uygulamaKur(m,{kimlik:true}),headers={cookie:'kuyumcu-oturum='+k.giris('admin','Test-Parola-123456','127.0.0.1').token,'idempotency-key':randomUUID()},payload={gram:'20',olcuDuzeltme:{aciklama:'Terazi kontrolü',beklenen:urunOlcusu(u)}};
  try {
    m.db.exec("CREATE TRIGGER olcu_audit_hata BEFORE INSERT ON denetim WHEN NEW.islem='PUT /api/urunler/:id' BEGIN SELECT RAISE(ABORT,'Test hatası'); END;");
    expect((await app.inject({method:'PUT',url:'/api/urunler/'+u.id,headers,payload})).statusCode).toBe(500);
    expect(m.urun(u.id).gram).toBe('10');expect(m.fisler()).toHaveLength(1);
    m.db.exec('DROP TRIGGER olcu_audit_hata');const a=await app.inject({method:'PUT',url:'/api/urunler/'+u.id,headers,payload}),b=await app.inject({method:'PUT',url:'/api/urunler/'+u.id,headers,payload});
    expect(a.statusCode).toBe(200);expect(b.json()).toEqual(a.json());expect(m.fisler()).toHaveLength(2);
    expect(k.gunluk().find(d=>d.islem==='PUT /api/urunler/:id')?.kullaniciAd).toBe('Yönetici');
  } finally {await app.close();}
});
