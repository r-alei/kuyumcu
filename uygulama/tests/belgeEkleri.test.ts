import {beforeEach,afterEach,describe,it,expect} from 'vitest';
import {randomUUID,createHash} from 'node:crypto';
import {Magaza} from '../src/server/magaza';
import {BelgeEkleri} from '../src/server/belgeEkleri';
import {BELGE_EKI_MAX} from '../src/shared/belgeEki';
import {uygulamaKur} from '../src/server/app';
import {Kimlik} from '../src/server/kimlik';
let m:Magaza,e:BelgeEkleri,fis:string;
const pdf=(s='1')=>Buffer.from('%PDF-1.4\n'+s+'\n%%EOF');
const g=(s='1')=>({ad:'kira.pdf',base64:pdf(s).toString('base64'),aciklama:'Kira dayanağı'});
beforeEach(()=>{m=new Magaza(':memory:');fis=m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'TRY',miktar:'500',aciklama:'Açılış'}).id;e=new BelgeEkleri(m);});
afterEach(()=>m.kapat());
describe('değişmez fiş belge ekleri',()=>{
 it('dosyayı fişe bağlar, SHA ve baytlar korunur; para/fiş/stok değişmez',()=>{
  const once=m.bakiyeler(),f=m.fis(fis),ek=e.kaydet(fis,g());expect(ek).toMatchObject({fisId:fis,ad:'kira.pdf',mime:'application/pdf',boyut:pdf().length,aktif:true});expect(ek.sha256).toBe(createHash('sha256').update(pdf()).digest('hex'));expect(e.indir(fis,ek.id).icerik).toEqual(pdf());expect(e.liste(fis)[0]).not.toHaveProperty('icerik');expect(e.liste(fis)[0]).not.toHaveProperty('base64');expect(m.fis(fis)).toEqual(f);expect(m.bakiyeler()).toEqual(once);
 });
 it('PNG/JPEG başlığı ve uzantısı uyumlu olmalı; HTML/SVG/path adı kabul edilmez',()=>{
  const png=Buffer.from('89504e470d0a1a0a00000000','hex'),jpg=Buffer.from('ffd8ffe00000ffd9','hex');expect(e.kaydet(fis,{ad:'foto.PNG',base64:png.toString('base64'),aciklama:''}).mime).toBe('image/png');expect(e.kaydet(fis,{ad:'foto.jpeg',base64:jpg.toString('base64'),aciklama:''}).mime).toBe('image/jpeg');
  for(const ad of ['../kira.pdf','a\\kira.pdf','kira.pdf\r\nX: y','a.svg','a.exe'])expect(()=>e.kaydet(fis,{...g(),ad})).toThrow();expect(()=>e.kaydet(fis,{ad:'a.pdf',base64:Buffer.from('<html>test</html>').toString('base64'),aciklama:''})).toThrow(/başlığı/);expect(()=>e.kaydet(fis,{ad:'a.jpg',base64:png.toString('base64'),aciklama:''})).toThrow(/başlığı/);
 });
 it('boş/bozuk/nonkanonik base64, olmayan fiş ve 3 MB üstü hiçbir kayıt bırakmaz',()=>{
  for(const base64 of ['', '!!!!','YWJj=', 'AB==','YW Jj','%PDF'])expect(()=>e.kaydet(fis,{...g(),base64})).toThrow();expect(()=>e.kaydet('yok',g())).toThrow(/Fiş bulunamadı/);
  const b=Buffer.alloc(BELGE_EKI_MAX+1);b.write('%PDF-1.4');expect(()=>e.kaydet(fis,{...g(),base64:b.toString('base64')})).toThrow(/sınır/);expect(e.liste(fis)).toHaveLength(0);
 });
 it('aynı dosya tekrar eklenmez; geçersiz işaretleme/geri açma geçmişle korunur',()=>{
  const ek=e.kaydet(fis,g());expect(()=>e.kaydet(fis,g())).toThrow(/zaten eklenmiş/);expect(()=>e.durum(fis,ek.id,false,'')).toThrow(/gerekçe/);
  e.durum(fis,ek.id,false,'Yanlış dosya');expect(()=>e.indir(fis,ek.id)).toThrow(/Geçersiz/);expect(()=>e.kaydet(fis,g())).toThrow(/zaten/);e.durum(fis,ek.id,true,'Belge doğrulandı');expect(e.liste(fis)[0].gecmis).toHaveLength(2);expect(e.indir(fis,ek.id).icerik).toEqual(pdf());expect(()=>e.durum(fis,ek.id,true,'Tekrar')).toThrow(/zaten/);
 });
 it('belgeyi başka fişin yolundan okuma veya durum değiştirme reddedilir',()=>{
  const ek=e.kaydet(fis,g()),diger=m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'TRY',miktar:'1',aciklama:'Diğer'}).id;expect(()=>e.indir(diger,ek.id)).toThrow(/Bu fişe/);expect(()=>e.durum(diger,ek.id,false,'Yanlış')).toThrow(/Bu fişe/);expect(e.liste(fis)[0].aktif).toBe(true);
 });
 it('dosya ve durum olayları DB seviyesinde değiştirilmez/silinmez',()=>{
  const ek=e.kaydet(fis,g());e.durum(fis,ek.id,false,'Yanlış');for(const t of ['belge_eki','belge_eki_olay']){expect(()=>m.db.exec('DELETE FROM '+t)).toThrow(/silinemez/);expect(()=>m.db.exec('UPDATE '+t+' SET aciklama=aciklama')).toThrow(/değiştirilemez/);}
 });
 it('20 dosya sınırı geçersiz kayıtları da içerir',()=>{
  for(let i=0;i<20;i++)e.kaydet(fis,g(String(i)));e.durum(fis,e.liste(fis)[0].id,false,'Yanlış');expect(()=>e.kaydet(fis,g('yeni'))).toThrow(/20 dosya/);expect(e.liste(fis)).toHaveLength(20);
 });
 it('3 MB dosya tam sınırda kabul edilir; 24 MB fiş toplamı aşılmaz',()=>{
  const b=Buffer.alloc(BELGE_EKI_MAX);b.write('%PDF-1.4');for(let i=0;i<8;i++){b[b.length-1]=i;e.kaydet(fis,{...g(),base64:b.toString('base64')});}b[b.length-1]=9;expect(()=>e.kaydet(fis,{...g(),base64:b.toString('base64')})).toThrow(/24 MB/);expect(e.liste(fis).reduce((s,b)=>s+b.boyut,0)).toBe(24*1024*1024);
 });
 it('kapalı veya iptal edilmiş fişe ekleme finansal kapanışı değiştirmez',()=>{
  const tarih=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'}),k=m.kapanisKaydet({baslangic:tarih,bitis:tarih,sayim:[{hesap:'KASA',birim:'TRY',miktar:'500'}],aciklama:'Kapanış',farkAciklama:''});const ek=e.kaydet(fis,g());expect(e.indir(fis,ek.id).icerik).toEqual(pdf());expect(m.kapanis(k.id).snapshot).toEqual(k.snapshot);expect(m.fisler()).toHaveLength(1);
 });
 it('API tekrar/yetki/denetim ve bayt indirme başlıkları doğrulanır',async()=>{
  const kimlik=new Kimlik(m.db),a=kimlik.ekle({ad:'Yönetici',giris:'yonetici',parola:'Uzun-parola-2026',rol:'yonetici'},null,true),mu=kimlik.ekle({ad:'Muhasebe',giris:'muhasebe',parola:'Uzun-parola-2026',rol:'muhasebe'},a),ka=kimlik.ekle({ad:'Kasiyer',giris:'kasiyer',parola:'Uzun-parola-2026',rol:'kasiyer'},a),app=uygulamaKur(m,{kimlik:true}),cookie=(g:string)=>'kuyumcu-oturum='+kimlik.giris(g,'Uzun-parola-2026','test').token;
  try{const headers={cookie:cookie(mu.giris),'idempotency-key':randomUUID()},url='/api/fis/'+fis+'/belge-ekleri';const x=await app.inject({method:'POST',url,payload:{...g(),ad:"Kira İşyeri 'Şubat'.pdf"},headers}),y=await app.inject({method:'POST',url,payload:{...g(),ad:"Kira İşyeri 'Şubat'.pdf"},headers});expect(x.statusCode).toBe(200);expect(y.json().id).toBe(x.json().id);expect(e.liste(fis)).toHaveLength(1);expect(e.liste(fis)[0].kullaniciAd).toBe('Muhasebe');expect(kimlik.gunluk().filter(d=>d.islem==='POST /api/fis/:id/belge-ekleri')).toHaveLength(1);
  const indir=url+'/'+x.json().id+'/indir',r=await app.inject({url:indir,headers});expect(r.statusCode).toBe(200);expect(r.rawPayload).toEqual(pdf());expect(r.headers['content-type']).toContain('application/octet-stream');expect(r.headers['content-disposition']).toContain('filename*=UTF-8');expect(r.headers['content-disposition']).toContain('%27');expect(kimlik.gunluk().find(d=>d.islem==='Belge indirme')?.kullaniciAd).toBe('Muhasebe');expect(r.headers['cache-control']).toBe('no-store');expect(r.headers['x-content-type-options']).toBe('nosniff');
  const kh={cookie:cookie(ka.giris)};for(const u of [url,indir])expect((await app.inject({url:u,headers:kh})).statusCode).toBe(403);expect((await app.inject({method:'POST',url,payload:g('yeni'),headers:kh})).statusCode).toBe(403);expect((await app.inject({url:indir})).statusCode).toBe(401);
  }finally{await app.close();}
 });
 it('denetim yazma hatası dosyayı da geri alır; veri denetim sonucuna gömülmez',async()=>{
  const kimlik=new Kimlik(m.db),a=kimlik.ekle({ad:'Yönetici',giris:'yonetici',parola:'Uzun-parola-2026',rol:'yonetici'},null,true),token=kimlik.giris(a.giris,'Uzun-parola-2026','test').token,app=uygulamaKur(m,{kimlik:true});m.db.exec("CREATE TRIGGER denetim_test BEFORE INSERT ON denetim BEGIN SELECT RAISE(ABORT, 'Test hatası'); END");
  try{const r=await app.inject({method:'POST',url:'/api/fis/'+fis+'/belge-ekleri',payload:g(),headers:{cookie:'kuyumcu-oturum='+token,'idempotency-key':randomUUID()}});expect(r.statusCode).toBe(500);expect(e.liste(fis)).toHaveLength(0);expect(m.bakiyeler().KASA.TRY).toBe('500.00');}finally{await app.close();}
 });
});
