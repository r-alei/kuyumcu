// Sunucuyla konuşan ince katman.
import type { Ayarlar, Kurlar } from '../shared/tipler';

export class ApiHatasi extends Error {}
const bekleyen = new Map<string, string>();
const depo = 'kuyumcu-bekleyen-islemler';
const sha256 = async (v:string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))].map(b=>b.toString(16).padStart(2,'0')).join('');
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
  const guvenli = method === 'POST' && (yol.startsWith('/fis/') || yol.startsWith('/stok-partileri/') || yol.startsWith('/sayimlar') || yol === '/urunler' || yol === '/cariler' || yol === '/kullanicilar' || yol === '/para-hesaplari' || yol === '/pos/terminaller' || yol === '/gider-kategorileri' || yol === '/sabit-giderler');
  const eskiKimlik = method + ':' + yol + ':' + JSON.stringify(secenek.govde ?? {});
  // Kalıcı tekrar deposunda fiş içeriği veya dosyanın base64 verisi tutulmaz.
  const kimlik = guvenli ? 'sha256:'+await sha256(eskiKimlik) : '';
  if(guvenli)await tekrarDeposunuHazirla();
  let anahtar: string | undefined;
  if (guvenli) {
    try {
      const kayitlar = JSON.parse(sessionStorage.getItem(depo) || '{}');
      anahtar = kayitlar[kimlik] || kayitlar[eskiKimlik] || bekleyen.get(kimlik) || bekleyen.get(eskiKimlik) || crypto.randomUUID();
      delete kayitlar[eskiKimlik];
      kayitlar[kimlik] = anahtar;
      sessionStorage.setItem(depo, JSON.stringify(kayitlar));
    } catch { anahtar = bekleyen.get(kimlik) || crypto.randomUUID(); }
    bekleyen.set(kimlik, anahtar!);
  }
  const r = await fetch(`/api${yol}`, {
    method,
    headers: { ...(secenek.govde !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(anahtar ? { 'Idempotency-Key': anahtar } : {}) },
    body: secenek.govde !== undefined ? JSON.stringify(secenek.govde) : undefined,
  });
  let veri: any = null;let okundu=false;
  try {
    veri = await r.json();okundu=true;
  } catch {
    /* boş yanıt */
  }
  // Ağ kopması, okunamayan yanıt veya sunucu hatasında anahtarı koru.
  // Aynı gövdeyle tekrar deneme, sunucuda kaydedilen ilk sonucu döndürür.
  if (guvenli && veri && r.status < 500) {
    bekleyen.delete(kimlik);bekleyen.delete(eskiKimlik);
    try { const kayitlar = JSON.parse(sessionStorage.getItem(depo) || '{}'); delete kayitlar[kimlik]; sessionStorage.setItem(depo, JSON.stringify(kayitlar)); } catch { /* bellek yedeği */ }
  }
  if(r.status===401)window.dispatchEvent(new Event('kuyumcu-oturum-bitti'));
  if(r.ok&&!okundu)throw new ApiHatasi('Sunucu yanıtı okunamadı; aynı işlemi yeniden deneyin.');
  if (!r.ok) throw new ApiHatasi(veri?.hata ?? `Sunucu hatası (${r.status})`);
  return veri as T;
}

export interface KaynakDurumu {
  sonDeneme: string | null;
  sonBasari: string | null;
  hata: string | null;
  satirlar: { ad: string; alis: string | null; satis: string | null; kod: string | null }[];
  guncellenen: string[];
}

export interface Durum {
  ayarlar: Ayarlar;
  kurlar: Kurlar;
  kaynak: KaynakDurumu;
  sunucuZamani: string;
}
