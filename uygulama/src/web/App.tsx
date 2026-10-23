import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Durum } from './api';
import { BildirimSaglayici, DurumBaglam } from './ortak';
import { Simge } from './Simge';
import markaIsaret from './assets/mizan-isaret.svg';
import { KurSeridi } from './KurSeridi';
import { SayfaGorselBaglam } from './SayfaGorseli';
import { KimlikKapisi } from './KimlikKapisi';
import { SatisTaslagiSaglayici, useSatisTaslagi } from './SatisTaslagi';
import { EtiketKuyruguSaglayici } from './EtiketKuyrugu';
import { ROLLER, type Kullanici } from '../shared/kimlik';
import { MUHASEBE_MENU } from './muhasebeMenu';
import { ertelenenSayfa } from './SayfaYukleyici';
import { mobilUygulama } from './mobilOkuyucu';
import { istemciBaglantiOku, VARSAYILAN_BULUT_SUNUCU_ADRESI } from '../shared/istemciBaglanti';
import { GuncellemeCubugu } from './GuncellemeCubugu';

const Ayarlar = ertelenenSayfa<object>(() => import('./sayfalar/Ayarlar').then(m => ({ default: m.Ayarlar })));
const Cariler = ertelenenSayfa<object>(() => import('./sayfalar/Cariler').then(m => ({ default: m.Cariler })));
const Fisler = ertelenenSayfa<object>(() => import('./sayfalar/Fisler').then(m => ({ default: m.Fisler })));
const Kasa = ertelenenSayfa<object>(() => import('./sayfalar/Kasa').then(m => ({ default: m.Kasa })));
const Kurlar = ertelenenSayfa<object>(() => import('./sayfalar/Kurlar').then(m => ({ default: m.Kurlar })));
const Raporlar = ertelenenSayfa<object>(() => import('./sayfalar/Raporlar').then(m => ({ default: m.Raporlar })));
const Tezgah = ertelenenSayfa<object>(() => import('./sayfalar/Tezgah').then(m => ({ default: m.Tezgah })));
const Urunler = ertelenenSayfa<{ gorunum?: 'ekle' | 'liste' | 'etiket' }>(() => import('./sayfalar/Urunler').then(m => ({ default: m.Urunler })));
const MalAlisi = ertelenenSayfa<object>(() => import('./sayfalar/MalAlisi').then(m => ({ default: m.MalAlisi })));
const Sayim = ertelenenSayfa<object>(() => import('./sayfalar/Sayim').then(m => ({ default: m.Sayim })));
const Muhasebe = ertelenenSayfa<object>(() => import('./sayfalar/Muhasebe').then(m => ({ default: m.Muhasebe })));
const Giderler = ertelenenSayfa<object>(() => import('./sayfalar/Muhasebe').then(m => ({ default: m.Giderler })));
const PosIslemleri = ertelenenSayfa<object>(() => import('./sayfalar/Muhasebe').then(m => ({ default: m.PosIslemleri })));
const ParaHesaplari = ertelenenSayfa<object>(() => import('./sayfalar/Muhasebe').then(m => ({ default: m.ParaHesaplari })));
const DonemKapanisi = ertelenenSayfa<object>(() => import('./sayfalar/Muhasebe').then(m => ({ default: m.DonemKapanisi })));
const TelefonOkuyucu = ertelenenSayfa<object>(() => import('./sayfalar/TelefonOkuyucu').then(m => ({ default: m.TelefonOkuyucu })));

