import { BelgeEkleri } from './belgeEkleri';
// HTTP API. Bütün iş kuralları Magaza'da; burası yalnız istekleri yönlendirir.
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import fastifyStatic from '@fastify/static';
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { createHash, X509Certificate } from 'node:crypto';
import { Kimlik, yetkili } from './kimlik';
import type { Kullanici } from '../shared/kimlik';
import { IsHatasi } from '../shared/sayi';
import type { Ayarlar } from '../shared/tipler';
import { elleKurKaydet, kaynakDurumu, kaynakOku, otomatikKurlariCek } from './kurKaynagi';
import { dovizDurumu } from './doviz';
import type { Magaza } from './magaza';
import { istekSemalari, sorguSemalari, takvimTarihi } from './istekSemalari';
import type { Yedekler } from './yedek';
import type { ServerOptions } from 'node:https';
import { createServer as httpsSunucusu } from 'node:https';
import { urunDosyasiniOku, urunDosyasiOlustur } from './urunDosyasi';
import { cariEkstreDosyasi } from './cariEkstreDosyasi';
import { TelefonOkuyucular } from './telefonOkuyucu';
import type { TelefonHedefi } from '../shared/telefonOkuyucu';
import { guvenliTelefonAdresi, yerelAgIp, yerelTelefonAdresi } from '../shared/yerelAg';
import { BulutVeritabani } from './bulutVeritabani';
import { POSTGRES_TABLOLAR, postgresSemaSql } from './postgresSema';
import { GUNCEL_SEMA_SURUMU } from './sema';
import { LisansYoneticisi, lisansAnahtariUret } from './lisans';
import type { LisansPaketi } from '../shared/lisans';
import { BASLIK_ISTEMCI_SURUMU, BASLIK_UYGULAMA_ANAHTARI, MIN_UYUMLU_SURUM, UYGULAMA_SURUMU, surumUyumluMu, uygulamaAnahtariDogrula } from '../shared/uygulamaKapisi';

type Govde = Record<string, any>;

