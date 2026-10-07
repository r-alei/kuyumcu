import { Component, type ReactNode } from 'react';

/** Bileşen hatasında arayüzün tamamının boş kalmasını önler. */
export class HataSiniri extends Component<{ children: ReactNode }, { hata: boolean }> {
  state = { hata: false };
  static getDerivedStateFromError() { return { hata: true }; }
  render() {
    if (!this.state.hata) return this.props.children;
    return <main className="giris-sayfasi"><section className="giris-paneli" role="alert">
      <h1>Ekran yüklenemedi</h1>
      <p>Sayfayı yeniden yükleyin. Sorun sürerse açmaya çalıştığınız ekranı bildirin.</p>
      <button className="birincil tam" onClick={() => window.location.reload()}>Sayfayı yeniden yükle</button>
    </section></main>;
  }
}
