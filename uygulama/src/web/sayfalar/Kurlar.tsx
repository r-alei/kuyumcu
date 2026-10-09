import { useEffect, useState } from 'react';
import { BIRIMLER, type Kur, type KurKod } from '../../shared/tipler';
import { kurSureSiniri, kurYaz, TCMB_KAYNAK } from '../../shared/kur';
import { D } from '../../shared/sayi';
import { api } from '../api';
import { useKimlik } from '../KimlikKapisi';
import { Baslik, dakikaOnce, useBildirim, useDurum, zamanYaz } from '../ortak';

const SIRA: KurKod[] = ['HAS', 'GRAMALTIN', 'CEYREK', 'YARIM', 'TAM', 'ATA', 'USD', 'EUR'];
type Taslak = Partial<Record<KurKod, { alis: string; satis: string }>>;
type Siralama = { alan: 'ad' | 'alis' | 'satis'; ters: boolean };
const tarihYaz = (z: string) => new Date(z).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });

function Grafik({ kayitlar, kod }: { kayitlar: Kur[]; kod: KurKod }) {
  if (kayitlar.length < 2) return <span className="kur-veri-bekliyor">Veri birikiyor</span>;
  const fiyatlar = kayitlar.map(k => Number(k.satis));
  const min = Math.min(...fiyatlar), max = Math.max(...fiyatlar);
  const noktalar = fiyatlar.map((v, i) => `${4 + i / (fiyatlar.length - 1) * 84},${max === min ? 18 : 30 - (v - min) / (max - min) * 24}`).join(' ');
  const yukselis = fiyatlar.at(-1)! >= fiyatlar[0];
  return <svg className={`kur-grafik ${yukselis ? 'artis' : 'azalis'}`} viewBox="0 0 92 36" role="img" aria-label={`${BIRIMLER[kod].ad}: kayıtlı ${kayitlar.length} satış kuru`}>
    <polygon points={`4,34 ${noktalar} 88,34`} fill="currentColor" opacity=".08" />
    <polyline points={noktalar} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>;
}

