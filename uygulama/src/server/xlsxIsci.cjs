// Kullanıcının XLSX dosyası ana sunucudan ayrı, bellek/süre sınırlı işçide okunur.
const {parentPort,workerData}=require('node:worker_threads');
const ExcelJS=require('exceljs');
const {inflateRawSync}=require('node:zlib');
function zipKontrol(b) {
  let end=-1;
  for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(b.readUInt32LE(i)===0x06054b50&&i+22+b.readUInt16LE(i+20)===b.length){end=i;break;}
  if(end<0)throw Error('Excel ZIP yapısı geçersiz.');
  const adet=b.readUInt16LE(end+10);let p=b.readUInt32LE(end+16),toplam=0;
  if(adet>200||b.readUInt16LE(end+4)!==0||b.readUInt16LE(end+6)!==0)throw Error('Excel arşivi çok büyük veya desteklenmiyor.');
  for(let i=0;i<adet;i++) {
    if(p+46>end||b.readUInt32LE(p)!==0x02014b50)throw Error('Excel ZIP dizini geçersiz.');
    const compressed=b.readUInt32LE(p+20),size=b.readUInt32LE(p+24),offset=b.readUInt32LE(p+42),method=b.readUInt16LE(p+10);
    toplam+=size;if(size>5_000_000||toplam>15_000_000||offset+30>b.length||b.readUInt32LE(offset)!==0x04034b50||(b.readUInt16LE(p+8)&1))throw Error('Excel açılmış boyut sınırını aşıyor veya şifreli.');
    const start=offset+30+b.readUInt16LE(offset+26)+b.readUInt16LE(offset+28);
    if(start+compressed>p||![0,8].includes(method))throw Error('Excel ZIP içeriği geçersiz.');
    const data=b.subarray(start,start+compressed);
    const acik=method===8?inflateRawSync(data,{maxOutputLength:Math.max(1,size)}):data;
    if(acik.length!==size)throw Error('Excel ZIP boyutları eşleşmiyor.');
    p+=46+b.readUInt16LE(p+28)+b.readUInt16LE(p+30)+b.readUInt16LE(p+32);
  }
}
(async()=>{
  const b=Buffer.from(workerData);zipKontrol(b);
  const w=new ExcelJS.Workbook();await w.xlsx.load(b);
  if(w.worksheets.length!==1)throw Error('Excel dosyasında yalnız bir ürün sayfası olmalı.');
  const s=w.worksheets[0];if(s.rowCount>501||s.columnCount>8||s.model.merges.length)throw Error('Excel dosyası en fazla 500 ürün, 8 sütun içermeli; birleşik hücre kullanmayın.');
  const tablo=[];
  for(let r=1;r<=s.rowCount;r++) {
    const row=[];for(let c=1;c<=8;c++) {
      const v=s.getCell(r,c).value;
      if(v!==null&&v!==undefined&&typeof v!=='string'&&typeof v!=='number')throw Error(`Satır ${r}: formül, bağlantı veya özel hücre yerine düz metin/sayı kullanın.`);
      const t=v==null?'':String(v);if(t.length>500)throw Error('Bir hücre en fazla 500 karakter olabilir.');row.push(t);
    }
    tablo.push(row);
  }
  while(tablo.length&&tablo.at(-1).every(t=>!t.trim()))tablo.pop();
  parentPort.postMessage({tablo});
})().catch(e=>parentPort.postMessage({hata:e.message}));
