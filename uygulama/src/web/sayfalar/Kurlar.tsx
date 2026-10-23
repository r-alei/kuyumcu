import { BingolPiyasasi } from '../BingolPiyasasi';
import { useEffect, useState } from 'react';
import { BIRIMLER, type Kur, type KurKod } from '../../shared/tipler';
import { elleKaynakMi, kapanisEtiketi, kurSureSiniri, kurYaz, TCMB_KAYNAK, TRUNCGIL_KAYNAK } from '../../shared/kur';
import { SARRAFIYE_KAPANIS_KAYNAK, sarrafiyeKaynagiMi } from '../../shared/sarrafiye';
import { BINGOLDER_KAYNAK } from '../../shared/bingolder';
import { D } from '../../shared/sayi';
import { api } from '../api';
import { useKimlik } from '../KimlikKapisi';
import { Baslik, useBildirim, useDurum, zamanYaz } from '../ortak';
import { Dugme, DugmeGrubu, Girdi, Sekmeler, TabloKabi, Uyari } from '../kit';

const SIRA: KurKod[] = ['HAS', 'GRAMALTIN', 'CEYREK', 'YARIM', 'TAM', 'ATA', 'USD', 'EUR'];
type Taslak = Partial<Record<KurKod, { alis: string; satis: string }>>;
type Siralama = { alan: 'ad' | 'alis' | 'satis'; ters: boolean };
type Filtre = 'hepsi' | 'altin' | 'doviz';
const FILTRELER = [{ deger: 'hepsi', ad: 'Tümü' }, { deger: 'altin', ad: 'Altın' }, { deger: 'doviz', ad: 'Döviz' }] as const;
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
  const { durum } = useDurum();
  const kullanici = useKimlik(), yazabilir = !kullanici || kullanici.rol === 'yonetici';
  const [elle, setElle] = useState(false);
  if (durum?.ayarlar.kurKaynagi.tur !== 'sarrafiye') return <KayitliKurlar />;
  // Canlı kaynakta da elle düzeltme: işlemde kullanılan kur tablosu düzenleme modunda açılır.
  if (elle && yazabilir) return <KayitliKurlar acikDuzenle canliyaDon={() => setElle(false)} />;
  return <BingolPiyasasi duzenle={yazabilir ? () => setElle(true) : undefined} />;
}

