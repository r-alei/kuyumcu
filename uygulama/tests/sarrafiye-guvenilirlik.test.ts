import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Magaza } from '../src/server/magaza';
import { sarrafiyeCanli } from '../src/server/sarrafiyeCanli';
import { kaynakDurumu, kurCek, kaynakOku, sarrafiyeCanliDurdur } from '../src/server/kurKaynagi';
import { uygulamaKur } from '../src/server/app';
const CSV = readFileSync('tests/fixtures/sarrafiye-bingol.csv', 'utf8');
const FIXTURE = JSON.parse(readFileSync('tests/fixtures/sarrafiye-socket.json', 'utf8'))[1];
const T = FIXTURE.meta.time;
class Socket {
  static liste: Socket[] = [];
  readyState = 1;
  onopen: (()=>void)|null = null; onclose: (()=>void)|null = null;
  onerror: (()=>void)|null = null; onmessage: ((e:{data:string})=>void)|null = null;
  constructor(public url: string) { Socket.liste.push(this); }
  send() {} close() { this.readyState = 3; }
  emit(data: unknown, time: unknown = Date.now()) { this.onmessage?.({data: '42'+JSON.stringify(['price_changed',{data, meta:{time}}])}); }
  kapat() { this.readyState = 3; this.onclose?.(); }
}
let m: Magaza; let durdur: (()=>void)|undefined;
const altin = (alis='6600', satis='6700') => ({ALTIN:{alis,satis}});
const usd = () => ({USDTRY:{alis:'49',satis:'50'}});
const son = () => Socket.liste.at(-1)!;
async function baslat() { const b=sarrafiyeCanli(m,()=>true); durdur=b.durdur; await vi.advanceTimersByTimeAsync(0); return son(); }
beforeEach(()=>{
  vi.useFakeTimers(); vi.setSystemTime(T); Socket.liste=[];
  vi.stubGlobal('WebSocket',Socket);
  vi.stubGlobal('fetch',vi.fn().mockImplementation(async()=>new Response(CSV)));
  m=new Magaza(':memory:');
  m.ayarlarKaydet({...m.ayarlar(),kurKaynagi:{...m.ayarlar().kurKaynagi,tur:'sarrafiye',doviz:'elle'}});
});
afterEach(()=>{durdur?.(); durdur=undefined; sarrafiyeCanliDurdur(); m.kapat(); vi.useRealTimers(); vi.unstubAllGlobals();});

