import { BELGE_EKI_BASE64_MAX } from '../shared/belgeEki';
import { BIRIM_KODLARI, KUR_KODLARI, ZIYNET_BIRIMLERI } from '../shared/tipler';
const metin = { type: 'string', maxLength: 500 };
const id = { type: 'string', minLength: 1, maxLength: 100 };
const sayi = { type: 'string', minLength: 1, maxLength: 40 };
const birim = { enum: [...BIRIM_KODLARI] };
const yontem = { enum: ['nakit', 'banka'] };
const nesne = (properties: Record<string, unknown>, required: string[]) => ({ type: 'object', additionalProperties: false, properties, required });
const dizi = (items: unknown, minItems = 0) => ({ type: 'array', items, minItems, maxItems: 200 });
const nullable = (schema: unknown) => ({ anyOf: [schema, { type: 'null' }] });
const fiyatYontemi = { enum: ['milyem', 'gramTl', 'sabit'] };
const kur = { enum: [...KUR_KODLARI] };
const dakika = { type: 'integer', minimum: 1, maximum: 10080 };
const kaynakAlanlari = {
  doviz: { enum: ['elle', 'tcmb', 'truncgil'] },
  tur: { enum: ['elle', 'csv', 'bingolder', 'sarrafiye'] }, url: { type: 'string', maxLength: 2000 }, yenilemeDakika: dakika,
  eslesme: { type: 'object', maxProperties: 100, propertyNames: { type: 'string', minLength: 1, maxLength: 120 }, additionalProperties: kur },
  makas: nesne(Object.fromEntries(KUR_KODLARI.map(k => [k, nesne({ alis: sayi, satis: sayi }, ['alis', 'satis'])])), []),
};
const cariAlanlari = { ad: id, tur: { enum: ['musteri', 'toptanci', 'ikisi'] }, telefon: { type: 'string', maxLength: 50 }, notlar: { type: 'string', maxLength: 2000 } };
const satisMusterisi = nesne({ ad: id, telefon: { type: 'string', maxLength: 50 } }, ['ad']);
const urunAlanlari = { ad: id, barkod: { type: 'string', maxLength: 32 }, grupId: nullable(metin), ayar: id, gram: sayi, yontem: nullable(fiyatYontemi), deger: nullable(metin) };
const aktarimSatirlari={type:'array',minItems:1,maxItems:500,items:{type:'array',minItems:8,maxItems:8,items:metin}};
export const istekSemalari: Record<string, any> = {
  '/api/urunler/aktarim-onizle':nesne({bicim:{enum:['csv','xlsx']},base64:{type:'string',minLength:1,maxLength:1_333_336}},['bicim','base64']),
  '/api/urunler/toplu-aktar':nesne({satirlar:aktarimSatirlari,beklenenOzet:{type:'string',pattern:'^[a-f0-9]{64}$'},aciklama:metin,acilisOnayi:{const:true}},['satirlar','beklenenOzet','aciklama','acilisOnayi']),
  '/api/fis/iade': nesne({ hesapId:id, satisFisId: id, kalemler: dizi(nesne({ urunId: id, miktar: sayi }, ['urunId', 'miktar']), 1), hesap: { enum: ['KASA', 'BANKA', 'CARI'] }, aciklama: metin }, ['satisFisId', 'kalemler', 'hesap', 'aciklama']),
  '/api/fis/mal-alis': nesne({ odemeHesapId:id,masrafHesapId:id, cariId: id, birim: { enum: ['TRY', 'USD', 'EUR', 'HAS'] },
    kalemler: dizi(nesne({ ...urunAlanlari, stokUrunId: id, miktar: sayi, bedel: sayi, iscilik: sayi }, ['ad', 'grupId', 'ayar', 'gram', 'bedel', 'iscilik']), 1),
    odeme: sayi, odemeYontemi: yontem, masrafTL: sayi, masrafHesap: { enum: ['KASA', 'BANKA'] }, belgeNo: metin, aciklama: metin,
  }, ['cariId', 'birim', 'kalemler', 'odeme', 'odemeYontemi', 'masrafTL', 'masrafHesap', 'belgeNo', 'aciklama']),
  '/api/fis/satis': nesne({ paraUstuHesapId:id, cariId: { anyOf: [id, { type: 'null' }] }, musteri: satisMusterisi, hizliCari: satisMusterisi, kalemler: dizi(nesne({ urunId: id, miktar: sayi, beklenenTutar: sayi }, ['urunId']), 1),
    hurdalar: dizi(nesne({ ayar: id, gram: sayi, milyem: sayi, aciklama: metin, beklenenTutar: sayi }, ['ayar', 'gram'])),
    odemeler: dizi(nesne({ posTerminalId:id,taksit:{type:'integer',minimum:1,maximum:36},hesapId:id, yontem:{enum:['nakit','banka','pos']}, birim, miktar: sayi, beklenenTutar: sayi }, ['yontem', 'birim', 'miktar'])), kalanBirimi: { enum: ['TRY', 'HAS'] }, beklenenHasSatis: sayi, aciklama: metin }, ['kalemler', 'kalanBirimi']),
  '/api/fis/cari': nesne({ hesapId:id, tahsisler: dizi(nesne({ fisId: id, miktar: sayi }, ['fisId','miktar'])), cariId: id, yon: { enum: ['al', 'ver'] }, tur: { enum: ['para', 'altin', 'hurda'] }, birim, miktar: sayi, yontem, ayar: id, milyem: sayi, stokUrunId: id, aciklama: metin }, ['cariId', 'yon', 'tur', 'miktar']),
  '/api/fis/kasa': nesne({ beklenenBakiye: sayi, tur: { enum: ['gelir', 'gider', 'acilis', 'duzeltme'] }, hesap: id, birim, miktar: sayi, aciklama: metin }, ['tur', 'hesap', 'birim', 'miktar', 'aciklama']),
  '/api/fis/stok-duzeltme': nesne({ urunId: id, miktar: sayi, aciklama: metin }, ['urunId', 'miktar', 'aciklama']),
  '/api/fis/:id/ters': nesne({ aciklama: metin }, []),
  '/api/urunler': nesne({ ad: id, barkod: metin, grupId: { anyOf: [metin, { type: 'null' }] }, ayar: id, gram: sayi, yontem: { enum: ['milyem', 'gramTl', 'sabit', null] }, deger: { anyOf: [metin, { type: 'null' }] }, borc: { anyOf: [nesne({ cariId: id, birim, miktar: sayi }, ['cariId', 'birim', 'miktar']), { type: 'null' }] } }, ['ad', 'ayar', 'gram']),
  '/api/cariler': nesne(cariAlanlari, ['ad', 'tur']),
  '/api/kurlar/dene': nesne({ ...kaynakAlanlari, tur: { enum: ['elle', 'csv', 'bingolder', 'sarrafiye'] } }, ['tur', 'url', 'yenilemeDakika', 'eslesme', 'makas']),
  '/api/kurlar/cek': nesne({}, []),
  'PUT /api/cariler/:id': nesne({ ...cariAlanlari, id, olusturma: metin }, ['ad', 'tur']),
  'PUT /api/urunler/:id': { ...nesne({ ...urunAlanlari, olcuDuzeltme: nesne({ aciklama: metin, beklenen: nesne({ ayar: id, gram: sayi, milyem: { type: 'integer', minimum: 1, maximum: 1000 } }, ['ayar','gram','milyem']) }, ['aciklama','beklenen']) }, []), minProperties: 1 },
  'DELETE /api/urunler/:id': nesne({}, []),
  'PUT /api/kurlar': nesne({ kurlar: { ...dizi(nesne({ kod: kur, alis: sayi, satis: sayi }, ['kod', 'alis', 'satis']), 1), maxItems: KUR_KODLARI.length } }, ['kurlar']),
  'PUT /api/ayarlar': nesne({ dukkanAdi: id, kurMaxDakika: dakika,
    ayarlar: dizi(nesne({ ayar: id, milyem: { type: 'integer', minimum: 1, maximum: 1000 }, hurdaMilyem: { type: 'integer', minimum: 1, maximum: 1000 }, satisMilyem: { type: 'integer', minimum: 1, maximum: 1500 } }, ['ayar', 'milyem', 'hurdaMilyem', 'satisMilyem']), 1),
    gruplar: dizi(nesne({ id, ad: id, yontem: fiyatYontemi, deger: metin }, ['id', 'ad', 'yontem', 'deger'])),
    ziynetHas: nesne(Object.fromEntries(ZIYNET_BIRIMLERI.map(b => [b, sayi])), [...ZIYNET_BIRIMLERI]),
    etiket: nesne({ genislikMm: { type: 'number', minimum: 10, maximum: 200 }, yukseklikMm: { type: 'number', minimum: 10, maximum: 200 }, dpi: { enum: [203,300,600] } }, ['genislikMm', 'yukseklikMm']),
    kurKaynagi: nesne(kaynakAlanlari, ['tur', 'url', 'yenilemeDakika', 'eslesme', 'makas']),
  }, ['dukkanAdi', 'kurMaxDakika', 'ayarlar', 'gruplar', 'ziynetHas', 'etiket', 'kurKaynagi']),
};

