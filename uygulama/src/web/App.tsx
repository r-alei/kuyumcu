import { useCallback, useEffect, useState } from 'react';
import { api, type Durum } from './api';
import { BildirimSaglayici, DurumBaglam } from './ortak';
import { Ayarlar } from './sayfalar/Ayarlar';
import { Cariler } from './sayfalar/Cariler';
import { Fisler } from './sayfalar/Fisler';
import { Kasa } from './sayfalar/Kasa';
import { Kurlar } from './sayfalar/Kurlar';
import { Raporlar } from './sayfalar/Raporlar';
import { Tezgah } from './sayfalar/Tezgah';
import { Urunler } from './sayfalar/Urunler';
import { MalAlisi } from './sayfalar/MalAlisi';
import { Sayim } from './sayfalar/Sayim';
import { Simge } from './Simge';
import markaIsaret from './assets/mizan-isaret.svg';
import { KurSeridi } from './KurSeridi';
import { KimlikKapisi } from './KimlikKapisi';
import { ROLLER, type Kullanici } from '../shared/kimlik';

const SAYFALAR = [
  { id: 'tezgah', ad: 'Tezgâh', simge: '◈', bilesen: Tezgah },
  { id: 'kurlar', ad: 'Kurlar', simge: '◉', bilesen: Kurlar },
  { id: 'urunler', ad: 'Ürünler ve etiket', simge: '◇', bilesen: Urunler },
  { id: 'sayim', ad: 'Stok sayımı', simge: '☐', bilesen: Sayim },
  { id: 'malalisi', ad: 'Mal alışı', simge: '◇', bilesen: MalAlisi },
  { id: 'cariler', ad: 'Cariler (defter)', simge: '◎', bilesen: Cariler },
  { id: 'kasa', ad: 'Kasa ve gün sonu', simge: '▤', bilesen: Kasa },
  { id: 'raporlar', ad: 'Raporlar', simge: '▦', bilesen: Raporlar },
  { id: 'fisler', ad: 'Fişler', simge: '≡', bilesen: Fisler },
  { id: 'ayarlar', ad: 'Ayarlar', simge: '⚙', bilesen: Ayarlar },
] as const;

type SayfaId = (typeof SAYFALAR)[number]['id'];

function hashSayfa(): SayfaId {
  const h = location.hash.replace('#/', '').split('/')[0];
  return (SAYFALAR.find((s) => s.id === h)?.id ?? 'tezgah') as SayfaId;
}

export function App() { return <KimlikKapisi>{(k,cikis)=><MagazaArayuzu key={k?.id??"yerel"} kullanici={k} cikis={cikis}/>}</KimlikKapisi>; }

function MagazaArayuzu({kullanici,cikis}:{kullanici:Kullanici|null;cikis:()=>Promise<void>}) {
  const [sayfa, setSayfa] = useState<SayfaId>(hashSayfa());
  const [durum, setDurum] = useState<Durum | null>(null);
  const [baglanti, setBaglanti] = useState(true);
  const [, setTik] = useState(0);

  const yenile = useCallback(async () => {
    try {
      setDurum(await api<Durum>('/durum'));
      setBaglanti(true);
    } catch {
      setBaglanti(false);
    }
  }, []);

  useEffect(() => {
    void yenile();
    const t = setInterval(() => void yenile(), 10_000);
    const tik = setInterval(() => setTik((x) => x + 1), 15_000);
    const hash = () => setSayfa(hashSayfa());
    window.addEventListener('hashchange', hash);
    return () => {
      clearInterval(t);
      clearInterval(tik);
      window.removeEventListener('hashchange', hash);
    };
  }, [yenile]);

  const gorunen = SAYFALAR.filter(s=>!kullanici || kullanici.rol==='yonetici' || (kullanici.rol==='muhasebe' ? s.id!=='ayarlar' : ['tezgah','kurlar'].includes(s.id)));
  const etkinSayfa=gorunen.some(s=>s.id===sayfa)?sayfa:'tezgah';
  const Aktif = gorunen.find(s => s.id === etkinSayfa)!.bilesen;

  return (
    <BildirimSaglayici>
      <DurumBaglam.Provider value={{ durum, yenile }}>
        <div className="duzen">
          <nav className="yan" aria-label="Ana menü">
            <div className="marka">
              <img className="marka-isaret" src={markaIsaret} alt="" />
              <div>
                <strong>{durum?.ayarlar.dukkanAdi ?? 'Kuyumcu'}</strong>
                <small>KUYUMCU YÖNETİMİ</small>
              </div>
            </div>
            <div className="menu-baslik">MAĞAZA</div>
            {gorunen.map((s) => (
              <div className="menu-ogesi" key={s.id}>
              {s.id === 'kasa' && <div className="menu-baslik">HESAPLAR & KAYITLAR</div>}
              <a href={`#/${s.id}`} className={s.id === etkinSayfa ? 'aktif' : ''} aria-current={s.id === etkinSayfa ? 'page' : undefined}>
                <Simge ad={s.id} />
                {s.ad}
              </a>
              </div>
            ))}
            <div className="yan-alt"><span className={`nokta ${baglanti ? 'yesil' : 'kirmizi'}`} />{baglanti ? 'Mağazaya bağlı' : 'Bağlantı kesildi'}<small>{kullanici ? `${kullanici.ad} · ${ROLLER[kullanici.rol]}` : 'Yerel çalışma alanı'}</small>{kullanici && <button onClick={()=>void cikis()}>Oturumu kapat</button>}</div>
          </nav>
          <div className="icerik">
            <KurSeridi baglanti={baglanti} />
            <main className={`sayfa sayfa-${etkinSayfa}`}>
              <Aktif />
            </main>
          </div>
        </div>
      </DurumBaglam.Provider>
    </BildirimSaglayici>
  );
}
