// Tezgâh: barkod okut → güncel kurla fiyat → hurda, karma ödeme → tek tuşla fiş.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { alisTl, hurdaDegeri } from '../../shared/fiyat';
import { D, SIFIR, sayi, tl } from '../../shared/sayi';
import { BIRIMLER, PARA_BIRIMLERI, ZIYNET_BIRIMLERI, type BirimKod, type Cari, type Fis, type UrunDurumlu } from '../../shared/tipler';
import type { FiyatSonucu } from '../../shared/fiyat';
import { api, ApiHatasi } from '../api';
import type { SatisGirdisi } from '../../shared/fis';
import { PosSecimi } from '../PosSecimi';
import { HesapSecimi } from '../HesapSecimi';
import { Alan, Baslik, bakiyeYaz, gramYaz, hasYaz, miktarYaz, tlYaz, useBildirim, useDurum } from '../ortak';
import { Simge } from '../Simge';
import { UrunGorseli } from '../UrunGorseli';
import { NesneGorseli } from '../SayfaGorseli';
import { useSatisTaslagi, type OdemeSatiri } from '../SatisTaslagi';
import { FisCiktisi } from '../FisCiktisi';
import { useKimlik } from '../KimlikKapisi';
import { TelefonBaglantisi } from '../TelefonBaglantisi';
import type { TelefonSonucu } from '../../shared/telefonOkuyucu';
import { UsbOkuyucuTesti } from '../UsbOkuyucuTesti';
import { KameraOkuyucuModal } from '../KameraOkuyucuModal';

const ODEME_BIRIMLERI: BirimKod[] = [...PARA_BIRIMLERI, ...ZIYNET_BIRIMLERI];

