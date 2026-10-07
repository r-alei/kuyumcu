import { afterEach, beforeEach, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';
import { csvOku,csvYaz,URUN_SUTUNLARI } from '../src/shared/urunAktarim';
import { urunDosyasiniOku,urunDosyasiOlustur } from '../src/server/urunDosyasi';
let m:Magaza,app:ReturnType<typeof uygulamaKur>;
const satir=(b='',ad='Bilezik',gram='12,345')=>[b,ad,'bilezik','22',gram,'sabit','1500','1'];
beforeEach(()=>{m=new Magaza(':memory:');app=uygulamaKur(m);});
afterEach(async()=>{await app.close();m.kapat();});
const gonder=(satirlar:string[][])=>({satirlar,beklenenOzet:m.urunAktarimOnizle(satirlar).beklenenOzet,aciklama:'Eski vitrin stoğu',acilisOnayi:true});

it('önizleme yazmaz; otomatik/özel KY barkodları çakışmaz ve atomik tekrarda aynı ürün/fiş döner',async()=>{
  const satirlar=[satir(),satir('KY000001','Yüzük','2.125')],p=m.urunAktarimOnizle(satirlar);
  expect(p.hazir).toBe(true);expect(p.satirlar.map(s=>s.barkod)).toEqual(['KY000002','KY000001']);expect(m.fisler()).toEqual([]);
  const payload=gonder(satirlar),headers={'idempotency-key':randomUUID()};
  const a=await app.inject({method:'POST',url:'/api/urunler/toplu-aktar',payload,headers});
  const b=await app.inject({method:'POST',url:'/api/urunler/toplu-aktar',payload,headers});
  expect(a.statusCode).toBe(200);expect(b.json()).toEqual(a.json());expect(m.fisler()).toHaveLength(2);
  expect(m.urunler().filter(u=>u.tur==='tekil').map(u=>u.gram).sort()).toEqual(['12.345','2.125']);
  expect(m.fisler().every(f=>f.aciklama.includes('Eski vitrin stoğu'))).toBe(true);
  expect(m.karRaporu().tamFaaliyetSonucuTL).toBe('0.00');
});

it('hatalı ayar/gram/fiyat/stok, dosya tekrarları ve silinmiş barkodları satırda gösterir',()=>{
  const u=m.urunEkle({ad:'Eski',ayar:'22',gram:'1',barkod:'ESKI',grupId:null}).urun;m.urunSil(u.id);
  const liste=[satir('A'),satir('a'),satir('ESKI'),satir('C','Hatalı','1.2345'),satir('D')];liste[4][3]='999';
  const p=m.urunAktarimOnizle(liste);expect(p.hazir).toBe(false);expect(p.satirlar.every(s=>s.hatalar.length>0)).toBe(true);
  expect(()=>m.urunTopluAktar(gonder(liste))).toThrow(/hatalı/);
  const s=satir('Y');s[7]='0';expect(m.urunAktarimOnizle([s]).satirlar[0].hatalar[0]).toContain('stoğu 1');
});

it('ayar/barkod sırası değişmesi ve açık sayım onayı geçersiz kılar',()=>{
  const s=[satir()],g=gonder(s);m.urunEkle({ad:'Araya giren',ayar:'22',gram:'1',grupId:null});
  expect(()=>m.urunTopluAktar(g)).toThrow(/Önizlemeyi yenileyip/);
  const yeni=gonder(s);m.sayimAc({ad:'Açık sayım'});expect(()=>m.urunTopluAktar(yeni)).toThrow(/Açık stok sayımı/);
});

it('ikinci fiş yazımı başarısız olursa ilk ürün/fiş ve tekrar kaydı da geri alınır',async()=>{
  m.db.exec("CREATE TRIGGER aktarim_hata BEFORE INSERT ON urun WHEN NEW.ad='İkinci' BEGIN SELECT RAISE(ABORT,'test'); END;");
  const payload=gonder([satir('B1','İlk'),satir('B2','İkinci')]),headers={'idempotency-key':randomUUID()};
  expect((await app.inject({method:'POST',url:'/api/urunler/toplu-aktar',payload,headers})).statusCode).toBe(500);
  expect(m.fisler()).toEqual([]);expect(m.urunler().filter(u=>u.tur==='tekil')).toEqual([]);
  m.db.exec('DROP TRIGGER aktarim_hata');expect((await app.inject({method:'POST',url:'/api/urunler/toplu-aktar',payload,headers})).statusCode).toBe(200);
});

it('UTF-8 CSV tırnak/satır/ondalık ve Excel literal barkod/formül engeli ile okunur',async()=>{
  const s=satir('0000123','Ad; "özel"\nürün');
  const csv=csvYaz([URUN_SUTUNLARI,s]);expect(csvOku(csv)[1]).toEqual(s);
  expect(await urunDosyasiniOku({bicim:'csv',base64:Buffer.from(csv).toString('base64')})).toEqual([s]);
  const x=await urunDosyasiOlustur('xlsx',[satir('0000123','Özel','12.345')]);
  const rows=await urunDosyasiniOku({bicim:'xlsx',base64:x.toString('base64')});expect(rows[0][0]).toBe('0000123');expect(rows[0][4]).toBe('12.345');
  const w=new ExcelJS.Workbook();await w.xlsx.load(x as any);w.worksheets[0].getCell('E2').value={formula:'1+1',result:2};
  expect(await urunDosyasiniOku({bicim:'xlsx',base64:Buffer.from(await w.xlsx.writeBuffer()).toString('base64')}).catch(e=>e.message)).toContain('formül');
  expect(csvYaz([['=HYPERLINK("x")']])).toContain("'=HYPERLINK");
  const bozuk=Buffer.from(x);const cd=bozuk.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));bozuk.writeUInt32LE(5_000_001,cd+24);
  expect(await urunDosyasiniOku({bicim:'xlsx',base64:bozuk.toString('base64')}).catch(e=>e.message)).toContain('boyut sınırını');
});