const SAYFALAR = [
  { id: 'tezgah', ad: 'Tezgâh', aciklama: 'Hızlı barkodlu satış ve ödeme', simge: 'tezgah', bilesen: Tezgah },
  { id: 'urunekle', ad: 'Ürün ekle', aciklama: 'Yeni tekil ürün ve barkod kaydı', simge: 'arti', bilesen: Urunler },
  { id: 'urunler', ad: 'Ürün listesi', aciklama: 'Stoktaki ürünler ve partiler', simge: 'urunler', bilesen: Urunler },
  { id: 'etiketler', ad: 'Barkod ve etiket', aciklama: 'Etiket kuyruğu ve yazdırma', simge: 'barkod', bilesen: Urunler },
  { id: 'kurlar', ad: 'Kurlar', aciklama: 'Canlı altın ve döviz piyasası', simge: 'kurlar', bilesen: Kurlar },
  { id: 'sayim', ad: 'Stok sayımı', aciklama: 'Barkodla fiziksel stok kontrolü', simge: 'sayim', bilesen: Sayim },
  { id: 'muhasebe', ad: 'Genel görünüm', aciklama: 'Günlük kasa, alacak ve satış özeti', simge: 'genel', bilesen: Muhasebe },
  { id: 'kasa', ad: 'Kasa ve gün sonu', aciklama: 'Nakit hareketleri ve kasa sayımı', simge: 'kasa', bilesen: Kasa },
  { id: 'cariler', ad: 'Cariler (defter)', aciklama: 'Müşteri ve toptancı hesapları', simge: 'cariler', bilesen: Cariler },
  { id: 'fisler', ad: 'Fişler', aciklama: 'Tüm işlem geçmişi, iade ve iptal', simge: 'fisler', bilesen: Fisler },
  { id: 'malalisi', ad: 'Mal alışı', aciklama: 'Toptancı alış ve maliyet kaydı', simge: 'malalisi', bilesen: MalAlisi },
  { id: 'hesaplar', ad: 'Kasa ve banka hesapları', aciklama: 'Para hesapları ve transferler', simge: 'banka', bilesen: ParaHesaplari },
  { id: 'pos', ad: 'Kart tahsilatları (POS)', aciklama: 'Taksitler, komisyon ve banka yatışı', simge: 'kart', bilesen: PosIslemleri },
  { id: 'giderler', ad: 'İşletme gelir / giderleri', aciklama: 'Masraflar, gelirler ve sabit planlar', simge: 'giderler', bilesen: Giderler },
  { id: 'raporlar', ad: 'Raporlar', aciklama: 'Has varlığı, pozisyon ve kâr dökümü', simge: 'raporlar', bilesen: Raporlar },
  { id: 'kapanis', ad: 'Dönem kapanışı', aciklama: 'Tarihli defter ve dönem kilidi', simge: 'kilit', bilesen: DonemKapanisi },
  { id: 'ayarlar', ad: 'Ayarlar', aciklama: 'Dükkân, milyem, kullanıcı ve yedek', simge: 'ayarlar', bilesen: Ayarlar },
] as const;
type SayfaId = (typeof SAYFALAR)[number]['id'];

function hashSayfa(): SayfaId {
  const h = location.hash.replace('#/', '').split('/')[0];
  return (SAYFALAR.find((s) => s.id === h)?.id ?? 'tezgah') as SayfaId;
}