export function Kurlar() {
  const kullanici = useKimlik(), yazabilir = !kullanici || kullanici.rol === 'yonetici';
  const { durum, yenile } = useDurum();
  const bildir = useBildirim();
  const [filtre, setFiltre] = useState<'hepsi' | 'altin' | 'doviz'>('hepsi');
  const [siralama, setSiralama] = useState<Siralama | null>(null);
  const [duzenle, setDuzenle] = useState(false);
  const [taslak, setTaslak] = useState<Taslak>({});
  const [degisen, setDegisen] = useState<KurKod[]>([]);
  const [mesgul, setMesgul] = useState(false);
  const [gecmis, setGecmis] = useState<Partial<Record<KurKod, Kur[]>>>({});
  const [gecmisHata, setGecmisHata] = useState(false);
  const anahtar = JSON.stringify(SIRA.map(k => durum?.kurlar[k] ?? null));

  useEffect(() => {
    let etkin = true;
    void Promise.allSettled(SIRA.map(k => api<Kur[]>(`/kurlar/gecmis/${k}`))).then(sonuclar => {
      if (!etkin) return;
      setGecmis(Object.fromEntries(sonuclar.map((r, i) => [SIRA[i], r.status === 'fulfilled' ? r.value : []])));
      setGecmisHata(sonuclar.some(r => r.status === 'rejected'));
    });
    return () => { etkin = false; };
  }, [anahtar]);

  if (!durum) return null;
  const tcmb = durum.ayarlar.kurKaynagi.doviz === 'tcmb';
  const canliDoviz = durum.ayarlar.kurKaynagi.doviz === 'truncgil';
  const dovizOtomatik = tcmb || canliDoviz;
  const altinOtomatik = durum.ayarlar.kurKaynagi.tur !== 'elle';
  const kodlar = SIRA.filter(k => filtre === 'hepsi' || (filtre === 'doviz' ? k === 'USD' || k === 'EUR' : k !== 'USD' && k !== 'EUR'));
  if (siralama) kodlar.sort((a, b) => {
    const sonuc = siralama.alan === 'ad' ? BIRIMLER[a].ad.localeCompare(BIRIMLER[b].ad, 'tr') : Number(durum.kurlar[a]?.[siralama.alan] ?? 0) - Number(durum.kurlar[b]?.[siralama.alan] ?? 0);
    return siralama.ters ? -sonuc : sonuc;
  });

  function duzenlemeyiAc() {
    setTaslak(Object.fromEntries(SIRA.map(k => [k, { alis: durum!.kurlar[k] ? kurYaz(k, durum!.kurlar[k]!.alis) : '', satis: durum!.kurlar[k] ? kurYaz(k, durum!.kurlar[k]!.satis) : '' }])));
    setDegisen([]); setDuzenle(true);
  }
  async function kaydet() {
    setMesgul(true);
    try {
      await api('/kurlar', { method: 'PUT', govde: { kurlar: degisen.map(kod => ({ kod, ...taslak[kod] })) } });
      setDuzenle(false); setDegisen([]); await yenile(); bildir('Değiştirdiğiniz kurlar kaydedildi.');
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  async function cek() {
    setMesgul(true);
    try {
      const r = await api<any>('/kurlar/cek', { govde: {} });
      await yenile();
      const hatalar = [altinOtomatik ? r.kaynak?.hata : null, dovizOtomatik ? r.dovizKaynak?.hata : null].filter(Boolean);
      bildir(hatalar.length ? hatalar.join(' · ') : 'Kaynaklar kontrol edildi. Son fiyatlar tabloda.', hatalar.length ? 'hata' : 'basari');
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  const alan = (kod: KurKod, yon: 'alis' | 'satis') => <input inputMode="decimal" disabled={mesgul} aria-label={`${BIRIMLER[kod].ad} ${yon === 'alis' ? 'alış' : 'satış'} fiyatı`} value={taslak[kod]?.[yon] ?? ''} placeholder="—" onChange={e => {
    setTaslak(t => ({ ...t, [kod]: { alis: '', satis: '', ...t[kod], [yon]: e.target.value } }));
    setDegisen(t => t.includes(kod) ? t : [...t, kod]);
  }} />;
  const sirala = (alan: Siralama['alan']) => setSiralama(s => ({ alan, ters: s?.alan === alan ? !s.ters : false }));

  return <div className="kurlar-sayfasi">
    <Baslik baslik="Altın ve döviz kurları" sag={<div className="dugmeler">
      {yazabilir && (dovizOtomatik || altinOtomatik) && <button onClick={cek} disabled={mesgul || duzenle}>{mesgul ? 'Kontrol ediliyor…' : 'Kurları yenile'}</button>}
      {yazabilir && !duzenle && <button onClick={duzenlemeyiAc}>Kurları düzenle</button>}
    </div>} />
    <details className="kur-kaynak-ozeti"><summary>Kaynak bilgisi</summary>
      <p><strong>Döviz</strong> {dovizOtomatik ? <>{canliDoviz ? 'Trunçgil · Serbest piyasa' : 'TCMB günlük gösterge'} · Son kontrol: {zamanYaz(durum.dovizKaynak?.sonBasari)}</> : 'Elle giriş / seçili CSV kaynağı'}</p>
      <p><strong>Altın</strong> {durum.ayarlar.kurKaynagi.tur === 'bingolder' ? 'Bingöl Derneği · eski Google tablo kaynağı' : durum.ayarlar.kurKaynagi.tur === 'sarrafiye' ? 'Bingöl Sarrafiye · canlı socket' : altinOtomatik ? 'CSV kaynağı' : 'Elle giriş'} {altinOtomatik && <>· Son başarılı okuma: {zamanYaz(durum.kaynak.sonBasari)} · Son deneme: {zamanYaz(durum.kaynak.sonDeneme)}</>}</p>
      {tcmb && <small>TCMB iş günlerinde günlük bülten yayımlar. Tatillerde son bülten tarihi korunur; 7 günden eski bülten işlemde kabul edilmez. Altın ve elle girilen kurlarda sınır {durum.ayarlar.kurMaxDakika} dakikadır.</small>}
      {canliDoviz && <small>Kaynak 30 saniyede bir kontrol edilir. Kaynak zamanı tablodadır; tekrar okumak bu zamanı yenilemez. İşlemde kabul edilen veri yaşı en fazla {Math.min(10, durum.ayarlar.kurMaxDakika)} dakikadır.</small>}
    </details>
    {dovizOtomatik && durum.dovizKaynak?.hata && <p role="alert" className="kirmizi-yazi">{durum.dovizKaynak.hata} Son kayıtlı değerler gösteriliyor.</p>}
    {altinOtomatik && durum.kaynak.hata && <p role="alert" className="kirmizi-yazi">{durum.kaynak.hata} Son kayıtlı değerler ve tarihleri gösteriliyor.</p>}
    <div className="kur-filtreler" aria-label="Kur türü">{(['hepsi', 'altin', 'doviz'] as const).map(f => <button key={f} aria-pressed={filtre === f} onClick={() => setFiltre(f)}>{f === 'hepsi' ? 'Tümü' : f === 'altin' ? 'Altın' : 'Döviz'}</button>)}</div>
    {duzenle && <div className="kur-duzenleme-notu">Yalnız değiştirdiğiniz satırlar kaydedilir. {dovizOtomatik && <>USD/EUR {canliDoviz ? 'Trunçgil' : 'TCMB'} kaynağından gelir; elle giriş için <a href="#/ayarlar">döviz kaynağını</a> değiştirin.</>}</div>}
    <div className="kur-tablo-kapsayici"><table className="kur-piyasa-tablosu">
      <colgroup><col /><col className="kur-grafik-sutunu" /><col className="kur-fark-sutunu" /><col className="kur-fark-sutunu" /><col className="kur-fiyat-sutunu" /><col className="kur-fiyat-sutunu" /><col className="kur-kaynak-sutunu" /></colgroup>
      <thead><tr>
        <th aria-sort={siralama?.alan === 'ad' ? siralama.ters ? 'descending' : 'ascending' : 'none'}><button onClick={() => sirala('ad')}>Kalem ↕</button></th>
        <th>Grafik</th><th className="kur-sayisal">Değişim (%)</th><th className="kur-sayisal">Fark (₺)</th>
        {(['alis', 'satis'] as const).map(yon => <th key={yon} className="kur-sayisal" aria-sort={siralama?.alan === yon ? siralama.ters ? 'descending' : 'ascending' : 'none'}><button onClick={() => sirala(yon)}>{yon === 'alis' ? 'Alış (₺)' : 'Satış (₺)'} ↕</button></th>)}
        <th>Kaynak tarihi</th>
      </tr></thead>
      <tbody>{kodlar.map(kod => {
        const kur = durum.kurlar[kod], doviz = kod === 'USD' || kod === 'EUR';
        const satirlar = (gecmis[kod] ?? []).filter(k => kur && k.kaynak === kur.kaynak && k.zaman < kur.zaman).reverse();
        const kayitlar = [...new Map(satirlar.map(k => [k.zaman, k])).values(), ...(kur ? [kur] : [])];
        const onceki = kayitlar.at(-2);
        const fark = kur && onceki ? D(kur.satis).minus(onceki.satis) : null;
        const yuzde = fark && onceki && D(onceki.satis).gt(0) ? fark.div(onceki.satis).times(100) : null;
        const yon = fark?.gt(0) ? 'artis' : fark?.lt(0) ? 'azalis' : '';
        const eski = kur && (dakikaOnce(kur.zaman, Date.parse(durum.sunucuZamani)) ?? Infinity) > kurSureSiniri(kur, durum.ayarlar.kurMaxDakika);
        return <tr key={kod}>
          <td><div className="kur-kalem"><span className={`kur-isaret ${doviz ? 'doviz' : 'altin'}`} aria-hidden="true">{kod === 'USD' ? '$' : kod === 'EUR' ? '€' : 'Au'}</span><div><strong>{kod === 'USD' ? 'Dolar' : BIRIMLER[kod].ad}</strong><small>{doviz ? `${kod} / TRY · 1 ${kod}` : kod === 'HAS' ? '1 gram saf altın' : '1 adet'}</small></div></div></td>
          <td><Grafik kayitlar={kayitlar} kod={kod} /></td>
          <td className={`kur-sayisal ${yon}`}>{yuzde ? `${fark!.gt(0) ? '↑ +' : fark!.lt(0) ? '↓ ' : ''}${kurYaz('HAS', yuzde.toFixed(2))}%` : '—'}</td>
          <td className={`kur-sayisal ${yon}`}>{fark ? `${fark.gt(0) ? '+' : ''}${kurYaz(kod, fark.toString())}` : '—'}</td>
          <td className="kur-sayisal kur-fiyat">{duzenle && !(doviz && dovizOtomatik) ? alan(kod, 'alis') : kurYaz(kod, kur?.alis)}</td>
          <td className="kur-sayisal kur-fiyat">{duzenle && !(doviz && dovizOtomatik) ? alan(kod, 'satis') : kurYaz(kod, kur?.satis)}</td>
          <td className={`kur-kaynak-hucre ${eski ? 'kirmizi-yazi' : ''}`}>{kur ? <>{kur.kaynak === TCMB_KAYNAK ? tarihYaz(kur.zaman) : zamanYaz(kur.zaman)}<small>{kur.kaynak}{eski ? ' · Eski kur' : ''}</small></> : <small>Henüz girilmedi</small>}</td>
        </tr>;
      })}</tbody>
    </table></div>
    <p className="kur-tablo-aciklama">Grafik ve değişim, aynı kaynağın önceki kayıtlı satış kuruna göredir; veri biriktikçe oluşur. {gecmisHata && 'Bazı kur geçmişleri okunamadı; bu satırlarda değişim gösterilemedi.'}</p>
    {duzenle && <div className="dugmeler sag"><span className="ipucu">{degisen.length} satır değiştirildi</span><button disabled={mesgul} onClick={() => { setDuzenle(false); setDegisen([]); }}>Vazgeç</button><button className="birincil" disabled={mesgul || !degisen.length} onClick={kaydet}>Değişiklikleri kaydet</button></div>}
    {altinOtomatik && durum.kaynak.satirlar.length > 0 && <details className="kur-kaynak-detay"><summary>Altın kaynağındaki ham satırları göster</summary><table className="tablo"><thead><tr><th>Kaynak satırı</th><th>Alış (₺)</th><th>Satış (₺)</th><th>Eşleşen kalem</th></tr></thead><tbody>{durum.kaynak.satirlar.map((s, i) => <tr key={i}><td>{s.ad}</td><td>{s.alis ?? '—'}</td><td>{s.satis ?? '—'}</td><td>{s.kod ? BIRIMLER[s.kod as KurKod].ad : 'Bilgi amaçlı'}</td></tr>)}</tbody></table></details>}
  </div>;
}
