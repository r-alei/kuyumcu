import { SARRAFIYE_AYAR_URL } from '../shared/sarrafiye';
import { hata } from '../shared/sayi';

/**
 * Sayfanın kamuya açık JS'inde kullandığı katsayı uç noktasına normal GET.
 * Origin/Referer, çerez, API anahtarı veya canlı socket taklidi kullanılmaz.
 * Erişim denemesi fiyat üretmez ve kayıtlı kaynak ayarını değiştirmez.
 */
export async function sarrafiyeErisiminiDene(): Promise<never> {
  let yanit: Response;
  try {
    yanit = await fetch(SARRAFIYE_AYAR_URL, {
      signal: AbortSignal.timeout(15_000),
      redirect: 'error',
      headers: { Accept: 'application/json' },
    });
  } catch (e) {
    return hata(`Bingöl Sarrafiye kaynağına ulaşılamadı: ${(e as Error).message}`);
  }
  if (yanit.status === 401 || yanit.status === 403) {
    return hata(`Bingöl Sarrafiye veri erişimini reddetti (${yanit.status}). Kaynak işletmecisinin bu uygulama/sunucu için API erişimi vermesi gerekiyor. Kayıtlı kurlar ve tarihleri değiştirilmedi.`);
  }
  if (!yanit.ok) return hata(`Bingöl Sarrafiye kaynağı ${yanit.status} hatası verdi. Kayıtlı kurlar değiştirilmedi.`);
  // Katsayıya erişmek canlı ALTIN fiyatı ve meta.time'ın doğrulandığı anlamına gelmez.
  // Kaynağın canlı sözleşmesi sağlanmadan bir tarih veya fiyat varsayılmaz.
  return hata('Bingöl Sarrafiye katsayı uç noktasına HTTP erişimi sağlandı. Bingöl katsayılarıyla birlikte canlı fiyat aktarımı henüz doğrulanmadı; otomatik kaynak kullanıma hazır değil. Kayıtlı kaynak seçimi, kurlar ve tarihleri değiştirilmedi.');
}
