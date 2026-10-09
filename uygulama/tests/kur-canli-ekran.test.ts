import { expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';

function olayOku(reader: ReadableStreamDefaultReader<Uint8Array>) {
  let tampon=''; const decoder=new TextDecoder();
  return async () => {
    for (;;) {
      const sinir=tampon.indexOf('\n\n');
      if(sinir>=0) {const olay=tampon.slice(0,sinir);tampon=tampon.slice(sinir+2);if(olay.startsWith('data: '))return JSON.parse(olay.slice(6));}
      const r=await reader.read();if(r.done)return null;tampon+=decoder.decode(r.value,{stream:true});
    }
  };
}

it('kur kaydı gerçek HTTP akışından gelir; eski JSON istemcileri korunur ve sunucu kapanışı akışı kapatır',async()=>{
  const m=new Magaza(':memory:');const app=uygulamaKur(m);let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;
  try {
    const adres=await app.listen({host:'127.0.0.1',port:0});
    const r=await fetch(adres+'/api/kurlar',{headers:{accept:'text/event-stream'},signal:AbortSignal.timeout(3000)});
    expect(r.headers.get('content-type')).toContain('text/event-stream');
    reader=r.body!.getReader();const sonraki=olayOku(reader);expect((await sonraki()).kurlar).toEqual({});
    m.kurKaydet([{kod:'HAS',alis:'6600',satis:'6700'}],'Test yayını');
    expect((await sonraki()).kurlar.HAS.satis).toBe('6700.00');
    const json=await app.inject('/api/kurlar');expect(json.statusCode).toBe(200);expect(json.json().kurlar.HAS.satis).toBe('6700.00');
    await app.close();expect(await sonraki()).toBeNull();
  } finally {await reader?.cancel().catch(()=>{});await app.close();m.kapat();}
});

it('akış oturum gerektirir; kasiyer okuyabilir, oturum iptalinden sonra yeni veri gönderilmez',async()=>{
  const m=new Magaza(':memory:');const kimlik=new Kimlik(m.db);const parola='Test-Parola-123456';
  const yonetici=kimlik.ekle({ad:'Yönetici',giris:'admin',rol:'yonetici',parola},null,true);
  kimlik.ekle({ad:'Kasiyer',giris:'kasiyer',rol:'kasiyer',parola},yonetici);
  const oturum=kimlik.giris('kasiyer',parola,'127.0.0.1');
  const app=uygulamaKur(m,{kimlik:true});let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;
  try {
    expect((await app.inject({url:'/api/kurlar',headers:{accept:'text/event-stream'}})).statusCode).toBe(401);
    const adres=await app.listen({host:'127.0.0.1',port:0});
    const r=await fetch(adres+'/api/kurlar',{headers:{accept:'text/event-stream',cookie:'kuyumcu-oturum='+oturum.token},signal:AbortSignal.timeout(3000)});
    expect(r.status).toBe(200);reader=r.body!.getReader();const sonraki=olayOku(reader);expect((await sonraki()).kurlar).toEqual({});
    kimlik.cikis(oturum.token,oturum.kullanici);
    m.kurKaydet([{kod:'HAS',alis:'6600',satis:'6700'}],'Test yayını');
    expect(await sonraki()).toBeNull();
  } finally {await reader?.cancel().catch(()=>{});await app.close();m.kapat();}
});

it('başarısız veya geri alınan kur yazımı akışa kaydedilmemiş fiyat sızdırmaz',async()=>{
  const m=new Magaza(':memory:');const gorulen:string[]=[];const birak=m.kurDegisiminiDinle(()=>gorulen.push(m.kurlar().HAS?.satis??'yok'));
  try {
    expect(()=>m.kurKaydet([{kod:'HAS',alis:'0',satis:'6700'}],'Test')).toThrow();
    expect(()=>m.denetimli(()=>{m.kurKaydet([{kod:'HAS',alis:'6600',satis:'6700'}],'Test');throw new Error('rollback');})).toThrow('rollback');
    await Promise.resolve();expect(gorulen).toEqual(['yok']);
    birak();m.kurKaydet([{kod:'HAS',alis:'6600',satis:'6700'}],'Test');await Promise.resolve();expect(gorulen).toEqual(['yok']);
  } finally {birak();m.kapat();}
});
it('finansal kur kaydı olmadan piyasa satırları gerçek HTTP akışında hemen güncellenir',async()=>{
  const { kaynakDurumu } = await import('../src/server/kurKaynagi');
  const once = structuredClone(kaynakDurumu);
  const m=new Magaza(':memory:');const app=uygulamaKur(m);let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;
  try {
    const adres=await app.listen({host:'127.0.0.1',port:0});
    const r=await fetch(adres+'/api/kurlar',{headers:{accept:'text/event-stream'},signal:AbortSignal.timeout(3000)});
    reader=r.body!.getReader();const sonraki=olayOku(reader);await sonraki();
    kaynakDurumu.satirlar=[{id:'ons',ad:'Ons',alis:'4100',satis:'4101',kod:null,para:'USD',hane:1,grup:'Piyasa',zaman:new Date().toISOString()}];
    m.piyasaDegisiminiBildir();
    const veri=await sonraki();expect(veri.kaynak.satirlar[0].satis).toBe('4101');expect(veri.kurlar).toEqual({});
  } finally {await reader?.cancel().catch(()=>{});await app.close();m.kapat();Object.assign(kaynakDurumu,once);}
});
