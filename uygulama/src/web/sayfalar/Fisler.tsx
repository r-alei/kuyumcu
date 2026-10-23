// Fişler: bütün işlemlerin listesi, ayrıntısı ve iptal (ters fiş). Görünüm: fisler.css.
import { RenkliSimge, Simge, SimgeIslem } from '../Simge';
import { Fragment, useState } from 'react';
import { BIRIMLER, FIS_TURLERI, type Fis, type FisTur } from '../../shared/tipler';
import { api } from '../api';
import { Baslik, Bos, miktarYaz, tlYaz, useBildirim, useVeri, zamanYaz } from '../ortak';
import { IadeFormu } from '../IadeFormu';
import { BelgeEkleri } from '../BelgeEkleri';
import { DegisimFormu } from '../DegisimFormu';
import type { OlcuDuzeltmesi } from '../../shared/urunOlcu';
import { gramYaz, hasYaz } from '../ortak';
import { FisCiktisi, SatisFisDetayi, satisFisOdemeBilgisi } from '../FisCiktisi';
import { D } from '../../shared/sayi';
import { AracSeridi, Alan, Dugme, Girdi, TabloKabi, Uyari, Yuzey } from '../kit';

interface FisOzeti {
  degisimId?: string | null;
  id: string;
  no: number;
  tur: FisTur;
  cariAd: string | null;
  zaman: string;
  aciklama: string;
  ozet: Record<string, any>;
  tersFisId: string | null;
  tersEdilenFisId: string | null;
}

const FIS_SIMGELERI: Record<FisTur, string> = {
  satis: 'tezgah', iade: 'iade', malAlis: 'malalisi', cari: 'cariler', cariAcilis: 'belge',
  kasa: 'kasa', stokGiris: 'urunler', stokDuzeltme: 'stokduzelt', ters: 'iptal',
  urunOlcu: 'ayarlar', gelirGider: 'giderler', posYatis: 'kart', transfer: 'transfer',
};

const FIS_KODLARI: Record<FisTur, string> = {
  satis: 'ST', iade: 'İA', malAlis: 'AL', cari: 'CR', cariAcilis: 'DV',
  kasa: 'KS', stokGiris: 'SG', stokDuzeltme: 'SD', ters: 'İP',
  urunOlcu: 'ÖL', gelirGider: 'GG', posYatis: 'PS', transfer: 'TR',
};

const DURUM_HAPLARI = [
  { id: 'tumu', ad: 'Tümü' },
  { id: 'satis', ad: 'Satış' },
  { id: 'cari', ad: 'Cari & Tahsilat' },
  { id: 'kasaAlis', ad: 'Mal Alışı & Kasa' },
  { id: 'iadeIptal', ad: 'İade & İptal' },
] as const;
type DurumFiltre = (typeof DURUM_HAPLARI)[number]['id'];

const hesapAdi = (h: string) => (h === 'KASA' ? 'Kasa' : h === 'BANKA' ? 'Banka/POS' : h.startsWith('CARI:') ? 'Cari' : h);

