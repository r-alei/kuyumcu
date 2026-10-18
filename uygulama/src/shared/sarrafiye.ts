export const SARRAFIYE_URL = 'https://bingol.sarrafiye.net/';
export const SARRAFIYE_KAYNAK = 'Bingöl Sarrafiye · Canlı';
/**
 * Piyasa kapalıyken (ör. Cumartesi öğleden sonra–Pazartesi sabahı) yayının verdiği
 * son kapanış fiyatı. Kaynak zamanı kapanış anıdır; okuma zamanı değildir.
 */
export const SARRAFIYE_KAPANIS_KAYNAK = 'Bingöl Sarrafiye · Kapanış';
export const sarrafiyeKaynagiMi = (kaynak: string | undefined) => kaynak === SARRAFIYE_KAYNAK || kaynak === SARRAFIYE_KAPANIS_KAYNAK;

/**
 * Yeni sitenin katsayılarını okuduğu halka açık Google tablosunun `bingol` sekmesi.
 * Sitenin kendi katsayı proxy'si (yetkisiz Origin/IP için 403) bu tablonun önünde durur;
 * bizim için gerekli olmadığından doğrudan Google'ın yayımladığı CSV dışa aktarımı okunur.
 */
export const SARRAFIYE_TABLO_URL = 'https://docs.google.com/spreadsheets/d/1M6jmgsZh3F7Oh_kM1fSwqPWmwiLpgZGjNR1MBR7SNF8/gviz/tq?tqx=out:csv&sheet=bingol';

/** Tablodaki base64 socket adresi çözülemezse düşülecek bilinen yayın adresi. */
export const SARRAFIYE_SOCKET_URL = 'wss://hrmsocketonly.haremaltin.com:443/socket.io/?EIO=4&transport=websocket';

/**
 * Tablodan çözülen adresi Engine.IO yayınına çevirir. Tablodaki adres konak
 * seviyesindedir (`wss://a.b:443`); sitenin socket.io istemcisi gibi biz de
 * `?EIO=4&transport=websocket` sorgusunu ekleriz. Yol zaten varsa dokunulmaz.
 */
export function socketAdresi(temel: string): string {
  const t = temel.trim();
  if (/\/socket\.io\//i.test(t)) return t;
  return t.replace(/\/+$/, '') + '/socket.io/?EIO=4&transport=websocket';
}

/** Katsayı tazeleme aralığı; site de tabloyu 5 dakikada bir yeniden okur. */
export const SARRAFIYE_KATSAYI_ARALIK_MS = 5 * 60_000;
/** Yeniden bağlanma geri beslemesi (milisaniye). */
export const SARRAFIYE_YENIDEN_BASLANGIC_MS = 2_000;
export const SARRAFIYE_YENIDEN_UST_MS = 15_000;
