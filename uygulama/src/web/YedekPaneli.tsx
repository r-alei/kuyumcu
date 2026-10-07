import { useState } from 'react';
import { api } from './api';
import { useBildirim, useVeri, zamanYaz } from './ortak';
import { NesneGorseli } from './SayfaGorseli';

interface Yedek {
  ad: string; tur: string; zaman: string; boyut: number; gecerli: boolean; hata: string | null;
  kontrol: { sha256: string; surum: number; ozet: { fis: number; cari: number; urun: number } } | null;
}
interface Kurtarma { kaynak: string; dizin: string; dosya: string; kontrol: NonNullable<Yedek['kontrol']>; aktifDefterDegisti: boolean }

export function YedekPaneli() {
  const bildir = useBildirim();
  const veri = useVeri(() => api<{ liste: Yedek[]; sonHata: string | null; otomatikSaklama: number; saatlikSaklama: number; disYedek: {hedef:string|null;sonBasari:string|null;sonHata:string|null;ayniSurucu:boolean|null} }>('/yedekler'), []);
  const [mesgul, setMesgul] = useState(false);
  const [kurtarma, setKurtarma] = useState<Kurtarma | null>(null);
  async function olustur() {
    setMesgul(true);
    try { await api('/yedekler', { govde: {} }); veri.yenile(); bildir('Yedek oluşturuldu; bütünlük ve bakiye kontrolü geçti.'); }
    catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  async function kurtar(ad: string) {
    setMesgul(true);
    try { setKurtarma(await api(`/yedekler/${encodeURIComponent(ad)}/kurtar`, { govde: {} })); bildir('Kurtarma kopyası oluşturuldu ve doğrulandı.'); }
    catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  return <section className="panel">
    <div className="bolum-baslik"><div><h2 className="gorselli-alt-baslik"><NesneGorseli ad="durum-yedek" />Yedek ve kurtarma</h2><p className="aciklama">Uygulama çalışırken saatte bir yedek alınır. Son 48 saatin noktaları ve son 30 günün günlük noktaları saklanır. Elle ve sürüm geçişi yedekleri korunur.</p></div>
      <button className="birincil" disabled={mesgul} onClick={olustur}>{mesgul ? 'İşleniyor…' : 'Şimdi yedek al'}</button></div>
    <p className="aciklama">Yedekler bu bilgisayardadır. İndirerek başka bir diskte de saklayın. Kurtarma, seçilen yedeği ayrı bir klasöre açar; mevcut defteri değiştirmez.</p>
    {veri.veri?.disYedek && <div role="status"><p>İkinci kopya: {veri.veri.disYedek.hedef??'Hedef ayarlanmamış'}{veri.veri.disYedek.sonBasari&&` · Son kontrol: ${zamanYaz(veri.veri.disYedek.sonBasari)}`}</p>{veri.veri.disYedek.ayniSurucu&&<p className="aciklama">İkinci kopya aynı sürücüde. Disk arızasına karşı ayrıca harici ortamda saklayın.</p>}{veri.veri.disYedek.sonHata&&<p className="kirmizi-yazi" role="alert">İkinci kopya başarısız: {veri.veri.disYedek.sonHata}. Yerel yedek korunur.</p>}</div>}
    {veri.hata && <p className="kirmizi-yazi">{veri.hata}</p>}
    {veri.veri?.sonHata && <p className="kirmizi-yazi">Son otomatik yedekleme başarısız: {veri.veri.sonHata}</p>}
    <div className="tablo-kaydir"><table className="tablo"><thead><tr><th>Yedek zamanı</th><th>Tür</th><th className="sag">Fiş / cari / ürün</th><th>Kontrol</th><th>İşlem</th></tr></thead><tbody>
      {(veri.veri?.liste ?? []).map(y => <tr key={y.ad}><td>{y.zaman ? zamanYaz(y.zaman) : '—'}<small>{(y.boyut / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 0 })} KB</small></td>
        <td>{{ otomatik: 'Otomatik', elle: 'Elle', gecis: 'Sürüm geçişi' }[y.tur] || y.tur}</td>
        <td className="sag">{y.kontrol ? `${y.kontrol.ozet.fis} / ${y.kontrol.ozet.cari} / ${y.kontrol.ozet.urun}` : '—'}</td>
        <td>{y.gecerli ? <span className="yesil-yazi">Doğrulandı · v{y.kontrol?.surum}</span> : <span className="kirmizi-yazi">{y.hata}</span>}</td>
        <td><div className="dugmeler"><a href={`/api/yedekler/${encodeURIComponent(y.ad)}/indir`}>İndir</a><button disabled={mesgul || !y.gecerli} onClick={() => kurtar(y.ad)}>Kurtarma kopyası</button></div></td></tr>)}
    </tbody></table></div>
    {veri.veri && !veri.veri.liste.length && <p className="aciklama">Henüz yedek yok.</p>}
    {kurtarma && <div role="status"><h3>Kurtarma kopyası hazır</h3><p>{kurtarma.kontrol.ozet.fis} fiş, {kurtarma.kontrol.ozet.cari} cari ve {kurtarma.kontrol.ozet.urun} ürün doğrulandı. Kaynak ile kopyanın SHA-256 değeri aynı.</p>
      <p>Klasör: <code>{kurtarma.dizin}</code></p>
      <details><summary>Bu kopyayı uygulamada açma</summary><p>Çalışan sunucuyu kapatın. Uygulama klasöründeki PowerShell terminalinde aşağıdaki komutlarla kurtarma kopyasını açın. Asıl deftere dönmek için sunucuyu kapatıp KUYUMCU_VERI değişkenini kaldırın.</p>
        <pre><code>{`$env:KUYUMCU_VERI = '${kurtarma.dizin.replace(/'/g, "''")}'\nnpm start`}</code></pre>
        <pre><code>Remove-Item Env:KUYUMCU_VERI{`\n`}npm start</code></pre>
      </details>
    </div>}
  </section>;
}
