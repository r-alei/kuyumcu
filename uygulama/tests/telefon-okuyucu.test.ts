import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { request } from 'node:https';
import { TelefonOkuyucular } from '../src/server/telefonOkuyucu';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';
import { yerelAgIp, yerelTelefonAdresi } from '../src/shared/yerelAg';
const olayId = 'a'.repeat(32), sahip = 'bilgisayar-oturumu';
describe('bellekte telefon bağlantısı', () => {
  let simdi: number, yetki: boolean, t: TelefonOkuyucular;
  beforeEach(() => { simdi = 100_000; yetki = true; t = new TelefonOkuyucular(() => yetki, () => simdi); });
  afterEach(() => t.hepsiniKapat());
  function bagla() { const o = t.ac(sahip, { tur: 'tezgah' }); t.yokla(o.id, sahip, true); const p = t.baglan(o.kod, '10.0.0.2'); return { o, p }; }
  it('telefon bilgisayar onayı olmadan okuyamaz, hedefi değiştiremez ve sonucu alır', () => {
    const { o, p } = bagla();
    expect(() => t.oku(p.token, olayId, 'KY-0001')).toThrow(/hazır değil/);
    expect(() => t.onayla(o.id, 'baska', p.esleme)).toThrow(/başka/);
    expect(() => t.onayla(o.id, sahip, '0000')).toThrow(/uyuşmuyor/);
    t.onayla(o.id, sahip, p.esleme);
    expect(t.oku(p.token, olayId, 'KY-0001')).toEqual({ id: olayId, bekliyor: true });
    expect(t.telefonDurumu(p.token)).not.toHaveProperty('olay');
    expect(t.yokla(o.id, sahip, true).olay?.barkod).toBe('KY-0001');
    t.sonuc(o.id, sahip, olayId, { tamam: true, mesaj: 'Ürün eklendi.' });
    expect(t.telefonDurumu(p.token).sonuc).toEqual({ id: olayId, tamam: true, mesaj: 'Ürün eklendi.' });
  });
  it('yanıt kaybındaki aynı kimlik tek kez kuyruğa girer; farklı gövde ve yeni olay engellenir', () => {
    const { o, p } = bagla(); t.onayla(o.id, sahip, p.esleme);
    t.oku(p.token, olayId, 'KY-1'); t.oku(p.token, olayId, 'KY-1');
    expect(() => t.oku(p.token, olayId, 'KY-2')).toThrow(/değiştirilemez/);
    expect(() => t.oku(p.token, 'b'.repeat(32), 'KY-2')).toThrow(/Önceki/);
    t.sonuc(o.id, sahip, olayId, { tamam: true, mesaj: 'Bir kez.' });
    expect(t.oku(p.token, olayId, 'KY-1')).toMatchObject({ tamam: true });
    expect(t.yokla(o.id, sahip, true).olay).toBeUndefined();
    expect(() => t.oku(p.token, olayId, 'KY-2')).toThrow(/farklı/);
    t.sonuc(o.id, sahip, olayId, { tamam: false, mesaj: 'Yeniden yazılmamalı.' });
    expect(t.telefonDurumu(p.token).sonuc?.mesaj).toBe('Bir kez.');
  });
  it('duraklama, eski nabız, süre, kullanıcı yetkisi ve kapatma anahtarı iptal eder', () => {
    const { o, p } = bagla(); t.onayla(o.id, sahip, p.esleme);
    t.yokla(o.id, sahip, false); expect(() => t.oku(p.token, olayId, 'KY-1')).toThrow(/hazır değil/);
    t.yokla(o.id, sahip, true); simdi += 6_000; expect(t.telefonDurumu(p.token).hazir).toBe(false);
    simdi += 25_000; expect(() => t.telefonDurumu(p.token)).toThrow(/kapandı/);
    const ikinci = bagla(); yetki = false; expect(() => t.telefonDurumu(ikinci.p.token)).toThrow(/kapandı/);
    yetki = true; const uc = bagla(); t.kapat(uc.o.id, sahip); expect(() => t.telefonDurumu(uc.p.token)).toThrow(/kapandı/);
    const dort = bagla(); simdi += 120_001; expect(() => t.baglan(dort.o.kod, '10.0.0.3')).toThrow(/geçersiz/);
  });
  it('geciken okutma başarı sayılmaz, tekrar gönderim yeni olay oluşturmaz', () => {
    const { o, p } = bagla(); t.onayla(o.id, sahip, p.esleme); t.oku(p.token, olayId, 'KY-1');
    for (let i = 0; i < 4; i++) { simdi += 8_000; t.yokla(o.id, sahip, true); }
    expect(t.telefonDurumu(p.token).sonuc).toMatchObject({ tamam: false, mesaj: expect.stringContaining('doğrulanamadı') });
    expect(t.oku(p.token, olayId, 'KY-1')).toMatchObject({ tamam: false });
    expect(t.yokla(o.id, sahip, true).olay).toBeUndefined();
  });
  it('eşleştirme denemesi sınırlıdır; kontrol karakteri ve uzun barkod reddedilir', () => {
    for (let i = 0; i < 10; i++) expect(() => t.baglan('00000000', '10.0.0.9')).toThrow(/geçersiz/);
    expect(() => t.baglan('00000000', '10.0.0.9')).toThrow(/Çok fazla/);
    const { o, p } = bagla(); t.onayla(o.id, sahip, p.esleme);
    for (const kod of ['', 'a\n', 'x'.repeat(33)]) expect(() => t.oku(p.token, olayId, kod)).toThrow(/geçersiz/);
    expect(() => t.baglan(o.kod, '10.0.0.3')).toThrow(/kullanılmış/);
  });
});

