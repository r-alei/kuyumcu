// Sunucuyla konuşan ince katman.
import type { Ayarlar, Kurlar } from '../shared/tipler';
import { sha256 as sha256Js } from '@noble/hashes/sha2.js';
import { istemciBaglantiOku, VARSAYILAN_BULUT_SUNUCU_ADRESI } from '../shared/istemciBaglanti';
import { mobilUygulama } from './mobilOkuyucu';

export class ApiHatasi extends Error { constructor(mesaj:string,readonly status?:number){super(mesaj);} }
const bekleyen = new Map<string, string>();
const depo = 'kuyumcu-bekleyen-islemler';
const sha256 = async (v:string) => {
  const metin = new TextEncoder().encode(v);
  // LAN HTTP'de subtle yoktur; aynı SHA-256 kimliğiyle tekrar korumasını sürdür.
  const sonuc = crypto.subtle ? new Uint8Array(await crypto.subtle.digest('SHA-256', metin)) : sha256Js(metin);
  return [...sonuc].map(b=>b.toString(16).padStart(2,'0')).join('');
};
function yeniAnahtar() {
  // getRandomValues normal HTTP'de de bulunur; Math.random kullanılmaz.
  return [...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
}
let depoHazir:Promise<void>|undefined;
function tekrarDeposunuHazirla(){
  // Eski sürümün bütün bekleyen gövdelerini anahtarları kaybetmeden dönüştür.
  return depoHazir??= (async()=>{try{
    const eski=JSON.parse(sessionStorage.getItem(depo)||'{}');
    const donusum=await Promise.all(Object.keys(eski).filter(k=>!/^sha256:[a-f0-9]{64}$/.test(k)).map(async k=>{
      const ozet=k.match(/^[A-Z]+:.*:([a-f0-9]{64})$/)?.[1]??await sha256(k);return{k,anahtar:'sha256:'+ozet};
    }));
    const son=JSON.parse(sessionStorage.getItem(depo)||'{}');
    for(const d of donusum)if(son[d.k]===eski[d.k]){son[d.anahtar]??=son[d.k];delete son[d.k];}
    sessionStorage.setItem(depo,JSON.stringify(son));
  }catch{/* Depo kullanılamıyorsa yalnız gövde içermeyen bellek anahtarı tutulur. */}})();
}

export async function api<T = any>(yol: string, secenek: { method?: string; govde?: unknown } = {}): Promise<T> {
  const method = secenek.method ?? (secenek.govde !== undefined ? 'POST' : 'GET');
  const guvenli = (['DELETE','PUT'].includes(method) && /^\/urunler\/[^/]+$/.test(yol)) || (method === 'POST' && (yol.startsWith('/fis/') || yol.startsWith('/stok-partileri/') || yol.startsWith('/sayimlar') || yol === '/urunler' || yol === '/urunler/toplu-aktar' || yol === '/cariler' || yol === '/kullanicilar' || yol === '/para-hesaplari' || yol === '/pos/terminaller' || yol === '/gider-kategorileri' || yol === '/sabit-giderler'));
  const eskiKimlik = method + ':' + yol + ':' + JSON.stringify(secenek.govde ?? {});
  // Kalıcı tekrar deposunda fiş içeriği veya dosyanın base64 verisi tutulmaz.
  const kimlik = guvenli ? 'sha256:'+await sha256(eskiKimlik) : '';
  if(guvenli)await tekrarDeposunuHazirla();
  let anahtar: string | undefined;
  if (guvenli) {
    try {
      const kayitlar = JSON.parse(sessionStorage.getItem(depo) || '{}');
      anahtar = kayitlar[kimlik] || kayitlar[eskiKimlik] || bekleyen.get(kimlik) || bekleyen.get(eskiKimlik) || yeniAnahtar();
      delete kayitlar[eskiKimlik];
      kayitlar[kimlik] = anahtar;
      sessionStorage.setItem(depo, JSON.stringify(kayitlar));
    } catch { anahtar = bekleyen.get(kimlik) || yeniAnahtar(); }
    bekleyen.set(kimlik, anahtar!);
  }
  const baglanti = istemciBaglantiOku();
  const etkinSunucuAdresi = baglanti.sunucuAdresi || (mobilUygulama() ? VARSAYILAN_BULUT_SUNUCU_ADRESI : '');
  const istekAdresi = etkinSunucuAdresi ? `${etkinSunucuAdresi}/api${yol}` : `/api${yol}`;
  let oturumAnahtari = '';
  try {
    oturumAnahtari = sessionStorage.getItem('kuyumcu-oturum-anahtari') || localStorage.getItem('kuyumcu-oturum-anahtari') || '';
  } catch { /* depo kapalı */ }
  const r = await fetch(istekAdresi, {
    method,
    headers: {
      ...(secenek.govde !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(anahtar ? { 'Idempotency-Key': anahtar } : {}),
      ...(oturumAnahtari ? { 'X-Kuyumcu-Oturum': oturumAnahtari } : {}),
      ...(baglanti.uygulamaAnahtari ? { 'X-Kuyumcu-Uygulama-Anahtari': baglanti.uygulamaAnahtari } : {}),
      ...(baglanti.lisansAnahtari ? { 'X-Kuyumcu-Lisans': baglanti.lisansAnahtari } : {}),
    },
    body: secenek.govde !== undefined ? JSON.stringify(secenek.govde) : undefined,
  });
  const yeniOturumAnahtari = r.headers?.get?.('x-kuyumcu-oturum');
  if (yeniOturumAnahtari !== null && yeniOturumAnahtari !== undefined) {
    try {
      if (yeniOturumAnahtari === '') {
        sessionStorage.removeItem('kuyumcu-oturum-anahtari');
        localStorage.removeItem('kuyumcu-oturum-anahtari');
      } else if (/^[a-f0-9]{64}$/.test(yeniOturumAnahtari)) {
        sessionStorage.setItem('kuyumcu-oturum-anahtari', yeniOturumAnahtari);
        localStorage.setItem('kuyumcu-oturum-anahtari', yeniOturumAnahtari);
      }
    } catch { /* depo kapalı */ }
  }
  let veri: any = null;let okundu=false;
  try {
    veri = await r.json();okundu=true;
  } catch {
    /* boş yanıt */
  }
  // Ağ kopması, okunamayan yanıt veya sunucu hatasında anahtarı koru.
  // Aynı gövdeyle tekrar deneme, sunucuda kaydedilen ilk sonucu döndürür.
  if (guvenli && veri && r.status < 500 && ![401,403].includes(r.status)) {
    bekleyen.delete(kimlik);bekleyen.delete(eskiKimlik);
    try { const kayitlar = JSON.parse(sessionStorage.getItem(depo) || '{}'); delete kayitlar[kimlik]; sessionStorage.setItem(depo, JSON.stringify(kayitlar)); } catch { /* bellek yedeği */ }
  }
  if(r.status===401){
    try{sessionStorage.removeItem('kuyumcu-oturum-anahtari');localStorage.removeItem('kuyumcu-oturum-anahtari');}catch{/* depo kapalı */}
    window.dispatchEvent(new Event('kuyumcu-oturum-bitti'));
  }
  if(r.ok&&!okundu)throw new ApiHatasi('Sunucu yanıtı okunamadı; aynı işlemi yeniden deneyin.');
  if (!r.ok) throw new ApiHatasi(veri?.hata ?? `Sunucu hatası (${r.status})`,r.status);
  return veri as T;
}

export function tekrarDeposunuTemizle() { bekleyen.clear();try{sessionStorage.removeItem(depo);sessionStorage.removeItem('kuyumcu-oturum-anahtari');localStorage.removeItem('kuyumcu-oturum-anahtari');}catch{/* depo kapalı */} }

export interface KaynakDurumu {
  duyuru?: string;
  baglanti?: 'baglaniyor' | 'bagli' | 'yeniden-baglaniyor' | 'kapali';
  katsayiZamani?: string | null;
  katsayiHatasi?: string | null;
  /**
   * Canlı yayın piyasa kapalı (kapanış) görüntüsü veriyorsa `kapali: true` ve kapanışın
   * kaynak zamanı (ISO). Üst şerit/Kurlar etiketi `kapanisEtiketi(kapanis)` ile yazar.
   */
  piyasa?: { kapali: boolean; kapanis: string | null };
  sonDeneme: string | null;
  sonBasari: string | null;
  hata: string | null;
  satirlar: import('../shared/kurCsv').KaynakSatiri[];
  guncellenen: string[];
}

export interface Durum {
  ayarlar: Ayarlar;
  kurlar: Kurlar;
  kurOncekiFiyatlar?: Kurlar;
  kaynak: KaynakDurumu;
  dovizKaynak?: { kaynak?: 'elle' | 'tcmb' | 'truncgil'; sonDeneme: string | null; sonBasari: string | null; bultenTarihi: string | null; kaynakZamani?: string | null; hata: string | null; guncellenen: string[] };
  sunucuZamani: string;
}
