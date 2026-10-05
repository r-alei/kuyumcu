import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {Magaza} from '../src/server/magaza';
import {uygulamaKur} from '../src/server/app';
import {Kimlik} from '../src/server/kimlik';
import type {SabitGider,SabitGiderGirdisi} from '../src/shared/sabitGider';
let m:Magaza,p:SabitGider;
const tarih='2026-02-10',donem='2026-02';
const plan=(g:Partial<SabitGiderGirdisi>={}):SabitGiderGirdisi=>({ad:'Aylık kira',kategoriId:'KIRA',hesapId:'KASA',birim:'TRY',miktar:'100',baslangic:'2026-01',bitis:null,gun:31,aktif:true,...g});
const istek=(ek:Record<string,unknown>={})=>({planId:p.id,donem,beklenenSurum:p.surum,miktar:'110',belgeNo:'K-02',belgeTarihi:tarih,aciklama:'Şubat kirası',...ek});
beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(new Date(tarih+'T09:00:00Z'));m=new Magaza(':memory:');m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'TRY',miktar:'500',aciklama:'Açılış'});p=m.sabitGiderKaydet(plan());});
afterEach(()=>{m.kapat();vi.useRealTimers();});
describe('sabit gider planı ve onaylı dönem kaydı',()=>{
 it('farklı anahtarlı eşzamanlı onaylardan yalnız biri dönem gideri üretir',async()=>{
  vi.useRealTimers();const app=uygulamaKur(m);
  try{const g=istek(),sonuc=await Promise.all([app.inject({method:'POST',url:'/api/fis/sabit-gider',payload:g,headers:{'idempotency-key':randomUUID()}}),app.inject({method:'POST',url:'/api/fis/sabit-gider',payload:g,headers:{'idempotency-key':randomUUID()}})]);expect(sonuc.map(s=>s.statusCode).sort()).toEqual([200,400]);expect(m.sabitGiderDonemleri(donem)[0].gecmis).toHaveLength(1);expect(m.karRaporu().giderTL).toBe('110.00');
  }finally{await app.close();}
 });
 it('plan/taslak para veya faaliyet sonucu üretmez; ay sonu kırpılır, gerçek tutar ayrı saklanır',()=>{
  expect(m.fisler()).toHaveLength(1);expect(m.karRaporu().giderTL).toBe('0.00');expect(m.sabitGiderDonemleri(donem)[0]).toMatchObject({durum:'taslak',vade:'2026-02-28'});
  const f=m.sabitGiderIsle(istek());expect(m.karRaporu().giderTL).toBe('110.00');expect(m.bakiyeler().KASA.TRY).toBe('390.00');expect(f.ozet.sabitGider).toMatchObject({planTutari:'100.00',donem,planSurum:1});expect(m.sabitGiderDonemleri(donem)[0].gecmis[0].snapshot.gercekTutar).toBe('110.00');expect(m.sabitGiderDonemleri('2026-03')[0].vade).toBe('2026-03-31');
 });
 it('aynı plan/ay ikinci aktif gideri reddeder; iptal ve yeniden kayıt tarihçe korur',()=>{
  const f=m.sabitGiderIsle(istek()),n=m.fisler().length;expect(()=>m.sabitGiderIsle(istek())).toThrow(/zaten kayıtlı/);expect(m.fisler()).toHaveLength(n);
  m.ters(f.id,'Yanlış belge');expect(m.sabitGiderDonemleri(donem)[0].durum).toBe('iptal');const yeni=m.sabitGiderIsle(istek({miktar:'100',aciklama:'Doğru belgeyle yeniden kayıt'}));expect(yeni.id).not.toBe(f.id);expect(m.sabitGiderDonemleri(donem)[0].gecmis).toHaveLength(2);expect(m.karRaporu().giderTL).toBe('100.00');
 });
 it('eski onay ve düzenleme sürümü reddedilir; mevcut fişin plan kopyası korunur',()=>{
  const f=m.sabitGiderIsle(istek());m.sabitGiderKaydet(plan({ad:'Yeni kira',miktar:'200',gun:1}),p.id,p.surum);expect(()=>m.sabitGiderKaydet(plan(),p.id,p.surum)).toThrow(/Plan değişmiş/);expect(()=>m.sabitGiderIsle(istek({donem:'2026-01'}))).toThrow(/Plan değişmiş/);
  expect(m.sabitGiderDonemleri(donem)[0].vade).toBe('2026-02-28');expect(m.fis(f.id).ozet.sabitGider).toMatchObject({planAd:'Aylık kira',planTutari:'100.00',planSurum:1});expect(m.sabitGiderler()[0]).toMatchObject({ad:'Yeni kira',miktar:'200.00',surum:2});
 });
 it('gelecek ay, başlangıç/bitiş dışında ay ve kapalı plan finansal kayıt üretmez',()=>{
  const n=m.fisler().length;expect(()=>m.sabitGiderIsle(istek({donem:'2026-03'}))).toThrow(/Gelecek ay/);expect(()=>m.sabitGiderIsle(istek({donem:'2025-12'}))).toThrow(/kapsamı/);
  p=m.sabitGiderKaydet(plan({bitis:'2026-01'}),p.id,p.surum);expect(()=>m.sabitGiderIsle(istek())).toThrow(/kapsamı/);p=m.sabitGiderKaydet(plan({aktif:false}),p.id,p.surum);expect(()=>m.sabitGiderIsle(istek())).toThrow(/kapsamı/);expect(m.fisler()).toHaveLength(n);
 });
 it('vadeli plan borcu ve cari vadesi atomik oluşur; sonra ödeme ikinci gider değildir',()=>{
  const c=m.cariEkle({ad:'Mülk sahibi',tur:'toptanci',telefon:'',notlar:''});p=m.sabitGiderKaydet(plan({hesapId:undefined,cariId:c.id}));const f=m.sabitGiderIsle(istek());expect(m.bakiyeler().KASA.TRY).toBe('500.00');expect(m.bakiyeler()['CARI:'+c.id].TRY).toBe('-110.00');expect(m.db.prepare('SELECT tarih FROM cari_vade WHERE fis_id=?').get(f.id)?.tarih).toBe('2026-02-28');
  m.cariIslem({cariId:c.id,yon:'ver',tur:'para',birim:'TRY',miktar:'110',yontem:'nakit'});expect(m.karRaporu().giderTL).toBe('110.00');
 });
 it('yetersiz kasa veya dönem bağı yazma hatası tüm gideri geri alır',()=>{
  const kasa=m.paraHesabiEkle({ad:'Boş',tur:'kasa',birimler:['TRY'],negatifIzin:false});p=m.sabitGiderKaydet(plan({hesapId:kasa.id}));const n=m.fisler().length;expect(()=>m.sabitGiderIsle(istek())).toThrow(/yetersiz/);expect(m.fisler()).toHaveLength(n);expect(m.sabitGiderDonemleri(donem).find(d=>d.plan.id===p.id)?.durum).toBe('taslak');
  p=m.sabitGiderKaydet(plan());m.db.exec("CREATE TRIGGER deneme BEFORE INSERT ON sabit_gider_donem BEGIN SELECT RAISE(ABORT, 'Test hatası'); END");expect(()=>m.sabitGiderIsle(istek())).toThrow(/Test hatası/);expect(m.bakiyeler().KASA.TRY).toBe('500.00');expect(m.db.prepare('SELECT COUNT(*) AS n FROM gider_kaydi').get()?.n).toBe(0);
 });
 it('kapalı etkin tarihe onay yazılamaz; geçmiş ay seçimi tarihi geriye almaz',()=>{
  m.kapanisKaydet({baslangic:tarih,bitis:tarih,sayim:[{hesap:'KASA',birim:'TRY',miktar:'500'}],aciklama:'Kapanış',farkAciklama:''});expect(()=>m.sabitGiderIsle(istek({donem:'2026-01'}))).toThrow(/tarih kapalı/);expect(m.sabitGiderDonemleri('2026-01')[0].durum).toBe('taslak');
 });
 it('kapatılan kategori/hesapla plan devre dışı bırakılabilir; etkin onay yine reddedilir',()=>{
  m.giderKategoriKaydet({ad:'Kira',tur:'gider',aktif:false},'KIRA');expect(()=>m.sabitGiderIsle(istek())).toThrow(/Etkin/);p=m.sabitGiderKaydet(plan({aktif:false}),p.id,p.surum);expect(p.aktif).toBe(false);
 });
 it('para birimi değişince geçmiş dönem kendi gerçek birimini taşır',()=>{
  m.sabitGiderIsle(istek());p=m.sabitGiderKaydet(plan({birim:'USD',miktar:'10'}),p.id,p.surum);expect(m.sabitGiderDonemleri(donem)[0].gecmis[0].snapshot.birim).toBe('TRY');expect(m.karRaporu().giderTL).toBe('110.00');
 });
 it('dönem bağlantısı değişmez ve aynı ayın ikinci aktif bağlantısı DB seviyesinde de engellenir',()=>{
  const f=m.sabitGiderIsle(istek());expect(()=>m.db.exec('DELETE FROM sabit_gider_donem')).toThrow(/silinemez/);expect(()=>m.db.exec("UPDATE sabit_gider_donem SET donem='2026-01'")).toThrow(/değiştirilemez/);expect(()=>m.db.prepare('INSERT INTO sabit_gider_donem VALUES(?,?,?,?)').run(f.id,p.id,donem,'{}')).toThrow(/zaten kayıtlı/);expect(()=>m.db.exec('DELETE FROM sabit_gider')).toThrow(/silinemez/);
 });
 it('yanlış ay/gün/iki hesap/gelir kategorisi veya hassasiyet plan yazmaz',()=>{
  const n=m.sabitGiderler().length;for(const g of [plan({gun:0}),plan({gun:32}),plan({baslangic:'2026-13'}),plan({bitis:'2025-12'}),plan({cariId:'sahte'}),plan({kategoriId:'DIGER_GELIR'}),plan({miktar:'0.001'})])expect(()=>m.sabitGiderKaydet(g)).toThrow();expect(m.sabitGiderler()).toHaveLength(n);
 });
 it('API dönem tekrarı tek fiş verir; muhasebe onaylar, plan yazamaz, kasiyer erişemez',async()=>{
  vi.useRealTimers();const kimlik=new Kimlik(m.db),a=kimlik.ekle({ad:'Yönetici',giris:'yonetici',parola:'Uzun-parola-2026',rol:'yonetici'},null,true),mu=kimlik.ekle({ad:'Muhasebe',giris:'muhasebe',parola:'Uzun-parola-2026',rol:'muhasebe'},a),ka=kimlik.ekle({ad:'Kasiyer',giris:'kasiyer',parola:'Uzun-parola-2026',rol:'kasiyer'},a),app=uygulamaKur(m,{kimlik:true}),cookie=(g:string)=>'kuyumcu-oturum='+kimlik.giris(g,'Uzun-parola-2026','test').token;
  try{const headers={cookie:cookie(mu.giris),'idempotency-key':randomUUID()},payload=istek();const x=await app.inject({method:'POST',url:'/api/fis/sabit-gider',headers,payload}),y=await app.inject({method:'POST',url:'/api/fis/sabit-gider',headers,payload});expect(x.statusCode).toBe(200);expect(y.json().id).toBe(x.json().id);expect(m.sabitGiderDonemleri(donem)[0].gecmis).toHaveLength(1);expect((await app.inject({method:'POST',url:'/api/sabit-giderler',headers,payload:plan()})).statusCode).toBe(403);expect((await app.inject({url:'/api/sabit-giderler',headers:{cookie:cookie(ka.giris)}})).statusCode).toBe(403);expect((await app.inject({method:'POST',url:'/api/fis/sabit-gider',headers:{cookie:cookie(ka.giris)},payload})).statusCode).toBe(403);
  }finally{await app.close();}
 });
});
