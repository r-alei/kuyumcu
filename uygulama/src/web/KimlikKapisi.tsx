import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Kullanici, OturumDurumu } from '../shared/kimlik';
import { api, tekrarDeposunuTemizle } from './api';
import { GuncellemeCubugu } from './GuncellemeCubugu';
import { Alan, Dugme, Girdi, Kume, Uyari } from './kit';
import marka from './assets/mizan-isaret.svg';
import { SayfaGorseli } from './SayfaGorseli';
import { Simge } from './Simge';

const KimlikBaglam = createContext<Kullanici | null>(null);
export const useKimlik = () => useContext(KimlikBaglam);

export function KimlikKapisi({ children }: { children: (k: Kullanici | null, cikis: () => Promise<void>) => ReactNode }) {
  const [d, setD] = useState<OturumDurumu | null>(null);
  const [hata, setHata] = useState('');
  const [baglantiHatasi, setBaglantiHatasi] = useState('');
  const sorguSirasi = useRef(0);
  const isleniyor = useRef(false);
  const [f, setF] = useState({ giris: '', parola: '' });
  const [sifreGorunur, setSifreGorunur] = useState(false);
  const [mesgul, setMesgul] = useState(false);

  async function yenile() {
    const sira = ++sorguSirasi.current;
    try {
      const sonuc = await api<OturumDurumu>('/oturum');
      if (sira === sorguSirasi.current) {
        setD(sonuc);
        setBaglantiHatasi('');
      }
      return sonuc;
    } catch (e) {
      if (sira === sorguSirasi.current) {
        const mesaj = e instanceof Error ? e.message : 'Bağlantı hatası';
        setBaglantiHatasi(
          mesaj === 'Failed to fetch'
            ? 'Mağaza sunucusuna bağlanılıyor, lütfen birkaç saniye bekleyip tekrar deneyin.'
            : mesaj,
        );
      }
    }
  }

  useEffect(() => {
    void yenile();
    const son = () => {
      sorguSirasi.current++;
      setD(x => (x ? { ...x, kullanici: null } : x));
      setF({ giris: '', parola: '' });
    };
    window.addEventListener('kuyumcu-oturum-bitti', son);
    const t = setInterval(() => {
      if (!isleniyor.current) void yenile();
    }, d ? 30_000 : 4_000);
    return () => {
      sorguSirasi.current++;
      window.removeEventListener('kuyumcu-oturum-bitti', son);
      clearInterval(t);
    };
  }, [Boolean(d)]);

  async function cikis() {
    await api('/oturum/cikis', { govde: {} });
    window.dispatchEvent(new Event('kuyumcu-acik-cikis'));
    tekrarDeposunuTemizle();
    setF({ giris: '', parola: '' });
    await yenile();
  }

  if (d && (!d.gerekli || d.kullanici)) {
    return <KimlikBaglam.Provider value={d.kullanici}>{children(d.kullanici, cikis)}</KimlikBaglam.Provider>;
  }

  return (
    <main className="giris-sayfasi">
      <GuncellemeCubugu />
      <div className="giris-duzeni">
        <aside className="giris-vitrin" aria-label="Kuyumcu Yönetim tanıtımı">
          <div className="giris-marka-satir">
            <span className="giris-marka-kutu">
              <img src={marka} alt="" width={28} height={28} />
            </span>
            <div>
              <strong>Kuyumcu Yönetim</strong>
              <span>Abonelikli Mağaza ve Ön Muhasebe Sistemi</span>
            </div>
          </div>
          <div className="giris-vitrin-govde">
            <div className="giris-gorsel-sahne">
              <SayfaGorseli sayfa="giris" className="giris-gorseli" boyut={168} />
            </div>
            <h2>Mağaza, tezgâh ve has altın muhasebesi tek ekranda</h2>
            <p>
              Canlı piyasa kurları, barkodlu hızlı satış, cari mutabakat ve gün sonu kasa kontrolü tanımlı mağaza hesabınızla anında hazır.
            </p>
          </div>
          <ul className="giris-vitrin-ozellikler">
            <li>
              <Simge ad="kurlar" />
              <span>Canlı altın ve döviz kurlarıyla anlık tezgâh satışı</span>
            </li>
            <li>
              <Simge ad="cariler" />
              <span>Müşteri, toptancı, has altın ve döviz cari defteri</span>
            </li>
            <li>
              <Simge ad="kilit" />
              <span>Aboneliğe özel izole mağaza verisi ve yetki koruması</span>
            </li>
          </ul>
        </aside>
        <section className="giris-paneli" aria-labelledby="giris-baslik">
          <div className="giris-panel-ust">
            <div className="giris-mobil-marka">
              <span className="giris-marka-kutu">
                <img src={marka} alt="" width={24} height={24} />
              </span>
              <strong>Kuyumcu Yönetim</strong>
            </div>
            <span className="giris-rozet">
              <Simge ad="kilit" />
              Yetkili Abone Girişi
            </span>
            <h1 id="giris-baslik">Kullanıcı girişi</h1>
            <p className="giris-aciklama">
              Size tanımlanan kullanıcı adı ve şifrenizle mağaza hesabınıza oturum açın.
            </p>
          </div>
          {!d ? (
            <div className="giris-baglanti-kutusu">
              {baglantiHatasi ? <Uyari>{baglantiHatasi}</Uyari> : <p className="aciklama">Mağaza sunucusuna bağlanılıyor…</p>}
              <Dugme tur="ikincil" className="tam" onClick={() => void yenile()}>
                Tekrar dene
              </Dugme>
            </div>
          ) : (
            <form
              className="giris-formu"
              onSubmit={async e => {
                e.preventDefault();
                if (isleniyor.current) return;
                isleniyor.current = true;
                setMesgul(true);
                setHata('');
                try {
                  await api('/oturum/giris', { govde: { giris: f.giris, parola: f.parola } });
                  setF({ giris: '', parola: '' });
                  const oturum = await yenile();
                  if (oturum?.gerekli && !oturum.kullanici) {
                    throw new Error('Giriş yanıtı alındı ancak oturum korunamadı. Tarayıcının bu adres için çerez iznini kontrol edin.');
                  }
                } catch (err) {
                  setHata(err instanceof Error ? err.message : 'Giriş yapılamadı.');
                } finally {
                  isleniyor.current = false;
                  setMesgul(false);
                }
              }}
            >
              <Kume pasif={mesgul}>
                <Alan etiket="Kullanıcı adı">
                  <Girdi
                    required
                    autoFocus
                    autoComplete="username"
                    minLength={3}
                    maxLength={40}
                    pattern="[a-zA-Z0-9._-]+"
                    placeholder="kullanici.adi"
                    value={f.giris}
                    onChange={e => setF({ ...f, giris: e.target.value })}
                  />
                </Alan>
                <Alan etiket="Şifre">
                  <div className="giris-sifre-kabi">
                    <Girdi
                      required
                      type={sifreGorunur ? 'text' : 'password'}
                      autoComplete="current-password"
                      minLength={1}
                      maxLength={128}
                      placeholder="••••••••••••"
                      value={f.parola}
                      onChange={e => setF({ ...f, parola: e.target.value })}
                    />
                    <button
                      type="button"
                      className="giris-sifre-dugmesi"
                      aria-label={sifreGorunur ? 'Şifreyi gizle' : 'Şifreyi göster'}
                      title={sifreGorunur ? 'Şifreyi gizle' : 'Şifreyi göster'}
                      onClick={() => setSifreGorunur(g => !g)}
                    >
                      <Simge ad="gor" />
                    </button>
                  </div>
                </Alan>
                {(hata || baglantiHatasi) && <Uyari>{hata || baglantiHatasi}</Uyari>}
                <Dugme type="submit" tur="birincil" className="tam giris-gonder-dugmesi" yukleniyor={mesgul}>
                  {mesgul ? 'Giriş yapılıyor…' : 'Giriş yap'}
                </Dugme>
              </Kume>
            </form>
          )}
          <footer className="giris-alt-bilgi">
            <Simge ad="bilgi" />
            <span>
              Yalnızca sistem yöneticisi tarafından oluşturulmuş tanımlı abonelik hesapları giriş yapabilir.
            </span>
          </footer>
        </section>
      </div>
    </main>
  );
}
