import { useState } from 'react';
import type { KaynakSatiri } from '../shared/kurCsv';
import { D } from '../shared/sayi';
import { Baslik, saatYaz, useDurum } from './ortak';

const GRUPLAR = ['Ürünler', 'Sarrafiye', 'Piyasa', 'Reşat', 'Bilezik'] as const;
export function piyasaFiyati(s: KaynakSatiri, yon: 'alis' | 'satis') {
  const v = s[yon];
  if (v === null) return '—';
  return Number(D(v).toFixed(s.hane ?? 2)).toLocaleString('tr-TR', { minimumFractionDigits: s.hane ?? 2, maximumFractionDigits: s.hane ?? 2 });
}
function zamanDurumu(s: KaynakSatiri, simdi: string, max: number) {
  const yas = (Date.parse(simdi) - Date.parse(s.zaman ?? '')) / 60_000;
  return !Number.isFinite(yas) ? 'Fiyat zamanı yok' : yas < -1 ? 'Zaman hatası' : yas > max ? 'Eski fiyat' : 'Güncel';
}
export function BingolSeridi({ baglanti }: { baglanti: boolean }) {
  const { durum } = useDurum();
  if (!durum) return null;
  const satirlar: KaynakSatiri[] = (['GRAMALTIN', 'USD', 'EUR'] as const).map(kod => durum.kaynak.satirlar.find(s => s.kod === kod) ?? {
    id: kod, ad: kod === 'GRAMALTIN' ? 'Gram Altın' : kod === 'USD' ? 'Dolar' : 'Euro', kod,
    alis: null, satis: null, zaman: null,
  });
  return <div className="kur-seridi piyasa-seridi bingol-seridi" aria-label="Bingöl canlı fiyatları">
    <div className="piyasa-meta">
      <span><i className={`nokta ${baglanti && durum.kaynak.baglanti === 'bagli' && !durum.kaynak.hata ? 'yesil' : 'kirmizi'}`} />Bingöl Sarrafiye · {durum.kaynak.hata ? 'Kaynak hatası' : durum.kaynak.baglanti === 'bagli' ? 'Canlı' : 'Bağlanıyor'}</span>
      <a href="#/kurlar">Tüm fiyatlar →</a>
    </div>
    <div className="piyasa-fiyatlar">
      {durum.kaynak.satirlar.length === 0 && <span className="bingol-serit-bekliyor">Canlı fiyatlar bekleniyor…</span>}
      {satirlar.map(s => {
        const saglik = zamanDurumu(s, durum.sunucuZamani, s.grup === 'Piyasa' && s.id !== 'taban' ? Math.min(10, durum.ayarlar.kurMaxDakika) : durum.ayarlar.kurMaxDakika);
        return <a className={`serit-kur ${saglik !== 'Güncel' ? 'eski' : ''}`} key={s.id ?? s.ad} href="#/kurlar" title={`${s.ad} · Alış ${piyasaFiyati(s, 'alis')} · ${saglik}`}>
          <span className="kur-ad">{s.kod === 'GRAMALTIN' ? 'Gram Altın' : s.ad}</span>
          <span className="bingol-serit-cift"><span><small>Alış</small><strong>{piyasaFiyati(s, 'alis')} ₺</strong></span><span><small>Satış</small><strong>{piyasaFiyati(s, 'satis')} ₺</strong></span></span>
          <span className="kur-kaynak">{saglik === 'Güncel' ? saatYaz(s.zaman!) : saglik}</span>
        </a>;
      })}
    </div>
  </div>;
}

export function BingolPiyasasi() {
  const { durum } = useDurum();
  const [grup, setGrup] = useState('Tümü');
  const [arama, setArama] = useState('');
  if (!durum) return null;
  const satirlar = durum.kaynak.satirlar.filter(s => (grup === 'Tümü' || s.grup === grup) && s.ad.toLocaleLowerCase('tr-TR').includes(arama.toLocaleLowerCase('tr-TR')));
  return <div className="kurlar-sayfasi bingol-piyasasi">
    <Baslik baslik="Canlı piyasa" sag={<a href="https://bingol.sarrafiye.net/" target="_blank" rel="noreferrer">Bingöl Sarrafiye ↗</a>} />
    <div className="kur-tablo-araclari"><div className="kur-filtreler" aria-label="Kur türü">{['Tümü', ...GRUPLAR].map(g => <button key={g} aria-pressed={grup === g} onClick={() => setGrup(g)}>{g}</button>)}</div><input aria-label="Kur ara" placeholder="Kalem ara…" value={arama} onChange={e => setArama(e.target.value)} /></div>
    {durum.kaynak.hata && <p role="alert" className="kirmizi-yazi">{durum.kaynak.hata}</p>}
    {!durum.kaynak.satirlar.length && <p role="status">Canlı fiyatlar bekleniyor. Önceki kaynak fiyatları burada gösterilmez.</p>}
    <div className="bingol-piyasa-grid">{GRUPLAR.map(g => {
      const liste = satirlar.filter(s => s.grup === g);
      return liste.length > 0 && <section className="bingol-piyasa-grubu" key={g}><h2>{g}</h2><table><thead><tr><th>Kalem</th><th>Alış</th><th>Satış</th><th>Kaynak saati</th></tr></thead><tbody>{liste.map(s => {
        const saglik = zamanDurumu(s, durum.sunucuZamani, g === 'Piyasa' && s.id !== 'taban' ? Math.min(10, durum.ayarlar.kurMaxDakika) : durum.ayarlar.kurMaxDakika);
        return <tr key={s.id ?? s.ad}><th scope="row">{s.ad}<small>{s.para === 'USD' ? 'USD / ons' : 'TL'}</small></th><td>{piyasaFiyati(s, 'alis')}</td><td className="bingol-satis">{piyasaFiyati(s, 'satis')}</td><td><span className={saglik !== 'Güncel' ? 'kirmizi-yazi' : ''}>{saglik === 'Güncel' ? saatYaz(s.zaman!) : saglik}</span></td></tr>;
      })}</tbody></table></section>;
    })}</div>
    {satirlar.length === 0 && durum.kaynak.satirlar.length > 0 && <p role="status">Eşleşen kalem bulunamadı.</p>}
    {durum.kaynak.duyuru && <aside className="bingol-duyuru"><strong>Dernek duyurusu</strong><p>{durum.kaynak.duyuru}</p></aside>}
  </div>;
}
