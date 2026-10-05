// Tezgâh: barkod okut → güncel kurla fiyat → hurda, karma ödeme → tek tuşla fiş.
import { useEffect, useMemo, useRef, useState } from 'react';
import { alisTl, hurdaDegeri } from '../../shared/fiyat';
import { D, SIFIR, sayi, tl } from '../../shared/sayi';
import { BIRIMLER, PARA_BIRIMLERI, ZIYNET_BIRIMLERI, type BirimKod, type Cari, type Fis, type UrunDurumlu } from '../../shared/tipler';
import type { FiyatSonucu } from '../../shared/fiyat';
import { api } from '../api';
import { PosSecimi } from '../PosSecimi';
import { HesapSecimi } from '../HesapSecimi';
import { Alan, Baslik, Bos, bakiyeYaz, gramYaz, hasYaz, miktarYaz, tlYaz, useBildirim, useDurum } from '../ortak';
import { Simge } from '../Simge';

interface SepetSatiri {
  urun: UrunDurumlu;
  fiyat: FiyatSonucu;
  miktar: number;
}
interface HurdaSatiri {
  ayar: string;
  gram: string;
  milyem: string;
}
interface OdemeSatiri {
  posTerminalId?:string; taksit?:number;
  hesapId?:string;
  yontem: 'nakit' | 'banka' | 'pos';
  birim: BirimKod;
  miktar: string;
}

const ODEME_BIRIMLERI: BirimKod[] = [...PARA_BIRIMLERI, ...ZIYNET_BIRIMLERI];

