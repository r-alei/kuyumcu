import { createContext } from 'react';

// Dosyalar yerel sunulur. Bu harita URL içerir; bütün resimleri peşinen indirmez.
const dosyalar = import.meta.glob<string>('./assets/gorseller/*.webp', { eager: true, query: '?url', import: 'default' });
export const SayfaGorselBaglam = createContext('');

export function gorselYolu(ad: string) {
  return dosyalar[`./assets/gorseller/${ad}.webp`];
}

export function SayfaGorseli({ sayfa, className = '', boyut }: { sayfa: string; className?: string; boyut?: number }) {
  return <NesneGorseli ad={sayfa === 'urunler' ? 'kategori-genel' : `sayfa-${sayfa}`} className={className} boyut={boyut} />;
}

export function NesneGorseli({ ad, className = '', boyut = 112 }: { ad: string; className?: string; boyut?: number }) {
  const src = gorselYolu(ad);
  if (!src) return null;
  return <img className={`sayfa-gorseli ${className}`} src={src} width={boyut} height={boyut} alt="" aria-hidden="true" decoding="async" />;
}