const paraHesapAlanlari={ad:id,tur:{enum:['kasa','banka']},birimler:{type:'array',items:{enum:['TRY','USD','EUR']},minItems:1,maxItems:3,uniqueItems:true},negatifIzin:{type:'boolean'}};
istekSemalari['/api/para-hesaplari']=nesne(paraHesapAlanlari,['ad','tur','birimler','negatifIzin']);
istekSemalari['PUT /api/para-hesaplari/:id']=nesne({...paraHesapAlanlari,aktif:{type:'boolean'}},['ad','tur','birimler','negatifIzin','aktif']);
istekSemalari['/api/fis/transfer']=nesne({kaynak:id,hedef:id,birim,miktar:sayi,aciklama:metin},['kaynak','hedef','birim','miktar','aciklama']);
istekSemalari['/api/fis/degisim'] = nesne({ iade: nesne({ hesapId:id, satisFisId: id, kalemler: dizi(nesne({ urunId: id, miktar: sayi }, ['urunId','miktar']),1), aciklama: metin }, ['satisFisId','kalemler','aciklama']), satis: istekSemalari['/api/fis/satis'] }, ['iade','satis']);
istekSemalari['/api/fis/degisim/:id/iptal'] = nesne({ aciklama: metin }, ['aciklama']);
istekSemalari['/api/fis/mahsup'] = nesne({ pozitifFisId: id, negatifFisId: id, birim, miktar: sayi, aciklama: metin }, ['pozitifFisId','negatifFisId','birim','miktar','aciklama']);
istekSemalari['/api/fis/mahsup/:id/iptal'] = nesne({ aciklama: metin }, ['aciklama']);
const kullaniciGiris = { type:'string', minLength:3, maxLength:40, pattern:'^[a-zA-Z0-9._-]+$' };
const parola = { type:'string', minLength:12, maxLength:128 };
const rol = {enum:['yonetici','muhasebe','kasiyer']};
istekSemalari['/api/oturum/kurulum']=nesne({ad:id,giris:kullaniciGiris,parola},['ad','giris','parola']);
istekSemalari['/api/oturum/giris']=nesne({giris:kullaniciGiris,parola:{type:'string',minLength:1,maxLength:128}},['giris','parola']);
istekSemalari['/api/oturum/cikis']=nesne({},[]);
istekSemalari['/api/kullanicilar']=nesne({ad:id,giris:kullaniciGiris,parola,rol},['ad','giris','parola','rol']);
istekSemalari['PUT /api/kullanicilar/:id']=nesne({ad:id,rol,aktif:{type:'boolean'},parola},['ad','rol','aktif']);
const tarih = { type: 'string', format: 'takvim-tarihi' };
istekSemalari['/api/fis/kapanis']=nesne({baslangic:tarih,bitis:tarih,sayim:dizi(nesne({hesap:id,birim,miktar:sayi},['hesap','birim','miktar']),1),aciklama:metin,farkAciklama:metin},['baslangic','bitis','sayim','aciklama','farkAciklama']);
istekSemalari['/api/fis/kapanis/:id/ac']=nesne({aciklama:metin},['aciklama']);
istekSemalari['/api/sayimlar']=nesne({ad:{type:'string',minLength:1,maxLength:100},aciklama:metin},['ad']);
istekSemalari['/api/sayimlar/:id/okut']=nesne({barkod:{type:'string',minLength:1,maxLength:64}},['barkod']);
istekSemalari['/api/sayimlar/:id/miktar']=nesne({urunId:id,miktar:sayi},['urunId','miktar']);
istekSemalari['/api/sayimlar/:id/sil']=nesne({urunId:id},['urunId']);
istekSemalari['/api/sayimlar/:id/onay']=nesne({aciklama:metin,farkAciklama:metin,duzelt:{type:'boolean'}},['aciklama','farkAciklama','duzelt']);
istekSemalari['/api/sayimlar/:id/iptal']=nesne({aciklama:metin},['aciklama']);
istekSemalari['/api/fis/vade'] = nesne({ fisId: id, birim, tarih, aciklama: metin }, ['fisId','birim','tarih','aciklama']);
istekSemalari['/api/stok-partileri/hurda'] = nesne({ ayar: id, milyem: sayi }, ['ayar','milyem']);
export const sorguSemalari: Record<string, any> = {
  '/api/barkod/ara': nesne({ q: { type: 'string', minLength: 1, maxLength: 32 } }, ['q']),
  '/api/urunler/disa-aktar':nesne({bicim:{enum:['csv','xlsx']},sablon:{enum:['0','1']}},['bicim']),
  '/api/urunler': nesne({ q: { type: 'string', maxLength: 200 }, stokta: { enum: ['0', '1'] } }, []),
  '/api/fisler': nesne({ tarih, baslangic: tarih, bitis: tarih, cariId: id, sayfa: { type: 'string', pattern: '^[1-9][0-9]{0,8}$' }, no: { type: 'string', pattern: '^[1-9][0-9]{0,8}$' }, limit: { type: 'string', pattern: '^(?:[1-9][0-9]{0,2}|1000)$' } }, []),
  '/api/gunsonu': nesne({ tarih }, []),
  '/api/tarihli-defter':nesne({tarih},['tarih']),
  '/api/maliyet-raporu': nesne({ baslangic: tarih, bitis: tarih }, []),
};
export function takvimTarihi(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v < '2000-01-01' || v > '2100-12-31') return false;
  const d = new Date(v + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

sorguSemalari['/api/cariler/:id'] = nesne({ baslangic: tarih, bitis: tarih }, []);
sorguSemalari['/api/cariler/:id/ekstre/indir'] = nesne({ baslangic: tarih, bitis: tarih, bicim: { enum: ['csv', 'xlsx'] }, beklenenOzet: { type: 'string', pattern: '^[a-f0-9]{64}$' } }, ['bicim', 'beklenenOzet']);

const posAlanlari={ad:id,bankaId:id,komisyon:sayi,blokeGun:{type:'integer',minimum:0,maximum:365},aktif:{type:'boolean'}};
istekSemalari['/api/pos/terminaller']=nesne(posAlanlari,['ad','bankaId','komisyon','blokeGun','aktif']);
istekSemalari['PUT /api/pos/terminaller/:id']=istekSemalari['/api/pos/terminaller'];
istekSemalari['/api/fis/pos-yatis']=nesne({taksitId:id,bankaId:id,brut:sayi,komisyon:sayi,aciklama:metin},['taksitId','bankaId','brut','komisyon','aciklama']);

sorguSemalari['/api/pos/rapor']=nesne({baslangic:tarih,bitis:tarih},[]);

const giderAlanlari={kategoriId:id,hesapId:id,cariId:id,birim:{enum:['TRY','USD','EUR']},miktar:sayi,tlKuru:sayi,belgeNo:{type:'string',maxLength:100},belgeTarihi:tarih,aciklama:metin};
istekSemalari['/api/fis/gelir-gider']=nesne(giderAlanlari,['kategoriId','birim','miktar','belgeNo','belgeTarihi','aciklama']);
istekSemalari['/api/fis/:id/sinifla']=nesne({kategoriId:id,tlKuru:sayi,belgeNo:giderAlanlari.belgeNo,belgeTarihi:tarih,aciklama:metin},['kategoriId','belgeNo','belgeTarihi','aciklama']);
const giderKategoriAlanlari={ad:id,tur:{enum:['gelir','gider']},aktif:{type:'boolean'}};
istekSemalari['/api/gider-kategorileri']=nesne(giderKategoriAlanlari,['ad','tur','aktif']);
istekSemalari['PUT /api/gider-kategorileri/:id']=istekSemalari['/api/gider-kategorileri'];
sorguSemalari['/api/kar-raporu']=nesne({baslangic:tarih,bitis:tarih},[]);

const ay={type:'string',pattern:'^20[0-9]{2}-(0[1-9]|1[0-2])$'};
const planAlanlari={ad:id,kategoriId:id,hesapId:id,cariId:id,birim:giderAlanlari.birim,miktar:sayi,baslangic:ay,bitis:nullable(ay),gun:{type:'integer',minimum:1,maximum:31},aktif:{type:'boolean'}};
const planZorunlu=['ad','kategoriId','birim','miktar','baslangic','bitis','gun','aktif'];
const beklenenSurum={type:'integer',minimum:1,maximum:1000000};
istekSemalari['/api/sabit-giderler']=nesne(planAlanlari,planZorunlu);
istekSemalari['PUT /api/sabit-giderler/:id']=nesne({...planAlanlari,beklenenSurum},[...planZorunlu,'beklenenSurum']);
istekSemalari['/api/fis/sabit-gider']=nesne({planId:id,donem:ay,beklenenSurum,miktar:sayi,tlKuru:sayi,belgeNo:giderAlanlari.belgeNo,belgeTarihi:tarih,aciklama:metin},['planId','donem','beklenenSurum','miktar','belgeNo','belgeTarihi','aciklama']);
sorguSemalari['/api/sabit-giderler']=nesne({donem:ay},[]);

istekSemalari['/api/fis/:id/belge-ekleri']=nesne({ad:{type:'string',minLength:1,maxLength:100},base64:{type:'string',minLength:1,maxLength:BELGE_EKI_BASE64_MAX},aciklama:metin},['ad','base64','aciklama']);
istekSemalari['/api/fis/:id/belge-ekleri/:ekId/durum']=nesne({aktif:{type:'boolean'},aciklama:metin},['aktif','aciklama']);

istekSemalari['PUT /api/bulut/ayarlar']=nesne({url:{type:'string',maxLength:500},anahtar:{type:'string',maxLength:2000},otomatikSenkron:{type:'boolean'},semaAdi:{type:'string',maxLength:64}},['url']);
istekSemalari['/api/bulut/baglanti-testi']=nesne({},[]);
istekSemalari['/api/bulut/senkronize']=nesne({yon:{enum:['gonder','yukle']}},['yon']);
sorguSemalari['/api/bulut/sema-sql']=nesne({semaAdi:{type:'string',maxLength:64}},[]);
istekSemalari['PUT /api/lisans/anahtar']=nesne({anahtar:{type:'string',minLength:10,maxLength:2000}},['anahtar']);
istekSemalari['/api/lisans/uret']=nesne({magazaKodu:{type:'string',minLength:2,maxLength:40},magazaAdi:id,paket:{enum:['standart','profesyonel','kurumsal']},bitisTarihi:tarih,cihazSiniri:{type:'integer',minimum:1,maximum:500}},['magazaKodu','magazaAdi','paket','bitisTarihi']);
istekSemalari['PUT /api/kurlar/sehir-profili']=nesne({sehirKodu:{enum:['bingol','istanbul_kapalicarsi','ankara','izmir','diyarbakir','gaziantep','genel_turkiye']},ekAlisMakasOran:sayi,ekSatisMakasOran:sayi,otomatikYedekKaynak:{type:'boolean'}},['sehirKodu']);
