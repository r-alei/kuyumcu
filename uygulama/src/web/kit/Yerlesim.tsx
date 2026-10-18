// Sayfa yerleşim parçaları: yüzey, form ızgarası, araç şeridi, tablo kabı, küme, uyarı.
import type { FormEventHandler, ReactNode } from 'react';

/** Başlıklı panel (beyaz-gümüş yüzey). Kullanım: <Yuzey baslik="Bekleyen POS" sag={<Dugme…/>}>…</Yuzey>.
 *  onSubmit verilirse yüzeyin kendisi <form> olur. */
export function Yuzey({ baslik, sag, etiket, children, className, onSubmit }: {
  baslik?: ReactNode; sag?: ReactNode; etiket?: string; children: ReactNode; className?: string; onSubmit?: FormEventHandler<HTMLFormElement>;
}) {
  const ic = <>{(baslik || sag) && <div className="panel-baslik">{baslik ? <h2>{baslik}</h2> : <span />}{sag && <div className="dugmeler">{sag}</div>}</div>}{children}</>;
  const sinif = ['panel', className].filter(Boolean).join(' ');
  return onSubmit
    ? <form className={sinif} aria-label={etiket} onSubmit={onSubmit}>{ic}</form>
    : <section className={sinif} aria-label={etiket}>{ic}</section>;
}

/** Alan ızgarası: sutun 1-4. 960 px altında en çok 2, 600 px altında 1 sütun. <Alan genis> iki sütun kaplar. */
export function FormIzgarasi({ sutun = 2, children, className }: { sutun?: 1 | 2 | 3 | 4; children: ReactNode; className?: string }) {
  return <div className={['kit-form-izgarasi', `kit-sutun-${sutun}`, className].filter(Boolean).join(' ')}>{children}</div>;
}

/** Liste üstündeki filtre/arama şeridi; telefonda alanlar alt alta dizilir. `duz` yüzey içindeyken çerçeve ve zemini kaldırır; `sag` kısa yol düğmeleri içindir. */
export function AracSeridi({ etiket, duz, className, children, sag }: {
  etiket?: string; duz?: boolean; className?: string; children: ReactNode; sag?: ReactNode;
}) {
  return <div className={['liste-arac-cubugu', duz && 'kit-arac-duz', className].filter(Boolean).join(' ')} role="group" aria-label={etiket}>{children}{sag && <div className="arac-kisa-yollar">{sag}</div>}</div>;
}

/** Her tabloyu kendi yatay kaydırma kabına koyar; sayfa yana taşmaz. `kartli` ≤600 px'te satırları kart düzenine çevirir. */
export function TabloKabi({ etiket, kartli, children, className }: {
  etiket?: string; kartli?: boolean; children: ReactNode; className?: string;
}) {
  return <div className={['tablo-kaydir', kartli && 'tablo-kartli', className].filter(Boolean).join(' ')} role={etiket ? 'region' : undefined} aria-label={etiket} tabIndex={etiket ? 0 : undefined}>{children}</div>;
}

/** Çerçevesiz alan grubu (fieldset). `pasif` içindeki tüm denetimleri kapatır (ör. gönderim sürerken). */
export function Kume({ baslik, pasif, children, className }: { baslik?: ReactNode; pasif?: boolean; children: ReactNode; className?: string }) {
  return <fieldset className={['kume', className].filter(Boolean).join(' ')} disabled={pasif}>{baslik && <legend className="kume-basligi">{baslik}</legend>}{children}</fieldset>;
}

/** Durum notu. tur: 'hata' (varsayılan, role=alert), 'dikkat', 'bilgi', 'basari' (role=status). `eylem` sağa bir düğme koyar. */
export function Uyari({ tur = 'hata', id, className, children, eylem }: {
  tur?: 'hata' | 'dikkat' | 'bilgi' | 'basari'; id?: string; className?: string; children: ReactNode; eylem?: ReactNode;
}) {
  return <div id={id} className={['uyari', 'kit-uyari', `kit-uyari-${tur}`, className].filter(Boolean).join(' ')} role={tur === 'hata' ? 'alert' : 'status'}><div>{children}</div>{eylem}</div>;
}
