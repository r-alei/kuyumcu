import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { Kimlik } from '../src/server/kimlik';
import { uygulamaKur } from '../src/server/app';
import type { Kullanici } from '../src/shared/kimlik';
let m:Magaza;let k:Kimlik;let yonetici:Kullanici;
const parola='Test-parola-123456';
beforeEach(()=>{m=new Magaza(':memory:');k=new Kimlik(m.db);yonetici=k.ekle({ad:'Yönetici',giris:'yonetici',parola,rol:'yonetici'},null,true);});
afterEach(()=>{m.kapat();vi.useRealTimers();});
const cookie=(giris='yonetici')=>'kuyumcu-oturum='+k.giris(giris,parola,'127.0.0.1').token;
describe('kimlik ve sunucu yetkileri',()=>{
  it('parolayı ve oturum anahtarını açık saklamaz, süre bitimi ve çıkışta oturumu reddeder',()=>{
    const r=k.giris('yonetici',parola,'127.0.0.1');expect(k.oturum(r.token)?.id).toBe(yonetici.id);
    expect(m.db.prepare('SELECT parola FROM kullanici').get()?.parola).not.toContain(parola);
    expect(m.db.prepare('SELECT ozet FROM oturum').get()?.ozet).not.toBe(r.token);
    vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(Date.now()+9*3600_000));expect(k.oturum(r.token)).toBeNull();vi.useRealTimers();
    const yeni=k.giris('yonetici',parola,'127.0.0.1');k.cikis(yeni.token,yonetici);expect(k.oturum(yeni.token)).toBeNull();
  });
  it('son yöneticiyi korur; kullanıcı kapatma, rol veya parola değişikliği tüm oturumları bitirir',()=>{
    expect(()=>k.guncelle(yonetici.id,{ad:'Yönetici',rol:'kasiyer',aktif:true},yonetici)).toThrow(/Son etkin yönetici/);
    const kasiyer=k.ekle({ad:'Kasiyer',giris:'kasiyer',rol:'kasiyer',parola},yonetici);const t=k.giris('kasiyer',parola,'127.0.0.1');
    k.guncelle(kasiyer.id,{ad:'Kasiyer',rol:'kasiyer',aktif:false},yonetici);expect(k.oturum(t.token)).toBeNull();
    expect(()=>k.giris('kasiyer',parola,'127.0.0.1')).toThrow(/yanlış/);
    expect(()=>k.ekle({ad:'Başka',giris:'baska',rol:'kasiyer',parola},kasiyer)).toThrow(/Yönetici/);
  });
  it('tekrar hatalı girişleri sınırlar, parolayı denetim kaydına koymaz',()=>{
    for(let i=0;i<5;i++)expect(()=>k.giris('yonetici','Yanlis-parola','127.0.0.1')).toThrow(/yanlış/);
    expect(()=>k.giris('yonetici',parola,'127.0.0.1')).toThrow(/15 dakika/);
    expect(JSON.stringify(k.gunluk())).not.toContain(parola);
    expect(()=>m.db.prepare('DELETE FROM denetim').run()).toThrow(/silinemez/);
    expect(()=>m.db.prepare('UPDATE denetim SET islem=?').run('Gizle')).toThrow(/değiştirilemez/);
  });
  it('anonim API ve kasiyerin maliyet, iptal, yedek ve ayar uçlarını engeller',async()=>{
    k.ekle({ad:'Kasiyer',giris:'kasiyer',rol:'kasiyer',parola},yonetici);const app=uygulamaKur(m,{kimlik:true});const headers={cookie:cookie('kasiyer'),'idempotency-key':randomUUID()};
    try{
      expect((await app.inject({url:'/api/cariler'})).statusCode).toBe(401);
      for(const url of ['/api/ayarlar','/api/yedekler','/api/rapor','/api/maliyet-raporu','/api/denetim','/api/fisler','/api/kapanislar','/api/tarihli-defter?tarih=2026-10-05'])expect((await app.inject({url,headers})).statusCode).toBe(403);
      expect((await app.inject({method:'POST',url:'/api/fis/olmayan/ters',payload:{aciklama:'İptal'},headers})).statusCode).toBe(403);
      expect((await app.inject({method:'PUT',url:'/api/ayarlar',payload:m.ayarlar(),headers})).statusCode).toBe(403);
      expect((await app.inject({url:'/api/durum',headers})).statusCode).toBe(200);
      expect((await app.inject({method:'POST',url:'/api/cariler',payload:{ad:'Müşteri',tur:'musteri'},headers})).statusCode).toBe(200);
    }finally{await app.close();}
  });
  it('kasiyer satışında maliyet alanlarını çıkarır, denetim ve fiş tek transactionda yazılır',async()=>{
    k.ekle({ad:'Kasiyer',giris:'kasiyer',rol:'kasiyer',parola},yonetici);const u=m.urunEkle({ad:'Yüzük',grupId:null,ayar:'22',gram:'2',yontem:'sabit',deger:'100'});const app=uygulamaKur(m,{kimlik:true});const headers={cookie:cookie('kasiyer'),'idempotency-key':randomUUID()};
    const payload={cariId:null,kalemler:[{urunId:u.urun.id}],hurdalar:[],odemeler:[{yontem:'nakit',birim:'TRY',miktar:'100'}],kalanBirimi:'TRY'};
    try{const a=await app.inject({method:'POST',url:'/api/fis/satis',payload,headers});expect(a.statusCode).toBe(200);expect(a.json().ozet.satirlar[0]).not.toHaveProperty('maliyet');
      const b=await app.inject({method:'POST',url:'/api/fis/satis',payload,headers});expect(b.json()).toEqual(a.json());
      expect(k.gunluk().filter(g=>g.islem==='POST /api/fis/satis')).toHaveLength(1);
      const c=k.gunluk().find(g=>g.islem==='POST /api/fis/satis')!;expect(c.kullaniciAd).toBe('Kasiyer');
      const yoneticiHeaders={cookie:cookie(),'idempotency-key':headers['idempotency-key']};
      expect((await app.inject({method:'POST',url:'/api/fis/satis',payload,headers:yoneticiHeaders})).statusCode).toBe(400);
    }finally{await app.close();}
  });
  it('denetim kaydı yazılamazsa finansal kaydı da geri alır',async()=>{
    const app=uygulamaKur(m,{kimlik:true});const headers={cookie:cookie(),'idempotency-key':randomUUID()};const once=m.fisler().length;
    m.db.exec("CREATE TRIGGER denetim_hata BEFORE INSERT ON denetim WHEN NEW.islem='POST /api/fis/kasa' BEGIN SELECT RAISE(ABORT,'Test hatası'); END;");
    try{expect((await app.inject({method:'POST',url:'/api/fis/kasa',payload:{tur:'gelir',hesap:'KASA',birim:'TRY',miktar:'100',aciklama:'Gelir'},headers})).statusCode).toBe(500);expect(m.fisler()).toHaveLength(once);expect(m.rapor().kasa).toEqual({});}
    finally{await app.close();}
  });
  it('çapraz kaynak yazmasını reddeder ve giriş yanıtındaki çerezi korumalı verir',async()=>{
    const app=uygulamaKur(m,{kimlik:true});try{
      expect((await app.inject({method:'POST',url:'/api/oturum/giris',headers:{origin:'https://yabanci.example'},payload:{giris:'yonetici',parola}})).statusCode).toBe(403);
      const r=await app.inject({method:'POST',url:'/api/oturum/giris',payload:{giris:'yonetici',parola}});expect(r.statusCode).toBe(200);const c=String(r.headers['set-cookie']);expect(c).toContain('HttpOnly');expect(c).toContain('SameSite=Strict');expect(r.json()).not.toHaveProperty('parola');
      expect((await app.inject({url:'/api/durum',headers:{cookie:c.split(';')[0]}})).statusCode).toBe(200);
      const t=await app.inject({method:'POST',url:'/api/oturum/cikis',payload:{},headers:{cookie:c.split(';')[0]}});expect(t.statusCode).toBe(200);
      expect((await app.inject({url:'/api/durum',headers:{cookie:c.split(';')[0]}})).statusCode).toBe(401);
    }finally{await app.close();}
  });
  it('Capacitor mobil kaynağından (https://localhost) CORS preflight ve X-Kuyumcu-Oturum başlığıyla oturum açıp işlem yapabilir',async()=>{
    const app=uygulamaKur(m,{kimlik:true});try{
      const preflight=await app.inject({method:'OPTIONS',url:'/api/oturum/giris',headers:{origin:'https://localhost'}});
      expect(preflight.statusCode).toBe(204);
      expect(preflight.headers['access-control-allow-origin']).toBe('https://localhost');
      const r=await app.inject({method:'POST',url:'/api/oturum/giris',headers:{origin:'https://localhost','sec-fetch-site':'cross-site'},payload:{giris:'yonetici',parola}});
      expect(r.statusCode).toBe(200);
      const oturumToken=String(r.headers['x-kuyumcu-oturum']);
      expect(oturumToken).toMatch(/^[a-f0-9]{64}$/);
      expect((await app.inject({url:'/api/durum',headers:{origin:'https://localhost','x-kuyumcu-oturum':oturumToken}})).statusCode).toBe(200);
      const cikis=await app.inject({method:'POST',url:'/api/oturum/cikis',payload:{},headers:{origin:'https://localhost','x-kuyumcu-oturum':oturumToken}});
      expect(cikis.statusCode).toBe(200);
      expect((await app.inject({url:'/api/durum',headers:{origin:'https://localhost','x-kuyumcu-oturum':oturumToken}})).statusCode).toBe(401);
    }finally{await app.close();}
  });
  it('ilk kurulumu yalnız yerel adresten bir kez kabul eder',async()=>{
    const bos=new Magaza(':memory:');const app=uygulamaKur(bos,{kimlik:true});try{
      const payload={ad:'İlk yönetici',giris:'ilkadmin',parola};
      expect((await app.inject({method:'POST',url:'/api/oturum/kurulum',headers:{host:'yabanci.example'},payload})).statusCode).toBe(403);
      expect((await app.inject({method:'POST',url:'/api/oturum/kurulum',payload,remoteAddress:'192.168.1.5'})).statusCode).toBe(403);
      const a=await app.inject({method:'POST',url:'/api/oturum/kurulum',payload});expect(a.statusCode).toBe(200);
      expect((await app.inject({method:'POST',url:'/api/oturum/kurulum',payload})).statusCode).toBe(400);
      expect((await app.inject({url:'/api/oturum'})).json().kurulum).toBe(false);
    }finally{await app.close();bos.kapat();}
  });
  it('ilk kurulumda oturum yazılamazsa kullanıcı ve denetim de geri alınır; yeniden kurulabilir', async () => {
    const bos = new Magaza(':memory:'); const app = uygulamaKur(bos, { kimlik: true });
    const payload = { ad: 'İlk yönetici', giris: 'ilkadmin', parola };
    bos.db.exec("CREATE TRIGGER kurulum_oturum_hata BEFORE INSERT ON oturum BEGIN SELECT RAISE(ABORT,'Test oturum hatası'); END;");
    try {
      expect((await app.inject({ method: 'POST', url: '/api/oturum/kurulum', payload })).statusCode).toBe(500);
      expect(new Kimlik(bos.db).liste()).toEqual([]); expect(new Kimlik(bos.db).gunluk()).toEqual([]);
      expect((await app.inject({ url: '/api/oturum' })).json().kurulum).toBe(true);
      bos.db.exec('DROP TRIGGER kurulum_oturum_hata');
      const r = await app.inject({ method: 'POST', url: '/api/oturum/kurulum', payload });
      expect(r.statusCode).toBe(200);
      expect((await app.inject({ url: '/api/durum', headers: { cookie: String(r.headers['set-cookie']).split(';')[0] } })).statusCode).toBe(200);
    } finally { await app.close(); bos.kapat(); }
  });
});
