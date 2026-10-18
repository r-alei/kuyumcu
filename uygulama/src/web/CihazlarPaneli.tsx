// Ayarlar → Cihazlar: etiket yazıcısı ölçüleri, USB okuyucu testi ve telefonla okutmanın durumu.
// Etiket ölçüleri Ayarlar formunun parçasıdır; "Ayarları kaydet" ile kaydedilir.
import { useEffect, useState } from 'react';
import type { Ayarlar as AyarlarT } from '../shared/tipler';
import { Alan, FormIzgarasi, Girdi, Secim, Uyari, Yuzey } from './kit';
import { telefonApi } from './telefonApi';
import { UsbOkuyucuTesti } from './UsbOkuyucuTesti';

type Etiket = AyarlarT['etiket'];
const DPI_SECENEKLERI = [203, 300, 600].map(d => ({ deger: String(d), ad: `${d} dpi` }));
/** Yalnız rakam; boş alan 0 sayılır ve sunucu doğrulaması (en az 10 mm) kaydı reddeder. */
const tamSayi = (v: string) => (/^\d{0,4}$/.test(v) ? Number(v) : null);

/** Telefon okuyucunun bağlanabileceği güvenli adres var mı? TelefonBaglantisi ile aynı ölçüt. */
function useTelefonDurumu() {
  const [durum, setDurum] = useState<{ acik: boolean; adres: string | null } | null>(null);
  useEffect(() => {
    let etkin = true;
    telefonApi<{ adres: string | null }>('/baglanti').then(
      r => { const adres = r?.adres ?? null; if (etkin) setDurum({ acik: !!adres && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(adres).hostname), adres }); },
      () => { if (etkin) setDurum({ acik: false, adres: null }); },
    ).catch(() => { if (etkin) setDurum({ acik: false, adres: null }); });
    return () => { etkin = false; };
  }, []);
  return durum;
}

export function CihazlarPaneli({ etiket, guncelle }: { etiket: Etiket; guncelle: (fn: (e: Etiket) => void) => void }) {
  const telefon = useTelefonDurumu();
  return <>
    <Yuzey baslik="Etiket yazıcısı">
      <p className="aciklama">Ölçüler milimetre. Yazıcının dpi değeriyle eşleştirin; fiziksel baskı provası gerekir.</p>
      <FormIzgarasi sutun={3}>
        <Alan etiket="Etiket genişliği"><Girdi sayisal="tam" ek="mm" value={String(etiket.genislikMm)} onChange={e => { const v = tamSayi(e.target.value); if (v !== null) guncelle(x => (x.genislikMm = v)); }} /></Alan>
        <Alan etiket="Etiket yüksekliği"><Girdi sayisal="tam" ek="mm" value={String(etiket.yukseklikMm)} onChange={e => { const v = tamSayi(e.target.value); if (v !== null) guncelle(x => (x.yukseklikMm = v)); }} /></Alan>
        <Alan etiket="Yazıcı çözünürlüğü"><Secim secenekler={DPI_SECENEKLERI} value={String(etiket.dpi ?? 203)} onChange={e => guncelle(x => (x.dpi = Number(e.target.value)))} /></Alan>
      </FormIzgarasi>
    </Yuzey>
    <Yuzey baslik="Barkod okuyucu">
      <p className="aciklama">USB okuyucu klavye gibi çalışır: Tezgâh'taki barkod kutusuna okutun. Aşağıdaki test ürün, stok veya fiş işlemi yapmaz.</p>
      <UsbOkuyucuTesti />
      {telefon && (telefon.acik
        ? <Uyari tur="bilgi">Telefonla okutma açık · {telefon.adres}</Uyari>
        : <Uyari tur="bilgi">Telefonla okutma şu an kapalı.</Uyari>)}
    </Yuzey>
  </>;
}
