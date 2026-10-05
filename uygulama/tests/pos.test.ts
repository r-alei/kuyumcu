import { afterEach,beforeEach,describe,it,expect,vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';
import type { PosTerminal } from '../src/shared/pos';
import { D } from '../src/shared/sayi';
let m:Magaza,p:PosTerminal,banka:string;
beforeEach(()=>{m=new Magaza(':memory:');banka=m.paraHesabiEkle({ad:'Gerçek banka',tur:'banka',birimler:['TRY'],negatifIzin:false}).id;p=m.posTerminalKaydet({ad:'POS A',bankaId:banka,komisyon:'2',blokeGun:1,aktif:true});});
afterEach(()=>{m.kapat();vi.useRealTimers();});
function sat(taksit=1,miktar='100.01') {const u=m.urunEkle({ad:'Yüzük',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:miktar}).urun;const g={cariId:null,kalemler:[{urunId:u.id}],hurdalar:[],odemeler:[{yontem:'pos' as const,posTerminalId:p.id,birim:'TRY' as const,miktar,taksit}],kalanBirimi:'TRY' as const};return {f:m.satis(g),u,g};}
const yat=(brut='100.01',komisyon='2.00')=>m.posYatis({taksitId:m.posTaksitleri()[0].id,bankaId:banka,brut,komisyon,aciklama:'Ekstre 001'});
describe('POS bekleyen alacak, taksit ve gerçek banka yatışı',()=>{
 it('komisyon iptali etkin gününde görünür ve eski kapanış raporunu değiştirmez',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date('2026-02-01T09:00:00Z'));sat();const y=yat();expect(m.posRaporu('2026-02-01','2026-02-01')).toMatchObject({gercekKomisyonTL:'2.00',netYatisTL:'98.01',bekleyenBrutTL:'0.00'});
  const k=m.kapanisKaydet({baslangic:'2026-02-01',bitis:'2026-02-01',sayim:[{hesap:'KASA',birim:'TRY',miktar:'0'},{hesap:banka,birim:'TRY',miktar:'98.01'}],aciklama:'Kapanış',farkAciklama:''});
  vi.setSystemTime(new Date('2026-02-02T09:00:00Z'));m.ters(y.id,'Yanlış ekstre');expect(m.posRaporu('2026-02-01','2026-02-01').gercekKomisyonTL).toBe('2.00');expect(m.posRaporu('2026-02-02','2026-02-02')).toMatchObject({gercekKomisyonTL:'-2.00',netYatisTL:'-98.01',bekleyenBrutTL:'100.01'});expect(m.posRaporu().gercekKomisyonTL).toBe('0.00');expect(m.kapanis(k.id).snapshot).toEqual(k.snapshot);
 });
 it('karma POS/nakit ödeme carinin borcunu kapatır ama bankayı artırmaz',()=>{
  const cari=m.cariEkle({ad:'Müşteri',tur:'musteri',telefon:'',notlar:''});const u=m.urunEkle({ad:'Karma',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun;
  m.satis({cariId:cari.id,kalemler:[{urunId:u.id}],hurdalar:[],odemeler:[{yontem:'pos',posTerminalId:p.id,taksit:2,birim:'TRY',miktar:'60'},{yontem:'nakit',birim:'TRY',miktar:'40'}],kalanBirimi:'TRY'});
  expect(m.bakiyeler()['CARI:'+cari.id]).toEqual({});expect(m.bakiyeler().KASA.TRY).toBe('40.00');expect(m.bakiyeler()[banka]).toBeUndefined();expect(m.posTaksitleri().map(t=>t.brut)).toEqual(['30.00','30.00']);
 });
 it('POS bakiyesi varlık dökümünde ayrı kalemdir; banka toplamına iki kez eklenmez',()=>{
  sat();const r=m.rapor();expect(r.banka).toEqual({});expect(r.hasKalemleri.find(k=>k.ad==='Bekleyen POS (brüt)')?.detay).toContain('100,01');
  yat('40','0.80');const r2=m.rapor();expect(r2.banka.TRY).toBe('39.20');expect(r2.posBekleyenTL).toBe('60.01');expect(m.posRaporu().netYatisTL).toBe('39.20');
 });
 it('tekrar gelen satış API isteği ikinci POS tahsilatı veya taksit oluşturmaz',async()=>{
  const u=m.urunEkle({ad:'API',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun,app=uygulamaKur(m);
  try{const payload={cariId:null,kalemler:[{urunId:u.id}],hurdalar:[],odemeler:[{yontem:'pos',posTerminalId:p.id,taksit:2,birim:'TRY',miktar:'100'}],kalanBirimi:'TRY'},headers={'idempotency-key':randomUUID()};const a=await app.inject({method:'POST',url:'/api/fis/satis',payload,headers}),b=await app.inject({method:'POST',url:'/api/fis/satis',payload,headers});expect(a.statusCode).toBe(200);expect(b.json().id).toBe(a.json().id);expect(m.posTaksitleri()).toHaveLength(2);expect(m.bakiyeler()['POS:'+p.id].TRY).toBe('100.00');
  }finally{await app.close();}
 });
 it('kart çekimi bankaya yazılmaz; gerçek komisyon ayrı ve net yatış tek kez yazılır',()=>{
  const {f}=sat();expect(m.bakiyeler()[banka]).toBeUndefined();expect(m.bakiyeler()['POS:'+p.id].TRY).toBe('100.01');expect(m.rapor().posBekleyenTL).toBe('100.01');
  const y=yat();expect(y.tur).toBe('posYatis');expect(y.ozet).toMatchObject({brut:'100.01',komisyon:'2.00',net:'98.01'});expect(m.bakiyeler()[banka].TRY).toBe('98.01');expect(m.rapor().posBekleyenTL).toBe('0.00');
  expect(m.maliyetRaporu().eksikGelirTL).toBe('100.01');expect(()=>m.ters(f.id,'İptal')).toThrow(/bankaya yatmış/);
  m.ters(y.id,'Yanlış ekstre');expect(m.bakiyeler()[banka]).toEqual({});expect(m.posTaksitleri()[0].kalanBrut).toBe('100.01');m.ters(f.id,'Satış iptal');expect(m.posTaksitleri()).toHaveLength(0);expect(m.bakiyeler()['POS:'+p.id]).toEqual({});
 });
 it('kısmi yatışlar kalan brütü aşamaz; hata yarım mali kayıt bırakmaz',()=>{
  sat();yat('40','0.80');expect(m.bakiyeler()[banka].TRY).toBe('39.20');expect(m.posTaksitleri()[0]).toMatchObject({kalanBrut:'60.01',yatanBrut:'40.00',gercekKomisyon:'0.80'});
  const n=m.fisler().length;expect(()=>yat('61','0')).toThrow(/kalan brüt/);expect(()=>yat('1','1.01')).toThrow(/komisyon/);expect(()=>yat('1','-1')).toThrow(/komisyon/);expect(m.fisler()).toHaveLength(n);
  yat('60.01','1.20');expect(m.bakiyeler()[banka].TRY).toBe('98.01');expect(m.posTaksitleri()[0].kalanBrut).toBe('0.00');expect(()=>yat('0.01','0')).toThrow(/kalan brüt/);
 });
 it('taksit brüt/komisyon kuruş artıkları korunur; ay sonu ve koşul kopyası değişmez',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date('2026-01-31T09:00:00Z'));p=m.posTerminalKaydet({...p,blokeGun:0},p.id);sat(3);
  const t=m.posTaksitleri();expect(t.map(t=>t.brut)).toEqual(['33.33','33.33','33.35']);expect(t.map(t=>t.beklenenTarih)).toEqual(['2026-01-31','2026-02-28','2026-03-31']);expect(t.reduce((s,t)=>s.plus(t.beklenenKomisyon),D(0)).toFixed(2)).toBe('2.00');
  m.posTerminalKaydet({...p,ad:'Yeni terminal',komisyon:'5',blokeGun:7},p.id);expect(m.posTaksitleri()).toEqual(t);
 });
 it('POS tutarı taksite bölünemiyorsa satış ve stok tamamen geri alınır',()=>{
  const n=m.fisler().length;expect(()=>sat(36,'0.01')).toThrow(/bölünemiyor/);expect(m.posTaksitleri()).toHaveLength(0);expect(m.fisler()).toHaveLength(n+1); // yalnız ürünün önceki stok giriş fişi
  expect(m.urunler().find(u=>u.ad==='Yüzük')?.miktar).toBe('1');expect(m.db.prepare('SELECT COUNT(*) AS n FROM pos_tahsilat').get()?.n).toBe(0);
 });
 it('kapatılmış terminal, döviz POS, sahte hesap ve yanlış hassasiyet reddedilir',()=>{
  const {g}=sat();const u=m.urunEkle({ad:'Yeni',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100.01'}).urun;g.kalemler=[{urunId:u.id}];const n=m.fisler().length;
  expect(()=>m.satis({...g,odemeler:[{...g.odemeler[0],birim:'USD'}]})).toThrow(/TL/);expect(()=>m.satis({...g,odemeler:[{...g.odemeler[0],hesapId:banka}]})).toThrow(/terminali/);
  expect(()=>m.satis({...g,odemeler:[{...g.odemeler[0],miktar:'100.011'}]})).toThrow(/ondalık/);
  m.posTerminalKaydet({...p,aktif:false},p.id);expect(()=>m.satis(g)).toThrow(/Etkin/);expect(m.fisler()).toHaveLength(n);
 });
 it('yatış iptali tüketilmiş banka bakiyesini negatife düşüremez',()=>{
  sat();const y=yat();m.kasaIslem({tur:'gider',hesap:banka,birim:'TRY',miktar:'98.01',aciklama:'Ödeme'});
  expect(()=>m.ters(y.id,'İptal')).toThrow(/yetersiz/);expect(m.fis(y.id).tersFisId).toBeNull();expect(m.posTaksitleri()[0].kalanBrut).toBe('0.00');
 });
 it('nakit ürün iadesi bankaya yatacak özgün kart çekimini kendiliğinden silmez',()=>{
  const {f,u}=sat();m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'TRY',miktar:'100.01',aciklama:'Açılış'});m.iade({satisFisId:f.id,kalemler:[{urunId:u.id,miktar:'1'}],hesap:'KASA',aciklama:'Nakit iade'});
  expect(m.posTaksitleri()[0].kalanBrut).toBe('100.01');expect(m.bakiyeler().KASA).toEqual({});expect(m.maliyetRaporu().bilinenGelirTL).toBe('0.00');
 });
 it('kesinleşmiş POS koşul ve yatış kayıtları değiştirilmez/silinmez',()=>{
  sat();yat();for(const t of ['pos_tahsilat','pos_taksit','pos_yatis']){expect(()=>m.db.exec('DELETE FROM '+t)).toThrow(/silinemez/);expect(()=>m.db.exec('UPDATE '+t+' SET '+(t==='pos_tahsilat'?'snapshot=snapshot':t==='pos_taksit'?'brut=brut':'komisyon=komisyon'))).toThrow(/değiştirilemez/);}
 });
 it('kapalı tarihte POS yatışı tamamen reddedilir',()=>{
  sat();const tarih=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});m.kapanisKaydet({baslangic:tarih,bitis:tarih,sayim:[{hesap:'KASA',birim:'TRY',miktar:'0'}],aciklama:'Kapanış',farkAciklama:''});expect(()=>yat()).toThrow(/tarih kapalı/);expect(m.posTaksitleri()[0].kalanBrut).toBe('100.01');
 });
 it('API tekrarı ikinci yatış üretmez; kasiyer rapor/yatışa ve muhasebe terminal yazmaya erişemez',async()=>{
  sat();const kimlik=new Kimlik(m.db),admin=kimlik.ekle({ad:'Yönetici',giris:'yonetici',parola:'Uzun-parola-2026',rol:'yonetici'},null,true),mu=kimlik.ekle({ad:'Muhasebe',giris:'muhasebe',parola:'Uzun-parola-2026',rol:'muhasebe'},admin),ka=kimlik.ekle({ad:'Kasiyer',giris:'kasiyer',parola:'Uzun-parola-2026',rol:'kasiyer'},admin);
  const app=uygulamaKur(m,{kimlik:true}),cookie=(g:string)=>'kuyumcu-oturum='+kimlik.giris(g,'Uzun-parola-2026','test').token;
  try{const payload={taksitId:m.posTaksitleri()[0].id,bankaId:banka,brut:'100.01',komisyon:'2',aciklama:'Ekstre'},headers={cookie:cookie(mu.giris),'idempotency-key':randomUUID()};const a=await app.inject({method:'POST',url:'/api/fis/pos-yatis',payload,headers}),b=await app.inject({method:'POST',url:'/api/fis/pos-yatis',payload,headers});expect(a.statusCode).toBe(200);expect(b.json().id).toBe(a.json().id);expect(m.bakiyeler()[banka].TRY).toBe('98.01');
  const kcookie=cookie(ka.giris);expect((await app.inject({method:'GET',url:'/api/pos/taksitler',headers:{cookie:kcookie}})).statusCode).toBe(403);expect((await app.inject({method:'POST',url:'/api/fis/pos-yatis',payload,headers:{cookie:kcookie}})).statusCode).toBe(403);
  const t=await app.inject({url:'/api/pos/terminaller',headers:{cookie:kcookie}});expect(t.statusCode).toBe(200);expect(t.json()[0].komisyon).toBeUndefined();expect((await app.inject({method:'POST',url:'/api/pos/terminaller',payload:{...p},headers})).statusCode).toBe(403);
  }finally{await app.close();}
 });
});