function KayitliKurlar({ acikDuzenle = false, canliyaDon }: { acikDuzenle?: boolean; canliyaDon?: () => void }) {
  const kullanici = useKimlik(), yazabilir = !kullanici || kullanici.rol === 'yonetici';
  const { durum, yenile } = useDurum();
  const bildir = useBildirim();
  const [filtre, setFiltre] = useState<Filtre>('hepsi');
  const [siralama, setSiralama] = useState<Siralama | null>(null);
  const [duzenle, setDuzenle] = useState(false);
  const [acildi, setAcildi] = useState(false);
  const [taslak, setTaslak] = useState<Taslak>({});
  const [degisen, setDegisen] = useState<KurKod[]>([]);
  const [mesgul, setMesgul] = useState(false);
  const [gecmis, setGecmis] = useState<Partial<Record<KurKod, Kur[]>>>({});
  const [gecmisHata, setGecmisHata] = useState(false);
  // Aynı fiyatın zamanının yenilenmesi sekiz geçmiş isteğini yeniden başlatmaz.
  const anahtar = JSON.stringify(SIRA.map(k => { const kur = durum?.kurlar[k]; return kur ? [kur.alis, kur.satis, kur.kaynak] : null; }));

  useEffect(() => {
    let etkin = true;
    void Promise.allSettled(SIRA.map(k => api<Kur[]>(`/kurlar/gecmis/${k}`))).then(sonuclar => {
      if (!etkin) return;
      setGecmis(Object.fromEntries(sonuclar.map((r, i) => [SIRA[i], r.status === 'fulfilled' ? r.value : []])));
      setGecmisHata(sonuclar.some(r => r.status === 'rejected'));
    });
    return () => { etkin = false; };
  }, [anahtar]);

  useEffect(() => {
    if (acikDuzenle && durum && !acildi) { setAcildi(true); duzenlemeyiAc(); }
  });

  if (!durum) return null;
  const tcmb = durum.ayarlar.kurKaynagi.doviz === 'tcmb';
  const canliDoviz = durum.ayarlar.kurKaynagi.doviz === 'truncgil';
  const dovizOtomatik = tcmb || canliDoviz;
  const altinOtomatik = durum.ayarlar.kurKaynagi.tur !== 'elle';
  const canliAltin = durum.ayarlar.kurKaynagi.tur === 'sarrafiye';
  const piyasaKapali = canliAltin && durum.kaynak.piyasa?.kapali === true;
  const kurDurumu = (kur: Kur | undefined) => {
    if (!kur) return { ad: 'Veri yok', tur: 'bekliyor' };
    const yas = (Date.parse(durum.sunucuZamani) - Date.parse(kur.zaman)) / 60_000;
    if (!Number.isFinite(yas) || yas < -1) return { ad: 'Zaman hatası', tur: 'uyari' };
    if (yas > kurSureSiniri(kur, durum.ayarlar.kurMaxDakika)) return { ad: 'Eski kur', tur: 'uyari' };
    const doviz = kur.kod === 'USD' || kur.kod === 'EUR';
    const beklenen = doviz && tcmb ? TCMB_KAYNAK : doviz && canliDoviz ? TRUNCGIL_KAYNAK : canliAltin ? 'sarrafiye' : durum.ayarlar.kurKaynagi.tur === 'bingolder' && !doviz ? BINGOLDER_KAYNAK : null;
    const beklenenKaynak = beklenen === 'sarrafiye' ? sarrafiyeKaynagiMi(kur.kaynak) : kur.kaynak === beklenen;
    if (beklenen && !beklenenKaynak && !elleKaynakMi(kur.kaynak)) return { ad: 'Önceki kaynak', tur: 'uyari' };
    return { ad: elleKaynakMi(kur.kaynak) ? 'Elle girildi' : kur.kaynak === SARRAFIYE_KAPANIS_KAYNAK ? 'Kapanış fiyatı' : 'Güncel', tur: 'guncel' };
  };
  const guncel = SIRA.filter(k => kurDurumu(durum.kurlar[k]).tur === 'guncel').length;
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
      bildir(hatalar.length ? hatalar.join(' · ') : canliAltin ? 'Canlı bağlantı kontrol edildi. Fiyatların kaynak zamanı tabloda gösteriliyor.' : 'Kaynaklar kontrol edildi. Son fiyatlar tabloda.', hatalar.length ? 'hata' : 'basari');
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  const alan = (kod: KurKod, yon: 'alis' | 'satis') => <Girdi sayisal="ondalik" disabled={mesgul} aria-label={`${BIRIMLER[kod].ad} ${yon === 'alis' ? 'alış' : 'satış'} fiyatı`} value={taslak[kod]?.[yon] ?? ''} placeholder="—" onChange={e => {
    setTaslak(t => ({ ...t, [kod]: { alis: '', satis: '', ...t[kod], [yon]: e.target.value } }));
    setDegisen(t => t.includes(kod) ? t : [...t, kod]);
  }} />;
  const sirala = (alan: Siralama['alan']) => setSiralama(s => ({ alan, ters: s?.alan === alan ? !s.ters : false }));

  return <div className="kurlar-sayfasi">
    <Baslik baslik="Altın ve döviz kurları" sag={<DugmeGrubu>
      {yazabilir && (dovizOtomatik || altinOtomatik) && <Dugme onClick={cek} disabled={mesgul || duzenle}>{mesgul ? 'Kontrol ediliyor…' : canliAltin ? 'Kaynakları kontrol et' : 'Kurları yenile'}</Dugme>}
      {yazabilir && !duzenle && <Dugme className="kur-duzenle-gizli" onClick={duzenlemeyiAc}>Kurları düzenle</Dugme>}
      {canliyaDon && <Dugme onClick={canliyaDon} disabled={mesgul}>Canlı tabloya dön</Dugme>}
    </DugmeGrubu>} />
    <div className="kur-durum-bandi">
      <div data-simge="Au"><span className="kur-ust-etiket">Altın kaynağı</span><strong>{canliAltin ? 'Bingöl Sarrafiye' : durum.ayarlar.kurKaynagi.tur === 'bingolder' ? 'Bingöl Derneği · eski tablo' : altinOtomatik ? 'CSV tablosu' : 'Elle giriş'}</strong><small>{piyasaKapali ? kapanisEtiketi(durum.kaynak.piyasa?.kapanis) : canliAltin ? durum.kaynak.baglanti === 'bagli' ? 'Bağlantı açık · fiyat zamanı satırlarda' : durum.kaynak.baglanti === 'yeniden-baglaniyor' ? 'Yeniden bağlanıyor' : 'Canlı fiyat bekleniyor' : 'Kaynak ve fiyat zamanı ayrı izlenir'}</small></div>
      <div data-simge="$€"><span className="kur-ust-etiket">Döviz kaynağı</span><strong>{canliDoviz ? 'Trunçgil' : tcmb ? 'TCMB' : canliAltin ? 'Bingöl Sarrafiye' : 'Elle / CSV'}</strong><small>{tcmb ? 'Günlük bülten' : 'Her kalemin kendi kaynak zamanı'}</small></div>
      <div className="kur-saglik-ozeti" data-simge="✓"><span className="kur-ust-etiket">İşlem süresi içinde</span><strong>{guncel}<span> / {SIRA.length} kalem</span></strong><small>{SIRA.length - guncel > 0 ? `${SIRA.length - guncel} kalem için fiyat / zaman kontrolü gerekli` : 'Bütün kayıtların zamanı geçerli'}</small></div>
    </div>
    <details className="kur-kaynak-ozeti"><summary>Kaynak bilgisi</summary>
      <p><strong>Döviz</strong> {dovizOtomatik ? <>{canliDoviz ? 'Trunçgil · Serbest piyasa' : 'TCMB günlük gösterge'} · Son kontrol: {zamanYaz(durum.dovizKaynak?.sonBasari)}</> : canliAltin ? 'Bingöl Sarrafiye · canlı socket' : 'Elle giriş / seçili CSV kaynağı'}</p>
      <p><strong>Altın</strong> {durum.ayarlar.kurKaynagi.tur === 'bingolder' ? 'Bingöl Derneği · eski Google tablo kaynağı' : durum.ayarlar.kurKaynagi.tur === 'sarrafiye' ? 'Bingöl Sarrafiye · canlı socket' : altinOtomatik ? 'CSV kaynağı' : 'Elle giriş'} {altinOtomatik && <>· Son başarılı okuma: {zamanYaz(durum.kaynak.sonBasari)} · Son deneme: {zamanYaz(durum.kaynak.sonDeneme)}</>}</p>
      {tcmb && <small>TCMB iş günlerinde günlük bülten yayımlar. Tatillerde son bülten tarihi korunur; 7 günden eski bülten işlemde kabul edilmez. Altın ve elle girilen kurlarda sınır {durum.ayarlar.kurMaxDakika} dakikadır.</small>}
      {canliDoviz && <small>Kaynak 30 saniyede bir kontrol edilir. Kaynak zamanı tablodadır; tekrar okumak bu zamanı yenilemez. İşlemde kabul edilen veri yaşı en fazla {Math.min(10, durum.ayarlar.kurMaxDakika)} dakikadır.</small>}
      {canliAltin && <small>Katsayıların son okuma zamanı: {zamanYaz(durum.kaynak.katsayiZamani)}. Bağlantının açık olması bütün fiyatların güncel olduğunu göstermez. Dükkân makası uygulanır; farklı döviz kaynağı ayrıca izlenir.</small>}
    </details>
    {dovizOtomatik && durum.dovizKaynak?.hata && <Uyari>{durum.dovizKaynak.hata} Son kayıtlı değerler gösteriliyor.</Uyari>}
    {altinOtomatik && durum.kaynak.hata && <Uyari>{durum.kaynak.hata} Son kayıtlı değerler ve tarihleri gösteriliyor.</Uyari>}
    <div className="kur-tablo-araclari"><Sekmeler<Filtre> etiket="Kur türü" secenekler={FILTRELER} deger={filtre} onChange={setFiltre} sag={<span className="kur-kalem-sayisi">Fiyatlar TL · {kodlar.length} kalem</span>} /></div>
    {duzenle && <div className="kur-duzenleme-notu">Yalnız değiştirdiğiniz satırlar kaydedilir. {canliAltin && <>Elle girilen fiyat, kendisinden daha yeni zamanlı canlı fiyat gelene kadar geçerli kalır{piyasaKapali ? '; piyasa kapalıyken kapanış fiyatı gibi 72 saate kadar satışta kullanılır' : ''}. </>}{dovizOtomatik && <>USD/EUR {canliDoviz ? 'Trunçgil' : 'TCMB'} kaynağından gelir; elle giriş için <a href="#/ayarlar">döviz kaynağını</a> değiştirin.</>}</div>}
    <TabloKabi kartli className="kur-tablo-kapsayici" etiket="İşlem kurları"><table className="kur-piyasa-tablosu">
      <colgroup><col /><col className="kur-fiyat-sutunu" /><col className="kur-fiyat-sutunu" /><col className="kur-fark-sutunu" /><col className="kur-grafik-sutunu" /><col className="kur-kaynak-sutunu" /></colgroup>
      <thead><tr>
        <th aria-sort={siralama?.alan === 'ad' ? siralama.ters ? 'descending' : 'ascending' : 'none'}><button onClick={() => sirala('ad')}>Kalem ↕</button></th>
        {(['alis', 'satis'] as const).map(yon => <th key={yon} className="kur-sayisal" aria-sort={siralama?.alan === yon ? siralama.ters ? 'descending' : 'ascending' : 'none'}><button onClick={() => sirala(yon)}>{yon === 'alis' ? 'Alış (₺)' : 'Satış (₺)'} ↕</button></th>)}
        <th className="kur-sayisal">Son değişim</th><th className="kur-egilim">Kayıtlı seyir</th><th>Güncellik / kaynak</th>
      </tr></thead>
      <tbody>{kodlar.map(kod => {
        const kur = durum.kurlar[kod], doviz = kod === 'USD' || kod === 'EUR';
        const satirlar = (gecmis[kod] ?? []).filter(k => kur && k.kaynak === kur.kaynak && k.zaman < kur.zaman).reverse();
        const kayitlar = [...new Map(satirlar.map(k => [k.zaman, k])).values(), ...(kur ? [kur] : [])];
        const onceki = durum.kurOncekiFiyatlar?.[kod]?.kaynak === kur?.kaynak ? durum.kurOncekiFiyatlar?.[kod] : kayitlar.slice(0,-1).reverse().find(k => kur && !D(k.satis).eq(kur.satis));
        const fark = kur && onceki ? D(kur.satis).minus(onceki.satis) : null;
        const yuzde = fark && onceki && D(onceki.satis).gt(0) ? fark.div(onceki.satis).times(100) : null;
        const yon = fark?.gt(0) ? 'artis' : fark?.lt(0) ? 'azalis' : '';
        const saglik = kurDurumu(kur);
        return <tr key={kod} className={saglik.tur === 'uyari' ? 'kur-satir-uyari' : undefined}>
          <td><div className="kur-kalem"><span className={`kur-isaret ${doviz ? 'doviz' : 'altin'}`} aria-hidden="true">{kod === 'USD' ? '$' : kod === 'EUR' ? '€' : 'Au'}</span><div><strong>{kod === 'USD' ? 'Dolar' : BIRIMLER[kod].ad}</strong><small>{doviz ? `${kod} / TRY · 1 ${kod}` : kod === 'HAS' ? '1 gram saf altın' : '1 adet'}</small></div></div></td>
          <td className="kur-sayisal kur-fiyat" data-etiket="Alış (₺)">{duzenle && !(doviz && dovizOtomatik) ? alan(kod, 'alis') : kurYaz(kod, kur?.alis)}</td>
          <td className="kur-sayisal kur-fiyat kur-satis" data-etiket="Satış (₺)">{duzenle && !(doviz && dovizOtomatik) ? alan(kod, 'satis') : kurYaz(kod, kur?.satis)}</td>
          <td className={`kur-sayisal kur-degisim ${yon}`} data-etiket="Son değişim">{fark ? <>{fark.gt(0) ? '↑ +' : fark.lt(0) ? '↓ ' : ''}{kurYaz(kod, fark.toString())}<small>{yuzde ? `${kurYaz('HAS', yuzde.toFixed(2))}%` : '—'}</small></> : '—'}</td>
          <td className="kur-egilim"><Grafik kayitlar={kayitlar} kod={kod} /></td>
          <td className="kur-kaynak-hucre"><span className={`kur-durum-etiketi ${saglik.tur}`}>{saglik.ad}</span>{kur ? <><time dateTime={kur.zaman}>{Number.isFinite(Date.parse(kur.zaman)) ? kur.kaynak === TCMB_KAYNAK ? tarihYaz(kur.zaman) : zamanYaz(kur.zaman) : 'Zaman okunamadı'}</time><small>{kur.kaynak}</small></> : <small>Henüz girilmedi</small>}</td>
        </tr>;
      })}</tbody>
    </table></TabloKabi>
    <p className="kur-tablo-aciklama">Alış: müşteriden aldığınız · Satış: müşteriye sattığınız. Değişim aynı kaynağın son farklı kayıtlı satış fiyatına göredir, günlük değişim değildir. {gecmisHata && 'Bazı kur geçmişleri okunamadı; kayıtlı seyir eksik olabilir.'}</p>
    {duzenle && <DugmeGrubu hiza="son"><span className="ipucu">{degisen.length} satır değiştirildi</span><Dugme disabled={mesgul} onClick={() => { setDuzenle(false); setDegisen([]); }}>Vazgeç</Dugme><Dugme tur="birincil" yukleniyor={mesgul} disabled={!degisen.length} onClick={kaydet}>Değişiklikleri kaydet</Dugme></DugmeGrubu>}
    {altinOtomatik && durum.kaynak.satirlar.length > 0 && <details className="kur-kaynak-detay"><summary>Kaynağın diğer fiyatları</summary><p className="aciklama">Bu satırlar bilgi amaçlıdır; işlemde kullanılan fiyatlar üst tablodadır. Dükkân makası bu listeye dahil değildir.</p><TabloKabi><table className="tablo"><thead><tr><th>Kaynak satırı</th><th>Alış (₺)</th><th>Satış (₺)</th><th>Eşleşen kalem</th></tr></thead><tbody>{durum.kaynak.satirlar.map((s, i) => <tr key={i}><td>{s.ad}</td><td>{s.alis ?? '—'}</td><td>{s.satis ?? '—'}</td><td>{s.kod ? BIRIMLER[s.kod as KurKod].ad : 'Bilgi amaçlı'}</td></tr>)}</tbody></table></TabloKabi></details>}
  </div>;
}
