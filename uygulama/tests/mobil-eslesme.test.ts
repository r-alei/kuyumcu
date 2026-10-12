import { expect, it } from 'vitest';
import { mobilEslesmeMetni, mobilEslesmeyiOku } from '../src/shared/mobilEslesme';
import { uygulamaKur } from '../src/server/app';
import { Magaza } from '../src/server/magaza';
import { telefonSertifikasi } from '../scripts/telefon-sertifika.mjs';
import { X509Certificate } from 'node:crypto';
import { request } from 'node:https';
it('QR yalnız yerel HTTPS, sekiz haneli davet ve 256 bit parmak izi taşır',()=>{
  const v={adres:'https://192.168.1.10:8788',kod:'12345678',parmakIzi:'a'.repeat(64)};
  expect(mobilEslesmeyiOku(mobilEslesmeMetni(v))).toEqual(v);
  for(const adres of ['http://192.168.1.10','https://example.com','https://127.0.0.1','https://192.168.1.10/api/fis/satis','https://x:y@192.168.1.10'])expect(()=>mobilEslesmeMetni({...v,adres})).toThrow();
  for(const ekstra of [{kod:'123'}, {parmakIzi:'x'.repeat(64)}, {token:'gizli'}])expect(()=>mobilEslesmeyiOku('KUYUMCU1:'+JSON.stringify({...v,...ekstra}))).toThrow();
});
it('sunucu mobil QR için gerçekten sunduğu TLS sertifikasının parmak izini bildirir',async()=>{
  const cert=await telefonSertifikasi('192.168.1.10');const m=new Magaza(':memory:');
  const app=uygulamaKur(m,{https:{cert:cert.cert,key:cert.key},telefonAdresi:'https://192.168.1.10:8788'});
  const adres=await app.listen({host:'127.0.0.1',port:0});
  try{
    const veri=await new Promise<any>((ok,hata)=>{const req=request(adres+'/api/telefon/baglanti',{ca:new X509Certificate(cert.ca).toString()},res=>{let b='';res.on('data',s=>b+=s);res.on('end',()=>ok(JSON.parse(b)));});req.on('error',hata);req.end();});
    expect(veri.parmakIzi).toBe(new X509Certificate(cert.cert).fingerprint256.replace(/:/g,'').toLowerCase());expect(veri.adres).toBe('https://192.168.1.10:8788');
  }finally{await app.close();m.kapat();}
});
