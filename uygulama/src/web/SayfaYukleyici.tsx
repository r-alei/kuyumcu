import { Component, lazy, Suspense, useState, type ComponentType, type ReactNode } from 'react';

class SayfaHataSiniri extends Component<{ children: ReactNode; tekrar: () => void }, { hata: boolean }> {
  state = { hata: false };
  static getDerivedStateFromError() { return { hata: true }; }
  render() {
    if (!this.state.hata) return this.props.children;
    return <section className="panel" role="alert">
      <h2>Ekran açılamadı</h2>
      <p>Bağlantınızı kontrol edip tekrar deneyin. Sorun sürerse sayfayı yeniden yükleyin.</p>
      <div className="dugmeler"><button onClick={this.props.tekrar}>Ekranı tekrar aç</button><button onClick={() => window.location.reload()}>Sayfayı yeniden yükle</button></div>
    </section>;
  }
}

/** Başarılı modül yüklemesi paylaşılır; reddedilen React.lazy sonucu tekrar denemeyi kilitlemez.
 * Hata sınırı yalnız sayfayı kapsar: menü ve kullanıcıya bağlı taslak sağlayıcıları yaşamaya devam eder.
 */
export function ertelenenSayfa<P extends object>(yukle: () => Promise<{ default: ComponentType<P> }>) {
  let paylasilan = lazy(yukle);
  return function ErtelenenSayfa(props: P) {
    const [deneme, setDeneme] = useState(0);
    const [Sayfa, setSayfa] = useState(() => paylasilan);
    function tekrar() {
      paylasilan = lazy(yukle);
      setSayfa(() => paylasilan);
      setDeneme(d => d + 1);
    }
    return <SayfaHataSiniri key={deneme} tekrar={tekrar}>
      <Suspense fallback={<p className="sayfa-yukleniyor" role="status">Ekran açılıyor…</p>}><Sayfa {...props} /></Suspense>
    </SayfaHataSiniri>;
  };
}