describe('telefon API rol / TLS / veri sınırı', () => {
  let m: Magaza, k: Kimlik, app: ReturnType<typeof uygulamaKur>;
  let adres: string;
  const parola = 'Telefon-Test-123456';
  let yonetici: string, kasiyer: string;
  beforeEach(async () => {
    m = new Magaza(':memory:'); k = new Kimlik(m.db);
    const admin = k.ekle({ ad: 'Yönetici', giris: 'admin', rol: 'yonetici', parola }, null, true);
    k.ekle({ ad: 'Kasiyer', giris: 'kasiyer', rol: 'kasiyer', parola }, admin);
    yonetici = k.giris('admin', parola, '127.0.0.1').token; kasiyer = k.giris('kasiyer', parola, '127.0.0.1').token;
    app = uygulamaKur(m, { kimlik: true, https: { cert: readFileSync(new URL('./fixtures/yalniz-test-sertifika.pem', import.meta.url)), key: readFileSync(new URL('./fixtures/yalniz-test-anahtar.pem', import.meta.url)) }, telefonAdresi: 'https://192.168.1.135:8787' });
    adres = await app.listen({host:'127.0.0.1',port:0});
  });
  afterEach(async () => { await app.close(); m.kapat(); });
  const headers = (token = yonetici) => ({ cookie: 'kuyumcu-oturum=' + token, host: '192.168.1.135:8787' });
  const https = (url: string, payload?: unknown, h: Record<string,string> = {}) => new Promise<{statusCode:number;headers:Record<string,unknown>;json:()=>any}>((ok,hata)=>{
    const req=request(adres+url,{method:payload===undefined?'GET':'POST',rejectUnauthorized:false,headers:{...h,...(payload===undefined?{}:{'content-type':'application/json'})}},r=>{
      let body='';r.setEncoding('utf8');r.on('data',s=>body+=s);r.on('end',()=>ok({statusCode:r.statusCode!,headers:r.headers,json:()=>JSON.parse(body)}));
    });req.on('error',hata);req.end(payload===undefined?undefined:JSON.stringify(payload));
  });
  const post = (url: string, payload: unknown, token = yonetici) => https(url,payload,headers(token));
  it('anonim oluşturma engellenir; kasiyer yalnız Tezgâh eşleştirebilir', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/telefon/oturum', payload: { hedef: { tur: 'tezgah' } } })).statusCode).toBe(401);
    const sayim = m.sayimAc({ ad: 'Deneme sayımı' });
    expect((await post('/api/telefon/oturum', { hedef: { tur: 'sayim', sayimId: sayim.id } }, kasiyer)).statusCode).toBe(400);
    const r = await post('/api/telefon/oturum', { hedef: { tur: 'tezgah' } }, kasiyer);
    expect(r.statusCode).toBe(200); expect(r.headers['cache-control']).toBe('no-store');
    expect((await post('/api/telefon/oturum', { hedef: { tur: 'sayim', sayimId: sayim.id } })).statusCode).toBe(200);
  });
  it('telefon anahtarı mağaza verisini açmaz, hedef sahibinin çıkışı bağlantıyı sonlandırır', async () => {
    const o = (await post('/api/telefon/oturum', { hedef: { tur: 'tezgah' } })).json();
    await post(`/api/telefon/oturum/${o.id}/yokla`, { hazir: true });
    const p = (await https('/api/telefon/baglan', { kod: o.kod })).json();
    expect(p.token).toHaveLength(64);
    const ph = { authorization: 'Bearer ' + p.token };
    expect((await app.inject({ url: '/api/urunler', headers: ph })).statusCode).toBe(401);
    expect((await https('/api/telefon/durum',undefined,ph)).json().durum).toBe('onay');
    await post(`/api/telefon/oturum/${o.id}/onay`, { esleme: p.esleme });
    const fisSayisi = m.fisler().length;
    const oku = await https('/api/telefon/oku',{ id: olayId, barkod: 'KY-1' },ph);
    expect(oku.statusCode).toBe(200); expect(m.fisler()).toHaveLength(fisSayisi);
    const autre = k.giris('admin', parola, '127.0.0.1').token;
    expect((await post(`/api/telefon/oturum/${o.id}/yokla`, { hazir: true }, autre)).statusCode).toBe(400);
    k.cikis(yonetici, null);
    expect((await https('/api/telefon/durum',undefined,ph)).statusCode).toBe(400);
  });
  it('çapraz kaynak, genel internet ve bilinmeyen alanlar reddedilir; HTTP kamera kurulumu açılamaz', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/telefon/baglan', headers: { origin: 'https://dis.example' }, payload: { kod: '12345678' } })).statusCode).toBe(403);
    expect((await app.inject({ method: 'POST', url: '/api/telefon/baglan', remoteAddress: '8.8.8.8', payload: { kod: '12345678' } })).statusCode).toBe(400);
    expect((await post('/api/telefon/oturum', { hedef: { tur: 'tezgah' }, satisOnayla: true })).statusCode).toBe(400);
    const http = uygulamaKur(m, { kimlik: true });
    try { expect((await http.inject({ method: 'POST', url: '/api/telefon/oturum', headers: headers(), payload: { hedef: { tur: 'tezgah' } } })).statusCode).toBe(400); }
    finally { await http.close(); }
  });
});
it('telefon adresi dış site, kullanıcı bilgisi ve HTTP içeremez', () => {
  expect(yerelTelefonAdresi('https://192.168.1.135:8787')).toBe('https://192.168.1.135:8787');
  for (const a of ['https://evil.example', 'http://192.168.1.1', 'https://user:pass@192.168.1.1', 'https://192.168.1.1/path', 'https://8.8.8.8']) expect(() => yerelTelefonAdresi(a)).toThrow();
  for (const ip of ['192.168.1.2', '10.1.2.3', '172.16.0.1', '::ffff:192.168.1.2', '::1', 'fd12::1']) expect(yerelAgIp(ip)).toBe(true);
  for (const ip of ['8.8.8.8', '172.32.0.1', '192.168.1.999']) expect(yerelAgIp(ip)).toBe(false);
});