export function Fisler() {
  const bildir = useBildirim();
  const [tarih, setTarih] = useState('');
  const [bitis,setBitis]=useState('');
  const [fisNo,setFisNo]=useState('');
  const [sayfa,setSayfa]=useState(1);
  const [durumFiltre, setDurumFiltre] = useState<DurumFiltre>('tumu');
  const liste = useVeri(() => api<{kayitlar:FisOzeti[];toplam:number;sayfa:number;sayfaAdedi:number}>(`/fisler?limit=50&sayfa=${sayfa}${tarih ? `&baslangic=${tarih}` : ''}${bitis ? `&bitis=${bitis}` : ''}${fisNo ? `&no=${fisNo}` : ''}`), [tarih,bitis,fisNo,sayfa]);
  const [acik, setAcik] = useState<string | null>(null);
  const detay = useVeri(() => (acik ? api<Fis>(`/fis/${acik}`) : Promise.resolve(null)), [acik]);
  const [ciktiFis, setCiktiFis] = useState<Fis | null>(null);
  const [ciktiYukleniyor, setCiktiYukleniyor] = useState(false);

  async function fisGoster(id: string) {
    setCiktiYukleniyor(true);
    try { setCiktiFis(await api<Fis>(`/fis/${id}`)); }
    catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setCiktiYukleniyor(false); }
  }

  async function iptal(f: FisOzeti) {
    const neden = prompt(`${f.degisimId ? 'Bağlı değişimin iade ve satış fişleri birlikte' : 'Fiş #'+f.no} iptal edilecek. Tüm hareketlerin tersi kaydedilir, asıl fiş silinmez.\n\nİptal nedeni:`);
    if (neden === null) return;
    try {
      if(f.degisimId) { await api(`/fis/degisim/${f.degisimId}/iptal`, {govde:{aciklama:neden}}); bildir('Değişimin iade ve yeni satış fişleri birlikte iptal edildi.'); }
      else { const t = await api<Fis>(`/fis/${f.id}/ters`, { govde: { aciklama: neden } }); bildir(`Fiş #${f.no} iptal edildi (iptal fişi #${t.no}).`); }
      liste.yenile();
      detay.yenile();
    } catch (e) {
      bildir((e as Error).message, 'hata');
    }
  }

  const filtreVar = !!(tarih || bitis || fisNo || durumFiltre !== 'tumu');
  const tutar = (f: FisOzeti) => {
    if (f.tur === 'satis') return tlYaz(f.ozet.toplam);
    if (f.ozet.olcuDuzeltme) return `${hasYaz((f.ozet.olcuDuzeltme as OlcuDuzeltmesi).hasFark)} fark`;
    if(f.tur==='gelirGider')return miktarYaz(f.ozet.birim,f.ozet.miktar);
    if (f.tur === 'malAlis') return miktarYaz(f.ozet.birim, f.ozet.toplam);
    if (f.ozet.birim && f.ozet.miktar) return miktarYaz(f.ozet.birim, f.ozet.miktar);
    if (f.ozet.has) return `${f.ozet.has} has`;
    return '';
  };

  const suzulenKayitlar = (liste.veri?.kayitlar ?? []).filter((f) => {
    if (durumFiltre === 'tumu') return true;
    if (durumFiltre === 'satis') return f.tur === 'satis';
    if (durumFiltre === 'cari') return f.tur === 'cari' || f.tur === 'cariAcilis';
    if (durumFiltre === 'kasaAlis') return f.tur === 'malAlis' || f.tur === 'kasa' || f.tur === 'gelirGider' || f.tur === 'posYatis' || f.tur === 'transfer' || f.tur === 'stokGiris' || f.tur === 'stokDuzeltme' || f.tur === 'urunOlcu';
    if (durumFiltre === 'iadeIptal') return f.tur === 'iade' || f.tur === 'ters' || !!f.tersFisId;
    return true;
  });

  return (
    <div className="muhasebe-sayfasi fisler-sayfasi">
      <Baslik baslik="Fişler" sag={<div className="dugmeler"><a className="muhasebe-kisa-yol" href="#/muhasebe">Muhasebe özeti</a>{liste.veri && !liste.hata && <span className="rozet notr">{liste.veri.toplam} fiş</span>}<SimgeIslem ad="yenile" etiket="Yenile" onClick={liste.yenile} /></div>} />
      <div className="fis-durum-haplari" role="group" aria-label="Fiş durumu ve türü">
        {DURUM_HAPLARI.map((h) => (
          <button
            key={h.id}
            type="button"
            className={`fis-durum-hapi${durumFiltre === h.id ? ' aktif' : ''}`}
            aria-pressed={durumFiltre === h.id}
            onClick={() => setDurumFiltre(h.id)}
          >
            {h.ad}
          </button>
        ))}
      </div>
      <AracSeridi duz etiket="Fiş filtreleri" sag={filtreVar && <Dugme tur="metin" onClick={() => {setTarih('');setBitis('');setFisNo('');setDurumFiltre('tumu');setSayfa(1);}}>Filtreleri temizle</Dugme>}>
        <Alan etiket="Başlangıç"><Girdi aria-label="Fiş başlangıç tarihi" type="date" value={tarih} onChange={(e) => {setTarih(e.target.value);setSayfa(1);}} /></Alan>
        <Alan etiket="Bitiş"><Girdi aria-label="Fiş bitiş tarihi" type="date" value={bitis} onChange={(e) => {setBitis(e.target.value);setSayfa(1);}} /></Alan>
        <Alan etiket="Fiş numarası"><Girdi aria-label="Fiş numarası" sayisal="tam" value={fisNo} onChange={e=>{if(/^\d{0,9}$/.test(e.target.value)){setFisNo(e.target.value.replace(/^0+/,''));setSayfa(1);}}} /></Alan>
      </AracSeridi>
      <Yuzey>
        {liste.hata ? (
          <Uyari eylem={<Dugme onClick={liste.yenile}>Tekrar dene</Dugme>}>{liste.hata}</Uyari>
        ) : liste.veri === null ? (
          <p role="status">Fişler yükleniyor…</p>
        ) : !suzulenKayitlar.length ? (
          <Bos>Fiş yok.</Bos>
        ) : (
          <>
            <div className="fis-kart-izgarasi">
              {suzulenKayitlar.slice(0, 6).map((f) => {
                const odeme = f.tur === 'satis' ? satisFisOdemeBilgisi(f) : null;
                const zumrutMu = f.tur === 'satis' || f.tur === 'cari' || f.tur === 'cariAcilis' || f.tur === 'posYatis';
                const satirlar = Array.isArray(f.ozet.satirlar) ? (f.ozet.satirlar as Record<string, any>[]) : [];
                const durumSinifi = f.tersFisId || f.tur === 'ters' ? 'iptal' : f.ozet.kalanYazilan ? 'kalanli' : 'tamam';
                const durumYazi = f.tersFisId || f.tur === 'ters' ? '↺ İptal' : f.ozet.kalanYazilan ? '◷ Kalanlı' : '✓ Tamamlandı';
                const durumAlt = f.tersFisId || f.tur === 'ters' ? '• Ters kayıt' : f.ozet.kalanYazilan ? '• Açık bakiye' : '• Ödeme tamamlandı';
                const zamanTarih = new Date(f.zaman);
                const gecerliZaman = !Number.isNaN(zamanTarih.getTime());
                return (
                  <article key={f.id} className={`fis-siparis-karti${f.tersFisId ? ' soluk' : ''}`}>
                    <div className="fis-karti-ust">
                      <span className={`fis-karti-kod ${zumrutMu ? 'zumrut' : 'altin'}`}>{FIS_KODLARI[f.tur] ?? `#${f.no}`}</span>
                      <div className="fis-karti-baslik">
                        <strong>{f.ozet.musteri?.ad ?? f.cariAd ?? (f.tur === 'satis' ? 'Perakende Müşteri' : FIS_TURLERI[f.tur])}</strong>
                        <small>Fiş #{f.no} / {FIS_TURLERI[f.tur]}</small>
                      </div>
                      <div className="fis-karti-durum">
                        <span className={`fis-karti-durum-hap ${durumSinifi}`}>{durumYazi}</span>
                        <small>{durumAlt}</small>
                      </div>
                    </div>
                    <div className="fis-karti-zaman">
                      <span>{gecerliZaman ? zamanTarih.toLocaleDateString('tr-TR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : f.zaman}</span>
                      <span>{gecerliZaman ? zamanTarih.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                    </div>
                    <div className="fis-karti-kalemler">
                      <div className="fis-karti-kalem-baslik">
                        <span>Kalem / Açıklama</span>
                        <span>Birim</span>
                        <span className="sag">Tutar</span>
                      </div>
                      {satirlar.length > 0 ? (
                        <>
                          {satirlar.slice(0, 3).map((k, idx) => (
                            <div className="fis-karti-kalem-satir" key={idx}>
                              <span>{String(k.ad || k.aciklama || FIS_TURLERI[f.tur])}</span>
                              <span>{String(k.miktar ?? (k.gram ? `${k.gram} g` : '1'))}</span>
                              <strong className="sag">{k.tutar ? tlYaz(String(k.tutar)) : k.bedel ? miktarYaz(f.ozet.birim ?? 'TRY', String(k.bedel)) : (tutar(f) || '—')}</strong>
                            </div>
                          ))}
                          {satirlar.length > 3 && <div className="fis-karti-fazla">+{satirlar.length - 3} kalem daha</div>}
                        </>
                      ) : (
                        <>
                          <div className="fis-karti-kalem-satir">
                            <span>{f.aciklama || FIS_TURLERI[f.tur]}</span>
                            <span>{f.ozet.birim && BIRIMLER[f.ozet.birim as keyof typeof BIRIMLER] ? BIRIMLER[f.ozet.birim as keyof typeof BIRIMLER].kisa : 'TL'}</span>
                            <strong className="sag">{tutar(f) || '—'}</strong>
                          </div>
                          {odeme && (
                            <div className="fis-karti-kalem-satir">
                              <span>Tahsil edilen</span>
                              <span>TL</span>
                              <strong className="sag">{tlYaz(odeme.yeniOdemeTL)}</strong>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                    <div className="fis-karti-toplam">
                      <span>Toplam</span>
                      <strong>{tutar(f) || '—'}</strong>
                    </div>
                    <div className="fis-karti-alt">
                      <button type="button" className="fis-karti-detay-dugme" onClick={() => setAcik(acik === f.id ? null : f.id)}>
                        Detayları Gör
                      </button>
                      <button
                        type="button"
                        className="fis-karti-yazdir-dugme"
                        disabled={f.tur === 'satis' && ciktiYukleniyor}
                        onClick={() => {
                          if (f.tur === 'satis') void fisGoster(f.id);
                          else setAcik(acik === f.id ? null : f.id);
                        }}
                      >
                        {f.tur === 'satis' ? 'Fişi Yazdır' : 'İncele'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          <TabloKabi kartli etiket="Fiş listesi"><table className="tablo fis-tablosu">
            <thead>
              <tr>
                <th>No</th>
                <th>Tür</th>
                <th>Cari / açıklama</th>
                <th className="sag">Tutar</th>
                <th className="sag">Ödeme · satış anı</th>
                <th><span className="yalniz-okuyucu">İşlemler</span></th>
              </tr>
            </thead>
            <tbody>
              {suzulenKayitlar.map((f) => {
                const odeme = f.tur === 'satis' ? satisFisOdemeBilgisi(f) : null;
                return (
                <Fragment key={f.id}>
                  <tr className={`tiklanir fis-satiri ${f.tersFisId ? 'soluk' : ''}`} onClick={() => setAcik(acik === f.id ? null : f.id)}>
                    <td className="fis-no">
                      #{f.no}
                      <small>{zamanYaz(f.zaman)}</small>
                    </td>
                    <td className="fis-tur-hucre">
                      <span className={`fis-tur fis-tur-${f.tur}`}><Simge ad={FIS_SIMGELERI[f.tur]} />{FIS_TURLERI[f.tur]}</span>{f.degisimId && <small>Ürün değişimine bağlı</small>}
                      {f.tersFisId && <small className="kirmizi-yazi">İptal edildi</small>}
                    </td>
                    <td className="fis-kisi">
                      {f.ozet.musteri?.ad ?? f.cariAd ?? (f.tur === 'satis' ? 'Perakende' : '—')}
                      <small>{f.aciklama}</small>
                    </td>
                    <td className="sag tutar fis-tutar" data-etiket="Tutar">{tutar(f)}</td>
                    <td className="sag fis-odeme" data-etiket="Ödeme · satış anı">{odeme ? <><span>{tlYaz(odeme.yeniOdemeTL)} alındı</span>{D(odeme.iadeKarsiligiTL).gt(0) && <small>{tlYaz(odeme.iadeKarsiligiTL)} iade karşılığı</small>}<small>{f.ozet.kalanYazilan ? `${miktarYaz(f.ozet.kalanYazilan.birim, D(f.ozet.kalanYazilan.miktar).abs().toString())} ${D(f.ozet.kalanYazilan.miktar).lt(0) ? 'müşteri alacağı' : 'kalan'}` : 'Kalan yok'}{D(String(f.ozet.paraUstu ?? '0')).gt(0) ? ` · ${tlYaz(f.ozet.paraUstu)} para üstü` : ''}</small></> : '—'}</td>
                    <td className="sag fis-islemler">
                      <div className="dugmeler">
                      <SimgeIslem ad="gor" etiket="Ayrıntı" onClick={e => { e.stopPropagation(); setAcik(acik === f.id ? null : f.id); }} aria-expanded={acik === f.id} />
                      {f.tur === 'satis' && <SimgeIslem ad="fisler" etiket="Fişi göster" disabled={ciktiYukleniyor} onClick={e => { e.stopPropagation(); void fisGoster(f.id); }} />}
                      {!f.tersFisId && f.tur !== 'ters' && (
                        <SimgeIslem ad="iptal" etiket={f.degisimId ? 'Değişimi iptal et' : 'İptal et'}
                          className="tehlike"
                          onClick={(e) => {
                            e.stopPropagation();
                            void iptal(f);
                          }}
                        />
                      )}
                      </div>
                    </td>
                  </tr>
                  {acik === f.id && detay.veri?.id === f.id && (
                    <tr className="detay-satir">
                      <td colSpan={6}>
                        <SatisFisDetayi fis={detay.veri} />
                        <div className="iki-kolon fis-hareketleri">
                          <div>
                            <h3>Defter hareketleri</h3>
                            {detay.veri.hareketler.length ? (
                              detay.veri.hareketler.map((h, i) => (
                                <div className="liste-satir" key={i}>
                                  <span>
                                    {String((detay.veri?.ozet.hesapAdlari as Record<string,string> | undefined)?.[h.hesap] ?? hesapAdi(h.hesap))} · {h.aciklama}
                                  </span>
                                  <strong>{miktarYaz(h.birim, h.miktar)}</strong>
                                </div>
                              ))
                            ) : (
                              <p className="aciklama">Yok</p>
                            )}
                          </div>
                          <div>
                            <h3>Stok hareketleri</h3>
                            {!!detay.veri.ozet.olcuDuzeltme && (()=>{const d=detay.veri.ozet.olcuDuzeltme as OlcuDuzeltmesi;return <div><h3>Ölçü düzeltmesi</h3><p>{d.ad} · {d.barkod}</p><p>{gramYaz(d.once.gram,3)} / {d.once.ayar} ayar / {d.once.milyem} milyem → {gramYaz(d.sonra.gram,3)} / {d.sonra.ayar} ayar / {d.sonra.milyem} milyem</p><p>Stok has farkı: {hasYaz(d.hasFark)}. Adet ve alış maliyeti değişmedi.</p></div>;})()}
                            {detay.veri.stokHareketleri.length ? (
                              detay.veri.stokHareketleri.map((s, i) => (
                                <div className="liste-satir" key={i}>
                                  <span>{s.aciklama}</span>
                                  <strong>{Number(s.miktar) > 0 ? '+' : ''}{s.miktar}</strong>
                                </div>
                              ))
                            ) : (
                              <p className="aciklama">Yok</p>
                            )}
                            <h3>Kullanılan kurlar</h3>
                            {detay.veri.tur === 'malAlis' && <p className="aciklama">Belge: {String(detay.veri.ozet.belgeNo || '—')} · Alış maliyeti: {tlYaz(String(detay.veri.ozet.toplamTL))}</p>}
                            {detay.veri.tur === 'satis' && <>
                              <h3>Satış anındaki alış maliyetleri</h3>
                              {((detay.veri.ozet.satirlar ?? []) as { ad: string; maliyet?: { toplamTL: string } | null }[]).map((k, i) => <div className="liste-satir" key={i}><span>{k.ad}</span><strong>{k.maliyet ? tlYaz(k.maliyet.toplamTL) : 'Bilinmiyor'}</strong></div>)}
                            </>}
                            <p className="aciklama">
                              {Object.values(detay.veri.kurlar)
                                .map((k) => `${BIRIMLER[k!.kod].kisa}: ${k!.alis} / ${k!.satis}`)
                                .join(' · ') || '—'}
                            </p>
                          </div>
                        </div>
                        <BelgeEkleri key={detay.veri.id} fisId={detay.veri.id}/>
                        <DegisimFormu fis={detay.veri} onDegisti={() => { liste.yenile(); detay.yenile(); }} />
                        <IadeFormu fis={detay.veri} onDegisti={() => { liste.yenile(); detay.yenile(); }} />
                      </td>
                    </tr>
                  )}
                </Fragment>
                );
              })}
            </tbody>
          </table></TabloKabi>
          </>
        )}
        {liste.veri && <div className="liste-sayfalama" aria-label="Fiş sayfaları"><span>{liste.veri.toplam} fiş · Sayfa {liste.veri.sayfa} / {liste.veri.sayfaAdedi}</span><Dugme disabled={liste.veri.sayfa<=1} onClick={()=>{setSayfa(liste.veri!.sayfa-1);setAcik(null);}}>Önceki</Dugme><Dugme disabled={liste.veri.sayfa>=liste.veri.sayfaAdedi} onClick={()=>{setSayfa(liste.veri!.sayfa+1);setAcik(null);}}>Sonraki</Dugme></div>}
      </Yuzey>
      {ciktiFis && <FisCiktisi fis={ciktiFis} onKapat={() => setCiktiFis(null)} />}
    </div>
  );
}
