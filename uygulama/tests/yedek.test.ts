import {BelgeEkleri} from '../src/server/belgeEkleri';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Magaza } from '../src/server/magaza';
import { Yedekler, yedekDogrula } from '../src/server/yedek';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';
import { urunOlcusu } from '../src/shared/urunOlcu';

let kok: string; let m: Magaza; let y: Yedekler;
beforeEach(() => { kok = mkdtempSync(join(tmpdir(), 'kuyumcu-yedek-')); mkdirSync(join(kok,'canli')); m = new Magaza(join(kok, 'canli','kuyumcu.db')); y = new Yedekler(m); });
afterEach(() => { m.kapat(); rmSync(kok, { recursive: true, force: true }); vi.useRealTimers(); });
const kasa = () => m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '1234.56', aciklama: 'Devir' });

describe('tutarlı yedek ve ayrı ortama kurtarma', () => {
  it('aynı gün saatlik yeni kurtarma noktası alır; ikinci kopyayı açıp ölçü ve bakiye mutabakatı yapar',()=>{
    vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-10-07T07:00:00Z'));
    y=new Yedekler(m,{disDizin:join(kok,'ikinci')});kasa();
    const u=m.urunEkle({ad:'Ölçülü ürün',grupId:null,ayar:'22',gram:'10'}).urun;
    y.gunlukKontrol();y.gunlukKontrol();expect(y.liste()).toHaveLength(1);
    vi.setSystemTime(new Date('2026-10-07T08:00:00Z'));m.urunGuncelle(u.id,{gram:'20',olcuDuzeltme:{aciklama:'Terazi kontrolü',beklenen:urunOlcusu(u)}});y.gunlukKontrol();
    expect(y.liste()).toHaveLength(2);expect(y.disDurumu()).toMatchObject({sonHata:null,ayniSurucu:true});
    const son=y.liste()[0],yol=join(y.disDizin!,son.ad);expect(yedekDogrula(yol).sha256).toBe(son.kontrol!.sha256);
    const kopya=new Magaza(yol);try{expect(kopya.urun(u.id).gram).toBe('20');expect(kopya.bakiyeler()).toEqual(m.bakiyeler());expect(kopya.fisler()).toEqual(m.fisler());kopya.ters(kopya.fisler()[0].id,'Kopya kontrolü');expect(kopya.urun(u.id).gram).toBe('10');expect(m.urun(u.id).gram).toBe('20');}finally{kopya.kapat();}
  });
  it('ikinci hedef çalışmazsa yerel yedeği kaybetmez ve başarısızlığı görünür tutar',()=>{
    const hedef=join(kok,'dosya');writeFileSync(hedef,'klasör değil');y=new Yedekler(m,{disDizin:hedef});const s=y.olustur();
    expect(y.disDurumu().sonHata).not.toBeNull();expect(y.disDurumu().sonBasari).toBeNull();expect(yedekDogrula(y.dosyaYolu(s.ad)).sha256).toBe(s.kontrol.sha256);
    for(const yol of [join(kok,'canli'),join(kok,'canli','yedekler'),join(kok,'canli','..yedek')])expect(()=>new Yedekler(m,{disDizin:yol})).toThrow(/dışında/);
  });
  it('silinen ürünün stok çıkışını ve silme durumunu yedek/kurtarmada korur', () => {
    const u = m.urunEkle({ ad: 'Silinen ürün', grupId: null, ayar: '14', gram: '2' }).urun;
    m.urunSil(u.id);
    const yedek = y.olustur();
    expect(yedek.kontrol.surum).toBe(15);
    expect(yedek.kontrol.ozet.bagliKayitlar.urun_silme).toBe(1);
    const kopya = new Magaza(y.kurtar(yedek.ad).dosya);
    try {
      expect(kopya.urun(u.id).miktar).toBe('0');
      expect(kopya.urunler().some(x => x.id === u.id)).toBe(false);
    } finally { kopya.kapat(); }
  });
  it('belge baytları, fiş bağı, SHA ve durum geçmişi kurtarma kopyasında korunur',()=>{
    kasa();const f=m.fisler()[0].id,e=new BelgeEkleri(m),b=Buffer.from('%PDF-1.4\nTest belge\n%%EOF'),ek=e.kaydet(f,{ad:'Kira.pdf',base64:b.toString('base64'),aciklama:'Belge'});e.durum(f,ek.id,false,'Yanlış işaretleme');e.durum(f,ek.id,true,'Belge kontrol edildi');
    const yedek=y.olustur();expect(yedek.kontrol.surum).toBe(15);expect(yedek.kontrol.ozet.bagliKayitlar.belge_eki).toBe(1);expect(yedek.kontrol.ozet.bagliKayitlar.belge_eki_olay).toBe(2);const kopya=new Magaza(y.kurtar(yedek.ad).dosya);
    try{const ke=new BelgeEkleri(kopya);expect(ke.liste(f)).toEqual(e.liste(f));expect(ke.indir(f,ek.id).icerik).toEqual(b);expect(kopya.bakiyeler()).toEqual(m.bakiyeler());}finally{kopya.kapat();}
  });
  it('SQLite sağlam olsa bile belge bayt özeti eşleşmeyen yedek reddedilir',()=>{
    kasa();const f=m.fisler()[0].id,e=new BelgeEkleri(m);e.kaydet(f,{ad:'Kira.pdf',base64:Buffer.from('%PDF-1.4\nTest\n%%EOF').toString('base64'),aciklama:''});const yedek=y.olustur(),db=new DatabaseSync(y.dosyaYolu(yedek.ad));
    try{db.exec('DROP TRIGGER belge_eki_degismez');db.prepare('UPDATE belge_eki SET icerik=?').run(Buffer.from('%PDF-1.4\nFake\n%%EOF'));}finally{db.close();}expect(()=>yedekDogrula(y.dosyaYolu(yedek.ad))).toThrow(/belge içeriği/);expect(()=>y.kurtar(yedek.ad)).toThrow(/belge içeriği/);
  });
  it('sabit gider sürümü, onaylı dönem ve iptal tarihçesi kurtarma kopyasında korunur',()=>{
    kasa();const tarih=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'}),donem=tarih.slice(0,7);let p=m.sabitGiderKaydet({ad:'Kira',kategoriId:'KIRA',hesapId:'KASA',birim:'TRY',miktar:'100',baslangic:donem,bitis:null,gun:1,aktif:true});
    const f=m.sabitGiderIsle({planId:p.id,donem,beklenenSurum:1,miktar:'105',belgeNo:'K1',belgeTarihi:tarih,aciklama:'Kira'});m.ters(f.id,'Yanlış belge');m.sabitGiderIsle({planId:p.id,donem,beklenenSurum:1,miktar:'100',belgeNo:'K2',belgeTarihi:tarih,aciklama:'Yeniden'});p=m.sabitGiderKaydet({...p,miktar:'120'},p.id,p.surum);
    const yedek=y.olustur();expect(yedek.kontrol.surum).toBe(15);expect(yedek.kontrol.ozet.bagliKayitlar.sabit_gider_donem).toBe(2);const kopya=new Magaza(y.kurtar(yedek.ad).dosya);
    try{expect(kopya.sabitGiderDonemleri(donem)).toEqual(m.sabitGiderDonemleri(donem));expect(kopya.karRaporu()).toEqual(m.karRaporu());expect(()=>kopya.sabitGiderIsle({planId:p.id,donem,beklenenSurum:p.surum,miktar:'120',belgeNo:'',belgeTarihi:tarih,aciklama:'Tekrar'})).toThrow(/zaten kayıtlı/);}finally{kopya.kapat();}
  });
  it('gelir/gider koşulu, belge ve kategori kopyası kurtarma ortamında korunur',()=>{
    kasa();const tarih=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});const f=m.gelirGider({kategoriId:'KIRA',hesapId:'KASA',birim:'TRY',miktar:'100',belgeNo:'K-001',belgeTarihi:tarih,aciklama:'Kira'});m.giderKategoriKaydet({ad:'Yeni kira adı',tur:'gider',aktif:false},'KIRA');
    const yedek=y.olustur();expect(yedek.kontrol.surum).toBe(15);expect(yedek.kontrol.ozet.bagliKayitlar.gider_kaydi).toBe(1);const kopya=new Magaza(y.kurtar(yedek.ad).dosya);
    try{expect(kopya.karRaporu()).toEqual(m.karRaporu());expect(kopya.fis(f.id).ozet.kategoriAd).toBe('Kira');expect(kopya.giderKategorileri()).toEqual(m.giderKategorileri());kopya.ters(f.id,'İptal');expect(kopya.karRaporu().giderTL).toBe('0.00');expect(m.karRaporu().giderTL).toBe('100.00');}finally{kopya.kapat();}
  });
  it('POS koşulu, taksit, kısmi yatış ve komisyon kurtarma kopyasında korunur',()=>{
    const p=m.posTerminalKaydet({ad:'POS A',bankaId:'BANKA',komisyon:'2',blokeGun:1,aktif:true});const u=m.urunEkle({ad:'Yüzük',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun;
    m.satis({cariId:null,kalemler:[{urunId:u.id}],hurdalar:[],odemeler:[{yontem:'pos',posTerminalId:p.id,taksit:2,birim:'TRY',miktar:'100'}],kalanBirimi:'TRY'});
    m.posYatis({taksitId:m.posTaksitleri()[0].id,bankaId:'BANKA',brut:'20',komisyon:'0.40',aciklama:'Ekstre'});
    const yedek=y.olustur();expect(yedek.kontrol.surum).toBe(15);expect(yedek.kontrol.ozet.bagliKayitlar.pos_taksit).toBe(2);const kopya=new Magaza(y.kurtar(yedek.ad).dosya);
    try{expect(kopya.posTaksitleri()).toEqual(m.posTaksitleri());expect(kopya.posTerminalleri()).toEqual(m.posTerminalleri());expect(kopya.bakiyeler().BANKA.TRY).toBe('19.60');expect(kopya.rapor().posBekleyenTL).toBe('80.00');}finally{kopya.kapat();}
  });
  it('ek hesap kartı, negatif politika ve transfer bakiyesini kopyada korur',()=>{
    kasa();const hesap=m.paraHesabiEkle({ad:'Banka A',tur:'banka',birimler:['TRY'],negatifIzin:false});
    m.transfer({kaynak:'KASA',hedef:hesap.id,birim:'TRY',miktar:'200',aciklama:'Aktarım'});
    const yedek=y.olustur();expect(yedek.kontrol.surum).toBe(15);expect(yedek.kontrol.ozet.bagliKayitlar.para_hesabi).toBe(3);
    const kopya=new Magaza(y.kurtar(yedek.ad).dosya);
    try{expect(kopya.paraHesaplari()).toEqual(m.paraHesaplari());expect(kopya.rapor().banka.TRY).toBe('200.00');expect(()=>kopya.kasaIslem({tur:'gider',hesap:hesap.id,birim:'TRY',miktar:'201',aciklama:'Ödeme'})).toThrow(/yetersiz/);}finally{kopya.kapat();}
  });
  it('kapanış snapshotı ve tarih kilidi kurtarma kopyasında korunur', () => {
    kasa();const tarih=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});
    const kapanis=m.kapanisKaydet({baslangic:tarih,bitis:tarih,sayim:[{hesap:'KASA',birim:'TRY',miktar:'1234.56'}],aciklama:'Kapanış',farkAciklama:''});
    const yedek=y.olustur();expect(yedek.kontrol.surum).toBe(15);expect(yedek.kontrol.ozet.bagliKayitlar.kapanis).toBe(1);
    const kopya=new Magaza(y.kurtar(yedek.ad).dosya);
    try{expect(kopya.kapanis(kapanis.id)).toEqual(kapanis);expect(()=>kopya.kasaIslem({tur:'gelir',hesap:'KASA',birim:'TRY',miktar:'1',aciklama:'Test'})).toThrow(/tarih kapalı/);
      kopya.kapanisAc(kapanis.id,'Kopya düzeltmesi');expect(m.kapanis(kapanis.id).kapali).toBe(true);expect(kopya.kapanis(kapanis.id).kapali).toBe(false);
    }finally{kopya.kapat();}
  });
  it('v7 kullanıcı, denetim, cari mahsup ve vade kayıtlarını kopyada korur', () => {
    const kimlik=new Kimlik(m.db); kimlik.ekle({ad:'Yönetici',giris:'admin',parola:'Test-Parola-123456',rol:'yonetici'},null,true);
    const c=m.cariEkle({ad:'Cari',tur:'musteri'});const a=m.cariAcilis({cariId:c.id,yon:'alacak',birim:'TRY',miktar:'100',aciklama:'Devir'});
    const b=m.cariIslem({cariId:c.id,yon:'al',tur:'para',birim:'TRY',miktar:'40'});
    m.mahsupKaydet({pozitifFisId:a.id,negatifFisId:b.id,birim:'TRY',miktar:'40',aciklama:'Ödeme'});m.vadeKaydet({fisId:a.id,birim:'TRY',tarih:'2100-01-01',aciklama:'Vade'});
    const yedek=y.olustur();expect(yedek.kontrol.surum).toBe(15);expect(yedek.kontrol.ozet.bagliKayitlar.cari_tahsis).toBe(1);expect(yedek.kontrol.ozet.bagliKayitlar.kullanici).toBe(1);
    const kopya=new Magaza(y.kurtar(yedek.ad).dosya);
    try{expect(kopya.cariMutabakat(c.id)).toEqual(m.cariMutabakat(c.id));expect(new Kimlik(kopya.db).liste()).toEqual(kimlik.liste());expect(new Kimlik(kopya.db).gunluk()).toEqual(kimlik.gunluk());}finally{kopya.kapat();}
  });
  it('WAL açıkken fiş ve bakiyeleri tam olarak kopyalar', () => {
    kasa(); const c = m.cariEkle({ ad: 'Test', tur: 'musteri' });
    m.cariAcilis({ cariId: c.id, yon: 'borc', birim: 'HAS', miktar: '0.036', aciklama: 'Devir' });
    const yedek = y.olustur();
    expect(yedek.kontrol.ozet.fis).toBe(2);
    expect(yedek.kontrol.ozet.hesapBakiyeleri['KASA:TRY']).toBe('1234.56');
    const kontrol = yedekDogrula(y.dosyaYolu(yedek.ad));
    expect(kontrol).toEqual(yedek.kontrol);
    expect(y.liste()[0].gecerli).toBe(true);
  });

  it('kopyayı açıp mutabakat yapar; aktif defterin sonraki hareketini korur', async () => {
    kasa(); const yedek = y.olustur();
    m.kasaIslem({ tur: 'gelir', hesap: 'KASA', birim: 'TRY', miktar: '100', aciklama: 'Sonraki hareket' });
    const sonuc = y.kurtar(yedek.ad);
    expect(sonuc.aktifDefterDegisti).toBe(false);
    expect(sonuc.kontrol.sha256).toBe(yedek.kontrol.sha256);
    const kopya = new Magaza(sonuc.dosya);
    try {
      expect(kopya.rapor().kasa).toEqual({ TRY: '1234.56' });
      expect(kopya.fisler().length).toBe(1);
      expect(m.rapor().kasa).toEqual({ TRY: '1334.56' });
      const app = uygulamaKur(kopya);
      try {
        const r = await app.inject({ method: 'GET', url: '/api/rapor' }); expect(r.statusCode).toBe(200); expect(r.json().kasa.TRY).toBe('1234.56');
      } finally { await app.close(); }
    } finally { kopya.kapat(); }
  });

  it('bozuk ve daha yeni sürüm yedeği kurtarmaz', () => {
    const bozuk = 'elle-bozuk.db'; writeFileSync(join(y.dizin, bozuk), 'sqlite değil');
    expect(y.liste().find(x => x.ad === bozuk)!.gecerli).toBe(false);
    expect(() => y.kurtar(bozuk)).toThrow();
    const iyi = y.olustur(); const yol = join(y.dizin, 'elle-ileri.db'); copyFileSync(y.dosyaYolu(iyi.ad), yol);
    const db = new DatabaseSync(yol); db.exec('UPDATE sema SET surum = 999'); db.close();
    expect(() => y.kurtar('elle-ileri.db')).toThrow(/sürümü/);
    expect(m.fisler().length).toBe(0);
  });

  it('yedek dizininin dışındaki yolları kabul etmez', () => {
    for (const ad of ['../kuyumcu.db', '..\\kuyumcu.db', 'C:\\veri.db', 'elle-olmayan.db', 'uygulama.db']) expect(() => y.dosyaYolu(ad)).toThrow();
    expect(() => y.kurtar('../kuyumcu.db')).toThrow();
  });

  it('aynı gün tek otomatik yedek alır; yalnız son 30 otomatiği tutar', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const elle = y.olustur();
    for (let i = 1; i <= 32; i++) {
      vi.setSystemTime(new Date(Date.UTC(2026, 8, i, 10)));
      y.gunlukKontrol(); y.gunlukKontrol();
      expect(y.sonHata).toBeNull();
    }
    expect(y.liste().filter(x => x.tur === 'otomatik').length).toBe(30);
    expect(y.liste().find(x => x.ad === elle.ad)?.gecerli).toBe(true);
    expect(readdirSync(y.dizin).length).toBe(31);
  }, 60_000); // 32 günlük disk yedeği ve tüm dosyaların doğrulanması bu Windows ortamında ~30 sn sürüyor.

  it('yedekleme hatasını durum ekranına taşır', () => {
    vi.spyOn(m.db, 'prepare').mockImplementation(() => { throw new Error('Disk dolu'); });
    y.gunlukKontrol(); expect(y.sonHata).toBe('Disk dolu');
    vi.restoreAllMocks();
  });

  it('yedek alma, indirme ve kurtarma uçlarını doğrular', async () => {
    kasa(); const app = uygulamaKur(m, { yedekler: y });
    try {
      const yeni = await app.inject({ method: 'POST', url: '/api/yedekler', payload: {} });
      expect(yeni.statusCode).toBe(200); const ad = yeni.json().ad;
      const liste = await app.inject({ method: 'GET', url: '/api/yedekler' }); expect(liste.json().liste.length).toBe(1);
      const indir = await app.inject({ method: 'GET', url: `/api/yedekler/${ad}/indir` });
      expect(indir.statusCode).toBe(200); expect(indir.rawPayload.subarray(0, 15).toString()).toBe('SQLite format 3');
      const kurtar = await app.inject({ method: 'POST', url: `/api/yedekler/${ad}/kurtar`, payload: {} });
      expect(kurtar.statusCode).toBe(200); expect(kurtar.json().aktifDefterDegisti).toBe(false);
      const bozuk = await app.inject({ method: 'POST', url: '/api/yedekler/elle-olmayan.db/kurtar', payload: {} }); expect(bozuk.statusCode).toBe(400);
      writeFileSync(join(y.dizin, 'elle-bozuk.db'), 'bozuk dosya');
      const bozukDosya = await app.inject({ method: 'POST', url: '/api/yedekler/elle-bozuk.db/kurtar', payload: {} }); expect(bozukDosya.statusCode).toBe(400);
    } finally { await app.close(); }
  });
});
