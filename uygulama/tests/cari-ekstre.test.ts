import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { csvOku } from '../src/shared/urunAktarim';
import { yetkili } from '../src/server/kimlik';
let m: Magaza, c: string;
beforeEach(() => { vi.useFakeTimers({toFake:['Date']}); vi.setSystemTime(new Date('2026-10-01T12:00:00Z')); m = new Magaza(':memory:'); c = m.cariEkle({ad:'=Cari',tur:'ikisi'}).id; });
afterEach(() => { m.kapat(); vi.useRealTimers(); });
const ac = (miktar:string,birim:'TRY'|'HAS'='TRY') => m.cariAcilis({cariId:c,birim,yon:'alacak',miktar,aciklama:'Devir'});
it('devir + dönem = kapanış; güncel bakiye ve farklı birimler ayrı kalır', () => {
  ac('100'); ac('1.234','HAS');
  vi.setSystemTime(new Date('2026-10-02T21:30:00Z')); // İstanbul: 3 Ekim
  m.cariIslem({cariId:c,tur:'para',yon:'al',birim:'TRY',miktar:'40',yontem:'nakit',aciklama:'Tahsilat'});
  vi.setSystemTime(new Date('2026-10-05T12:00:00Z')); ac('25');
  const e=m.cariEkstre(c,'2026-10-03','2026-10-03');
  expect(e.acilis).toEqual({TRY:'100.00',HAS:'1.234'});
  expect(e.donemHareketi).toEqual({TRY:'-40.00'});
  expect(e.kapanis).toEqual({TRY:'60.00',HAS:'1.234'});
  expect(e.bakiye.TRY).toBe('85.00'); expect(e.hareketler).toHaveLength(1);
  expect(e.hareketler[0]).toMatchObject({tarih:'2026-10-03',bakiye:'60.00'});
  expect(m.cariEkstre(c,undefined,'2026-10-01').kapanis.TRY).toBe('100.00');
  expect(m.cariEkstre(c,'2026-10-04','2026-10-04').kapanis.TRY).toBe('60.00');
});
it('dönem dışı asıl fiş ve dönem içi ters fiş deviri kapatır', () => {
  const f=ac('100'); vi.setSystemTime(new Date('2026-10-03T12:00:00Z')); m.ters(f.id,'Yanlış devir');
  const e=m.cariEkstre(c,'2026-10-03','2026-10-03');
  expect(e.acilis.TRY).toBe('100.00'); expect(e.donemHareketi.TRY).toBe('-100.00'); expect(e.kapanis).toEqual({});
  expect(e.hareketler[0].iptal).toBe(true); expect(m.cariEkstre(c).hareketler).toHaveLength(2);
});
it('API geçersiz takvim ve ters aralığı reddeder', async () => {
  const app=uygulamaKur(m);
  try { for(const q of ['baslangic=2026-02-30','baslangic=2026-10-05&bitis=2026-10-01','bitis=yanlis']) expect((await app.inject(`/api/cariler/${c}?${q}`)).statusCode).toBe(400); }
  finally { await app.close(); }
});
it('CSV/gerçek XLSX aynı dönem ve bakiyeyi taşır; değişen kayıt indirmeyi durdurur', async () => {
  ac('100'); const app=uygulamaKur(m), e=m.cariEkstre(c);
  try {
    const url=`/api/cariler/${c}/ekstre/indir?beklenenOzet=${e.ozetKimligi}&bicim=`;
    const csv=await app.inject(url+'csv'); expect(csv.statusCode).toBe(200);
    const rows=csvOku(csv.body); expect(rows[0][1]).toBe("'=Cari"); expect(rows[4]).toEqual(['TRY','0','100.00','100.00']);
    const x=await app.inject(url+'xlsx'); expect(x.statusCode).toBe(200);
    const w=new ExcelJS.Workbook(); await w.xlsx.load(x.rawPayload as any);
    expect(w.worksheets[0].getCell('B1').value).toBe('=Cari'); expect(w.worksheets[0].getCell('D5').value).toBe('100.00');
    ac('1'); expect((await app.inject(url+'csv')).statusCode).toBe(400);
    expect((await app.inject(`/api/cariler/${c}/ekstre/indir?bicim=csv`)).statusCode).toBe(400);
  } finally { await app.close(); }
});
it('ekstre indirme muhasebe/yöneticiye açıktır; kasiyere kapalıdır', () => {
  const p=`/api/cariler/${c}/ekstre/indir`;
  expect(yetkili({rol:'kasiyer'} as any,'GET',p)).toBe(false);
  expect(yetkili({rol:'muhasebe'} as any,'GET',p)).toBe(true);
  expect(yetkili({rol:'yonetici'} as any,'GET',p)).toBe(true);
});
