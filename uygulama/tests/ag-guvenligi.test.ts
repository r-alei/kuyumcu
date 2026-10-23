import { expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { request } from 'node:https';
import { agAyarlariniOku } from '../src/server/agGuvenligi';
import { Magaza } from '../src/server/magaza';
import { Kimlik } from '../src/server/kimlik';
import { uygulamaKur } from '../src/server/app';
// Bu anahtar/sertifika yalnız test fixture'ıdır; gerçek mağazada kullanılmaz.
const sertifika=fileURLToPath(new URL('./fixtures/yalniz-test-sertifika.pem',import.meta.url));
const anahtar=fileURLToPath(new URL('./fixtures/yalniz-test-anahtar.pem',import.meta.url));
it('yerel HTTP korunur, TLS olmadan LAN ve eksik/bozuk ayarlar reddedilir',()=>{
  expect(agAyarlariniOku({})).toMatchObject({host:'127.0.0.1',port:8787,https:undefined});
  expect(()=>agAyarlariniOku({KUYUMCU_AG:'1'})).toThrow(/HTTPS gerektirir/);
  expect(()=>agAyarlariniOku({KUYUMCU_TLS_SERTIFIKA:sertifika})).toThrow(/birlikte/);
  for(const PORT of ['0','65536','abc','8787.5'])expect(()=>agAyarlariniOku({PORT})).toThrow(/PORT/);
  expect(()=>agAyarlariniOku({KUYUMCU_AG:'1',KUYUMCU_TLS_SERTIFIKA:'olmayan.pem',KUYUMCU_TLS_ANAHTAR:anahtar})).toThrow();
  expect(agAyarlariniOku({KUYUMCU_BULUT_SUNUCU:'1',PORT:'10000'})).toEqual({host:'0.0.0.0',port:10000,https:undefined,bulutSunucu:true});
  expect(agAyarlariniOku({RENDER:'true',KUYUMCU_TELEFON_ADRESI:'https://kuyumcu.ornek.com'})).toEqual({host:'0.0.0.0',port:8787,https:undefined,bulutSunucu:true});
});
it('TLS sunucusu gerçek HTTPS isteğinde oturum çerezini Secure ile verir',async()=>{
  const ag=agAyarlariniOku({KUYUMCU_AG:'1',KUYUMCU_TLS_SERTIFIKA:sertifika,KUYUMCU_TLS_ANAHTAR:anahtar});
  expect(ag.host).toBe('0.0.0.0');const m=new Magaza(':memory:');
  new Kimlik(m.db).ekle({ad:'Yönetici',giris:'admin',parola:'Test-Parola-123456',rol:'yonetici'},null,true);
  const app=uygulamaKur(m,{kimlik:true,https:ag.https});
  try{
    const address=await app.listen({host:'127.0.0.1',port:0});
    const yanit=await new Promise<{status:number;cookie:string}>((resolve,reject)=>{
      const r=request(address+'/api/oturum/giris',{method:'POST',rejectUnauthorized:false,headers:{'content-type':'application/json'}},res=>{res.resume();res.on('end',()=>resolve({status:res.statusCode!,cookie:res.headers['set-cookie']?.[0]??''}));});r.on('error',reject);r.end(JSON.stringify({giris:'admin',parola:'Test-Parola-123456'}));
    });
    expect(yanit.status).toBe(200);expect(yanit.cookie).toContain('; Secure');expect(yanit.cookie).toContain('HttpOnly');
  }finally{await app.close();m.kapat();}
});
