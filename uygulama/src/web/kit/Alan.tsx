// Form alanları: etiketli alan, girdi, metin alanı, seçim, onay kutusu ve radyo grubu. Görünüm temel.css + kit.css.
import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

/** Etiketli alan. Kullanım: <Alan etiket="Gram" ipucu="…"><Girdi … /></Alan>. `etiketsiz` içinde birden çok denetim olduğunda <label> yerine <div> kullanır. */
export function Alan({ etiket, children, ipucu, hata, istege, genis, etiketsiz }: {
  etiket: string; children: ReactNode; ipucu?: ReactNode; hata?: ReactNode; istege?: boolean; genis?: boolean; etiketsiz?: boolean;
}) {
  const Kap = etiketsiz ? 'div' : 'label';
  return (
    <Kap className={`alan${genis ? ' alan-genis' : ''}`}>
      <span className="alan-etiket">{etiket}{istege && <em className="alan-istege">isteğe bağlı</em>}</span>
      {children}
      {ipucu && <span className="alan-ipucu">{ipucu}</span>}
      {hata && <span className="alan-hata" role="alert">{hata}</span>}
    </Kap>
  );
}

/** Girdinin sağına birim yazar: "₺", "g", "has". Hazır <input> sarmak için; yeni kodda <Girdi ek="g" /> kullanın. */
export function Ekli({ ek, children }: { ek: ReactNode; children: ReactNode }) {
  return <span className="girdi-ekli">{children}<span className="girdi-ek" aria-hidden="true">{ek}</span></span>;
}

export type GirdiOzellikleri = InputHTMLAttributes<HTMLInputElement> & {
  /** Sağda gösterilen birim ("₺", "g", "has", "adet"). */
  ek?: ReactNode;
  /** Para/gram için 'ondalik' (virgüllü klavye), adet/kod için 'tam'. Tür metin kalır; ayrıştırma src/shared kurallarıyla yapılır. */
  sayisal?: 'ondalik' | 'tam';
  ref?: Ref<HTMLInputElement>;
};

/** Tek satırlık girdi. Kullanım: <Girdi sayisal="ondalik" ek="g" value={gram} onChange={…} />. */
export function Girdi({ ek, sayisal, ref, ...girdi }: GirdiOzellikleri) {
  const ozel = sayisal ? { type: 'text', inputMode: sayisal === 'ondalik' ? 'decimal' as const : 'numeric' as const, autoComplete: 'off' } : {};
  const alan = <input ref={ref} {...ozel} {...girdi} />;
  return ek === undefined ? alan : <Ekli ek={ek}>{alan}</Ekli>;
}

export type SecimSecenegi = { deger: string; ad: ReactNode; pasif?: boolean };

/** Açılır liste. Kullanım: <Secim secenekler={[{ deger: 'TL', ad: 'Türk lirası' }]} bos="Seçin" value={…} onChange={…} />. Çocuk <option> da verilebilir. */
export function Secim({ secenekler, bos, children, ref, ...secim }: SelectHTMLAttributes<HTMLSelectElement> & {
  secenekler?: readonly SecimSecenegi[]; bos?: string; ref?: Ref<HTMLSelectElement>;
}) {
  return (
    <select ref={ref} {...secim}>
      {bos !== undefined && <option value="">{bos}</option>}
      {secenekler?.map(s => <option key={s.deger} value={s.deger} disabled={s.pasif}>{s.ad}</option>)}
      {children}
    </select>
  );
}

/** Onay kutusu veya radyo, etiketiyle birlikte. Kullanım: <Onay etiket="Kalanı veresiye yaz" checked={…} onChange={…} />; radyo için `radyo`. */
export function Onay({ etiket, radyo, ref, ...girdi }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  etiket: ReactNode; radyo?: boolean; ref?: Ref<HTMLInputElement>;
}) {
  return <label className="onay"><input ref={ref} type={radyo ? 'radio' : 'checkbox'} {...girdi} /><span>{etiket}</span></label>;
}

export type MetinOzellikleri = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  ref?: Ref<HTMLTextAreaElement>;
};

/** Çok satırlı metin alanı. Kullanım: <Metin rows={2} maxLength={500} value={aciklama} onChange={…} />. */
export function Metin({ ref, rows = 3, ...metin }: MetinOzellikleri) {
  return <textarea ref={ref} rows={rows} {...metin} />;
}

export type RadyoSecenegi<T extends string = string> = { deger: T; ad: ReactNode; aciklama?: ReactNode; pasif?: boolean };

/** Radyo seçim grubu (role="radiogroup", Onay radyo tabanlı, ≥40 px dokunma alanı).
 *  `yon`: 'yatay' (varsayılan) veya 'dikey'; `buyuk`: kutulu/açıklamalı büyük seçenek kartı. */
export function Radyolar<T extends string>({ etiket, ad, deger, secenekler, onChange, yon = 'yatay', buyuk, className }: {
  etiket: string; ad?: string; deger: T | ''; secenekler: readonly RadyoSecenegi<T>[]; onChange: (deger: T) => void;
  yon?: 'yatay' | 'dikey'; buyuk?: boolean; className?: string;
}) {
  const otomatikAd = useId();
  const grupAdi = ad ?? otomatikAd;
  const sinif = ['kit-radyolar', yon === 'dikey' && 'kit-radyolar-dikey', buyuk && 'buyuk-secenek', className].filter(Boolean).join(' ');
  return (
    <div className={sinif} role="radiogroup" aria-label={etiket}>
      {secenekler.map(s => (
        <Onay key={s.deger} radyo name={grupAdi} value={s.deger} checked={deger === s.deger} disabled={s.pasif}
          onChange={() => onChange(s.deger)} etiket={s.aciklama ? <>{s.ad} <small>{s.aciklama}</small></> : s.ad} />
      ))}
    </div>
  );
}
