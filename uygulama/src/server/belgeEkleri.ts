import {createHash,randomUUID} from 'node:crypto';
import type {Magaza} from './magaza';
import type {Kullanici} from '../shared/kimlik';
import {hata} from '../shared/sayi';
import {BELGE_EKI_MAX,BELGE_EKI_BASE64_MAX,type BelgeEki,type BelgeEkiGirdisi} from '../shared/belgeEki';
type R=Record<string,unknown>;
const hash=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
const META='id,fis_id,ad,mime,boyut,sha256,aciklama,zaman,kullanici_id,kullanici_ad';
export class BelgeEkleri{
 constructor(private m:Magaza){}
 private fis(id:string){if(!this.m.db.prepare('SELECT 1 FROM fis WHERE id=?').get(id))hata('Fiş bulunamadı.');}
 private meta(r:R):BelgeEki{
  const gecmis=this.m.db.prepare('SELECT aktif,aciklama,zaman,kullanici_ad FROM belge_eki_olay WHERE ek_id=? ORDER BY id').all(String(r.id)).map(o=>({aktif:!!o.aktif,aciklama:String(o.aciklama),zaman:String(o.zaman),kullaniciAd:String(o.kullanici_ad)}));
  return{id:String(r.id),fisId:String(r.fis_id),ad:String(r.ad),mime:String(r.mime),boyut:Number(r.boyut),sha256:String(r.sha256),aciklama:String(r.aciklama),zaman:String(r.zaman),kullaniciAd:String(r.kullanici_ad),aktif:gecmis.at(-1)?.aktif??true,gecmis};
 }
 liste(fisId:string){this.fis(fisId);return this.m.db.prepare(`SELECT ${META} FROM belge_eki WHERE fis_id=? ORDER BY zaman,id`).all(fisId).map(r=>this.meta(r));}
 kaydet(fisId:string,g:BelgeEkiGirdisi,k:Kullanici|null=null){return this.m.denetimli(()=>{
  this.fis(fisId);const ad=g.ad?.trim();if(!ad||ad.length>100||/[\\/\x00-\x1f\x7f]/.test(ad)||typeof g.aciklama!=='string'||g.aciklama.length>500)hata('Dosya adı veya açıklama geçersiz.');
  if(typeof g.base64!=='string'||!g.base64.length||g.base64.length>BELGE_EKI_BASE64_MAX||g.base64.length%4!==0||/[^A-Za-z0-9+/=]/.test(g.base64))hata('Dosya içeriği geçersiz veya 3 MB sınırını aşıyor.');
  const b=Buffer.from(g.base64,'base64');if(!b.length||b.length>BELGE_EKI_MAX||b.toString('base64')!==g.base64)hata('Dosya içeriği geçersiz.');
  const uzanti=ad.toLowerCase().split('.').at(-1);let mime:string;
  if(uzanti==='pdf'&&b.subarray(0,5).equals(Buffer.from('%PDF-')))mime='application/pdf';
  else if(uzanti==='png'&&b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))mime='image/png';
  else if(['jpg','jpeg'].includes(uzanti??'')&&b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)mime='image/jpeg';
  else return hata('Yalnız dosya başlığıyla uyumlu PDF, PNG ve JPEG kabul edilir.');
  const sha=hash(b);if(this.m.db.prepare('SELECT 1 FROM belge_eki WHERE fis_id=? AND sha256=?').get(fisId,sha))hata('Bu dosya fişe zaten eklenmiş; geçersizse mevcut kaydı yeniden etkinleştirin.');
  const toplam=this.m.db.prepare('SELECT COUNT(*) AS n,COALESCE(SUM(boyut),0) AS boyut FROM belge_eki WHERE fis_id=?').get(fisId)!;
  if(Number(toplam.n)>=20||Number(toplam.boyut)+b.length>24*1024*1024)hata('Fiş başına en fazla 20 dosya ve 24 MB saklanabilir.');
  const id=randomUUID();this.m.db.prepare('INSERT INTO belge_eki VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,fisId,ad,mime,b.length,sha,b,g.aciklama.trim(),new Date().toISOString(),k?.id??null,k?.ad??'Sistem');
  return this.meta(this.m.db.prepare(`SELECT ${META} FROM belge_eki WHERE id=?`).get(id)!);
 });}
 durum(fisId:string,id:string,aktif:boolean,aciklama:string,k:Kullanici|null=null){return this.m.denetimli(()=>{
  if(typeof aktif!=='boolean'||!aciklama?.trim()||aciklama.length>500)hata('Belge durumu ve gerekçe gerekli.');const r=this.m.db.prepare(`SELECT ${META} FROM belge_eki WHERE id=? AND fis_id=?`).get(id,fisId);if(!r)hata('Bu fişe bağlı belge eki bulunamadı.');const once=this.meta(r!);if(once.aktif===aktif)hata('Belge zaten bu durumda.');
  this.m.db.prepare('INSERT INTO belge_eki_olay(ek_id,aktif,aciklama,zaman,kullanici_id,kullanici_ad) VALUES(?,?,?,?,?,?)').run(id,aktif?1:0,aciklama.trim(),new Date().toISOString(),k?.id??null,k?.ad??'Sistem');return this.meta(r!);
 });}
 indir(fisId:string,id:string){const r=this.m.db.prepare(`SELECT ${META},icerik FROM belge_eki WHERE id=? AND fis_id=?`).get(id,fisId);if(!r)hata('Bu fişe bağlı belge eki bulunamadı.');const meta=this.meta(r!);if(!meta.aktif)hata('Geçersiz işaretli belge önce gerekçeyle yeniden etkinleştirilmelidir.');const b=Buffer.from(r!.icerik as Uint8Array);if(b.length!==meta.boyut||hash(b)!==meta.sha256)hata('Belge içeriği doğrulanamadı.');return{meta,icerik:b};}
}
