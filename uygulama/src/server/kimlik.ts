import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { hata } from '../shared/sayi';
import type { Kullanici, Rol } from '../shared/kimlik';
type R=Record<string,any>;
const ozet=(v:string)=>createHash('sha256').update(v).digest('hex');
const kullanici=(r:R):Kullanici=>({id:r.id,ad:r.ad,giris:r.giris,rol:r.rol,aktif:!!r.aktif});
const simdi=()=>new Date().toISOString();
function parolaOzet(parola:string) { if(typeof parola!=='string'||parola.length<12||parola.length>128) hata('Parola 12–128 karakter olmalı.'); const tuz=randomBytes(16).toString('hex'); return tuz+':'+scryptSync(parola,tuz,64).toString('hex'); }
const dogrula=(parola:string,kayit:string)=>{const [tuz,hash]=kayit.split(':');const a=Buffer.from(hash,'hex'),b=scryptSync(parola,tuz,64);return a.length===b.length&&timingSafeEqual(a,b);};
const girisAdi=(v:string)=>{const s=v?.trim().toLowerCase();if(!s||!/^[a-z0-9._-]{3,40}$/.test(s)) hata('Giriş adı 3–40 karakter; harf, rakam, nokta, çizgi içerebilir.');return s;};
export class Kimlik {
  private denemeler=new Map<string,{say:number;bitis:number}>();
  constructor(private db:DatabaseSync){}
  private islem<T>(fn:()=>T):T { if(this.db.isTransaction)return fn();this.db.exec('BEGIN IMMEDIATE');try{const r=fn();this.db.exec('COMMIT');return r;}catch(e){this.db.exec('ROLLBACK');throw e;} }
  kurulumGerekli(){return !this.db.prepare('SELECT 1 FROM kullanici LIMIT 1').get();}
  kur(g:{ad:string;giris:string;parola:string},ip:string){return this.islem(()=>{
    this.ekle({...g,rol:'yonetici'},null,true);
    return this.giris(g.giris,g.parola,ip);
  });}
  liste(){return (this.db.prepare('SELECT * FROM kullanici ORDER BY zaman,id').all() as R[]).map(kullanici);}
  denetim(k:Kullanici|null,islem:string,ayrinti:unknown){this.db.prepare('INSERT INTO denetim(kullanici_id,kullanici_ad,islem,ayrinti,zaman) VALUES(?,?,?,?,?)').run(k?.id??null,k?.ad??'Sistem',islem,JSON.stringify(ayrinti??{}),simdi());}
  gunluk(){return this.db.prepare('SELECT id,kullanici_id AS kullaniciId,kullanici_ad AS kullaniciAd,islem,ayrinti,zaman FROM denetim ORDER BY id DESC LIMIT 500').all().map(r=>({id:Number(r.id),kullaniciId:r.kullaniciId?String(r.kullaniciId):null,kullaniciAd:String(r.kullaniciAd),islem:String(r.islem),zaman:String(r.zaman),ayrinti:JSON.parse(String(r.ayrinti))}));}
  ekle(g:{ad:string;giris:string;parola:string;rol:Rol},islemiYapan:Kullanici|null,ilk=false){
    return this.islem(()=>{
      if(ilk&&!this.kurulumGerekli())hata('İlk kurulum zaten tamamlandı.');
      if(!ilk&&islemiYapan?.rol!=='yonetici')hata('Yönetici yetkisi gerekli.');
      const ad=g.ad?.trim();if(!ad||ad.length>100)hata('Kullanıcı adı gerekli.');
      if(!['yonetici','muhasebe','kasiyer'].includes(g.rol))hata('Rol geçersiz.');
      const giris=girisAdi(g.giris),id=randomUUID(),hash=parolaOzet(g.parola);
      if(this.db.prepare('SELECT 1 FROM kullanici WHERE giris=?').get(giris))hata('Bu giriş adı kullanılıyor.');
      if(ilk&&g.rol!=='yonetici')hata('İlk kullanıcı yönetici olmalı.');
      this.db.prepare('INSERT INTO kullanici VALUES(?,?,?,?,?,1,?)').run(id,ad,giris,hash,g.rol,simdi());
      const k=kullanici(this.db.prepare('SELECT * FROM kullanici WHERE id=?').get(id)!);
      this.denetim(islemiYapan??k,ilk?'İlk yönetici kurulumu':'Kullanıcı oluşturma',{kullaniciId:id,rol:g.rol});return k;
    });
  }
  guncelle(id:string,g:{ad:string;rol:Rol;aktif:boolean;parola?:string},yapan:Kullanici){return this.islem(()=>{
    if(yapan.rol!=='yonetici')hata('Yönetici yetkisi gerekli.');const r=this.db.prepare('SELECT * FROM kullanici WHERE id=?').get(id) as R|undefined;if(!r)hata('Kullanıcı bulunamadı.');
    if(!g.ad?.trim()||g.ad.length>100||!['yonetici','muhasebe','kasiyer'].includes(g.rol)||typeof g.aktif!=='boolean')hata('Kullanıcı bilgileri geçersiz.');
    if(r!.aktif&&r!.rol==='yonetici'&&(!g.aktif||g.rol!=='yonetici')&&Number(this.db.prepare("SELECT COUNT(*) AS n FROM kullanici WHERE aktif=1 AND rol='yonetici'").get()?.n)<=1)hata('Son etkin yönetici kapatılamaz veya rolü değiştirilemez.');
    const hash=g.parola?parolaOzet(g.parola):r!.parola;
    this.db.prepare('UPDATE kullanici SET ad=?,rol=?,aktif=?,parola=? WHERE id=?').run(g.ad.trim(),g.rol,g.aktif?1:0,hash,id);
    this.db.prepare('DELETE FROM oturum WHERE kullanici_id=?').run(id);
    this.denetim(yapan,'Kullanıcı güncelleme',{kullaniciId:id,rol:g.rol,aktif:g.aktif,parolaDegisti:!!g.parola});return kullanici(this.db.prepare('SELECT * FROM kullanici WHERE id=?').get(id)!);
  });}
  giris(giris:string,parola:string,ip:string){
    const ad=girisAdi(giris);const anahtar='hesap:'+ip+':'+ad;const d=this.denemeler.get(anahtar);const ipAnahtar='ip:'+ip;const ipDeneme=this.denemeler.get(ipAnahtar);
    if(ipDeneme&&ipDeneme.bitis>Date.now()&&ipDeneme.say>=30)hata('Çok fazla başarısız giriş. 15 dakika sonra deneyin.');
    if(d&&d.bitis>Date.now()&&d.say>=5)hata('Çok fazla başarısız giriş. 15 dakika sonra deneyin.');
    if(typeof parola!=='string'||parola.length>128)hata('Giriş bilgileri geçersiz.');
    const r=this.db.prepare('SELECT * FROM kullanici WHERE giris=?').get(ad) as R|undefined;
    // Bilinmeyen hesapta da parola özeti hesabı çalıştırılır.
    const eslesiyor=dogrula(parola,r?.parola??('0'.repeat(32)+':'+ '0'.repeat(128)));
    if(!r?.aktif||!eslesiyor){if(this.denemeler.size>=2000)this.denemeler.delete(this.denemeler.keys().next().value!);this.denemeler.set(anahtar,{say:d&&d.bitis>Date.now()?d.say+1:1,bitis:Date.now()+15*60_000});this.denemeler.set(ipAnahtar,{say:ipDeneme&&ipDeneme.bitis>Date.now()?ipDeneme.say+1:1,bitis:Date.now()+15*60_000});this.denetim(null,'Başarısız giriş',{giris:ad});hata('Giriş adı veya parola yanlış.');}
    this.denemeler.delete(anahtar);const k=kullanici(r!);const token=randomBytes(32).toString('hex');
    this.islem(()=>{this.db.prepare('DELETE FROM oturum WHERE bitis<=?').run(simdi());this.db.prepare('INSERT INTO oturum VALUES(?,?,?)').run(ozet(token),k.id,new Date(Date.now()+8*3600_000).toISOString());this.denetim(k,'Oturum açma',{});});return{token,kullanici:k};
  }
  oturum(token:string|undefined):Kullanici|null{if(!token||!/^[a-f0-9]{64}$/.test(token))return null;const r=this.db.prepare('SELECT k.* FROM oturum o JOIN kullanici k ON k.id=o.kullanici_id WHERE o.ozet=? AND o.bitis>? AND k.aktif=1').get(ozet(token),simdi()) as R|undefined;return r?kullanici(r):null;}
  cikis(token:string|undefined,k:Kullanici|null){if(token)this.islem(()=>{this.db.prepare('DELETE FROM oturum WHERE ozet=?').run(ozet(token));this.denetim(k,'Oturum kapatma',{});});}
}

