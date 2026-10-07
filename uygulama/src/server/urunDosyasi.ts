import ExcelJS from 'exceljs';
import { Worker } from 'node:worker_threads';
import { IsHatasi } from '../shared/sayi';
import { csvOku, csvYaz, tabloSatirlariniOku, URUN_SUTUNLARI } from '../shared/urunAktarim';
function satirlariDogrula(tablo:string[][]) {
  const satirlar=tabloSatirlariniOku(tablo);
  if(Buffer.byteLength(JSON.stringify(satirlar))>900_000)throw new Error('Açılmış ürün verisi çok büyük. Dosyayı daha küçük parçalara ayırın.');
  return satirlar;
}
export async function urunDosyasiniOku(g:{bicim:'csv'|'xlsx';base64:string}) {
  const b=Buffer.from(g.base64,'base64');
  if(!b.length||b.length>1_000_000||b.toString('base64')!==g.base64)throw new IsHatasi('Dosya geçersiz veya 1 MB sınırını aşıyor.');
  try {
    if(g.bicim==='csv')return satirlariDogrula(csvOku(new TextDecoder('utf-8',{fatal:true}).decode(b)));
    if(b.readUInt32LE(0)!==0x04034b50)throw Error('Geçerli bir XLSX dosyası seçin.');
    const tablo=await new Promise<string[][]>((resolve,reject)=>{
      const worker=new Worker(new URL('./xlsxIsci.cjs',import.meta.url),{workerData:b,resourceLimits:{maxOldGenerationSizeMb:128}});
      const timer=setTimeout(()=>{void worker.terminate();reject(new Error('Excel dosyası süre/boyut sınırında okunamadı.'));},10_000);
      worker.once('message',m=>{clearTimeout(timer);void worker.terminate();m.hata?reject(new Error(m.hata)):resolve(m.tablo);});
      worker.once('error',()=>{clearTimeout(timer);reject(new Error('Excel dosyası okunamadı; dosya bozuk veya çok büyük.'));});
      worker.once('exit',()=>{clearTimeout(timer);reject(new Error('Excel dosyası işlenemedi.'));});
    });
    return satirlariDogrula(tablo);
  }catch(e){throw new IsHatasi((e as Error).message);}
}
export async function urunDosyasiOlustur(bicim:'csv'|'xlsx',satirlar:string[][]) {
  const tablo=[URUN_SUTUNLARI,...satirlar];
  if(bicim==='csv')return Buffer.from(csvYaz(tablo),'utf8');
  const w=new ExcelJS.Workbook(),s=w.addWorksheet('Ürünler');
  s.addRows(tablo);
  s.getColumn(1).numFmt='@';s.getColumn(4).numFmt='@';
  s.columns.forEach((c,i)=>{c.width=[20,36,20,12,14,18,18,14][i];});
  s.getRow(1).font={bold:true,color:{argb:'FF34373D'}};
  s.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFD4AF37'}};
  s.views=[{state:'frozen',ySplit:1}];s.autoFilter='A1:H1';
  // Kimlikler/metinler literal string kalır; miktarlar güvenli hassasiyette sayıdır.
  for(let r=2;r<=s.rowCount;r++)for(const c of [5,7,8]){const t=s.getCell(r,c).value as string;if(t&&Number.isFinite(Number(t))&&t.replace(/[^0-9]/g,'').length<=15){s.getCell(r,c).value=Number(t);s.getCell(r,c).numFmt=c===5?'0.000':c===7?'0.00':'0';}}
  return Buffer.from(await w.xlsx.writeBuffer());
}
