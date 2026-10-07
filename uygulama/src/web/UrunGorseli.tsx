import { gorselYolu } from './SayfaGorseli';

/* Temsili kategori görselleri; stoktaki gerçek parçanın fotoğrafı değildir. */
export function UrunGorseli({ grup = '', tur = 'tekil' }: { grup?: string; tur?: string }) {
  const ad = grup.toLocaleLowerCase('tr-TR');
  const kategori = tur === 'adet' ? 'ziynet' : tur === 'gram' ? 'parti'
    : /bilezik|bileklik/.test(ad) ? 'bilezik' : /yüzük|yuzuk|alyans|tektaş/.test(ad) ? 'yuzuk'
      : /kolye|zincir/.test(ad) ? 'kolye' : /küpe|kupe/.test(ad) ? 'kupe' : 'genel';
  return <span className="urun-gorseli" aria-hidden="true" title="Temsili kategori görseli"><img src={gorselYolu(`kategori-${kategori}`)} width={46} height={46} alt="" decoding="async" loading="lazy" /></span>;
}
