import { hata } from '../shared/sayi';
import type { MalAlisKalemi } from '../shared/malAlisi';
import type { Magaza } from './magaza';
import { Kimlik } from './kimlik';

const ANAHTAR = 'ornek-veri-v1';
export interface OrnekVeriSonucu {
  urunler: { id: string; barkod: string; ad: string }[];
  musteriId: string;
  toptanciId: string;
  kasaId: string;
  fisler: { id: string; no: number; tur: string }[];
}

/** Yalnız açık CLI çağrısında: beş ürün ve birbirine bağlı dört örnek fiş. */
export function ornekVeriDoldur(m: Magaza): OrnekVeriSonucu & { zatenVardi: boolean } {
  return m.denetimli(() => {
    const eski = m.db.prepare('SELECT deger FROM ayar WHERE anahtar=?').get(ANAHTAR);
    if (eski) return { ...JSON.parse(String(eski.deger)), zatenVardi: true };
    const kalemler: MalAlisKalemi[] = [
      { barkod: 'ORNEK-001', ad: '[ÖRNEK] Burma bilezik', grupId: 'bilezik', ayar: '22', gram: '12.345', yontem: null, deger: null, bedel: '70000', iscilik: '1000' },
      { barkod: 'ORNEK-002', ad: '[ÖRNEK] Tektaş yüzük', grupId: 'yuzuk', ayar: '14', gram: '2.800', yontem: 'sabit', deger: '12000', bedel: '9500', iscilik: '500' },
      { barkod: 'ORNEK-003', ad: '[ÖRNEK] Zincir kolye', grupId: 'kolye', ayar: '14', gram: '5.650', yontem: 'gramTl', deger: '250', bedel: '20000', iscilik: '1000' },
      { barkod: 'ORNEK-004', ad: '[ÖRNEK] Halka küpe', grupId: 'kupe', ayar: '18', gram: '3.210', yontem: null, deger: null, bedel: '16000', iscilik: '750' },
      { barkod: 'ORNEK-005', ad: '[ÖRNEK] Alyans', grupId: 'yuzuk', ayar: '22', gram: '4.200', yontem: 'sabit', deger: '28000', bedel: '22000', iscilik: '750' },
    ];
    // Kimliği belli kaydı yanlışlıkla örnek kabul etme; bütün paket geri alınır.
    if (m.db.prepare("SELECT 1 FROM urun WHERE barkod IN ('ORNEK-001','ORNEK-002','ORNEK-003','ORNEK-004','ORNEK-005')").get()) hata('Örnek barkodlardan biri mevcut. Yeni örnek paket oluşturulmadı.');
    const a = m.ayarlar();
    for (const k of kalemler) if (!a.gruplar.some(g => g.id === k.grupId) || !a.ayarlar.some(s => s.ayar === k.ayar)) hata('Örnek veri için bilezik/yüzük/kolye/küpe grupları ve 14/18/22 ayarlar gerekli.');
    const musteri = m.cariEkle({ ad: '[ÖRNEK] Ayşe Demir', tur: 'musteri', telefon: '', notlar: 'Kurgu müşteri. 12.000 TL satışın 7.000 TL’si ödendi; 5.000 TL alacak örneği.' });
    const toptanci = m.cariEkle({ ad: '[ÖRNEK] Başak Toptancı', tur: 'toptanci', telefon: '', notlar: 'Kurgu tedarikçi. 141.500 TL ürün alışı; 25.000 TL ödeme, 116.500 TL borç örneği.' });
    const kasa = m.paraHesabiEkle({ ad: '[ÖRNEK] Deneme kasası', tur: 'kasa', birimler: ['TRY'], negatifIzin: false });
    const acilis = m.kasaIslem({ tur: 'acilis', hesap: kasa.id, birim: 'TRY', miktar: '100000', aciklama: '[ÖRNEK] Deneme kasası açılışı' });
    const alis = m.malAlis({ cariId: toptanci.id, birim: 'TRY', kalemler, odeme: '25000', odemeYontemi: 'nakit', odemeHesapId: kasa.id, masrafTL: '0', masrafHesap: 'KASA', belgeNo: 'ORNEK-ALIS-001', aciklama: '[ÖRNEK] Beş parçalık vitrin alışı; kalan bedel tedarikçi borcunda' });
    const urunler = kalemler.map(k => m.barkodSorgu(k.barkod!).urun).map(({ id, barkod, ad }) => ({ id, barkod, ad }));
    const satis = m.satis({ cariId: musteri.id, kalemler: [{ urunId: urunler[1].id, miktar: '1', beklenenTutar: '12000.00' }], hurdalar: [], odemeler: [{ yontem: 'nakit', hesapId: kasa.id, birim: 'TRY', miktar: '7000' }], kalanBirimi: 'TRY', aciklama: '[ÖRNEK] Tektaş satışı; 7.000 TL nakit ve 5.000 TL cari alacak' });
    const kategori = m.giderKategoriKaydet({ ad: '[ÖRNEK] Paketleme gideri', tur: 'gider', aktif: true });
    const gider = m.gelirGider({ kategoriId: kategori.id, hesapId: kasa.id, birim: 'TRY', miktar: '500', belgeNo: 'ORNEK-GIDER-001', belgeTarihi: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }), aciklama: '[ÖRNEK] Kutu ve poşet gideri' });
    const sonuc: OrnekVeriSonucu = { urunler, musteriId: musteri.id, toptanciId: toptanci.id, kasaId: kasa.id, fisler: [acilis, alis, satis, gider].map(({ id, no, tur }) => ({ id, no, tur })) };
    m.db.prepare('INSERT INTO ayar (anahtar,deger) VALUES (?,?)').run(ANAHTAR, JSON.stringify(sonuc));
    new Kimlik(m.db).denetim(null, 'Örnek veri oluşturma', { kaynak: 'Yerel CLI · kullanıcı isteği', ...sonuc });
    return { ...sonuc, zatenVardi: false };
  });
}