it('şablon ve gerçek Excel/CSV dışa aktarımı doğru stok/barkodu taşır; mevcut ürünü yeniden eklemez',async()=>{
  m.urunTopluAktar(gonder([satir('0123')]));
  const r=await app.inject({url:'/api/urunler/disa-aktar?bicim=xlsx'});expect(r.statusCode).toBe(200);
  const rows=await urunDosyasiniOku({bicim:'xlsx',base64:r.rawPayload.toString('base64')});
  expect(rows[0][0]).toBe('0123');expect(rows[0][7]).toBe('1');expect(m.urunAktarimOnizle(rows).hazir).toBe(false);
  const s=await app.inject({url:'/api/urunler/disa-aktar?bicim=csv&sablon=1'});expect(csvOku(s.body)).toEqual([URUN_SUTUNLARI]);
});

it('kasiyer içe/dışa aktaramaz; muhasebe yetkisi ve audit transaction korunur',async()=>{
  await app.close();const k=new Kimlik(m.db),yon=k.ekle({ad:'Yönetici',giris:'admin',parola:'Test-Parola-123456',rol:'yonetici'},null,true);
  k.ekle({ad:'Kasiyer',giris:'cash',parola:'Test-Parola-123456',rol:'kasiyer'},yon);k.ekle({ad:'Muhasebe',giris:'account',parola:'Test-Parola-123456',rol:'muhasebe'},yon);
  app=uygulamaKur(m,{kimlik:true});const cookie=(ad:string)=>'kuyumcu-oturum='+k.giris(ad,'Test-Parola-123456','127.0.0.1').token;
  const c=cookie('cash');expect((await app.inject({url:'/api/urunler/disa-aktar?bicim=csv',headers:{cookie:c}})).statusCode).toBe(403);
  const payload=gonder([satir()]);expect((await app.inject({method:'POST',url:'/api/urunler/toplu-aktar',payload,headers:{cookie:c,'idempotency-key':randomUUID()}})).statusCode).toBe(403);
  expect((await app.inject({method:'POST',url:'/api/urunler/toplu-aktar',payload,headers:{cookie:cookie('account'),'idempotency-key':randomUUID()}})).statusCode).toBe(200);
  expect(k.gunluk().some(d=>d.islem==='POST /api/urunler/toplu-aktar')).toBe(true);
});
