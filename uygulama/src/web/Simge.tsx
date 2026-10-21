import type { ButtonHTMLAttributes, ReactNode } from 'react';

const yollar: Record<string, ReactNode> = {
  duzenle: <><path d="m15 4 5 5M4 20l5-1L21 7l-5-5L4 14v6Z" /></>,
  yenile: <><path d="M20 8a8 8 0 1 0 1 7M20 3v5h-5" /></>,
  gor: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  iptal: <><circle cx="12" cy="12" r="9" /><path d="m8 8 8 8M16 8l-8 8" /></>,
  iade: <><path d="M4 10h10a6 6 0 0 1 0 12M4 10l5-5M4 10l5 5" /></>,
  transfer: <><path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4" /></>,
  stokduzelt: <><path d="m12 3 9 5-9 5-9-5 9-5ZM3 8v9l9 5 9-5V8M12 13v9M7 16h3M17 14v5m-2-2.5h4" /></>,
  genel: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  giderler: <path d="M7 3v17m-4-4 4 4 4-4M17 21V4m-4 4 4-4 4 4" />,
  kilit: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
  kart: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  banka: <><path d="m3 8 9-5 9 5H3ZM4 21h16M6 11v7M12 11v7M18 11v7" /></>,
  tezgah: <><path d="M3 9h18l-2-5H5L3 9Zm1 0v11h16V9M8 20v-6h4v6" /><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" /></>,
  kurlar: <><path d="m4 16 5-5 4 3 7-9M15 5h5v5" /><path d="M4 4v16h16" /></>,
  urunler: <><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 5v9l9 5 9-5V8M12 13v9M7.5 5.5l9 5" /></>,
  cariler: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5" /></>,
  malalisi: <><path d="M3 7h12v12H3V7Zm12 5h4l3 4v3h-7M7 3v8m-3-3 3 3 3-3" /><circle cx="7" cy="20" r="2" /><circle cx="18" cy="20" r="2" /></>,
  sayim: <><path d="M8 4h8v3H8V4Z" /><path d="M16 5.5h3V21H5V5.5h3" /><path d="m8.5 13 2.5 2.5 4.5-5" /></>,
  kasa: <><path d="M3 6h16v14H3V6Zm0 0 13-3v3M15 11h6v5h-6v-5Z" /><circle cx="17.5" cy="13.5" r=".5" /></>,
  raporlar: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  fisler: <><path d="M5 3h14v19l-3-2-4 2-4-2-3 2V3Zm4 5h6M9 12h6M9 16h3" /></>,
  ayarlar: <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="8" cy="6" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="9" cy="18" r="2" /></>,
  barkod: <><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M11 8v8M14 8v8M17 8v8" /></>,
  kamera: <><path d="M4 8h3l2-2h6l2 2h3a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3.5" /></>,
  ok: <path d="M5 12h14m-5-5 5 5-5 5" />,
  arti: <path d="M12 5v14M5 12h14" />,
  ara: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  sil: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  tik: <path d="m5 12 5 5 9-10" />,
  bilgi: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  belge: <path d="M6 3h9l4 4v14H6V3Zm9 0v4h4M9 12h7M9 16h7" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  kapat: <path d="m6 6 12 12M18 6 6 18" />,
  gunes: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2m-7.07-14.93 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></>,
  ay: <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />,
  komut: <path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />,
};

export function Simge({ ad, className = '' }: { ad: string; className?: string }) {
  return <svg className={`simge-svg ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{yollar[ad] ?? yollar.urunler}</svg>;
}

export function RenkliSimge({ ad, ton = 'altin' }: { ad: string; ton?: 'altin' | 'mavi' | 'yesil' | 'mor' }) {
  return <span className={`renkli-simge ton-${ton}`} aria-hidden="true"><Simge ad={ad} /></span>;
}

/** Yardım metni ve erişilebilir adı olan, kutusuz ikincil işlem. */
export function SimgeIslem({ ad, etiket, className = '', ...props }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { ad: string; etiket: string }) {
  return <button type="button" title={etiket} aria-label={etiket} {...props} className={`simge-islem ${className}`}><Simge ad={ad} /><span className="yalniz-okuyucu">{etiket}</span></button>;
}