export function Tezgah() {
  const { durum, yenile } = useDurum();
  const bildir = useBildirim();
  const barkodRef = useRef<HTMLInputElement>(null);
  const [barkod, setBarkod] = useState('');
  const [sepet, setSepet] = useState<SepetSatiri[]>([]);
  const [hurdalar, setHurdalar] = useState<HurdaSatiri[]>([]);
  const [paraUstuHesapId,setParaUstuHesapId]=useState<string|undefined>();
  const [odemeler, setOdemeler] = useState<OdemeSatiri[]>([]);
  const [cariler, setCariler] = useState<(Cari & { bakiye: Record<string, string> })[]>([]);
  const [cariId, setCariId] = useState('');
  const [kalanBirimi, setKalanBirimi] = useState<'TRY' | 'HAS'>('TRY');
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [sonFis, setSonFis] = useState<Fis | null>(null);

  useEffect(() => {
    api('/cariler').then(setCariler).catch(() => {});
    barkodRef.current?.focus();
  }, []);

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
    const kod = barkod.trim();
    if (!kod) return;
    setBarkod('');
    try {
      const r = await api<{ urun: UrunDurumlu; fiyat: FiyatSonucu | null; fiyatHata: string | null }>(`/barkod/${encodeURIComponent(kod)}`);
      if (!r.fiyat) return bildir(r.fiyatHata ?? 'Fiyat hesaplanamadı.', 'hata');
      if (D(r.urun.miktar).lte(0)) return bildir(`${r.urun.ad} stokta görünmüyor.`, 'hata');
      setSepet((s) => {
        const var_ = s.find((x) => x.urun.id === r.urun.id);
        if (var_) {
          if (r.urun.tur === 'tekil') {
            bildir('Bu parça zaten sepette.', 'hata');
            return s;
          }
          return s.map((x) => (x.urun.id === r.urun.id ? { ...x, miktar: x.miktar + 1, fiyat: r.fiyat! } : x));
        }
        return [...s, { urun: r.urun, fiyat: r.fiyat!, miktar: 1 }];
      });
      setSonFis(null);
    } catch (err) {
      bildir((err as Error).message, 'hata');
    } finally {
      barkodRef.current?.focus();
    }
  }

  function temizle() {
    setSepet([]);
    setHurdalar([]);
    setOdemeler([]);
    setCariId('');
    setKalanBirimi('TRY');
    barkodRef.current?.focus();
  }

  function kalaniKapat(yontem: 'nakit' | 'banka' | 'pos') {
    if (ozet.kalan.lte(0)) return;
    setOdemeler((o) => [...o, { yontem, birim: 'TRY', miktar: ozet.kalan.toFixed(2) }]);
  }

  async function tamamla() {
    setGonderiliyor(true);
    try {
      const fis = await api<Fis>('/fis/satis', {
        govde: {
          cariId: cariId || null,
          kalemler: sepet.map((s) => ({ urunId: s.urun.id, miktar: String(s.miktar), beklenenTutar: s.fiyat.tutar })),
          hurdalar: hurdalar.filter((h) => h.gram).map((h) => ({ ayar: h.ayar, gram: h.gram, milyem: h.milyem || undefined })),
          paraUstuHesapId,
          odemeler: odemeler.filter((o) => o.miktar),
          kalanBirimi,
        },
      });
      setSonFis(fis);
      bildir(`Fiş #${fis.no} kaydedildi.`);
      temizle();
      api('/cariler').then(setCariler).catch(() => {});
    } catch (e) {
      bildir((e as Error).message, 'hata');
      void yenile();
    } finally {
      setGonderiliyor(false);
    }
  }

  const seciliCari = cariler.find((c) => c.id === cariId);
  const kalanPozitif = ozet.kalan.gt(0);
  const engel = !sepet.length || gonderiliyor || ozet.hatalar.length > 0 || (!cariId && kalanPozitif);

  return (
    <>
      <Baslik ust="MAĞAZANIN KALBİ · SATIŞ" baslik="Tezgâh" aciklama="Bir okutmayla başlayın. Ürün, hurda ve ödeme; aynı çalışma alanında." />

      <form onSubmit={okut} className="barkod-formu">
        <Simge ad="barkod" />
        <input
          ref={barkodRef}
          value={barkod}
          onChange={(e) => setBarkod(e.target.value)}
          placeholder="Barkod okutun veya yazıp Enter'a basın"
          autoComplete="off"
          aria-label="Barkod"
        />
        <button className="birincil">Ürünü getir <Simge ad="ok" /></button>
      </form>

      {sonFis && (
        <div className="panel basari-panel">
          <strong>Fiş #{sonFis.no} kaydedildi.</strong> Toplam {tlYaz(String(sonFis.ozet.toplam))}
          {D(String(sonFis.ozet.paraUstu ?? '0')).gt(0) && <> · Para üstü <strong>{tlYaz(String(sonFis.ozet.paraUstu))}</strong></>}
          {sonFis.ozet.kalanYazilan ? (
            <> · Cariye yazılan: {miktarYaz((sonFis.ozet.kalanYazilan as any).birim, (sonFis.ozet.kalanYazilan as any).miktar)}</>
          ) : null}
        </div>
      )}

      <div className="iki-kolon tezgah-yuzeyi">
        <section className="panel sepet-bolumu">
          <div className="islem-baslik"><span>01</span><h2>Ürünler</h2><small>{sepet.length ? `${sepet.length} satır` : 'Yeni satış'}</small></div>
          {!sepet.length ? (
            <div className="sepet-bos"><Simge ad="barkod" /><h3>İlk parçayı okutun.</h3><p>Güncel fiyatı burada görün,<br />ödemeyi sağ taraftan tamamlayın.</p><a href="#/urunler">Ürünlere göz at <Simge ad="ok" /></a></div>
          ) : (
            <table className="tablo">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th>Hesap</th>
                  <th className="sag">Tutar</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sepet.map((s) => (
                  <tr key={s.urun.id}>
                    <td>
                      <strong>{s.urun.ad}</strong>
                      <small>
                        {s.urun.barkod}
                        {s.urun.tur === 'tekil' && <> · {gramYaz(s.urun.gram)} · {s.urun.ayar} ayar</>}
                      </small>
                    </td>
                    <td>
                      <small>{s.fiyat.aciklama}</small>
                      {s.urun.tur === 'adet' && (
                        <span className="adet">
                          <button type="button" onClick={() => setSepet((x) => x.map((y) => (y.urun.id === s.urun.id ? { ...y, miktar: Math.max(1, y.miktar - 1) } : y)))}>−</button>
                          {s.miktar}
                          <button type="button" onClick={() => setSepet((x) => x.map((y) => (y.urun.id === s.urun.id ? { ...y, miktar: Math.min(Number(s.urun.miktar), y.miktar + 1) } : y)))}>+</button>
                        </span>
                      )}
                    </td>
                    <td className="sag tutar">{tlYaz(D(s.fiyat.tutar).times(s.miktar).toFixed(2))}</td>
                    <td>
                      <button type="button" className="sil" onClick={() => setSepet((x) => x.filter((y) => y.urun.id !== s.urun.id))} aria-label="Sepetten çıkar">
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="bolum-baslik">
            <h3>Müşteriden hurda</h3>
            <button type="button" onClick={() => setHurdalar((h) => [...h, { ayar: '22', gram: '', milyem: '' }])}>+ Hurda ekle</button>
          </div>
          {hurdalar.map((h, i) => {
            const a = ayarlar?.ayarlar.find((x) => x.ayar === h.ayar);
            const d = ozet.hurdaDetay[i];
            return (
              <div className="satir-form" key={i}>
                <select value={h.ayar} onChange={(e) => setHurdalar((x) => x.map((y, j) => (j === i ? { ...y, ayar: e.target.value, milyem: '' } : y)))}>
                  {ayarlar?.ayarlar.map((a) => (
                    <option key={a.ayar} value={a.ayar}>
                      {a.ayar} ayar
                    </option>
                  ))}
                </select>
                <input inputMode="decimal" placeholder="Gram" value={h.gram} onChange={(e) => setHurdalar((x) => x.map((y, j) => (j === i ? { ...y, gram: e.target.value } : y)))} />
                <input inputMode="numeric" placeholder={`Milyem (${a?.hurdaMilyem ?? ''})`} value={h.milyem} onChange={(e) => setHurdalar((x) => x.map((y, j) => (j === i ? { ...y, milyem: e.target.value } : y)))} />
                <span className="satir-sonuc">{d ? `${hasYaz(d.has.toFixed(3))} = ${tlYaz(d.tutar.toFixed(2))}` : ''}</span>
                <button type="button" className="sil" onClick={() => setHurdalar((x) => x.filter((_, j) => j !== i))}>×</button>
              </div>
            );
          })}
        </section>

        <section className="panel odeme-bolumu">
          <div className="islem-baslik"><span>02</span><h2>Müşteri ve ödeme</h2></div>
          <Alan etiket="Müşteri (cari)" ipucu={seciliCari ? `Bakiye: ${bakiyeYaz(seciliCari.bakiye as any)}` : 'Perakende: ödeme tam alınmalı.'}>
            <select value={cariId} onChange={(e) => setCariId(e.target.value)}>
              <option value="">Perakende müşteri</option>
              {cariler.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ad}
                  {c.telefon ? ` · ${c.telefon}` : ''}
                </option>
              ))}
            </select>
          </Alan>

          <div className="bolum-baslik">
            <h3>Ödemeler</h3>
            <div className="dugmeler">
              <button type="button" onClick={() => setOdemeler((o) => [...o, { yontem: 'nakit', birim: 'TRY', miktar: '' }])}>+ Ödeme</button>
              <button type="button" disabled={!kalanPozitif} onClick={() => kalaniKapat('nakit')}>Kalanı nakit</button>
              <button type="button" disabled={!kalanPozitif} onClick={() => kalaniKapat('pos')}>Kalanı POS</button>
            </div>
          </div>
          <Alan etiket="Para üstü / nakit fark hesabı"><HesapSecimi tur="kasa" birim="TRY" value={paraUstuHesapId} onChange={setParaUstuHesapId}/></Alan>
          {odemeler.map((o, i) => (
            <div className="satir-form" key={i}>
              <select value={o.yontem} onChange={(e) => setOdemeler((x) => x.map((y, j) => (j === i ? { ...y, hesapId:undefined,posTerminalId:undefined,taksit:undefined, yontem: e.target.value as any, birim: 'TRY' } : y)))}>
                <option value="nakit">Nakit / elden</option>
                <option value="banka">Banka / havale</option><option value="pos">POS / kart</option>
              </select>
              <select value={o.birim} onChange={(e) => setOdemeler((x) => x.map((y, j) => (j === i ? { ...y, hesapId:undefined, birim: e.target.value as BirimKod } : y)))}>
                {(o.yontem==='pos'?['TRY'] as BirimKod[]:o.yontem === 'banka' ? PARA_BIRIMLERI : ODEME_BIRIMLERI).map((b) => (
                  <option key={b} value={b}>
                    {BIRIMLER[b].ad}
                  </option>
                ))}
              </select>
              {o.yontem==='pos'&&<><PosSecimi value={o.posTerminalId} onChange={posTerminalId=>setOdemeler(x=>x.map((y,j)=>j===i?{...y,posTerminalId}:y))}/><input type="number" aria-label="Taksit sayısı" min={1} max={36} value={o.taksit??1} onChange={e=>setOdemeler(x=>x.map((y,j)=>j===i?{...y,taksit:Number(e.target.value)}:y))}/></>}
              {o.yontem!=='pos'&&PARA_BIRIMLERI.includes(o.birim as any)&&<HesapSecimi tur={o.yontem==='banka'?'banka':'kasa'} birim={o.birim} value={o.hesapId} onChange={hesapId=>setOdemeler(x=>x.map((y,j)=>j===i?{...y,hesapId}:y))}/>}
              <input inputMode="decimal" placeholder="Miktar" value={o.miktar} onChange={(e) => setOdemeler((x) => x.map((y, j) => (j === i ? { ...y, miktar: e.target.value } : y)))} />
              <span className="satir-sonuc">{o.birim !== 'TRY' && ozet.odemeDetay[i] ? `= ${tlYaz(ozet.odemeDetay[i]!.toFixed(2))}` : ''}</span>
              <button type="button" className="sil" onClick={() => setOdemeler((x) => x.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}

          <div className="ozet">
            <div>
              <span>Toplam</span>
              <strong>{tlYaz(ozet.toplam.toFixed(2))}</strong>
            </div>
            <div>
              <span>Alınan (hurda + ödeme)</span>
              <strong>{tlYaz(ozet.odenen.toFixed(2))}</strong>
            </div>
            <div className={`ozet-kalan ${ozet.kalan.lt(0) ? 'eksi' : ''}`}>
              <span>{ozet.kalan.lt(0) ? (cariId ? 'Müşteri alacağı' : 'Para üstü') : 'Kalan'}</span>
              <strong>{tlYaz(ozet.kalan.abs().toFixed(2))}</strong>
            </div>
          </div>

          {cariId && !ozet.kalan.isZero() && (
            <Alan etiket="Kalan cariye nasıl yazılsın?">
              <div className="secenekler">
                <label>
                  <input type="radio" checked={kalanBirimi === 'TRY'} onChange={() => setKalanBirimi('TRY')} /> TL olarak
                </label>
                <label>
                  <input type="radio" checked={kalanBirimi === 'HAS'} onChange={() => setKalanBirimi('HAS')} /> Has altın olarak
                  {kurlar.HAS && ` (≈ ${hasYaz(ozet.kalan.div(kurlar.HAS.satis).toFixed(3))})`}
                </label>
              </div>
            </Alan>
          )}

          {ozet.hatalar.map((h) => (
            <div className="uyari" key={h}>
              {h}
            </div>
          ))}
          {!cariId && kalanPozitif && <div className="uyari">Perakende satışta kalan sıfır olmalı. Ödeme ekleyin veya müşteri seçin.</div>}

          <div className="dugmeler sag">
            <button type="button" onClick={temizle}>Temizle</button>
            <button type="button" className="birincil buyuk" disabled={engel} onClick={tamamla}>
              {gonderiliyor ? 'Kaydediliyor…' : 'Satışı tamamla'}
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