it('ilk CSV hatasından sonra yeniden deneyip fiyat alır',async()=>{
  vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
  await baslat(); expect(Socket.liste).toHaveLength(0); expect(kaynakDurumu.sonBasari).toBeNull();
  await vi.advanceTimersByTimeAsync(2000); expect(fetch).toHaveBeenCalledTimes(2);
  son().emit(altin()); expect(m.kurlar().HAS!.alis).toBe('6600.00'); expect(kaynakDurumu.katsayiHatasi).toBeNull();
});
it('yalnız döviz olayı altının fiyatını veya zamanını değiştirmez',async()=>{
  const s=await baslat(); s.emit(altin()); const once=m.kurlar().HAS;
  vi.setSystemTime(T+6*60_000); s.emit(usd());
  expect(m.kurlar().HAS).toEqual(once); expect(m.kurlar().USD!.zaman).toBe(new Date(T+6*60_000).toISOString());
});
it('zamanı olmayan fiyat sonraki geçerli olayla da kaydedilmez',async()=>{
  const s=await baslat(); s.emit(altin()); s.emit(altin('7000','7100'),null); s.emit(usd(),T+1000);
  expect(m.kurlar().HAS!.alis).toBe('6600.00'); expect(m.kurlar().HAS!.zaman).toBe(new Date(T).toISOString());
});
it('geri giden, gelecekteki, taşan ve aynı zamanda çelişen olaylar reddedilir',async()=>{
  const s=await baslat(); s.emit(altin()); const once=m.kurlar();
  for(const zaman of [T-1000,T+120_000,Number.MAX_SAFE_INTEGER,T]) { s.emit(altin('7000','7100'),zaman); expect(m.kurlar()).toEqual(once); expect(kaynakDurumu.hata).toBeTruthy(); }
});
it('bozuk fiyatlı olay hiçbir kalemi veya birikimi değiştirmez',async()=>{
  const s=await baslat(); s.emit(altin());
  s.emit({...altin('7000','7100'),USDTRY:{alis:'NaN',satis:'50'}},T+1000);
  s.emit(usd(),T+2000); expect(m.kurlar().HAS!.alis).toBe('6600.00');
});
it('ilk veri gelmeden ve tekrar kontrol edildiğinde başarı zamanı uydurulmaz',async()=>{
  await kurCek(m); await vi.advanceTimersByTimeAsync(0);
  expect(kaynakDurumu.sonBasari).toBeNull();
  son().emit(altin()); const basari=kaynakDurumu.sonBasari;
  vi.setSystemTime(T+1000); await kurCek(m); expect(kaynakDurumu.sonBasari).toBe(basari);
});
it('katsayı hatası fiyat mesajıyla silinmez, tablo toparlanınca kalkar',async()=>{
  const s=await baslat(); s.emit(altin());
  vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
  // Pingler bağlantıyı ayakta tutar; katsayı yenilemesini bağımsız sınarız.
  const ping=setInterval(()=>s.onmessage?.({data:'2'}),25_000);
  await vi.advanceTimersByTimeAsync(300_000); s.emit(altin('6700','6800'));
  expect(m.kurlar().HAS!.alis).toBe('6700.00'); expect(kaynakDurumu.hata).toContain('tablo');
  await vi.advanceTimersByTimeAsync(2000); expect(kaynakDurumu.katsayiHatasi).toBeNull(); clearInterval(ping);
});
it('katsayılar 10 dakikadan fazla yenilenemezse fiyat yazımı durur',async()=>{
  const s=await baslat(); s.emit(altin()); const once=m.kurlar();
  vi.setSystemTime(T+600_001); s.emit(altin('7000','7100'));
  expect(m.kurlar()).toEqual(once); expect(kaynakDurumu.hata).toContain('Katsayılar');
});
it('yeniden bağlanınca eski altın birikimi döviz olayında kullanılmaz',async()=>{
  const s=await baslat(); s.emit(altin()); const once=m.kurlar().HAS; const gecikmis=s.onmessage;
  s.kapat(); expect(kaynakDurumu.hata).toContain('kesildi');
  await vi.advanceTimersByTimeAsync(2000); son().emit(usd());
  gecikmis?.({data:'42'+JSON.stringify(['price_changed',{data:altin('7000','7100'),meta:{time:Date.now()}}])});
  expect(m.kurlar().HAS).toEqual(once); expect(m.kurlar().USD).toBeUndefined();
});
it('yeniden bağlantı kayıtlı kurdan eski olayı yazamaz',async()=>{
  const s=await baslat(); s.emit(altin()); const once=m.kurlar(); s.kapat();
  await vi.advanceTimersByTimeAsync(2000); son().emit(altin('6500','6600'),T-1000);
  expect(m.kurlar()).toEqual(once);
});
it('önce döviz sonra altın gelirse her biri özgün zamanıyla kaydedilir',async()=>{
  const s=await baslat(); s.emit(usd()); s.emit(altin(),T+1000);
  expect(m.kurlar().USD!.zaman).toBe(new Date(T).toISOString()); expect(m.kurlar().HAS!.zaman).toBe(new Date(T+1000).toISOString());
});
it('gerçek payload satır zamanlarını kullanır; meta zamanı bütün satırlara taşınmaz',async()=>{
  const s=await baslat(); s.emit(FIXTURE.data);
  expect(m.kurlar().HAS!.zaman).toBe('2026-10-09T02:53:10.000Z');
  expect(m.kurlar().USD!.zaman).toBe('2026-10-09T02:52:03.000Z');
});
it('aynı fiyat yeni kaynak zamanıyla güncellenir, geçmiş bir kayıt kalır',async()=>{
  const s=await baslat(); s.emit(altin()); s.emit(altin(),T+1000);
  expect(m.kurlar().HAS!.zaman).toBe(new Date(T+1000).toISOString()); expect(m.kurGecmisi('HAS')).toHaveLength(1);
});
it('bekleyen CSV kapanıştan sonra socket veya zamanlayıcı açmaz',async()=>{
  let tamamla!: (r:Response)=>void;
  vi.mocked(fetch).mockImplementation(()=>new Promise(r=>{tamamla=r;}));
  await baslat(); durdur!(); tamamla(new Response(CSV)); await vi.advanceTimersByTimeAsync(600_000);
  expect(Socket.liste).toHaveLength(0); expect(fetch).toHaveBeenCalledTimes(1); expect(vi.getTimerCount()).toBe(0);
});
it('kaynak değişince yayın kapanır ve sonraki mesajlar yazmaz',async()=>{
  const s=await baslat(); s.emit(altin()); const once=m.kurlar();
  m.ayarlarKaydet({...m.ayarlar(),kurKaynagi:{...m.ayarlar().kurKaynagi,tur:'elle'}});
  s.emit(altin('7000','7100'),T+1000); expect(m.kurlar()).toEqual(once); expect(s.readyState).toBe(3);
});
it('önizleme tabanın farkını ikinci kez uygulamaz ve fiyat kaydetmez',async()=>{
  const csv=CSV.replace('"fark ","0","0"','"fark ","10","20"');
  vi.mocked(fetch).mockResolvedValue(new Response(csv));
  const sonuc=await kaynakOku(m.ayarlar().kurKaynagi);
  expect(sonuc.kurlar.find(k=>k.kod==='HAS')!.alis).toBe('6623'); expect(m.kurlar().HAS).toBeUndefined();
});
it('yalnız kur ayarı değişince çalışma zamanı bilgilendirilir; başarısız kayıtta çağrılmaz',async()=>{
  vi.useRealTimers();
  const degisti=vi.fn(); const app=uygulamaKur(m,{kurAyariDegisti:degisti});
  try {
    await app.inject({method:'PUT',url:'/api/ayarlar',payload:m.ayarlar()}); expect(degisti).not.toHaveBeenCalled();
    const ayar={...m.ayarlar(),kurKaynagi:{...m.ayarlar().kurKaynagi,tur:'elle'}};
    expect((await app.inject({method:'PUT',url:'/api/ayarlar',payload:ayar})).statusCode).toBe(200); expect(degisti).toHaveBeenCalledTimes(1);
    await app.inject({method:'PUT',url:'/api/ayarlar',payload:{}}); expect(degisti).toHaveBeenCalledTimes(1);
  } finally { await app.close(); }
});

