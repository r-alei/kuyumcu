import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {Magaza} from '../src/server/magaza';
import {uygulamaKur} from '../src/server/app';
import {Kimlik} from '../src/server/kimlik';
import type {GiderGirdisi} from '../src/shared/gider';
let m:Magaza;
const bugun=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});
beforeEach(()=>{m=new Magaza(':memory:');m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'TRY',miktar:'500',aciklama:'Açılış'});});
afterEach(()=>{m.kapat();vi.useRealTimers();});
const g=(ek:Partial<GiderGirdisi>={}):GiderGirdisi=>({kategoriId:'KIRA',hesapId:'KASA',birim:'TRY',miktar:'20',belgeNo:'K-001',belgeTarihi:bugun(),aciklama:'İşletme kirası',...ek});
describe('kategorili gelir/gider ve faaliyet sonucu',()=>{
 it('döviz gideri satış, diğer gelir alış kuruyla sabitlenir; güncel kur değişimi yeniden değerlemez',()=>{
  m.kurKaydet([{kod:'USD',alis:'40',satis:'41'}],'test');m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'USD',miktar:'10',aciklama:'Devir'});m.gelirGider(g({birim:'USD',miktar:'2'}));m.gelirGider(g({kategoriId:'DIGER_GELIR',birim:'USD',miktar:'1'}));m.kurKaydet([{kod:'USD',alis:'50',satis:'51'}],'test');expect(m.karRaporu()).toMatchObject({giderTL:'82.00',digerGelirTL:'40.00',tamFaaliyetSonucuTL:'-42.00'});
 });
 it('eski döviz gideri bugünkü kurla sınıflanmaz; belge kuru zorunludur',()=>{
  m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'USD',miktar:'10',aciklama:'Devir'});const f=m.kasaIslem({tur:'gider',hesap:'KASA',birim:'USD',miktar:'2',aciklama:'Eski kira'}),meta={kategoriId:'KIRA',belgeNo:'',belgeTarihi:bugun(),aciklama:'Belgeye göre'};
  expect(()=>m.giderSinifla(f.id,meta)).toThrow(/dayanaklı/);m.giderSinifla(f.id,{...meta,tlKuru:'30'});expect(m.karRaporu().giderTL).toBe('60.00');expect(m.bakiyeler().KASA.USD).toBe('8.00');
 });
 it('satış − maliyet − gerçekleşen POS − gider + diğer gelir; alış masrafı bir kez sayılır',()=>{
  const c=m.cariEkle({ad:'Tedarikçi',tur:'toptanci',telefon:'',notlar:''});const alis=m.malAlis({cariId:c.id,birim:'TRY',kalemler:[{ad:'Yüzük',grupId:null,ayar:'22',gram:'1',bedel:'100',iscilik:'0',yontem:'sabit',deger:'150'}],odeme:'100',odemeYontemi:'nakit',masrafTL:'4',masrafHesap:'KASA',belgeNo:'A1',aciklama:'Alış'});const u=(alis.ozet.satirlar as {urunId:string}[])[0].urunId;
  const pos=m.posTerminalKaydet({ad:'POS',bankaId:'BANKA',komisyon:'2',blokeGun:1,aktif:true});m.satis({cariId:null,kalemler:[{urunId:u}],hurdalar:[],odemeler:[{yontem:'pos',posTerminalId:pos.id,birim:'TRY',miktar:'150'}],kalanBirimi:'TRY'});
  expect(m.karRaporu().tamFaaliyetSonucuTL).toBe('46.00'); // beklenen komisyon gerçek gider değildir
  m.posYatis({taksitId:m.posTaksitleri()[0].id,bankaId:'BANKA',brut:'150',komisyon:'3',aciklama:'Ekstre'});m.gelirGider(g());m.gelirGider(g({kategoriId:'DIGER_GELIR',miktar:'5',belgeNo:'G1'}));
  expect(m.karRaporu()).toMatchObject({satisGeliriTL:'150.00',bilinenMaliyetTL:'104.00',bilinenBrutFarkTL:'46.00',giderTL:'20.00',digerGelirTL:'5.00',posKomisyonTL:'3.00',tamFaaliyetSonucuTL:'28.00'});expect(m.bakiyeler().KASA.TRY).toBe('381.00');expect(m.bakiyeler().BANKA.TRY).toBe('147.00');
 });
 it('vadeli gider cari borcu üretir; sonraki ödeme ikinci gider değildir',()=>{
  const c=m.cariEkle({ad:'Mülk sahibi',tur:'toptanci',telefon:'',notlar:''});m.gelirGider(g({hesapId:undefined,cariId:c.id}));expect(m.bakiyeler().KASA.TRY).toBe('500.00');expect(m.bakiyeler()['CARI:'+c.id].TRY).toBe('-20.00');
  m.cariIslem({cariId:c.id,yon:'ver',tur:'para',birim:'TRY',miktar:'20',yontem:'nakit',aciklama:'Kira ödemesi'});expect(m.bakiyeler()['CARI:'+c.id]).toEqual({});expect(m.karRaporu().giderTL).toBe('20.00');expect(m.karRaporu().tamFaaliyetSonucuTL).toBe('-20.00');
 });
 it('vadeli diğer gelir alacak üretir; sonraki tahsilat geliri çoğaltmaz',()=>{
  const c=m.cariEkle({ad:'Diğer müşteri',tur:'musteri',telefon:'',notlar:''});m.gelirGider(g({kategoriId:'DIGER_GELIR',hesapId:undefined,cariId:c.id}));expect(m.bakiyeler()['CARI:'+c.id].TRY).toBe('20.00');m.cariIslem({cariId:c.id,yon:'al',tur:'para',birim:'TRY',miktar:'20',yontem:'nakit'});expect(m.karRaporu().digerGelirTL).toBe('20.00');
 });
 it('kur ve kategori adı kopyası sonraki değişikliklerle geçmiş sonucu değiştirmez',()=>{
  m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'USD',miktar:'100',aciklama:'Devir'});const f=m.gelirGider(g({birim:'USD',miktar:'2',tlKuru:'40'}));m.giderKategoriKaydet({ad:'Yeni kira adı',tur:'gider',aktif:false},'KIRA');m.kurKaydet([{kod:'USD',alis:'60',satis:'61'}],'test');
  expect(m.karRaporu().giderTL).toBe('80.00');expect(m.karRaporu().satirlar[0].kategoriAd).toBe('Kira');expect(m.fis(f.id).ozet.tlKuru).toBe('40');expect(()=>m.gelirGider(g())).toThrow(/Etkin/);
 });
 it('eksi/taşan/hassasiyetli tutar, sahte kategori, iki hesap ve yetersiz kasa rollback olur',()=>{
  const n=m.fisler().length;expect(()=>m.gelirGider(g({miktar:'-1'}))).toThrow();expect(()=>m.gelirGider(g({miktar:'1.001'}))).toThrow();expect(()=>m.gelirGider(g({kategoriId:'YOK'}))).toThrow();expect(()=>m.gelirGider(g({cariId:'sahte'}))).toThrow(/birlikte/);expect(()=>m.gelirGider(g({hesapId:undefined}))).toThrow(/birlikte/);
  const kasa=m.paraHesabiEkle({ad:'Boş kasa',tur:'kasa',birimler:['TRY'],negatifIzin:false});expect(()=>m.gelirGider(g({hesapId:kasa.id}))).toThrow(/yetersiz/);expect(m.fisler()).toHaveLength(n);expect(m.db.prepare('SELECT COUNT(*) AS n FROM gider_kaydi').get()?.n).toBe(0);
 });
 it('sınıflandırılmamış eski gider tam sonucu engeller; sınıflama yeni para hareketi üretmez',()=>{
  const f=m.kasaIslem({tur:'gider',hesap:'KASA',birim:'TRY',miktar:'15',aciklama:'Eski kira'});expect(m.karRaporu().tamFaaliyetSonucuTL).toBeNull();const once=m.bakiyeler();m.giderSinifla(f.id,{kategoriId:'KIRA',belgeNo:'Eski belge',belgeTarihi:bugun(),aciklama:'Belgeye göre sınıflama'});
  expect(m.bakiyeler()).toEqual(once);expect(m.karRaporu()).toMatchObject({giderTL:'15.00',siniflanmamisFis:0,tamFaaliyetSonucuTL:'-15.00'});expect(()=>m.giderSinifla(f.id,{kategoriId:'KIRA',belgeNo:'',belgeTarihi:bugun(),aciklama:'Tekrar'})).toThrow(/zaten/);
 });
 it('iptal edilmiş eski gider özgün fişten bir kez sınıflanır; iki taraf net sıfır olur',()=>{
  const f=m.kasaIslem({tur:'gider',hesap:'KASA',birim:'TRY',miktar:'15',aciklama:'Eski'});const t=m.ters(f.id,'İptal');expect(m.karRaporu().siniflanmamislar.find(s=>s.fisId===t.id)?.siniflamaFisId).toBe(f.id);
  m.giderSinifla(f.id,{kategoriId:'KIRA',belgeNo:'',belgeTarihi:bugun(),aciklama:'Sınıflama'});expect(m.karRaporu().tamFaaliyetSonucuTL).toBe('0.00');expect(m.karRaporu().giderTL).toBe('0.00');
 });
 it('bilinmeyen ürün maliyeti varsa gider tamam olsa da eksiksiz sonuç uydurulmaz',()=>{
  const u=m.urunEkle({ad:'Eski stok',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun;m.satis({cariId:null,kalemler:[{urunId:u.id}],hurdalar:[],odemeler:[{yontem:'nakit',birim:'TRY',miktar:'100'}],kalanBirimi:'TRY'});m.gelirGider(g());expect(m.karRaporu()).toMatchObject({satisGeliriTL:'100.00',eksikMaliyetSatir:1,tamFaaliyetSonucuTL:null,bilinenFaaliyetSonucuTL:'-20.00'});
 });
 it('sonraki gün iptal eski dönem giderini değiştirmez; kapanış kopyası korunur',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date('2026-02-01T09:00:00Z'));m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'TRY',miktar:'500',aciklama:'Test dönemi açılışı'});const f=m.gelirGider(g());const k=m.kapanisKaydet({baslangic:'2026-02-01',bitis:'2026-02-01',sayim:[{hesap:'KASA',birim:'TRY',miktar:'480'}],aciklama:'Kapanış',farkAciklama:''});vi.setSystemTime(new Date('2026-02-02T09:00:00Z'));m.ters(f.id,'İptal');expect(m.karRaporu('2026-02-01','2026-02-01').giderTL).toBe('20.00');expect(m.karRaporu('2026-02-02','2026-02-02').giderTL).toBe('-20.00');expect(m.kapanis(k.id).snapshot).toEqual(k.snapshot);
 });
 it('kapalı geçmiş fiş sınıflanamaz; belge tarihi etkin fiş tarihini geriye çekmez',()=>{
  const f=m.kasaIslem({tur:'gider',hesap:'KASA',birim:'TRY',miktar:'15',aciklama:'Eski'});m.kapanisKaydet({baslangic:bugun(),bitis:bugun(),sayim:[{hesap:'KASA',birim:'TRY',miktar:'485'}],aciklama:'Kapanış',farkAciklama:''});expect(()=>m.giderSinifla(f.id,{kategoriId:'KIRA',belgeNo:'',belgeTarihi:bugun(),aciklama:'Sınıflama'})).toThrow(/tarih kapalı/);expect(()=>m.gelirGider(g({belgeTarihi:'2020-01-01'}))).toThrow(/tarih kapalı/);
 });
 it('DB gider kaydı değişmez; kategori türü değişmez',()=>{
  m.gelirGider(g());expect(()=>m.db.exec('DELETE FROM gider_kaydi')).toThrow(/silinemez/);expect(()=>m.db.exec("UPDATE gider_kaydi SET snapshot='{}'")).toThrow(/değiştirilemez/);expect(()=>m.giderKategoriKaydet({ad:'Kira',tur:'gelir',aktif:true},'KIRA')).toThrow(/türü/);
 });
 it('API tekrarları ikinci gider üretmez; kasiyer reddedilir ve muhasebe kategori yazamaz',async()=>{
  const kimlik=new Kimlik(m.db),admin=kimlik.ekle({ad:'Yönetici',giris:'yonetici',parola:'Uzun-parola-2026',rol:'yonetici'},null,true),mu=kimlik.ekle({ad:'Muhasebe',giris:'muhasebe',parola:'Uzun-parola-2026',rol:'muhasebe'},admin),ka=kimlik.ekle({ad:'Kasiyer',giris:'kasiyer',parola:'Uzun-parola-2026',rol:'kasiyer'},admin);const cookie=(ad:string)=>'kuyumcu-oturum='+kimlik.giris(ad,'Uzun-parola-2026','test').token,app=uygulamaKur(m,{kimlik:true});
  try{const headers={cookie:cookie(mu.giris),'idempotency-key':randomUUID()},payload=g();const a=await app.inject({method:'POST',url:'/api/fis/gelir-gider',payload,headers}),b=await app.inject({method:'POST',url:'/api/fis/gelir-gider',payload,headers});expect(a.statusCode).toBe(200);expect(b.json().id).toBe(a.json().id);expect(m.karRaporu().giderTL).toBe('20.00');expect((await app.inject({method:'POST',url:'/api/gider-kategorileri',payload:{ad:'Yeni',tur:'gider',aktif:true},headers})).statusCode).toBe(403);expect((await app.inject({url:'/api/kar-raporu',headers:{cookie:cookie(ka.giris)}})).statusCode).toBe(403);expect((await app.inject({method:'POST',url:'/api/fis/gelir-gider',payload,headers:{cookie:cookie(ka.giris)}})).statusCode).toBe(403);
  }finally{await app.close();}
 });
});
