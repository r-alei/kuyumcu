export const URUN_SUTUNLARI=['Barkod','Ürün adı','Grup','Ayar','Gram','Fiyat yöntemi','Fiyat değeri','Stok adedi'];
export interface AktarimOnizleme {
  satirlar:{satir:number;barkod:string;ad:string;grupId:string|null;ayar:string;gram:string;yontem:string|null;deger:string|null;has:string;hatalar:string[]}[];
  toplamHas:string;beklenenOzet:string;hazir:boolean;
}
/** Noktalı virgül (Türkçe Excel), virgül veya sekme; tırnaklı çok satırlı hücre korunur. */
export function csvOku(metin:string):string[][] {
  metin=metin.replace(/^\uFEFF/,'');
  const ilk=metin.split(/\r?\n/,1)[0];
  const ayirac=ilk.includes(';')?';':ilk.includes('\t')?'\t':',';
  const sonuc:string[][]=[];let satir:string[]=[],alan='',tirnak=false,kapandi=false;
  for(let i=0;i<metin.length;i++) {
    const c=metin[i];
    if(tirnak){if(c==='"'){if(metin[i+1]==='"'){alan+='"';i++;}else{tirnak=false;kapandi=true;}}else alan+=c;}
    else if(c==='"'){if(alan||kapandi)throw new Error('CSV tırnak düzeni geçersiz.');tirnak=true;}
    else if(c===ayirac||c==='\n'||c==='\r'){satir.push(alan);alan='';kapandi=false;if(c!==ayirac){if(c==='\r'&&metin[i+1]==='\n')i++;sonuc.push(satir);satir=[];}}
    else {if(kapandi)throw new Error('CSV tırnaktan sonra beklenmeyen karakter var.');alan+=c;}
    if(alan.length>500)throw new Error('Bir hücre en fazla 500 karakter olabilir.');
    if(sonuc.length>501||satir.length>8)throw new Error('En fazla 500 ürün ve 8 sütun aktarılabilir.');
  }
  if(tirnak)throw new Error('CSV hücresinin kapanış tırnağı eksik.');
  satir.push(alan);if(satir.some(x=>x.trim()))sonuc.push(satir);
  while(sonuc.length&&sonuc.at(-1)!.every(x=>!x.trim()))sonuc.pop();
  return sonuc;
}
export function tabloSatirlariniOku(tablo:string[][]) {
  if(!tablo.length||JSON.stringify(tablo[0].map(s=>s.trim()))!==JSON.stringify(URUN_SUTUNLARI))throw new Error('Sütunlar şablonla aynı sırada olmalı. Şablonu indirin.');
  const satirlar=tablo.slice(1).map(s=>s.length===1&&!s[0].trim()?Array(8).fill(''):s);
  if(!satirlar.length||satirlar.length>500)throw new Error('Dosyada 1–500 ürün olmalı.');
  if(satirlar.some(s=>s.length!==8||s.some(x=>x.length>500)))throw new Error('Her satırda 8 sütun, hücrelerde en fazla 500 karakter olmalı.');
  return satirlar;
}
export function csvYaz(tablo:string[][]) {
  return '\uFEFF'+tablo.map(s=>s.map(v=>'"'+(/^[\s]*[=+@-]/.test(v)?"'"+v:v).replace(/"/g,'""')+'"').join(';')).join('\r\n')+'\r\n';
}
