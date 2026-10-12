import { expect, it, vi } from 'vitest';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { createServer } from 'node:net';
import { X509Certificate } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { Kimlik } from '../src/server/kimlik';
import { uygulamaKur } from '../src/server/app';
import { telefonSertifikasi } from '../scripts/telefon-sertifika.mjs';

async function bosPort() {
  const s=createServer(); await new Promise<void>(ok=>s.listen(0,'127.0.0.1',ok));
  const port=(s.address() as {port:number}).port; await new Promise<void>(ok=>s.close(()=>ok())); return port;
}
it('HTTP bilgisayar ve HTTPS telefon aynı mağazayı/yetkiyi kullanır; telefon HTTP üzerinden bağlanamaz',async()=>{
  const c=await telefonSertifikasi('192.168.1.10');const m=new Magaza(':memory:'),k=new Kimlik(m.db);
  k.ekle({ad:'Yönetici',giris:'admin',rol:'yonetici',parola:'Test-Telefon-123456'},null,true);
  const sahip=k.giris('admin','Test-Telefon-123456','127.0.0.1').token;
  const port=await bosPort(),adres=`https://127.0.0.1:${port}`;
  const app=uygulamaKur(m,{kimlik:true,telefonSunucusu:{host:'127.0.0.1',port,adres,https:{cert:c.cert,key:c.key}}});
  const bilgisayar=await app.listen({host:'127.0.0.1',port:0});
  const istek=(kok:string,yol:string,body?:unknown,headers:Record<string,string>={})=>new Promise<{status:number;veri:any}>((ok,hata)=>{
    const req=(kok.startsWith('https:')?httpsRequest:httpRequest)(kok+yol,{method:body===undefined?'GET':'POST',ca:new X509Certificate(c.ca).toString(),headers:{...headers,...(body===undefined?{}:{'content-type':'application/json'})}},res=>{let ham='';res.setEncoding('utf8');res.on('data',s=>ham+=s);res.on('end',()=>ok({status:res.statusCode!,veri:JSON.parse(ham)}));});req.on('error',hata);req.end(body===undefined?undefined:JSON.stringify(body));
  });
  const cookie={cookie:'kuyumcu-oturum='+sahip};
  try {
    await vi.waitFor(async()=>expect((await istek(bilgisayar,'/api/telefon/baglanti',undefined,cookie)).veri.adres).toBe(adres));
    const o=await istek(bilgisayar,'/api/telefon/oturum',{hedef:{tur:'tezgah'}},cookie);expect(o.status).toBe(200);
    await istek(bilgisayar,`/api/telefon/oturum/${o.veri.id}/yokla`,{hazir:true},cookie);
    expect((await istek(bilgisayar,'/api/telefon/baglan',{kod:o.veri.kod})).status).toBe(400);
    const p=await istek(adres,'/api/telefon/baglan',{kod:o.veri.kod});expect(p.status).toBe(200);
    const telefon={authorization:'Bearer '+p.veri.token};
    await istek(bilgisayar,`/api/telefon/oturum/${o.veri.id}/onay`,{esleme:p.veri.esleme},cookie);
    expect((await istek(adres,'/api/telefon/oku',{id:'a'.repeat(32),barkod:'KY-1'},telefon)).status).toBe(200);
    expect((await istek(bilgisayar,`/api/telefon/oturum/${o.veri.id}/yokla`,{hazir:true},cookie)).veri.olay.barkod).toBe('KY-1');
    expect((await istek(adres,'/api/durum',undefined,telefon)).status).toBe(401);
    expect((await istek(adres,'/api/fis/satis',{},telefon)).status).toBe(401);
    expect((await istek(bilgisayar,'/api/telefon/durum',undefined,telefon)).status).toBe(400);
  } finally {await app.close();m.kapat();}
});
it('telefon portu doluyken mağazanın yerel HTTP adresi çalışır ve eşleştirme açılmaz',async()=>{
  const c=await telefonSertifikasi('192.168.1.10');const s=createServer();await new Promise<void>(ok=>s.listen(0,'127.0.0.1',ok));
  const port=(s.address() as {port:number}).port;const m=new Magaza(':memory:');
  const app=uygulamaKur(m,{telefonSunucusu:{host:'127.0.0.1',port,adres:`https://127.0.0.1:${port}`,https:{cert:c.cert,key:c.key}}});
  try {
    await app.listen({host:'127.0.0.1',port:0});
    expect((await app.inject({url:'/api/durum'})).statusCode).toBe(200);
    expect((await app.inject({url:'/api/telefon/baglanti'})).json().adres).toBeNull();
  } finally {await app.close();m.kapat();await new Promise<void>(ok=>s.close(()=>ok()));}
});
