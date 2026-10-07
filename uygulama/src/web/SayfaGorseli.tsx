import { createContext } from 'react';

// Dosyalar yerel sunulur. Bu harita URL içerir; bütün resimleri peşinen indirmez.
const dosyalar = import.meta.glob<string>('./assets/gorseller/*.webp', { eager: true, query: '?url', import: 'default' });
export const SayfaGorselBaglam = createContext('');

export function gorselYolu(ad: string) {
  return dosyalar[`./assets/gorseller/${ad}.webp`];
}

export function SayfaGorseli({ sayfa, className = '' }: { sayfa: string; className?: string }) {
  return <NesneGorseli ad={sayfa === 'urunler' ? 'kategori-genel' : `sayfa-${sayfa}`} className={className} />;
}

export function NesneGorseli({ ad, className = '' }: { ad: string; className?: string }) {
  const src = gorselYolu(ad);
  if (!src) return null;
  return <img className={`sayfa-gorseli ${className}`} src={src} width={112} height={112} alt="" aria-hidden="true" decoding="async" />;
}