/** Yeni mutasyonlar varsayılan reddedilir; kasiyer sadece tanımlanmış satış işlerini yazabilir. */
export function yetkili(k:Kullanici,method:string,yol:string){
  if(k.rol==='yonetici')return true;
  if(yol.startsWith('/api/telefon/')) return (method==='GET'&&yol==='/api/telefon/baglanti') ||
    (method==='POST'&&(yol==='/api/telefon/oturum'||/^\/api\/telefon\/oturum\/[a-f0-9]{64}\/(?:yokla|onay|sonuc|kapat)$/.test(yol)));
  if(['/api/urunler/aktarim-onizle','/api/urunler/toplu-aktar','/api/urunler/disa-aktar'].includes(yol))return k.rol==='muhasebe'&&(method==='GET'||method==='POST');
  if(yol.startsWith('/api/kullanicilar')||yol.startsWith('/api/denetim')||yol.startsWith('/api/yedekler')||yol.startsWith('/api/bulut')||yol.startsWith('/api/lisans')||yol.startsWith('/api/kurlar/sehir-profil')||yol==='/api/ayarlar')return false;
  if(yol.startsWith('/api/sabit-giderler'))return method==='GET'&&k.rol==='muhasebe';
  if(yol.startsWith('/api/gider-kategorileri'))return method==='GET'&&k.rol==='muhasebe';
  if(yol.startsWith('/api/pos/terminaller'))return method==='GET';
  if(yol.startsWith('/api/para-hesaplari'))return method==='GET';
  if(method==='GET')return k.rol==='muhasebe'||/^\/api\/(?:durum|uygulama\/bilgi|kurlar(?:\/gecmis\/[^/]+)?|urunler(?:\/[^/]+)?|barkod\/[^/]+|cariler(?:\/[^/]+)?)$/.test(yol);
  if(k.rol==='kasiyer')return method==='POST'&&['/api/fis/satis','/api/cariler'].includes(yol);
  return (method==='POST'&&['/api/fis/satis','/api/fis/iade','/api/fis/degisim','/api/fis/mal-alis','/api/fis/cari','/api/fis/cari-acilis','/api/fis/kasa','/api/fis/stok-duzeltme','/api/fis/mahsup','/api/fis/vade','/api/fis/kapanis','/api/fis/transfer','/api/fis/pos-yatis','/api/fis/gelir-gider','/api/fis/sabit-gider','/api/urunler','/api/cariler','/api/stok-partileri/hurda'].includes(yol))
    || (method==='POST'&&/^\/api\/fis\/[^/]+\/belge-ekleri(?:\/[^/]+\/durum)?$/.test(yol))
    || (method==='POST'&&/^\/api\/sayimlar(?:\/[^/]+\/(?:okut|miktar|sil|onay|iptal))?$/.test(yol))
    || (method==='POST'&&/^\/api\/fis\/(?:[^/]+\/ters|[^/]+\/sinifla|degisim\/[^/]+\/iptal|mahsup\/[^/]+\/iptal)$/.test(yol))
    || (method==='PUT'&&/^\/api\/(?:urunler|cariler)\/[^/]+$/.test(yol));
}
