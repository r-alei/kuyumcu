import { IsHatasi } from './sayi';

export interface IstemciBaglantiAyarlari {
  sunucuAdresi: string;
  uygulamaAnahtari: string;
  lisansAnahtari: string;
  mobilMod: 'magaza' | 'okuyucu';
}

export const BAGLANTI_DEPO_ANAHTARI = 'kuyumcu-istemci-baglanti';
export const VARSAYILAN_BULUT_SUNUCU_ADRESI = 'https://kuyumcu-j7t6.onrender.com';

export const VARSAYILAN_ISTEMCI_BAGLANTI: IstemciBaglantiAyarlari = {
  sunucuAdresi: '',
  uygulamaAnahtari: '',
  lisansAnahtari: '',
  mobilMod: 'magaza',
};

function varsayilanDepo(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}

export function sunucuAdresiniTemizle(adres: string): string {
  const ham = (adres ?? '').trim();
  if (!ham) return '';
  let u: URL;
  try {
    u = new URL(ham);
  } catch {
    throw new IsHatasi('Geçerli bir sunucu adresi girin (örn. https://sunucu.ornek.com veya http://127.0.0.1:8787).');
  }
  if (u.username || u.password || u.search || u.hash) {
    throw new IsHatasi('Sunucu adresi kullanıcı bilgisi, sorgu parametresi veya # içeremez.');
  }
  const yerelHttp =
    u.protocol === 'http:' &&
    (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '[::1]');
  if (u.protocol !== 'https:' && !yerelHttp) {
    throw new IsHatasi('Uzak sunucu bağlantısı yalnızca HTTPS veya yerel http://127.0.0.1 / http://localhost kabul eder.');
  }
  const altYol = u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '');
  return `${u.origin}${altYol}`;
}

export function istemciBaglantiOku(storage?: Pick<Storage, 'getItem'>): IstemciBaglantiAyarlari {
  const depo = storage ?? varsayilanDepo();
  if (!depo) return { ...VARSAYILAN_ISTEMCI_BAGLANTI };
  try {
    const ham = depo.getItem(BAGLANTI_DEPO_ANAHTARI);
    if (!ham) return { ...VARSAYILAN_ISTEMCI_BAGLANTI };
    const veri = JSON.parse(ham) as Partial<IstemciBaglantiAyarlari>;
    let sunucuAdresi = '';
    if (typeof veri?.sunucuAdresi === 'string' && veri.sunucuAdresi.trim()) {
      try {
        sunucuAdresi = sunucuAdresiniTemizle(veri.sunucuAdresi);
      } catch {
        sunucuAdresi = '';
      }
    }
    return {
      sunucuAdresi,
      uygulamaAnahtari: typeof veri?.uygulamaAnahtari === 'string' ? veri.uygulamaAnahtari.trim() : '',
      lisansAnahtari: typeof veri?.lisansAnahtari === 'string' ? veri.lisansAnahtari.trim() : '',
      mobilMod: veri?.mobilMod === 'okuyucu' ? 'okuyucu' : 'magaza',
    };
  } catch {
    return { ...VARSAYILAN_ISTEMCI_BAGLANTI };
  }
}

export function istemciBaglantiKaydet(
  ayar: Partial<IstemciBaglantiAyarlari>,
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
): IstemciBaglantiAyarlari {
  const mevcut = istemciBaglantiOku(storage);
  const yeni: IstemciBaglantiAyarlari = {
    sunucuAdresi: sunucuAdresiniTemizle(ayar.sunucuAdresi ?? mevcut.sunucuAdresi),
    uygulamaAnahtari: (ayar.uygulamaAnahtari ?? mevcut.uygulamaAnahtari).trim(),
    lisansAnahtari: (ayar.lisansAnahtari ?? mevcut.lisansAnahtari).trim(),
    mobilMod: (ayar.mobilMod ?? mevcut.mobilMod) === 'okuyucu' ? 'okuyucu' : 'magaza',
  };
  const depo = storage ?? varsayilanDepo();
  try {
    depo?.setItem(BAGLANTI_DEPO_ANAHTARI, JSON.stringify(yeni));
  } catch {
    /* depo kapalı */
  }
  return yeni;
}

export function istemciBaglantiSifirla(storage?: Pick<Storage, 'removeItem'>): void {
  const depo = storage ?? varsayilanDepo();
  try {
    depo?.removeItem(BAGLANTI_DEPO_ANAHTARI);
  } catch {
    /* depo kapalı */
  }
}