export function App() {
  if (/^#\/telefon(?:\?|$)/.test(location.hash)) return <TelefonOkuyucu />;
  if (mobilUygulama() && istemciBaglantiOku().mobilMod === 'okuyucu') return <TelefonOkuyucu />;
  return <KimlikKapisi>{(k,cikis)=><SatisTaslagiSaglayici key={k?.id??'yerel'} kullaniciId={k?.id??'yerel'}><EtiketKuyruguSaglayici kullaniciId={k?.id??'yerel'}><MagazaArayuzu kullanici={k} cikis={cikis}/></EtiketKuyruguSaglayici></SatisTaslagiSaglayici>}</KimlikKapisi>;
}

function MagazaArayuzu({kullanici,cikis}:{kullanici:Kullanici|null;cikis:()=>Promise<void>}) {
  const satisTaslagi=useSatisTaslagi();
  const [sayfa, setSayfa] = useState<SayfaId>(hashSayfa());
  const [durum, setDurum] = useState<Durum | null>(null);
  const [baglanti, setBaglanti] = useState(true);
  const [, setTik] = useState(0);
  // ≤960 px: sol menü üst çubuktaki düğmeyle açılan çekmeceye dönüşür.
  const [menuAcik, setMenuAcik] = useState(false);
  const acilacakMenuRef = useRef(false);
  const [komutAcik, setKomutAcik] = useState(false);
  const [komutArama, setKomutArama] = useState('');
  const [komutSecili, setKomutSecili] = useState(0);
  const [koyuTema, setKoyuTema] = useState(() => {
    try { return localStorage.getItem('kuyumcu_tema') === 'koyu'; } catch { return false; }
  });

  useEffect(() => {
    if (koyuTema) document.documentElement.dataset.tema = 'koyu';
    else delete document.documentElement.dataset.tema;
    try {
      if (koyuTema) localStorage.setItem('kuyumcu_tema', 'koyu');
      else localStorage.removeItem('kuyumcu_tema');
    } catch { /* test / gizli sekme */ }
  }, [koyuTema]);

  useEffect(() => {
    const temaDinle = () => {
      try { setKoyuTema(localStorage.getItem('kuyumcu_tema') === 'koyu'); } catch { /* ignore */ }
    };
    window.addEventListener('kuyumcu-tema-degisti', temaDinle);
    return () => window.removeEventListener('kuyumcu-tema-degisti', temaDinle);
  }, []);

  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setKomutArama('');
        setKomutSecili(0);
        setKomutAcik(a => !a);
      } else if (e.key === 'Escape') {
        setKomutAcik(false);
      }
    };
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  }, []);
  const yenile = useCallback(async () => {
    try {
      const yeni = await api<Durum>('/durum');
      setDurum(once => once && Date.parse(once.sunucuZamani) > Date.parse(yeni.sunucuZamani) ? once : yeni);
      setBaglanti(true);
    } catch {
      setBaglanti(false);
    }
  }, []);

  useEffect(() => {
    void yenile();
    const t = setInterval(() => void yenile(), 10_000);
    const tik = setInterval(() => setTik((x) => x + 1), 15_000);
    const hash = () => {
      setSayfa(hashSayfa());
      if (acilacakMenuRef.current) {
        acilacakMenuRef.current = false;
        setMenuAcik(true);
      } else {
        setMenuAcik(false);
      }
    };
    window.addEventListener('hashchange', hash);
    return () => {
      clearInterval(t);
      clearInterval(tik);
      window.removeEventListener('hashchange', hash);
    };
  }, [yenile]);

  useEffect(() => {
    if (!menuAcik) return;
    const tus = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuAcik(false); };
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  }, [menuAcik]);

  useEffect(() => {
    // Kur kaydı sunucudan anında gelir; 10 saniyelik sorgu yalnız yedektir.
    if (typeof EventSource === 'undefined') return;
    const baglantiAyar = istemciBaglantiOku();
    const sunucuKok = baglantiAyar.sunucuAdresi || (mobilUygulama() ? VARSAYILAN_BULUT_SUNUCU_ADRESI : '');
    if (sunucuKok) return;
    const akis = new EventSource('/api/kurlar');
    akis.onmessage = (event) => {
      try {
        const yeni = JSON.parse(event.data) as Durum;
        if (!yeni.kurlar || !yeni.ayarlar || !Number.isFinite(Date.parse(yeni.sunucuZamani))) return;
        setDurum(once => once && Date.parse(once.sunucuZamani) > Date.parse(yeni.sunucuZamani) ? once : yeni);
        setBaglanti(true);
      } catch { /* Eksik paket tabloyu değiştirmez; HTTP kontrolü sürer. */ }
    };
    return () => akis.close();
  }, []);

  const gorunen = SAYFALAR.filter(s=>!kullanici || kullanici.rol==='yonetici' || (kullanici.rol==='muhasebe' ? s.id!=='ayarlar' : ['tezgah','kurlar'].includes(s.id)));
  const etkinSayfa=gorunen.some(s=>s.id===sayfa)?sayfa:'tezgah';
  const Aktif = gorunen.find(s => s.id === etkinSayfa)!.bilesen;
  const muhasebe = etkinSayfa === 'muhasebe' || MUHASEBE_MENU.some(s => s.id === etkinSayfa);
  const muhasebeYetkisi = !kullanici || kullanici.rol !== 'kasiyer';
  const menu = gorunen.filter(s => s.id !== 'ayarlar' && (muhasebe
    ? s.id === 'muhasebe' || MUHASEBE_MENU.some(m => m.id === s.id)
    : s.id !== 'muhasebe' && !MUHASEBE_MENU.some(m => m.id === s.id)));
  if (muhasebe) {
    const sira: readonly string[] = ['muhasebe', ...MUHASEBE_MENU.map(s => s.id)];
    menu.sort((a, b) => sira.indexOf(a.id) - sira.indexOf(b.id));
  }
  const urunGorunumu = etkinSayfa === 'urunekle' ? 'ekle' : etkinSayfa === 'etiketler' ? 'etiket' : 'liste';
  const urunSayfasi = ['urunekle', 'urunler', 'etiketler'].includes(etkinSayfa);
  const etkinAd = gorunen.find(s => s.id === etkinSayfa)!.ad;
  const komutAramaTemiz = komutArama.trim().toLocaleLowerCase('tr-TR');
  const komutOgeler = [
    ...gorunen.map(s => ({ id: s.id, ad: s.ad, aciklama: s.aciklama, simge: s.simge, eylem: () => { location.hash = `#/${s.id}`; setMenuAcik(false); setKomutAcik(false); } })),
    { id: '__tema__', ad: koyuTema ? 'Açık temaya geç (Qonto)' : 'Koyu temaya geç (Linear)', aciklama: 'Görünüm temasını değiştir', simge: koyuTema ? 'gunes' : 'ay', eylem: () => { setKoyuTema(t => !t); setKomutAcik(false); } },
  ].filter(o => !komutAramaTemiz || `${o.ad} ${o.aciklama}`.toLocaleLowerCase('tr-TR').includes(komutAramaTemiz));
  const aktifKomutIndeks = komutOgeler.length ? Math.min(komutSecili, komutOgeler.length - 1) : 0;
  return (
    <BildirimSaglayici>
      <DurumBaglam.Provider value={{ durum, yenile }}>
        <div className="uygulama-kabugu">
          <KurSeridi baglanti={baglanti} />
          <GuncellemeCubugu />
          <div className={`duzen${menuAcik ? ' menu-acik' : ''}`}>
            <header className="ust-cubuk">
              <img className="marka-isaret" src={markaIsaret} alt="" />
              <span className="ust-sayfa">{etkinAd}</span>
              <span className={`nokta ${baglanti ? 'yesil' : 'kirmizi'}`} role="img" aria-label={baglanti ? 'Mağazaya bağlı' : 'Bağlantı kesildi'} />
              <button type="button" className="menu-dugmesi" aria-controls="ana-menu" aria-expanded={menuAcik} aria-label={menuAcik ? 'Menüyü kapat' : 'Menüyü aç'} onClick={() => setMenuAcik(a => !a)}><Simge ad={menuAcik ? 'kapat' : 'menu'} /></button>
            </header>
            <div className="menu-perdesi" aria-hidden="true" onClick={() => setMenuAcik(false)} />
            <nav className="yan" id="ana-menu" aria-label="Ana menü">
              <div className="marka">
                <img className="marka-isaret" src={markaIsaret} alt="" />
                <div>
                  <strong>{durum?.ayarlar.dukkanAdi ?? 'Kuyumcu'}</strong>
                </div>
              </div>
            <button type="button" className="yan-komut-dugmesi" aria-label="Hızlı geçiş ve komut paleti (Ctrl+K)" onClick={() => { setKomutArama(''); setKomutSecili(0); setKomutAcik(true); }}>
              <Simge ad="ara" />
              <span>Hızlı geçiş</span>
              <kbd>Ctrl K</kbd>
            </button>
            {muhasebeYetkisi && <div className="calisma-secimi" role="navigation" aria-label="Çalışma alanı">
              <a href="#/tezgah" className={!muhasebe ? 'secili' : ''} aria-current={!muhasebe ? 'true' : undefined} onClick={() => setMenuAcik(false)}>Mağaza</a>
              <a href="#/muhasebe" className={muhasebe ? 'secili' : ''} aria-current={muhasebe ? 'true' : undefined} onClick={() => setMenuAcik(false)}>Muhasebe</a>
            </div>}
            <div className="menu-listesi">
              {menu.map((s) => (
                <div className="menu-ogesi" key={s.id}>
                  <a href={`#/${s.id}`} className={s.id === etkinSayfa ? 'aktif' : ''} aria-current={s.id === etkinSayfa ? 'page' : undefined} onClick={() => setMenuAcik(false)}>
                    <span className="menu-simge-kutu"><Simge ad={s.simge} /></span>
                    <span className="menu-metin">
                      <span className="menu-ad">{s.ad}</span>
                      <small className="menu-aciklama">{s.aciklama}</small>
                    </span>
                  </a>
                </div>
              ))}
            </div>
            {gorunen.some(s => s.id === 'ayarlar') && <div className="menu-ogesi menu-ayarlar"><a href="#/ayarlar" className={etkinSayfa === 'ayarlar' ? 'aktif' : ''} aria-current={etkinSayfa === 'ayarlar' ? 'page' : undefined} onClick={() => setMenuAcik(false)}><span className="menu-simge-kutu"><Simge ad="ayarlar" /></span><span className="menu-metin"><span className="menu-ad">Ayarlar</span><small className="menu-aciklama">Dükkân, milyem ve cihazlar</small></span></a></div>}
            <div className="yan-alt">
              <div className="yan-kullanici-satiri">
                <span className="yan-kullanici-avatar" aria-hidden="true">
                  {(kullanici?.ad ?? durum?.ayarlar.dukkanAdi ?? 'K').slice(0, 1).toLocaleUpperCase('tr-TR')}
                </span>
                <div className="yan-kullanici-bilgi">
                  <div className="yan-durum-satiri">
                    <span className={`nokta ${baglanti ? 'yesil' : 'kirmizi'}`} />
                    {baglanti ? 'Mağazaya bağlı' : 'Bağlantı kesildi'}
                  </div>
                  <small>{kullanici ? `${kullanici.ad} · ${ROLLER[kullanici.rol]}` : 'Yerel çalışma alanı'}</small>
                </div>
              </div>
              {kullanici && <button disabled={satisTaslagi.isleniyor||!!satisTaslagi.taslak.bekleyenSatis} title={satisTaslagi.taslak.bekleyenSatis?'Önce Tezgâh ekranında satış sonucunu kontrol edin.':undefined} onClick={()=>void cikis()}>Oturumu kapat</button>}
            </div>
          </nav>
            <div className="icerik">
              <main className={`sayfa sayfa-${etkinSayfa}`}>
                <SayfaGorselBaglam.Provider value={etkinSayfa}>
                {urunSayfasi ? <Urunler gorunum={urunGorunumu} /> : <Aktif />}
                </SayfaGorselBaglam.Provider>
              </main>
            </div>
          <nav className="mobil-alt-bar" aria-label="Hızlı gezinme">
            <a href="#/tezgah" className={`alt-bar-oge${etkinSayfa === 'tezgah' ? ' aktif' : ''}`} aria-current={etkinSayfa === 'tezgah' ? 'page' : undefined} onClick={() => setMenuAcik(false)}>
              <Simge ad="tezgah" />
              <span>Tezgâh</span>
            </a>
            {gorunen.some(s => s.id === 'urunler') && (
              <a href="#/urunler" className={`alt-bar-oge${urunSayfasi ? ' aktif' : ''}`} aria-current={urunSayfasi ? 'page' : undefined} onClick={() => setMenuAcik(false)}>
                <Simge ad="urunler" />
                <span>Ürünler</span>
              </a>
            )}
            <a href="#/kurlar" className={`alt-bar-oge${etkinSayfa === 'kurlar' ? ' aktif' : ''}`} aria-current={etkinSayfa === 'kurlar' ? 'page' : undefined} onClick={() => setMenuAcik(false)}>
              <Simge ad="kurlar" />
              <span>Kurlar</span>
            </a>
            {muhasebeYetkisi && (
              <a
                href="#/muhasebe"
                className={`alt-bar-oge${muhasebe || menuAcik ? ' aktif' : ''}${menuAcik ? ' acik' : ''}`}
                aria-current={muhasebe ? 'page' : undefined}
                aria-expanded={menuAcik}
                onClick={(e) => {
                  if (window.innerWidth <= 960) {
                    if (muhasebe || menuAcik) {
                      e.preventDefault();
                      setMenuAcik(a => !a);
                    } else {
                      acilacakMenuRef.current = true;
                      setMenuAcik(true);
                    }
                  }
                }}
              >
                <Simge ad="genel" />
                <span>Muhasebe</span>
              </a>
            )}
            {gorunen.some(s => s.id === 'ayarlar') && (
              <a href="#/ayarlar" className={`alt-bar-oge${etkinSayfa === 'ayarlar' ? ' aktif' : ''}`} aria-current={etkinSayfa === 'ayarlar' ? 'page' : undefined} onClick={() => setMenuAcik(false)}>
                <Simge ad="ayarlar" />
                <span>Ayarlar</span>
              </a>
            )}
          </nav>
          {komutAcik && (
            <div className="komut-perdesi" role="dialog" aria-modal="true" aria-label="Hızlı geçiş ve komut paleti" onClick={() => setKomutAcik(false)}>
              <div className="komut-paleti" onClick={e => e.stopPropagation()} onKeyDown={e => {
                if (e.key === 'ArrowDown' && komutOgeler.length) { e.preventDefault(); setKomutSecili((aktifKomutIndeks + 1) % komutOgeler.length); }
                else if (e.key === 'ArrowUp' && komutOgeler.length) { e.preventDefault(); setKomutSecili((aktifKomutIndeks - 1 + komutOgeler.length) % komutOgeler.length); }
                else if (e.key === 'Enter' && komutOgeler[aktifKomutIndeks]) { e.preventDefault(); komutOgeler[aktifKomutIndeks].eylem(); }
                else if (e.key === 'Escape') { e.preventDefault(); setKomutAcik(false); }
              }}>
                <div className="komut-ust">
                  <Simge ad="ara" />
                  <input type="text" autoFocus placeholder="Sayfa veya işlem ara…" aria-label="Komut veya sayfa ara" value={komutArama} onChange={e => { setKomutArama(e.target.value); setKomutSecili(0); }} />
                </div>
                <div className="komut-liste" role="listbox" aria-label="Komut sonuçları">
                  {komutOgeler.length === 0 ? (
                    <div className="komut-bos">Eşleşen sayfa veya komut bulunamadı.</div>
                  ) : komutOgeler.map((o, i) => (
                    <button type="button" key={o.id} role="option" aria-selected={i === aktifKomutIndeks} className={`komut-oge${i === aktifKomutIndeks ? ' secili' : ''}`} onMouseEnter={() => setKomutSecili(i)} onClick={o.eylem}>
                      <Simge ad={o.simge} />
                      <span className="komut-oge-metin">
                        <strong>{o.ad}</strong>
                        <small>{o.aciklama}</small>
                      </span>
                    </button>
                  ))}
                </div>
                <div className="komut-alt">
                  <span>↑↓ Seç · Enter Aç</span>
                  <span>Esc Kapat</span>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>
      </DurumBaglam.Provider>
    </BildirimSaglayici>
  );
}
