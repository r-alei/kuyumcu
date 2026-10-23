// Sayfa iskeleti: genişlik, özet ölçüleri ve boş durum. Görünüm kit/kit.css (Sayfa bölümü).
import type { ReactNode } from 'react';
import { NesneGorseli } from '../SayfaGorseli';

/** Sayfa kökü. `dar` tek görevli form/akış sayfalarını (ör. sayım başlatma) ~980 px ortalanmış sütuna alır;
 *  varsayılan geniş düzen liste/tablo sayfaları içindir. Sayfa başlığı (<Baslik>) bunun içine konur. */
export function Sayfa({ dar, className, children }: { dar?: boolean; className?: string; children: ReactNode }) {
  return <div className={['kit-sayfa', dar && 'kit-sayfa-dar', className].filter(Boolean).join(' ')}>{children}</div>;
}

export type OlcuTonu = 'beyaz' | 'mavi' | 'mor' | 'yesil' | 'altin' | 'koyu';

/** Tek özet ölçüsü (KPI). `gorsel` üretilmiş görsel adıdır (ör. "ozet-nakit"); `href` verilirse bağlantı olur.
 *  `alt` en fazla bir kısa satırdır: tarih, birim veya başlıkta zaten yazan bilgiyi tekrar etmez. */
export function Olcu({ etiket, deger, alt, gorsel, ton = 'beyaz', href, className }: {
  etiket: ReactNode; deger: ReactNode; alt?: ReactNode; gorsel?: string; ton?: OlcuTonu; href?: string; className?: string;
}) {
  const sinif = ['kit-olcu', `kit-olcu-${ton}`, className].filter(Boolean).join(' ');
  const ic = <>
    {gorsel && <NesneGorseli ad={gorsel} boyut={56} className="kit-olcu-gorseli" />}
    <span className="kit-olcu-etiket">{etiket}</span>
    <strong className="kit-olcu-deger">{deger}</strong>
    {alt && <small className="kit-olcu-alt">{alt}</small>}
  </>;
  return href ? <a className={sinif} href={href}>{ic}</a> : <div className={sinif}>{ic}</div>;
}

/** Özet ölçüleri satırı: geniş ekranda yan yana, tablette 2, telefonda 2 (dar) sütun. */
export function OlcuSeridi({ etiket, children, className }: { etiket?: string; children: ReactNode; className?: string }) {
  return <div className={['kit-olcu-seridi', className].filter(Boolean).join(' ')} role={etiket ? 'group' : undefined} aria-label={etiket}>{children}</div>;
}

/** Boş/sonuçsuz durum. `ortala` sayfanın kalan yüksekliğinde dikey ortalar (sayfada başka içerik yokken).
 *  `gorsel` üretilmiş görsel adıdır; `eylem` tek birincil düğmedir. */
export function BosDurum({ gorsel, baslik, children, eylem, ortala, className }: {
  gorsel?: string; baslik: ReactNode; children?: ReactNode; eylem?: ReactNode; ortala?: boolean; className?: string;
}) {
  return <div className={['kit-bos', ortala && 'kit-bos-ortala', className].filter(Boolean).join(' ')} role="status">
    {gorsel && <NesneGorseli ad={gorsel} boyut={ortala ? 152 : 112} className="kit-bos-gorseli" />}
    <strong className="kit-bos-baslik">{baslik}</strong>
    {children && <p className="kit-bos-aciklama">{children}</p>}
    {eylem && <div className="kit-bos-eylem">{eylem}</div>}
  </div>;
}