it('kaynak değişirken geciken eski CSV yanıtı yeni fiyatların üstüne yazılmaz',async()=>{
  m.ayarlarKaydet({...m.ayarlar(),kurKaynagi:{...m.ayarlar().kurKaynagi,tur:'csv',url:'https://example.test/kurlar.csv'}});
  let tamamla!: (r:Response)=>void;
  vi.mocked(fetch).mockImplementation(()=>new Promise(r=>{tamamla=r;}));
  const istek=kurCek(m);
  m.ayarlarKaydet({...m.ayarlar(),kurKaynagi:{...m.ayarlar().kurKaynagi,tur:'sarrafiye'}});
  tamamla(new Response('HAS,6600,6700'));await istek;
  expect(m.kurlar()).toEqual({});
});

it('aynı saniyede milisaniyeli yeni olay fiyatı günceller; eski veya çelişen olay geri alamaz',async()=>{
  const s=await baslat();
  const veri=(alis:string)=>({ALTIN:{alis,satis:'6700',tarih:'09-10-2026 05:53:11'}});
  s.emit(veri('6600'),T);s.emit(veri('6601'),T+100);
  expect(m.kurlar().HAS!.alis).toBe('6601.00');
  expect(m.kurlar().HAS!.zaman).toBe('2026-10-09T02:53:11.000Z');
  s.emit(veri('6602'),T+100);expect(m.kurlar().HAS!.alis).toBe('6601.00');
  s.emit(veri('6600'),T);expect(m.kurlar().HAS!.alis).toBe('6601.00');
  s.emit(veri('6603'),T+200);expect(m.kurlar().HAS!.alis).toBe('6603.00');
});

it('yalnız ons yayını bütün piyasa ekranını bildirir; altın geçmişine fiyat yazmaz',async()=>{
  const s=await baslat(); s.emit({...altin(),ONS:{alis:'4100',satis:'4101'}});
  await vi.advanceTimersByTimeAsync(0);
  const once=m.kurlar(), gecmis=m.kurGecmisi('HAS');
  const bildir=vi.fn(); const birak=m.kurDegisiminiDinle(bildir);
  vi.setSystemTime(T+1000); s.emit({ONS:{alis:'4102',satis:'4103'}});
  await vi.advanceTimersByTimeAsync(0);
  expect(bildir).toHaveBeenCalledTimes(1);
  expect(m.kurlar()).toEqual(once); expect(m.kurGecmisi('HAS')).toEqual(gecmis);
  expect(kaynakDurumu.satirlar).toHaveLength(24);
  expect(kaynakDurumu.satirlar.find(s=>s.ad==='Ons')).toMatchObject({alis:'4102',para:'USD',hane:1,zaman:new Date(T+1000).toISOString()});
  expect(kaynakDurumu.satirlar.find(s=>s.id==='bilezik-40')!.zaman).toBe(new Date(T).toISOString());
  birak();
});