export function Tezgah() {
  const kullanici = useKimlik();
  const { durum, yenile } = useDurum();
  const bildir = useBildirim();
  const barkodRef = useRef<HTMLInputElement>(null);
  const odemeFormu = useRef<HTMLFormElement>(null);
  const odemePenceresi = useRef<HTMLDialogElement>(null);
  const musteriDetayi = useRef<HTMLDetailsElement>(null);
  const [odemeAcik, setOdemeAcik] = useState(false);
  const [fisAcik, setFisAcik] = useState(false);
  const [kameraAcik, setKameraAcik] = useState(false);
  const kayitKilidi = useRef(false);
  const okumaKilidi = useRef(false);
  const [okunuyor, setOkunuyor] = useState(false);
  const [barkodHatasi, setBarkodHatasi] = useState('');
  const [satisHatasi, setSatisHatasi] = useState('');
  const [cariHatasi, setCariHatasi] = useState('');
  const [temizlemeOnayi, setTemizlemeOnayi] = useState(false);
  const [barkod, setBarkod] = useState('');
  const [arama, setArama] = useState<{ kod: string; urunler: UrunDurumlu[]; dahaVar: boolean; hata?: string } | null>(null);
  const [aramaSecimi, setAramaSecimi] = useState(-1);
  const [aramaGizli, setAramaGizli] = useState(false);
  const taslak = useSatisTaslagi();
  const [sepet, setSepet] = taslak.alan('sepet');
  const [hurdalar, setHurdalar] = taslak.alan('hurdalar');
  const [paraUstuHesapId,setParaUstuHesapId]=taslak.alan('paraUstuHesapId');
  const [odemeler, setOdemeler] = taslak.alan('odemeler');
  const [cariler, setCariler] = useState<(Cari & { bakiye: Record<string, string> })[]>([]);
  const [cariId, setCariId] = taslak.alan('cariId');
  const [musteriAd, setMusteriAd] = taslak.alan('musteriAd');
  const [musteriTelefon, setMusteriTelefon] = taslak.alan('musteriTelefon');
  const [aciklama, setAciklama] = taslak.alan('aciklama');
  const [hizliCari, setHizliCari] = taslak.alan('hizliCari');
  const [kalanBirimi, setKalanBirimi] = taslak.alan('kalanBirimi');
  const [bekleyenSatis,setBekleyenSatis]=taslak.alan('bekleyenSatis');
  const [taslakKontrolGerekli,setTaslakKontrolGerekli] = useState(()=>sepet.length>0);
  const [taslakKontrolMesaji,setTaslakKontrolMesaji] = useState('');
  const gonderiliyor=taslak.isleniyor, setGonderiliyor=taslak.setIsleniyor;
  const sonFis=taslak.sonFis, setSonFis=taslak.setSonFis;

  async function taslagiKontrolEt() {
    if (okumaKilidi.current || taslak.isleniyor) return;
    okumaKilidi.current=true;setOkunuyor(true);setTaslakKontrolMesaji('');
    try {
      const kontrol=await Promise.all(sepet.map(async s=>{
        const r=await api<{urun:UrunDurumlu;fiyat:FiyatSonucu|null;fiyatHata:string|null}>(`/barkod/${encodeURIComponent(s.urun.barkod)}`);
        if(r.urun.id!==s.urun.id||!r.fiyat||D(r.urun.miktar).lt(s.miktar))throw new Error(`${s.urun.ad}: stok veya fiyat uygun değil. Ürünü çıkarın ya da tekrar okutun.`);
        return {...s,urun:r.urun,fiyat:r.fiyat};
      }));
      setSepet(kontrol);await yenile();await carileriYenile();setTaslakKontrolGerekli(false);
      setTaslakKontrolMesaji('Taslak güncel stok ve fiyatlarla kontrol edildi. Tutarları inceleyip ödemeyi onaylayın.');
    } catch(e) {setTaslakKontrolMesaji((e as Error).message);}
    finally {okumaKilidi.current=false;setOkunuyor(false);}
  }

  useEffect(() => {
    void carileriYenile();
    barkodRef.current?.focus();
  }, []);

  useEffect(() => {
    const kod = barkod.trim();
    setAramaSecimi(-1);
    if (!kod || kod.length > 32 || gonderiliyor) { setArama(null); return; }
    let etkin = true;
    const zamanlayici = setTimeout(() => {
      void api<{ urunler: UrunDurumlu[]; dahaVar: boolean }>(`/barkod/ara?q=${encodeURIComponent(kod)}`)
        .then(r => { if (etkin) setArama({ kod, ...r }); })
        .catch(e => { if (etkin) setArama({ kod, urunler: [], dahaVar: false, hata: (e as Error).message }); });
    }, 200);
    return () => { etkin = false; clearTimeout(zamanlayici); };
  }, [barkod, gonderiliyor]);

  useEffect(() => {
    if (!gonderiliyor && sonFis) barkodRef.current?.focus();
  }, [gonderiliyor, sonFis]);

  useEffect(() => {
    const pencere = odemePenceresi.current;
    if (!odemeAcik || !pencere) return;
    pencere.showModal();
    const oncekiKaydirma = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { if (pencere.open) pencere.close(); document.body.style.overflow = oncekiKaydirma; };
  }, [odemeAcik]);

  async function carileriYenile() {
    try { setCariler(await api('/cariler')); setCariHatasi(''); }
    catch (err) { setCariHatasi((err as Error).message); }
  }

  const ayarlar = durum?.ayarlar;
  const kurlar = durum?.kurlar ?? {};

  // Canlı özet: sunucuyla aynı kurallar (shared/) kullanılır; kesin hesap sunucuda tekrar yapılır.
  const ozet = useMemo(() => {
    const hatalar: string[] = [];
    const toplam = sepet.reduce((a, s) => a.plus(D(s.fiyat.tutar).times(s.miktar)), SIFIR);
    let odenen = SIFIR;
    const hurdaDetay = hurdalar.map((h) => {
      try {
        if (!ayarlar || !h.gram) return null;
        const a = ayarlar.ayarlar.find((x) => x.ayar === h.ayar);
        const milyem = D(h.milyem || a?.hurdaMilyem || 0);
        const d = hurdaDegeri(sayi(h.gram, 'Hurda gramı'), milyem, kurlar, ayarlar.kurMaxDakika);
        odenen = odenen.plus(d.tutar);
        return d;
      } catch (e) {
        hatalar.push((e as Error).message);
        return null;
      }
    });
    const odemeDetay = odemeler.map((o) => {
      try {
        if (!ayarlar || !o.miktar) return null;
        const t = alisTl(o.birim, sayi(o.miktar, 'Ödeme miktarı'), kurlar, ayarlar.kurMaxDakika);
        odenen = odenen.plus(t);
        return t;
      } catch (e) {
        hatalar.push((e as Error).message);
        return null;
      }
    });
    return { toplam: tl(toplam), odenen: tl(odenen), kalan: tl(toplam.minus(odenen)), hurdaDetay, odemeDetay, hatalar };
  }, [sepet, hurdalar, odemeler, ayarlar, kurlar]);

  async function okut(e: React.FormEvent) {
    e.preventDefault();
    const secilen = arama?.kod === barkod.trim() && !aramaGizli && aramaSecimi >= 0 ? arama.urunler[aramaSecimi] : undefined;
    await urunuEkle(secilen?.barkod ?? barkod.trim());
  }

  async function urunuEkle(kod: string, halaHazir?: () => boolean): Promise<TelefonSonucu> {
    if (!kod || gonderiliyor || okumaKilidi.current || bekleyenSatis) return { tamam: false, mesaj: 'Tezgâh şu anda okutmaya hazır değil.' };
    const aramaGirdisi = barkod.trim();
    okumaKilidi.current = true;
    setOkunuyor(true);
    setBarkodHatasi('');
    setSatisHatasi('');
    try {
      const r = await api<{ urun: UrunDurumlu; fiyat: FiyatSonucu | null; fiyatHata: string | null }>(`/barkod/${encodeURIComponent(kod)}`);
      if (halaHazir && !halaHazir()) return { tamam: false, mesaj: 'Hedef ekran kapandı veya okutma duraklatıldı. Ürün eklenmedi.' };
      if (!r.fiyat) throw new Error(r.fiyatHata ?? 'Fiyat hesaplanamadı.');
      if (D(r.urun.miktar).lte(0)) throw new Error(`${r.urun.ad} stokta görünmüyor.`);
      const mevcut = sepet.find(x => x.urun.id === r.urun.id);
      if (mevcut && r.urun.tur === 'tekil') {
        if (!D(mevcut.fiyat.tutar).eq(r.fiyat.tutar)) bildir('Sepetteki parçanın güncel fiyatı alındı. Tutarı kontrol edip satışı tekrar onaylayın.');
        else bildir('Bu parça zaten sepette; fiyatı güncellendi.');
      }
      setSepet((s) => {
        const var_ = s.find((x) => x.urun.id === r.urun.id);
        if (var_) {
          if (r.urun.tur === 'tekil') {
            return s.map(x => x.urun.id === r.urun.id ? { ...x, urun: r.urun, fiyat: r.fiyat! } : x);
          }
          return s.map((x) => (x.urun.id === r.urun.id ? { ...x, miktar: Math.min(Number(r.urun.miktar), x.miktar + 1), urun: r.urun, fiyat: r.fiyat! } : x));
        }
        return [...s, { urun: r.urun, fiyat: r.fiyat!, miktar: 1 }];
      });
      setBarkod(b => b.trim() === aramaGirdisi ? '' : b);
      setArama(a => a?.kod === aramaGirdisi ? null : a);
      setSonFis(null);
      return { tamam: true, mesaj: `${r.urun.ad}: sepet güncellendi.` };
    } catch (err) {
      setBarkodHatasi((err as Error).message);
      bildir((err as Error).message, 'hata');
      return { tamam: false, mesaj: (err as Error).message };
    } finally {
      okumaKilidi.current = false;
      setOkunuyor(false);
      barkodRef.current?.focus();
    }
  }

  function temizle(sonucuKoru = false) {
    setSepet([]);
    setHurdalar([]);
    setOdemeler([]);
    setCariId('');
    setMusteriAd(''); setMusteriTelefon(''); setAciklama(''); setHizliCari(false);
    setKalanBirimi('TRY');
    setParaUstuHesapId(undefined);
    setOdemeAcik(false);
    setTemizlemeOnayi(false);
    setBarkodHatasi('');
    setSatisHatasi('');
    setBarkod('');
    setBekleyenSatis(undefined);
    setTaslakKontrolGerekli(false);setTaslakKontrolMesaji('');
    if (!sonucuKoru) setSonFis(null);
    barkodRef.current?.focus();
  }

  function kalaniKapat(yontem: 'nakit' | 'banka' | 'pos') {
    if (ozet.kalan.lte(0)) return;
    setOdemeler((o) => [...o, { yontem, birim: 'TRY', miktar: ozet.kalan.toFixed(2) }]);
  }

  async function tamamla() {
    if (kayitKilidi.current || engel || !odemeFormu.current) return;
    if (!cariId && musteriTelefon.trim() && !musteriAd.trim()) {
      if (musteriDetayi.current) musteriDetayi.current.open = true;
      setSatisHatasi('Telefon bilgisi için müşteri adı girin.');
      return;
    }
    const gecersiz = [...odemeFormu.current.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea')].find(a => !a.checkValidity());
    if (gecersiz) {
      const detay = gecersiz.closest('details'); if (detay) detay.open = true;
      const alan = gecersiz.getAttribute('aria-label') || gecersiz.closest('.alan')?.querySelector('.alan-etiket')?.textContent || 'Ödeme bilgisi';
      setSatisHatasi(`${alan}: eksik veya geçersiz alanı kontrol edin.`);
      gecersiz.focus(); gecersiz.reportValidity();
      return;
    }
    await satisGonder({
      cariId: cariId || null,
      ...(!cariId && musteriAd.trim() ? { [hizliCari && kalanPozitif ? 'hizliCari' : 'musteri']: { ad: musteriAd.trim(), telefon: musteriTelefon.trim() } } : {}),
      aciklama: aciklama.trim() || undefined,
      kalemler: sepet.map(s=>({urunId:s.urun.id,miktar:String(s.miktar),beklenenTutar:s.fiyat.tutar})),
      hurdalar: hurdalar.flatMap((h,i)=>h.gram?[{ayar:h.ayar,gram:h.gram,milyem:h.milyem||undefined,beklenenTutar:ozet.hurdaDetay[i]?.tutar.toFixed(2)}]:[]),
      paraUstuHesapId,odemeler:odemeler.flatMap((o,i)=>o.miktar?[{...o,beklenenTutar:ozet.odemeDetay[i]?.toFixed(2)}]:[]),
      kalanBirimi,beklenenHasSatis:kalanBirimi==='HAS'?kurlar.HAS?.satis:undefined,
    });
  }

  async function satisGonder(govde:SatisGirdisi) {
    if(kayitKilidi.current||taslak.isleniyor)return;
    kayitKilidi.current = true;
    setSatisHatasi('');
    setGonderiliyor(true);
    setBekleyenSatis(govde);
    try {
      const fis = await api<Fis>('/fis/satis', {govde});
      setSonFis(fis);
      bildir(`Fiş #${fis.no} kaydedildi.`);
      temizle(true);
      void carileriYenile();
    } catch (e) {
      if(e instanceof ApiHatasi && e.status && e.status<500 && ![401,403].includes(e.status))setBekleyenSatis(undefined);
      setSatisHatasi((e as Error).message);
      bildir((e as Error).message, 'hata');
      void yenile();
    } finally {
      kayitKilidi.current = false;
      setGonderiliyor(false);
    }
  }

  const seciliCari = cariler.find((c) => c.id === cariId);
  const kalanPozitif = ozet.kalan.gt(0);
  const engel = !sepet.length || !!bekleyenSatis || gonderiliyor || taslak.isleniyor || taslakKontrolGerekli || okunuyor || ozet.hatalar.length > 0 || (!cariId && kalanPozitif && !(hizliCari && musteriAd.trim()));
  const aramaAcik = !aramaGizli && !!barkod.trim() && arama?.kod === barkod.trim();
  const odemeEkle = (yontem: OdemeSatiri['yontem']) => kalaniKapat(yontem);
  const odemeyiDegistir = (i: number, alanlar: Partial<OdemeSatiri>) => setOdemeler(x => x.map((y, j) => j === i ? { ...y, ...alanlar } : y));

  return (
    <>
      <Baslik baslik="Tezgâh" />
      {taslak.depoHatasi && <p className="uyari" role="alert">Taslak bu oturumda korunuyor; tarayıcı deposu kullanılamadığı için sayfa yenilenirse kaybolabilir.</p>}
      {bekleyenSatis && <div className="uyari" role="alert">Önceki satışın sonucu henüz doğrulanamadı. Yeni işlem başlatmadan aynı satışın sonucunu kontrol edin. <button disabled={gonderiliyor} onClick={()=>void satisGonder(bekleyenSatis)}>Önceki satış sonucunu kontrol et</button></div>}
      {taslakKontrolGerekli && !bekleyenSatis && <div className="uyari" role="status">Satış taslağı korundu. Devam etmeden stok ve güncel fiyatları kontrol edin. <button disabled={okunuyor||taslak.isleniyor} onClick={()=>void taslagiKontrolEt()}>Taslağı kontrol et</button></div>}
      {taslakKontrolMesaji && <p role="status">{taslakKontrolMesaji}</p>}
      {sonFis && <div className="basari-panel satis-sonucu" role="status">
        <Simge ad="tik" />
        <div><strong>Fiş #{sonFis.no} kaydedildi.</strong><span>Toplam {tlYaz(String(sonFis.ozet.toplam))}
          {D(String(sonFis.ozet.paraUstu ?? '0')).gt(0) && <> · Para üstü {tlYaz(String(sonFis.ozet.paraUstu))}</>}
          {Boolean(sonFis.ozet.kalanYazilan) && <> · Cariye yazılan: {miktarYaz((sonFis.ozet.kalanYazilan as { birim: BirimKod; miktar: string }).birim, (sonFis.ozet.kalanYazilan as { birim: BirimKod; miktar: string }).miktar)}</>}
        </span></div>
        <div className="dugmeler"><button type="button" onClick={() => setFisAcik(true)}>Fişi görüntüle / yazdır</button>{kullanici?.rol !== 'kasiyer' && <a href="#/fisler">Fiş geçmişi</a>}</div>
      </div>}
      {fisAcik && sonFis && <FisCiktisi fis={sonFis} onKapat={() => setFisAcik(false)} />}
      <div className="dugmeler">
        <TelefonBaglantisi hedef={{ tur: 'tezgah' }} hazir={!gonderiliyor && !bekleyenSatis && !odemeAcik && !fisAcik && !taslakKontrolGerekli && !okunuyor && !temizlemeOnayi} okut={urunuEkle} />
        <button type="button" className="ikincil" disabled={gonderiliyor || !!bekleyenSatis || odemeAcik || fisAcik || taslakKontrolGerekli || okunuyor || temizlemeOnayi} onClick={() => setKameraAcik(true)}>Kamerayla okut</button>
      </div>
      <KameraOkuyucuModal acik={kameraAcik} baslik="Tezgâhta kamerayla barkod / QR okut" onKapat={() => setKameraAcik(false)} onOkundu={kod => void urunuEkle(kod)} />
      <UsbOkuyucuTesti />
      <fieldset className="tezgah-islem-alani" disabled={gonderiliyor||!!bekleyenSatis}>
        <section className="sepet-bolumu satis-urun-alani" aria-label="Satış ürünleri">
          <div className={`barkod-secici${aramaAcik ? ' acik' : ''}`}><form onSubmit={okut} className="barkod-formu" aria-busy={okunuyor}>
            <Simge ad="barkod" />
            <input ref={barkodRef} value={barkod} onChange={e => { setBarkod(e.target.value); setAramaGizli(false); }} maxLength={32}
              placeholder="Barkod okutun veya yazıp Enter'a basın" autoComplete="off" aria-label="Barkod"
              role="combobox" aria-autocomplete="list" aria-expanded={aramaAcik} aria-controls="barkod-sonuclari" aria-activedescendant={aramaAcik && aramaSecimi >= 0 ? `barkod-sonucu-${aramaSecimi}` : undefined}
              onKeyDown={e => {
                if (e.key === 'Escape') { setAramaGizli(true); setAramaSecimi(-1); }
                if (aramaAcik && arama.urunler.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
                  e.preventDefault(); setAramaSecimi(s => e.key === 'ArrowDown' ? Math.min(s + 1, arama.urunler.length - 1) : Math.max(s - 1, 0));
                }
              }}
              aria-invalid={!!barkodHatasi} aria-describedby={barkodHatasi ? 'barkod-hatasi' : undefined} />
            <button className="birincil" disabled={okunuyor}>{okunuyor ? 'Ürün aranıyor…' : 'Satışa ekle'}<Simge ad="arti" /></button>
          </form>
          {aramaAcik && <section className="barkod-arama" aria-label="Barkod arama sonuçları">
            {arama.hata ? <p role="alert">{arama.hata}</p> : !arama.urunler.length ? <p role="status">Bu barkod parçasına uyan stokta ürün yok.</p> : <>
              <ul id="barkod-sonuclari" role="listbox" aria-label="Eşleşen ürünler">{arama.urunler.map((u, i) => <li key={u.id}>
                <button id={`barkod-sonucu-${i}`} role="option" aria-selected={i === aramaSecimi} type="button" disabled={okunuyor} onClick={() => void urunuEkle(u.barkod)}>
                  <span><strong>{u.ad}</strong><small className="mono">{u.barkod}</small></span><span>{u.tur === 'tekil' ? `${gramYaz(u.gram, 3)} · ${u.ayar} ayar` : `${u.miktar} adet`}<small>Satışa ekle</small></span>
                </button>
              </li>)}</ul>
              {arama.dahaVar && <p>İlk 20 eşleşme gösteriliyor. Barkodu biraz daha yazın.</p>}
            </>}
          </section>}</div>
          {barkodHatasi && <div className="uyari" id="barkod-hatasi" role="alert">{barkodHatasi}</div>}
          {!sepet.length ? <div className="sepet-bos satis-bos">
            <NesneGorseli ad="durum-arama" />
            <h3>Ürünü okutarak başlayın</h3><p>Ürün ve fiyatı burada görünür.</p>
            <a href="#/urunler">Ürün listesini aç <Simge ad="ok" /></a>
          </div> : <div className="satis-liste-yuzeyi">
            <table className="satis-urun-tablosu">
              <colgroup><col /><col className="satis-olcu-sutunu" /><col className="satis-adet-sutunu" /><col className="satis-fiyat-sutunu" /><col className="satis-islem-sutunu" /></colgroup>
              <thead><tr><th>Ürün</th><th>Gram / ayar</th><th>Adet</th><th className="sag">Tutar</th><th><span className="yalniz-okuyucu">İşlem</span></th></tr></thead>
              <tbody>{sepet.map(s => <tr className="satis-urun-satiri" key={s.urun.id}>
                <td><div className="satis-urun-kimligi"><UrunGorseli grup={ayarlar?.gruplar.find(g => g.id === s.urun.grupId)?.ad} tur={s.urun.tur} />
                  <div><strong>{s.urun.ad}</strong><span className="mono">{s.urun.barkod}</span>
                    <details className="satis-fiyat-hesabi"><summary>Fiyat hesabı</summary><small>{s.fiyat.aciklama}</small>
                      <small>Okutma anındaki fiyat. Yenilemek için aynı barkodu tekrar okutun.</small>
                    </details>
                  </div></div></td>
                <td className="satis-urun-olcusu">{s.urun.tur === 'tekil' ? <>{gramYaz(s.urun.gram, 3)}<span>{s.urun.ayar} ayar</span></> : s.urun.tur === 'gram' ? '1 g' : '—'}</td>
                <td>{s.urun.tur === 'adet' ? <div className="adet" aria-label={`${s.urun.ad} adedi`}>
                  <button type="button" disabled={s.miktar <= 1} aria-label={`${s.urun.ad} adedini azalt`} onClick={() => setSepet(x => x.map(y => y.urun.id === s.urun.id ? { ...y, miktar: Math.max(1, y.miktar - 1) } : y))}>−</button>
                  <span>{s.miktar}</span>
                  <button type="button" disabled={s.miktar >= Number(s.urun.miktar)} aria-label={`${s.urun.ad} adedini artır`} onClick={() => setSepet(x => x.map(y => y.urun.id === s.urun.id ? { ...y, miktar: Math.min(Number(s.urun.miktar), y.miktar + 1) } : y))}>+</button>
                </div> : <span className="satis-tek-adet">{s.miktar}</span>}</td>
                <td className="sag tutar">{tlYaz(D(s.fiyat.tutar).times(s.miktar).toFixed(2))}</td>
                <td className="sag"><button type="button" className="simge-dugme" onClick={() => setSepet(x => x.filter(y => y.urun.id !== s.urun.id))} aria-label={`${s.urun.ad} ürününü sepetten çıkar`}><Simge ad="sil" /></button></td>
              </tr>)}</tbody>
            </table>
          </div>}
        </section>
        <footer className="satis-alt-serit">
          <div className="satis-sepet-islemleri"><span>{sepet.length} ürün satırı</span>
            {temizlemeOnayi ? <div className="satis-temizleme-onayi" role="alert"><span>Ürün ve ödeme girişleri temizlensin mi?</span><div className="dugmeler"><button type="button" onClick={() => setTemizlemeOnayi(false)}>Vazgeç</button><button type="button" className="tehlike" onClick={() => temizle()}>Temizlemeyi onayla</button></div></div> : <button type="button" className="metin" disabled={okunuyor || (!sepet.length && !odemeler.length && !hurdalar.length)} onClick={() => setTemizlemeOnayi(true)}>İşlemi temizle</button>}
          </div>
          <div className="satis-sepet-toplami"><span>Toplam</span><strong>{tlYaz(ozet.toplam.toFixed(2))}</strong></div>
          <button type="button" className="birincil satis-odemeye-gec" disabled={!sepet.length || okunuyor} onClick={() => setOdemeAcik(true)}>Ödemeye geç<Simge ad="ok" /></button>
        </footer>
      </fieldset>
      {odemeAcik && createPortal(
        <dialog ref={odemePenceresi} className="satis-odeme-penceresi" aria-labelledby="satis-odeme-baslik" onCancel={e => { e.preventDefault(); if (!gonderiliyor) setOdemeAcik(false); }}>
          <form ref={odemeFormu} className="odeme-bolumu satis-odeme-alani" onSubmit={e => e.preventDefault()}>
            <fieldset disabled={gonderiliyor||!!bekleyenSatis}>
              <div className="satis-pencere-duzeni">
              <header className="satis-pencere-basligi"><div><h2 id="satis-odeme-baslik">Ödeme</h2><span>{sepet.length} ürün satırı</span></div>
                <button type="button" className="simge-dugme" aria-label="Ödeme penceresini kapat" onClick={() => setOdemeAcik(false)}>×</button>
              </header>
              <div className="satis-pencere-govdesi">
                <div className="satis-odeme-girisleri">
                  <div className="satis-hizli-odemeler" aria-label="Kalan tutar için ödeme ekle">
                    <button type="button" disabled={!sepet.length || !kalanPozitif} autoFocus onClick={() => odemeEkle('nakit')}><Simge ad="kasa" />Nakit</button>
                    <button type="button" disabled={!sepet.length || !kalanPozitif} onClick={() => odemeEkle('pos')}><Simge ad="kart" />Kart</button>
                    <button type="button" disabled={!sepet.length || !kalanPozitif} onClick={() => odemeEkle('banka')}><Simge ad="banka" />Havale</button>
                  </div>
                  <p className="satis-odeme-ipucu">Birden fazla yöntem kullanabilirsiniz. İlk tutarı azaltın, kalan için başka bir ödeme ekleyin.</p>
                  <div className="satis-odeme-listesi">
                    {odemeler.map((o, i) => <div className="satir-form satis-odeme-karti" key={i}>
                      <div className="satis-odeme-basligi"><strong>{o.yontem === 'nakit' ? 'Nakit ödeme' : o.yontem === 'pos' ? 'Kart ödemesi' : 'Havale'} · {i + 1}</strong>
                        <button type="button" className="simge-dugme" aria-label={`${i + 1}. ödemeyi kaldır`} onClick={() => setOdemeler(x => x.filter((_, j) => j !== i))}><Simge ad="sil" /></button>
                      </div>
                      <div className="satis-alan-izgarasi">
                        <Alan etiket="Ödeme yöntemi"><select value={o.yontem} onChange={e => odemeyiDegistir(i, { yontem: e.target.value as OdemeSatiri['yontem'], birim: 'TRY', miktar: o.birim === 'TRY' ? o.miktar : '', hesapId: undefined, posTerminalId: undefined, taksit: undefined })}>
                          <option value="nakit">Nakit</option><option value="pos">Kart / POS</option><option value="banka">Banka / havale</option>
                        </select></Alan>
                        <Alan etiket="Birim"><select value={o.birim} onChange={e => odemeyiDegistir(i, { birim: e.target.value as BirimKod, miktar: '', hesapId: undefined })}>
                          {(o.yontem === 'pos' ? ['TRY'] as BirimKod[] : o.yontem === 'banka' ? PARA_BIRIMLERI : ODEME_BIRIMLERI).map(b => <option key={b} value={b}>{BIRIMLER[b].ad}</option>)}
                        </select></Alan>
                        <Alan etiket={`Alınan tutar (${BIRIMLER[o.birim].kisa})`} genis><input inputMode="decimal" placeholder="Miktar" value={o.miktar} onChange={e => odemeyiDegistir(i, { miktar: e.target.value })} /></Alan>
                        {o.yontem === 'pos' ? <>
                          <Alan etiket="POS terminali"><PosSecimi required={!!o.miktar} value={o.posTerminalId} onChange={posTerminalId => odemeyiDegistir(i, { posTerminalId })} /></Alan>
                          <Alan etiket="Taksit sayısı"><input type="number" aria-label="Taksit sayısı" disabled={!o.miktar} min={1} max={36} value={o.taksit ?? 1} onChange={e => odemeyiDegistir(i, { taksit: Number(e.target.value) })} /></Alan>
                        </> : PARA_BIRIMLERI.includes(o.birim as typeof PARA_BIRIMLERI[number]) && <Alan etiket={o.yontem === 'banka' ? 'Banka hesabı' : 'Kasa hesabı'} genis><HesapSecimi required={!!o.miktar} tur={o.yontem === 'banka' ? 'banka' : 'kasa'} birim={o.birim} value={o.hesapId} onChange={hesapId => odemeyiDegistir(i, { hesapId })} /></Alan>}
                      </div>
                      {o.birim !== 'TRY' && ozet.odemeDetay[i] && <small className="satis-donusum">TL karşılığı: {tlYaz(ozet.odemeDetay[i]!.toFixed(2))}</small>}
                    </div>)}
                  </div>
                  <button type="button" className="metin satis-parcali-odeme" disabled={!sepet.length} onClick={() => setOdemeler(o => [...o, { yontem: 'banka', birim: 'TRY', miktar: kalanPozitif ? ozet.kalan.toFixed(2) : '' }])}>+ Ödeme satırı ekle</button>

                  <details ref={musteriDetayi} className="satis-ek-islem satis-musteri">
                    <summary><Simge ad="cariler" /><span>{seciliCari ? seciliCari.ad : 'Müşteri bilgisi'}<small>{seciliCari ? 'Seçili müşteri hesabı' : hizliCari && kalanPozitif ? 'Kalan borç için hızlı kayıt' : 'İsteğe bağlı · cari açmadan isim ekleyin'}</small></span></summary>
                    {cariHatasi && <div className="uyari" role="alert">{cariHatasi}<button type="button" className="metin" onClick={() => void carileriYenile()}>Tekrar dene</button></div>}
                    <Alan etiket="Müşteri" ipucu={seciliCari ? `Bakiye: ${bakiyeYaz(seciliCari.bakiye)}` : hizliCari && kalanPozitif ? 'Kalan borç için isim girin veya kayıtlı müşteriyi seçin.' : 'Tam tahsilatta müşteri adı isteğe bağlıdır.'}>
                      <select aria-label="Müşteri hesabı" value={hizliCari ? '__hizli__' : cariId} onChange={e => { setCariId(e.target.value === '__hizli__' ? '' : e.target.value); setHizliCari(e.target.value === '__hizli__'); }}><option value="">Cari açmadan satış</option><option value="__hizli__">Kalan borç için hızlı müşteri kaydı</option>{cariler.map(c => <option key={c.id} value={c.id}>{c.ad}{c.telefon ? ` · ${c.telefon}` : ''}</option>)}</select>
                    </Alan>
                    {!cariId && <div className="satis-alan-izgarasi satis-musteri-bilgisi">
                      <Alan etiket="Müşteri adı" ipucu={hizliCari && kalanPozitif ? 'Borç kaydı satışla birlikte açılır. Aynı kişi kayıtlıysa listeden seçin.' : 'Tam tahsilatta cari kartı açılmaz.'}><input aria-label="Müşteri adı" maxLength={100} required={hizliCari && kalanPozitif || !!musteriTelefon.trim()} value={musteriAd} onChange={e => setMusteriAd(e.target.value)} /></Alan>
                      <Alan etiket="Telefon" istege><input aria-label="Müşteri telefonu" type="tel" maxLength={50} value={musteriTelefon} onChange={e => setMusteriTelefon(e.target.value)} /></Alan>
                    </div>}
                    {(cariId || hizliCari && kalanPozitif) && !ozet.kalan.isZero() && <Alan etiket="Kalanın cari hesabındaki birimi">
                      <div className="secenekler"><label><input type="radio" checked={kalanBirimi === 'TRY'} onChange={() => setKalanBirimi('TRY')} />TL</label>
                        <label><input type="radio" checked={kalanBirimi === 'HAS'} onChange={() => setKalanBirimi('HAS')} />Has altın</label></div>
                    </Alan>}
                  </details>

                  <Alan etiket="İşlem notu" istege><textarea aria-label="İşlem notu" rows={2} maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} placeholder="Ödeme veya teslimat için kısa not" /></Alan>

                  <details className="satis-ek-islem satis-hurda">
                    <summary><Simge ad="urunler" /><span>Hurda takası<small>{hurdalar.length ? `${hurdalar.length} satır · tahsilata dahil` : 'Müşteriden alınan altın'}</small></span></summary>
                    {hurdalar.map((h, i) => {
                      const a = ayarlar?.ayarlar.find(x => x.ayar === h.ayar);
                      const d = ozet.hurdaDetay[i];
                      return <div className="satis-hurda-karti" key={i}>
                        <div className="satis-odeme-basligi"><strong>Hurda · {i + 1}</strong><button type="button" className="simge-dugme" aria-label={`${i + 1}. hurdayı kaldır`} onClick={() => setHurdalar(x => x.filter((_, j) => j !== i))}><Simge ad="sil" /></button></div>
                        <div className="satis-alan-izgarasi">
                          <Alan etiket="Ayar"><select value={h.ayar} onChange={e => setHurdalar(x => x.map((y, j) => j === i ? { ...y, ayar: e.target.value, milyem: '' } : y))}>{ayarlar?.ayarlar.map(a => <option key={a.ayar} value={a.ayar}>{a.ayar} ayar</option>)}</select></Alan>
                          <Alan etiket="Gram"><input inputMode="decimal" placeholder="Gram" value={h.gram} onChange={e => setHurdalar(x => x.map((y, j) => j === i ? { ...y, gram: e.target.value } : y))} /></Alan>
                          <Alan etiket="Milyem" genis><input inputMode="numeric" placeholder={`Milyem (${a?.hurdaMilyem ?? ''})`} value={h.milyem} onChange={e => setHurdalar(x => x.map((y, j) => j === i ? { ...y, milyem: e.target.value } : y))} /></Alan>
                        </div>
                        {d && <small className="satis-donusum">{hasYaz(d.has.toFixed(3))} · {tlYaz(d.tutar.toFixed(2))}</small>}
                      </div>;
                    })}
                    <button type="button" className="metin" disabled={!sepet.length} onClick={() => setHurdalar(h => [...h, { ayar: '22', gram: '', milyem: '' }])}>+ Hurda ekle</button>
                  </details>

                </div>
                <aside className="satis-odeme-sonucu" aria-label="Tahsilat özeti">
                  <div className="satis-toplam"><span>Satış toplamı</span><strong>{tlYaz(ozet.toplam.toFixed(2))}</strong></div>
                  <div className="satis-tahsilat-ozeti" aria-live="polite">
                    <div><span>Tahsil edilen{hurdalar.some(h => h.gram) ? ' · hurda dahil' : ''}</span><strong>{tlYaz(ozet.odenen.toFixed(2))}</strong></div>
                    <div className="satis-kalan"><span>{ozet.kalan.lt(0) ? (cariId ? 'Müşteri alacağı' : 'Para üstü') : (cariId || hizliCari) && kalanPozitif ? 'Müşteri hesabına yazılacak' : 'Kalan tutar'}</span><strong>{tlYaz(ozet.kalan.abs().toFixed(2))}</strong></div>
                    {(cariId || hizliCari && kalanPozitif) && !ozet.kalan.isZero() && <small>{seciliCari?.ad ?? (musteriAd || 'Müşteri adı gerekli')} · {kalanBirimi === 'HAS' ? 'Has altın hesabı' : 'TL hesabı'}</small>}
                  </div>
                  {!cariId && ozet.kalan.lt(0) && <Alan etiket="Para üstünün çıkacağı kasa"><HesapSecimi tur="kasa" birim="TRY" value={paraUstuHesapId} onChange={setParaUstuHesapId} /></Alan>}
                  {ozet.hatalar.map(h => <div className="uyari" key={h} role="alert">{h}</div>)}
                  {satisHatasi && <div className="uyari" role="alert">{satisHatasi}</div>}
                  {sepet.length > 0 && kalanPozitif && <div className="satis-vadeli-secim">
                    <button type="button" onClick={() => { if (!cariId) setHizliCari(true); if (musteriDetayi.current) musteriDetayi.current.open = true; }}>Kalanı sonra tahsil et</button>
                    <p className="satis-durum-notu">{cariId || hizliCari ? 'Kalan tutar müşteri borcu olarak saklanır. Sonraki ödeme Cariler → Tahsilat üzerinden bu satışa bağlanır.' : 'Ödeme ekleyin veya kalan borç için müşteri seçin.'}</p>
                  </div>}
                  {sepet.length > 0 && ozet.kalan.isZero() && !ozet.hatalar.length && <p className="satis-durum-notu tamam"><Simge ad="tik" />Ödeme tamam. Satışı kaydedebilirsiniz.</p>}
                </aside>
              </div>
              <footer className="satis-pencere-islemleri">
                <button type="button" onClick={() => setOdemeAcik(false)}>Ürünlere dön</button>
                <button type="button" className="birincil satis-tamamla" disabled={engel} onClick={() => void tamamla()}>{gonderiliyor ? 'Kaydediliyor…' : 'Satışı tamamla'}<Simge ad="tik" /></button>
              </footer>
              </div>
            </fieldset>
          </form>
        </dialog>, document.body)}
    </>
  );
}