export function uygulamaKur(magaza: Magaza, secenek: { webDizini?: string; gunluk?: boolean; yedekler?: Yedekler; kimlik?: boolean; https?: ServerOptions; telefonAdresi?: string; telefonSunucusu?: {host:string;port:number;adres:string;https:ServerOptions}; kurAyariDegisti?: () => void; bulut?: BulutVeritabani; bulutSunucu?: boolean; sadeceApi?: boolean; uygulamaAnahtari?: string; lisansSirri?: string } = {}): FastifyInstance {
  const ayarlar = { logger: secenek.gunluk ? { level: 'info' as const } : false as const, bodyLimit: 1_000_000, ajv: { customOptions: { coerceTypes: false, removeAdditional: false, formats: { 'takvim-tarihi': { type: 'string' as const, validate: takvimTarihi } } } } };
  const app = (secenek.https ? Fastify({...ayarlar,https:secenek.https}) : Fastify(ayarlar)) as FastifyInstance;
  let telefonYayinda=false;
  let telefonSunucu: ReturnType<typeof httpsSunucusu> | undefined;
  if(secenek.telefonSunucusu) {
    const t=secenek.telefonSunucusu;
    yerelTelefonAdresi(t.adres);
    if(!yerelAgIp(t.host)) throw new Error('Telefon sunucusu yalnız yerel IP üzerinde açılır.');
    app.addHook('onListen',async()=>{
      telefonSunucu=httpsSunucusu(t.https);
      // İkinci DB, zamanlayıcı veya uygulama yok: aynı Fastify yönlendirme/yetki katmanı.
      for(const listener of app.server.listeners('request')) telefonSunucu.on('request',listener as (...args:any[])=>void);
      try {
        await new Promise<void>((ok,hata)=>{ telefonSunucu!.once('error',hata); telefonSunucu!.listen(t.port,t.host,()=>{telefonSunucu!.removeListener('error',hata);ok();}); });
        telefonYayinda=true; telefonSunucu.on('error',e=>app.log.error(e));
        app.log.info(`Telefon okuyucu hazır: ${t.adres}/#/telefon`);
      } catch(e) { app.log.error(e,'Telefon HTTPS açılamadı; bilgisayarın yerel HTTP kullanımı sürüyor.'); }
    });
    app.addHook('preClose',async()=>{
      telefonYayinda=false;
      if(telefonSunucu?.listening) { telefonSunucu.closeAllConnections(); await new Promise<void>(ok=>telefonSunucu!.close(()=>ok())); }
    });
  }
  app.addHook('onRoute', route => {
    const body = istekSemalari[`${route.method} ${route.url}`] ?? (route.method === 'POST' ? istekSemalari[route.url] : undefined);
    if (body) route.schema = { ...route.schema, body };
    if (route.method === 'GET' && route.url.startsWith('/api/') && !route.url.startsWith('/api/uygulama/arayuz/')) route.schema = { ...route.schema, querystring: sorguSemalari[route.url] ?? { type: 'object', additionalProperties: false } };
    const alanlar = route.url.startsWith('/api/uygulama/arayuz/') ? [] : [...route.url.matchAll(/:([a-zA-Z]+)/g)].map(x => x[1]);
    if (alanlar.length) route.schema = { ...route.schema, params: { type: 'object', additionalProperties: false, required: alanlar, properties: Object.fromEntries(alanlar.map(a => [a, { type: 'string', minLength: 1, maxLength: a === 'kod' ? 32 : 100 }])) } };
  });

  const kimlik = new Kimlik(magaza.db);
  const lisans = new LisansYoneticisi(magaza, secenek.lisansSirri);
  app.decorateRequest('kullanici', null);
  const yerelLoopbackMi = (ip: string) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip);
  const istekProtokolu = (i: FastifyRequest) => (i.protocol === 'https' || ((yerelLoopbackMi(i.ip) || (Boolean(secenek.bulutSunucu) && yerelAgIp(i.ip))) && String(i.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https')) ? 'https' : i.protocol;
  const mobilKaynagiMi = (origin: string | undefined) => origin === 'https://localhost' || origin === 'capacitor://localhost' || origin === 'ionic://localhost';
  const token = (i: FastifyRequest) => {
    const cerezToken = String(i.headers.cookie ?? '').split(';').map((x: string) => x.trim()).find((x: string) => x.startsWith('kuyumcu-oturum='))?.slice(15);
    if (cerezToken) return cerezToken;
    const baslikToken = typeof i.headers['x-kuyumcu-oturum'] === 'string' ? i.headers['x-kuyumcu-oturum'].trim() : '';
    return /^[a-f0-9]{64}$/.test(baslikToken) ? baslikToken : undefined;
  };
  app.addHook('onRequest', async (i, r) => {
    if (mobilKaynagiMi(i.headers.origin)) {
      r.header('Access-Control-Allow-Origin', i.headers.origin)
        .header('Access-Control-Allow-Credentials', 'true')
        .header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        .header('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key, X-Kuyumcu-Oturum, X-Kuyumcu-Uygulama-Anahtari, X-Kuyumcu-Lisans, X-Kuyumcu-Istemci-Surumu, X-Kuyumcu-Istemci-Turu, Authorization')
        .header('Access-Control-Expose-Headers', 'X-Kuyumcu-Oturum')
        .header('Vary', 'Origin');
      if (i.method === 'OPTIONS') return r.code(204).send();
    }
    if(!i.url.startsWith('/api/')) return;
    const yol=i.url.split('?')[0];
    const istemciSurumu = typeof i.headers[BASLIK_ISTEMCI_SURUMU] === 'string' ? i.headers[BASLIK_ISTEMCI_SURUMU].trim() : '';
    if(istemciSurumu && !surumUyumluMu(istemciSurumu)) {
      return r.code(426).send({hata:'Uygulama sürümünüz eski. Devam etmek için uygulamayı güncelleyin.',minUyumluSurum:MIN_UYUMLU_SURUM,guncelSurum:UYGULAMA_SURUMU});
    }
    const gelenUygulamaAnahtari = typeof i.headers[BASLIK_UYGULAMA_ANAHTARI] === 'string' ? i.headers[BASLIK_UYGULAMA_ANAHTARI] : undefined;
    if(secenek.uygulamaAnahtari && !['/api/telefon/baglan','/api/telefon/oku','/api/telefon/durum'].includes(yol)) {
      if(!uygulamaAnahtariDogrula(gelenUygulamaAnahtari, secenek.uygulamaAnahtari)) {
        return r.code(403).send({hata:'Bu sunucuya yalnız yetkili Kuyumcu uygulaması erişebilir.'});
      }
    }
    const yazmaKontrolGerekli = ['POST','PUT','DELETE'].includes(i.method) && !yol.startsWith('/api/oturum') && !yol.startsWith('/api/lisans') && !yol.startsWith('/api/telefon') && !yol.startsWith('/api/yedekler');
    if(!secenek.kimlik) {
      if(yazmaKontrolGerekli) lisans.yazmaIzniniDenetle();
      return;
    }
    const k=kimlik.oturum(token(i)); (i as Istek).kullanici=k;
    if(!['GET','HEAD','OPTIONS'].includes(i.method)) {
      const mobilIzinli = mobilKaynagiMi(i.headers.origin);
      if(!mobilIzinli && i.headers['sec-fetch-site']==='cross-site') return r.code(403).send({hata:'Bu kaynaktan işlem kabul edilmiyor.'});
      if(!mobilIzinli && i.headers.origin) { try { if(new URL(i.headers.origin).origin !== new URL(istekProtokolu(i)+'://'+i.headers.host).origin) return r.code(403).send({hata:'İstek kaynağı mağaza adresiyle uyuşmuyor.'}); } catch { return r.code(403).send({hata:'İstek kaynağı geçersiz.'}); } }
    }
    if(['/api/oturum','/api/oturum/giris','/api/oturum/kurulum','/api/oturum/cikis','/api/uygulama/bilgi','/api/uygulama/arayuz-paketi'].includes(yol) || yol.startsWith('/api/uygulama/arayuz/')) return;
    // Telefon yalnız kısa ömürlü okuyucu anahtarıyla bu üç uca erişir.
    // Kaynak denetimi yukarıda, hedef/anahtar/yetki denetimi aşağıda korunur.
    if(['/api/telefon/baglan','/api/telefon/oku','/api/telefon/durum'].includes(yol)) return;
    if(!k) return r.code(401).send({hata:'Devam etmek için oturum açın.'});
    if(!yetkili(k,i.method,yol)) return r.code(403).send({hata:'Bu işlem için yetkiniz yok.'});
    if(yazmaKontrolGerekli) lisans.yazmaIzniniDenetle();
  });
  app.addHook('onSend', async (i,_r,payload) => {
    if(i.url.startsWith('/api/telefon/')) _r.header('Cache-Control','no-store').header('Referrer-Policy','no-referrer').header('X-Content-Type-Options','nosniff');
    if(secenek.kimlik && (i as any).kullanici?.rol==='kasiyer' && typeof payload==='string' && i.url.startsWith('/api/')) {
      try { const gizli=['maliyet','maliyetTahsisleri','maliyetTL','toplamTL'];if(i.url.split('?')[0]==='/api/para-hesaplari')gizli.push('bakiye');if(i.url.split('?')[0]==='/api/pos/terminaller')gizli.push('komisyon','bankaId','blokeGun');return JSON.stringify(JSON.parse(payload), (key,value) => gizli.includes(key) ? undefined : value); } catch { return payload; }
    }
    return payload;
  });

  app.setErrorHandler((err, _istek, yanit) => {
    if (err instanceof IsHatasi) return yanit.status(400).send({ hata: err.message });
    const e = err as { statusCode?: number; message?: string };
    if ((err as any).validation) return yanit.status(400).send({ hata: 'Gönderilen alanlar geçersiz. Tarih, miktar ve zorunlu alanları kontrol edin.' });
    if (e.statusCode && e.statusCode < 500) return yanit.status(e.statusCode).send({ hata: e.message });
    app.log.error(err);
    return yanit.status(500).send({ hata: 'Beklenmeyen bir hata oluştu.' });
  });

  const bulut = secenek.bulut ?? new BulutVeritabani(magaza);
  let veriSurumu = 1;
  const degisiklikBildir = () => {
    veriSurumu += 1;
    bulut.degisiklikBildir();
    magaza.piyasaDegisiminiBildir();
  };
  type Istek = FastifyRequest & { kullanici?: Kullanici | null };
  const denetimliIc = (i: Istek, fn: () => unknown) => magaza.denetimli(() => {
    const sonuc=fn(); if(secenek.kimlik) kimlik.denetim(i.kullanici??null,i.method+' '+i.routeOptions.url,{parametreler:i.params,govdeOzeti:createHash('sha256').update(JSON.stringify(i.body??{})).digest('hex'),sonuc}); return sonuc;
  });
  const denetimli = (i: Istek, fn: () => unknown) => { const sonuc = denetimliIc(i, fn); degisiklikBildir(); return sonuc; };
  const yaz = (i: Istek, fn: () => unknown) => {
    let calisti = false;
    const sonuc = magaza.tekrarGuvenli(String(i.headers['idempotency-key'] ?? ''), (i.kullanici?.id ?? 'yerel') + ':' + i.routeOptions.url + ':' + JSON.stringify(i.params), i.body, () => { calisti = true; return denetimliIc(i, fn); });
    if (calisti) degisiklikBildir();
    return sonuc;
  };
  const cookie = (i: FastifyRequest, v: string, sil = false) => `kuyumcu-oturum=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sil ? 0 : 8*3600}${istekProtokolu(i)==='https' ? '; Secure' : ''}`;
  app.get('/api/oturum', async i => ({gerekli:!!secenek.kimlik,kurulum:!!secenek.kimlik&&kimlik.kurulumGerekli(),kullanici:kimlik.oturum(token(i))}));
  app.post('/api/oturum/kurulum', async (i,r) => {
    if(!secenek.kimlik) throw new IsHatasi('Kimlik doğrulama bu ortamda etkin değil.');
    const hostname=new URL(i.protocol+'://'+i.headers.host).hostname;
    if(!yerelLoopbackMi(i.ip)||i.headers['x-forwarded-proto']||i.headers['x-forwarded-for']||!['localhost','127.0.0.1','[::1]'].includes(hostname)) return r.code(403).send({hata:'İlk yönetici kurulumu bu bilgisayardaki localhost adresinden yapılır.'});
    const oturum=kimlik.kur(i.body as { ad: string; giris: string; parola: string },i.ip);
    return r.header('Set-Cookie',cookie(i,oturum.token)).header('X-Kuyumcu-Oturum',oturum.token).send(oturum.kullanici);
  });
  app.post('/api/oturum/giris', async (i,r) => {if(!secenek.kimlik)throw new IsHatasi('Kimlik doğrulama etkin değil.'); const g=i.body as { giris: string; parola: string };const oturum=kimlik.giris(g.giris,g.parola,i.ip);return r.header('Set-Cookie',cookie(i,oturum.token)).header('X-Kuyumcu-Oturum',oturum.token).send(oturum.kullanici);});
  app.post('/api/oturum/cikis', async (i,r) => {const istek=i as Istek;kimlik.cikis(token(i),istek.kullanici??null);return r.header('Set-Cookie',cookie(i,'',true)).header('X-Kuyumcu-Oturum','').send({tamam:true});});
  app.get('/api/kullanicilar',async()=>kimlik.liste());
  app.post('/api/kullanicilar',async i=>yaz(i,()=>kimlik.ekle(i.body as any,(i as any).kullanici)));
  app.put('/api/kullanicilar/:id',async i=>kimlik.guncelle((i.params as Govde).id,i.body as any,(i as any).kullanici));
  app.get('/api/denetim',async()=>kimlik.gunluk());

  // --- Yerel telefon okuyucu: finansal komut çalıştırmaz ---------------------
  const telefonlar = new TelefonOkuyucular((sahip, hedef) => {
    const k = secenek.kimlik ? kimlik.oturum(sahip) : null;
    if(secenek.kimlik && !k) return false;
    if(hedef.tur === 'tezgah') return !k || yetkili(k,'GET','/api/barkod/kod');
    if(k && !yetkili(k,'POST',`/api/sayimlar/${hedef.sayimId}/okut`)) return false;
    try { return magaza.sayim(hedef.sayimId).durum === 'acik'; } catch { return false; }
  });
  app.addHook('onClose',async()=>telefonlar.hepsiniKapat());
  const telefonSahibi = (i: any) => token(i) ?? 'yerel';
  const telefonAnahtari = (i: any) => /^Bearer [a-f0-9]{64}$/.test(String(i.headers.authorization??'')) ? String(i.headers.authorization).slice(7) : '';
  const uzakTelefonEtkin = (() => {
    if (!secenek.telefonAdresi) return false;
    try {
      const u = new URL(guvenliTelefonAdresi(secenek.telefonAdresi, true));
      return !yerelAgIp(u.hostname.replace(/^\[|\]$/g, ''));
    } catch { return false; }
  })();
  const telefonHttps = (i: FastifyRequest, bilgisayar=false) => {
    const protokol = istekProtokolu(i);
    const yerelBilgisayar=bilgisayar&&(telefonYayinda||uzakTelefonEtkin)&&yerelLoopbackMi(i.ip);
    if(secenek.kimlik && protokol !== 'https' && !yerelBilgisayar) throw new IsHatasi('Telefon okuyucu güvenilen HTTPS bağlantısı gerektirir. Yerel telefon kurulumunu tamamlayın.');
    if(secenek.kimlik && !yerelAgIp(i.ip) && !uzakTelefonEtkin && !(yerelLoopbackMi(i.ip) && protokol === 'https')) throw new IsHatasi('Telefon okuyucu yalnız yerel ağda kullanılabilir.');
  };
  const metinAlani = (maxLength: number, pattern?: string) => ({type:'string',minLength:1,maxLength,...(pattern?{pattern}:{})});
  const telefonGovdesi = (properties: Record<string,unknown>, required=Object.keys(properties)) => ({schema:{body:{type:'object',additionalProperties:false,required,properties}},bodyLimit:1024});
  app.get('/api/telefon/baglanti',async(i)=>{
    let adres: string | null = null;
    let parmakIzi: string | null = null;
    if(telefonYayinda&&secenek.telefonSunucusu) adres=secenek.telefonSunucusu.adres;
    else if(uzakTelefonEtkin&&secenek.telefonAdresi) adres=guvenliTelefonAdresi(secenek.telefonAdresi, true);
    if(istekProtokolu(i)==='https') {
      try {
        adres=guvenliTelefonAdresi(secenek.telefonAdresi ?? `https://${i.headers.host}`, true);
      } catch { /* Hazırlanmayan adres telefona önerilmez. */ }
    }
    const cert=telefonYayinda?secenek.telefonSunucusu?.https.cert:secenek.https?.cert;
    if(adres&&cert) {
      try { parmakIzi=new X509Certificate(Array.isArray(cert)?cert[0]:cert as string|Buffer).fingerprint256.replace(/:/g,'').toLowerCase(); } catch { /* Parmak izi olmayan bağlantı yerel mobil uygulamaya sunulmaz. */ }
    }
    return {adres,parmakIzi};
  });
  app.post('/api/telefon/oturum',telefonGovdesi({hedef:{oneOf:[{type:'object',additionalProperties:false,required:['tur'],properties:{tur:{const:'tezgah'}}},{type:'object',additionalProperties:false,required:['tur','sayimId'],properties:{tur:{const:'sayim'},sayimId:metinAlani(100)}}]}}),async i=>{
    telefonHttps(i,true);return telefonlar.ac(telefonSahibi(i),(i.body as Govde).hedef);
  });
  app.post('/api/telefon/baglan',telefonGovdesi({kod:metinAlani(8,'^[0-9]{8}$')}),async i=>{
    telefonHttps(i);return telefonlar.baglan((i.body as Govde).kod,i.ip);
  });
  app.get('/api/telefon/durum',async i=>{telefonHttps(i);return telefonlar.telefonDurumu(telefonAnahtari(i));});
  app.post('/api/telefon/oku',telefonGovdesi({id:metinAlani(32,'^[a-f0-9]{32}$'),barkod:metinAlani(32,'^[!-~]+$')}),async i=>{
    telefonHttps(i);const b=i.body as Govde;return telefonlar.oku(telefonAnahtari(i),b.id,b.barkod);
  });
  app.post('/api/telefon/oturum/:id/yokla',telefonGovdesi({hazir:{type:'boolean'}}),async i=>{
    telefonHttps(i,true);return telefonlar.yokla((i.params as Govde).id,telefonSahibi(i),(i.body as Govde).hazir);
  });
  app.post('/api/telefon/oturum/:id/onay',telefonGovdesi({esleme:metinAlani(4,'^[0-9]{4}$')}),async i=>{
    telefonHttps(i,true);return telefonlar.onayla((i.params as Govde).id,telefonSahibi(i),(i.body as Govde).esleme);
  });
  app.post('/api/telefon/oturum/:id/sonuc',telefonGovdesi({olayId:metinAlani(32,'^[a-f0-9]{32}$'),tamam:{type:'boolean'},mesaj:metinAlani(200)}),async i=>{
    telefonHttps(i,true);const b=i.body as Govde;return telefonlar.sonuc((i.params as Govde).id,telefonSahibi(i),b.olayId,{tamam:b.tamam,mesaj:b.mesaj});
  });
  app.post('/api/telefon/oturum/:id/kapat',telefonGovdesi({}),async i=>telefonlar.kapat((i.params as Govde).id,telefonSahibi(i)));

  // --- Genel ---------------------------------------------------------------
  const durumOku = () => {
    const kurlar = magaza.kurlar();
    const b = bulut.durum();
    return { ayarlar: magaza.ayarlar(), kurlar, kurOncekiFiyatlar: magaza.kurOncekiFiyatlar(kurlar), kaynak: kaynakDurumu, dovizKaynak: dovizDurumu(magaza), bulut: { etkin: b.etkin, sonSenkronZaman: b.sonSenkronZaman, veriSurumu }, sunucuZamani: new Date().toISOString() };
  };
  app.get('/api/durum', async () => durumOku());
  const acikKurAkislari = new Set<() => void>();
  app.addHook('preClose', async () => { for (const kapat of acikKurAkislari) kapat(); });

  app.get('/api/ayarlar', async () => magaza.ayarlar());
  app.put('/api/ayarlar', async (i) => {
    const once = JSON.stringify(magaza.ayarlar().kurKaynagi);
    const sonuc = denetimli(i,() => magaza.ayarlarKaydet(i.body as Ayarlar));
    if (once !== JSON.stringify(magaza.ayarlar().kurKaynagi)) secenek.kurAyariDegisti?.();
    return sonuc;
  });
  const yedekler = () => { if (!secenek.yedekler) throw new IsHatasi('Yedekleme bu ortamda etkin değil.'); return secenek.yedekler; };
  app.get('/api/yedekler', async () => ({ liste: yedekler().liste(), sonHata: yedekler().sonHata, otomatikSaklama: 30, saatlikSaklama: 48, disYedek: yedekler().disDurumu() }));
  app.post('/api/yedekler', { schema: { body: { type: 'object', additionalProperties: false } } }, async () => yedekler().olustur());
  app.post('/api/yedekler/:ad/kurtar', { schema: { body: { type: 'object', additionalProperties: false } } }, async i => yedekler().kurtar((i.params as Govde).ad));
  app.get('/api/yedekler/:ad/indir', async (i, r) => {
    const ad = (i.params as Govde).ad;
    const yol = yedekler().dosyaYolu(ad);
    return r.type('application/vnd.sqlite3').header('Content-Disposition', `attachment; filename="${ad}"`).send(createReadStream(yol));
  });

  // --- Bulut veritabanı (Supabase / PostgreSQL) ----------------------------
  app.get('/api/bulut/durum', async () => bulut.durum());
  app.put<{ Body: { url: string; anahtar?: string; otomatikSenkron?: boolean; semaAdi?: string } }>('/api/bulut/ayarlar', async i => denetimli(i, () => bulut.ayarlariKaydet(i.body)));
  app.post('/api/bulut/baglanti-testi', async () => bulut.baglantiTesti());
  app.post<{ Body: { yon: 'gonder' | 'yukle' } }>('/api/bulut/senkronize', async i => {
    const istek = i as Istek;
    const s = i.body.yon === 'yukle' ? await bulut.buluttanYukle() : await bulut.bulutaGonder();
    if (secenek.kimlik) kimlik.denetim(istek.kullanici ?? null, 'POST /api/bulut/senkronize', { yon: i.body.yon, ...s });
    magaza.piyasaDegisiminiBildir();
    return s;
  });
  app.get<{ Querystring: { semaAdi?: string } }>('/api/bulut/sema-sql', async i => ({ sql: postgresSemaSql(i.query.semaAdi || bulut.ayarlarOku().semaAdi || 'public'), tabloSayisi: POSTGRES_TABLOLAR.length }));

  // --- Uygulama kapısı, sürüm ve abonelik/lisans yönetimi ------------------
  app.get('/api/uygulama/bilgi', async () => ({ surum: UYGULAMA_SURUMU, minUyumluSurum: MIN_UYUMLU_SURUM, semaSurumu: GUNCEL_SEMA_SURUMU, sadeceApi: Boolean(secenek.sadeceApi), anahtarKorumali: Boolean(secenek.uygulamaAnahtari), lisans: lisans.durum() }));
  const arayuzListele = (kokDizin: string, altDizin = ''): Array<{ yol: string; boyut: number; sha256: string }> => {
    const tamDizin = altDizin ? join(kokDizin, altDizin) : kokDizin;
    if (!existsSync(tamDizin)) return [];
    const sonuc: Array<{ yol: string; boyut: number; sha256: string }> = [];
    for (const ad of readdirSync(tamDizin)) {
      if (ad.startsWith('.')) continue;
      const tamYol = join(tamDizin, ad);
      const goreli = altDizin ? `${altDizin}/${ad}` : ad;
      const st = statSync(tamYol);
      if (st.isDirectory()) {
        sonuc.push(...arayuzListele(kokDizin, goreli));
      } else if (st.isFile()) {
        const icerik = readFileSync(tamYol);
        sonuc.push({
          yol: goreli,
          boyut: st.size,
          sha256: createHash('sha256').update(icerik).digest('hex'),
        });
      }
    }
    return sonuc;
  };
  app.get('/api/uygulama/arayuz-paketi', async (_i, r) => {
    if (!secenek.webDizini || !existsSync(secenek.webDizini)) {
      return r.code(404).send({ hata: 'Arayüz paketi bulunamadı.' });
    }
    const dosyalar = arayuzListele(resolve(secenek.webDizini)).sort((a, b) => a.yol.localeCompare(b.yol));
    const paketOzeti = createHash('sha256')
      .update(dosyalar.map((d) => `${d.yol}:${d.sha256}`).join('\n'))
      .digest('hex')
      .slice(0, 12);
    return { surum: UYGULAMA_SURUMU, paketOzeti, dosyalar };
  });
  app.get('/api/uygulama/arayuz/*', async (i, r) => {
    if (!secenek.webDizini || !existsSync(secenek.webDizini)) {
      return r.code(404).send({ hata: 'Arayüz paketi bulunamadı.' });
    }
    const parametrik = (i.params as Record<string, string>)['*'] ?? '';
    const temizYol = parametrik.replace(/^\/+/, '');
    if (!temizYol || temizYol.includes('..') || temizYol.startsWith('.')) {
      return r.code(400).send({ hata: 'Geçersiz dosya yolu.' });
    }
    const kokDizin = resolve(secenek.webDizini);
    const hedefYol = resolve(kokDizin, temizYol);
    const goreli = relative(kokDizin, hedefYol);
    if (goreli.startsWith('..') || goreli.includes(`..${sep}`) || !existsSync(hedefYol) || !statSync(hedefYol).isFile()) {
      return r.code(404).send({ hata: 'Dosya bulunamadı.' });
    }
    const uzanti = temizYol.split('.').pop()?.toLowerCase() ?? '';
    const mimeTurleri: Record<string, string> = {
      html: 'text/html; charset=utf-8',
      js: 'application/javascript; charset=utf-8',
      css: 'text/css; charset=utf-8',
      svg: 'image/svg+xml',
      webp: 'image/webp',
      woff2: 'font/woff2',
      json: 'application/json; charset=utf-8',
    };
    return r
      .type(mimeTurleri[uzanti] ?? 'application/octet-stream')
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(readFileSync(hedefYol));
  });
  app.get('/api/lisans/durum', async () => lisans.durum());
  app.put<{ Body: { anahtar: string } }>('/api/lisans/anahtar', async i => denetimli(i, () => lisans.anahtarKaydet(i.body.anahtar)));
  app.post<{ Body: { magazaKodu: string; magazaAdi: string; paket: LisansPaketi; bitisTarihi: string; cihazSiniri?: number } }>('/api/lisans/uret', async i => denetimli(i, () => lisansAnahtariUret(i.body, secenek.lisansSirri)));
  // --- Kurlar --------------------------------------------------------------
  app.get('/api/kurlar', async (i, r) => {
    if (!i.headers.accept?.includes('text/event-stream')) return { kurlar: magaza.kurlar(), kaynak: kaynakDurumu, dovizKaynak: dovizDurumu(magaza) };
    // Aynı GET yetkileri ve HttpOnly oturum çerezi geçerlidir. URL'de anahtar yoktur.
    r.hijack();
    r.raw.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
    let bitti = false;
    let birakti: (() => void) | undefined;
    let nabiz: ReturnType<typeof setInterval> | undefined;
    const kapat = () => {
      if (bitti) return;
      bitti = true; birakti?.(); clearInterval(nabiz); acikKurAkislari.delete(kapat);
      r.raw.end();
    };
    const gonder = () => {
      if (bitti) return;
      if (secenek.kimlik) {
        const k = kimlik.oturum(token(i));
        if (!k || !yetkili(k, 'GET', '/api/kurlar')) { kapat(); return; }
      }
      try {
        // Yavaş istemcide sınırsız tampon oluşturma; EventSource yeniden bağlanır.
        if (!r.raw.write(`data: ${JSON.stringify(durumOku())}\n\n`)) kapat();
      } catch { kapat(); }
    };
    r.raw.on('close', kapat);
    acikKurAkislari.add(kapat);
    birakti = magaza.kurDegisiminiDinle(gonder);
    nabiz = setInterval(gonder, 10_000);
    gonder();
  });
  app.put('/api/kurlar', async (i) => denetimli(i,() => elleKurKaydet(magaza, (i.body as Govde).kurlar)));
  app.post('/api/kurlar/cek', async () => {
    return otomatikKurlariCek(magaza);
  });
  app.post('/api/kurlar/dene', async (i) => {
    const b = i.body as Govde;
    const ayar = { ...magaza.ayarlar().kurKaynagi, ...b };
    return kaynakOku(ayar);
  });
  app.get('/api/kurlar/gecmis/:kod', async (i) => magaza.kurGecmisi((i.params as Govde).kod));

  // --- Cariler -------------------------------------------------------------
  app.get('/api/cariler', async () => magaza.cariler());
  app.post('/api/cariler', async (i) => yaz(i, () => magaza.cariEkle(i.body as Govde)));
  app.get('/api/cariler/:id/mutabakat', async i => magaza.cariMutabakat((i.params as Govde).id));
  app.get('/api/cariler/:id/odeme-ozeti', async i => magaza.cariOdemeOzeti((i.params as Govde).id));
  app.get('/api/cariler/:id', async (i) => { const q = i.query as Govde; return magaza.cariEkstre((i.params as Govde).id, q.baslangic, q.bitis); });
  app.get('/api/cariler/:id/ekstre/indir', async (i, r) => {
    const q = i.query as Govde, e = magaza.cariEkstre((i.params as Govde).id, q.baslangic, q.bitis);
    if (q.beklenenOzet !== e.ozetKimligi) throw new IsHatasi('Ekstre değişti. Yenileyip tekrar indirin.');
    const dosya = await cariEkstreDosyasi(e, q.bicim);
    return r.type(q.bicim === 'csv' ? 'text/csv; charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('Content-Disposition', `attachment; filename="cari-ekstre.${q.bicim}"`).header('Cache-Control', 'no-store').header('X-Content-Type-Options', 'nosniff').send(dosya);
  });
  app.put('/api/cariler/:id', async (i) => denetimli(i,() => magaza.cariGuncelle((i.params as Govde).id, i.body as Govde)));

  // --- Ürünler -------------------------------------------------------------
  const belgeEkleri=new BelgeEkleri(magaza);
  app.get('/api/fis/:id/belge-ekleri',async i=>belgeEkleri.liste((i.params as Govde).id));
  app.post('/api/fis/:id/belge-ekleri',{bodyLimit:4_300_000},async i=>yaz(i,()=>belgeEkleri.kaydet((i.params as Govde).id,i.body as any,(i as any).kullanici??null)));
  app.post('/api/fis/:id/belge-ekleri/:ekId/durum',async i=>yaz(i,()=>belgeEkleri.durum((i.params as Govde).id,(i.params as Govde).ekId,(i.body as Govde).aktif,(i.body as Govde).aciklama,(i as any).kullanici??null)));
  app.get('/api/fis/:id/belge-ekleri/:ekId/indir',async(i,r)=>{
    const b=magaza.denetimli(()=>{const b=belgeEkleri.indir((i.params as Govde).id,(i.params as Govde).ekId);if(secenek.kimlik)kimlik.denetim((i as any).kullanici,'Belge indirme',{fisId:b.meta.fisId,ekId:b.meta.id,boyut:b.meta.boyut,sha256:b.meta.sha256});return b;});
    return r.type('application/octet-stream').header('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(b.meta.ad).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase())).header('X-Content-Type-Options','nosniff').header('Cache-Control','no-store').send(b.icerik);
  });
  app.get('/api/sabit-giderler',async i=>magaza.sabitGiderDonemleri((i.query as Govde).donem));
  app.post('/api/sabit-giderler',async i=>yaz(i,()=>magaza.sabitGiderKaydet(i.body as any)));
  app.put('/api/sabit-giderler/:id',async i=>denetimli(i,()=>{const {beklenenSurum,...g}=i.body as Govde;return magaza.sabitGiderKaydet(g as any,(i.params as Govde).id,beklenenSurum);}));
  app.post('/api/fis/sabit-gider',async i=>yaz(i,()=>magaza.sabitGiderIsle(i.body as any)));
  app.get('/api/gider-kategorileri',async()=>magaza.giderKategorileri());
  app.post('/api/gider-kategorileri',async i=>yaz(i,()=>magaza.giderKategoriKaydet(i.body as any)));
  app.put('/api/gider-kategorileri/:id',async i=>denetimli(i,()=>magaza.giderKategoriKaydet(i.body as any,(i.params as Govde).id)));
  app.post('/api/fis/gelir-gider',async i=>yaz(i,()=>magaza.gelirGider(i.body as any)));
  app.post('/api/fis/:id/sinifla',async i=>yaz(i,()=>magaza.giderSinifla((i.params as Govde).id,i.body as any)));
  app.get('/api/kar-raporu',async i=>{const q=i.query as Govde;return magaza.karRaporu(q.baslangic,q.bitis);});
  app.get('/api/pos/terminaller',async()=>magaza.posTerminalleri());
  app.post('/api/pos/terminaller',async i=>yaz(i,()=>magaza.posTerminalKaydet(i.body as any)));
  app.put('/api/pos/terminaller/:id',async i=>denetimli(i,()=>magaza.posTerminalKaydet(i.body as any,(i.params as Govde).id)));
  app.get('/api/pos/rapor',async i=>{const q=i.query as Govde;return magaza.posRaporu(q.baslangic,q.bitis);});
  app.get('/api/pos/taksitler',async()=>magaza.posTaksitleri());
  app.post('/api/fis/pos-yatis',async i=>yaz(i,()=>magaza.posYatis(i.body as any)));
  app.get('/api/para-hesaplari',async()=>magaza.paraHesaplari());
  app.post('/api/para-hesaplari',async i=>yaz(i,()=>magaza.paraHesabiEkle(i.body as any)));
  app.put('/api/para-hesaplari/:id',async i=>denetimli(i,()=>magaza.paraHesabiGuncelle((i.params as Govde).id,i.body as any)));
  app.post('/api/fis/transfer',async i=>yaz(i,()=>magaza.transfer(i.body as any)));
  app.get('/api/urunler', async (i) => {
    const q = i.query as Govde;
    return magaza.urunler({ q: q.q, stokta: q.stokta === '1' });
  });
  app.post('/api/urunler', async (i) => yaz(i, () => magaza.urunEkle(i.body as any)));
  app.post('/api/urunler/aktarim-onizle',{bodyLimit:1_400_000},async i=>{
    const satirlar=await urunDosyasiniOku(i.body as any);return {satirlar,onizleme:magaza.urunAktarimOnizle(satirlar)};
  });
  app.post('/api/urunler/toplu-aktar',async i=>yaz(i,()=>magaza.urunTopluAktar(i.body as any)));
  app.get('/api/urunler/disa-aktar',async (i,r)=>{
    const q=i.query as {bicim:'csv'|'xlsx';sablon?:string};
    const satirlar=q.sablon==='1'?[]:magaza.urunler().filter(u=>u.tur==='tekil').map(u=>[u.barkod,u.ad,u.grupId??'',u.ayar??'',u.gram??'',u.yontem??'',u.deger??'',u.miktar]);
    const b=await urunDosyasiOlustur(q.bicim,satirlar);
    return r.type(q.bicim==='csv'?'text/csv; charset=utf-8':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').header('Content-Disposition',`attachment; filename="urunler${q.sablon==='1'?'-sablon':''}.${q.bicim}"`).send(b);
  });
  app.put('/api/urunler/:id', async (i) => yaz(i,() => magaza.urunGuncelle((i.params as Govde).id, i.body as Govde)));
  app.delete('/api/urunler/:id', async i => yaz(i, () => magaza.urunSil((i.params as Govde).id)));
  app.get('/api/urunler/:id', async (i) => magaza.urun((i.params as Govde).id));
  app.get('/api/barkod/yeni', async () => ({ barkod: magaza.yeniBarkod() }));
  app.get('/api/barkod/ara', async i => magaza.barkodAra((i.query as Govde).q));
  app.get('/api/barkod/:kod', async (i) => magaza.barkodSorgu((i.params as Govde).kod));

  // --- Fişler --------------------------------------------------------------
  app.post('/api/fis/satis', async (i) => yaz(i, () => magaza.satis(i.body as any)));
  app.post('/api/fis/degisim', async i => yaz(i, () => magaza.degisim(i.body as any)));
  app.post('/api/fis/degisim/:id/iptal', async i => yaz(i, () => magaza.degisimIptal((i.params as Govde).id, (i.body as Govde).aciklama)));
  app.post('/api/fis/mahsup', async i => yaz(i, () => magaza.mahsupKaydet(i.body as any)));
  app.post('/api/fis/mahsup/:id/iptal', async i => yaz(i, () => magaza.mahsupIptal((i.params as Govde).id, (i.body as Govde).aciklama)));
  app.post('/api/fis/vade', async i => yaz(i, () => magaza.vadeKaydet(i.body as any)));
  app.post('/api/stok-partileri/hurda', async i => yaz(i, () => magaza.hurdaPartisi(i.body as any)));
  app.post('/api/fis/iade', async (i) => yaz(i, () => magaza.iade(i.body as any)));
  app.post('/api/fis/mal-alis', async (i) => yaz(i, () => magaza.malAlis(i.body as any)));
  app.post('/api/fis/cari', async (i) => yaz(i, () => magaza.cariIslem(i.body as any)));
  app.post('/api/fis/cari-acilis', { schema: { body: { type: 'object', additionalProperties: false, required: ['cariId', 'birim', 'yon', 'miktar', 'aciklama'], properties: {
    cariId: { type: 'string', minLength: 1, maxLength: 100 }, birim: { type: 'string', maxLength: 20 }, yon: { enum: ['alacak', 'borc'] }, miktar: { type: 'string', minLength: 1, maxLength: 40 }, aciklama: { type: 'string', minLength: 1, maxLength: 500 }
  } } } }, async (i) => yaz(i, () => magaza.cariAcilis(i.body as any)));
  app.post('/api/fis/kasa', async (i) => yaz(i, () => magaza.kasaIslem(i.body as any)));
  app.post('/api/fis/stok-duzeltme', async (i) => yaz(i, () => magaza.stokDuzeltme(i.body as any)));
  app.post('/api/fis/:id/ters', async (i) => yaz(i, () => magaza.ters((i.params as Govde).id, ((i.body as Govde) ?? {}).aciklama ?? '')));
  app.get('/api/fis/:id', async (i) => magaza.fis((i.params as Govde).id));
  app.get('/api/fisler', async (i) => {
    const q = i.query as Govde;
    const filtre = { tarih: q.tarih || undefined, cariId: q.cariId || undefined, limit: q.limit ? Number(q.limit) : undefined, baslangic: q.baslangic, bitis: q.bitis, no: q.no ? Number(q.no) : undefined };
    return q.sayfa ? magaza.fisSayfasi({...filtre,sayfa:Number(q.sayfa)}) : magaza.fisler(filtre);
  });

  // --- Raporlar ------------------------------------------------------------
  app.get('/api/tarihli-defter', async i => magaza.tarihliDefter((i.query as Govde).tarih));
  app.get('/api/kapanislar', async () => magaza.kapanislar());
  app.post('/api/fis/kapanis', async i => yaz(i, () => magaza.kapanisKaydet(i.body as any,(i as any).kullanici)));
  app.post('/api/fis/kapanis/:id/ac', async i => yaz(i, () => magaza.kapanisAc((i.params as Govde).id,(i.body as Govde).aciklama,(i as any).kullanici)));
  app.get('/api/rapor', async () => magaza.rapor());
  app.get('/api/maliyet-raporu', async i => { const q = i.query as Govde; return magaza.maliyetRaporu(q.baslangic, q.bitis); });
  app.get('/api/gunsonu', async (i) => magaza.gunSonu(((i.query as Govde).tarih as string) || undefined));

  // --- Stok sayımı ------------------------------------------------------------
  const kul = (i: any) => (i as any).kullanici ?? null;
  app.get('/api/sayimlar', async () => magaza.sayimlar());
  app.get('/api/sayimlar/:id', async i => magaza.sayim((i.params as Govde).id));
  app.post('/api/sayimlar', async i => yaz(i, () => magaza.sayimAc(i.body as any, kul(i))));
  app.post('/api/sayimlar/:id/okut', async i => yaz(i, () => magaza.sayimOkut((i.params as Govde).id, (i.body as Govde).barkod, kul(i))));
  app.post('/api/sayimlar/:id/miktar', async i => yaz(i, () => magaza.sayimMiktar((i.params as Govde).id, (i.body as Govde).urunId, (i.body as Govde).miktar, kul(i))));
  app.post('/api/sayimlar/:id/sil', async i => yaz(i, () => magaza.sayimKalemSil((i.params as Govde).id, (i.body as Govde).urunId)));
  app.post('/api/sayimlar/:id/onay', async i => yaz(i, () => magaza.sayimOnayla((i.params as Govde).id, i.body as any, kul(i))));
  app.post('/api/sayimlar/:id/iptal', async i => yaz(i, () => magaza.sayimIptal((i.params as Govde).id, (i.body as Govde).aciklama, kul(i))));

  // --- Derlenmiş arayüz veya kapalı API (Headless) modu ---------------------
  if (secenek.webDizini && existsSync(secenek.webDizini)) {
    app.register(fastifyStatic, { root: secenek.webDizini, index: secenek.sadeceApi ? false : 'index.html' });
    app.get('/ios', async (_i, r) => r.sendFile('index.html'));
    app.get('/ios/', async (_i, r) => r.redirect('/ios'));
  }
  if (secenek.sadeceApi) {
    app.setNotFoundHandler((istek, yanit) => {
      if (istek.url.startsWith('/api/')) return yanit.status(404).send({ hata: 'Bulunamadı' });
      return yanit.status(403).send({ hata: 'Bu adres bir web sitesi değildir. Yalnızca Kuyumcu masaüstü ve mobil uygulaması üzerinden erişilebilir.' });
    });
  } else if (secenek.webDizini && existsSync(secenek.webDizini)) {
    app.setNotFoundHandler((istek, yanit) => {
      // Eski/eksik ekran paketi HTML fallback almamalı; istemci yükleme hatasını yönetir.
      if (istek.url.startsWith('/api/') || istek.url.startsWith('/assets/')) return yanit.status(404).send({ hata: 'Bulunamadı' });
      return yanit.sendFile('index.html');
    });
  }
  return app;
}
