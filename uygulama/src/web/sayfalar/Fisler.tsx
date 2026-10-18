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

const hesapAdi = (h: string) => (h === 'KASA' ? 'Kasa' : h === 'BANKA' ? 'Banka/POS' : h.startsWith('CARI:') ? 'Cari' : h);

export function Fisler() {
  const bildir = useBildirim();
  const [tarih, setTarih] = useState('');
  const [bitis,setBitis]=useState('');
  const [fisNo,setFisNo]=useState('');
  const [sayfa,setSayfa]=useState(1);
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

  const filtreVar = !!(tarih || bitis || fisNo);
  const tutar = (f: FisOzeti) => {
    if (f.tur === 'satis') return tlYaz(f.ozet.toplam);
    if (f.ozet.olcuDuzeltme) return `${hasYaz((f.ozet.olcuDuzeltme as OlcuDuzeltmesi).hasFark)} fark`;
    if(f.tur==='gelirGider')return miktarYaz(f.ozet.birim,f.ozet.miktar);
    if (f.tur === 'malAlis') return miktarYaz(f.ozet.birim, f.ozet.toplam);
    if (f.ozet.birim && f.ozet.miktar) return miktarYaz(f.ozet.birim, f.ozet.miktar);
    if (f.ozet.has) return `${f.ozet.has} has`;
    return '';
  };

  return (
    <div className="muhasebe-sayfasi fisler-sayfasi">
      <Baslik baslik="Fişler" sag={<SimgeIslem ad="yenile" etiket="Yenile" onClick={liste.yenile} />} />
      <div className="bolum-rehberi"><RenkliSimge ad="fisler" ton="mavi" /><div><strong>İşlem geçmişi</strong><p>Satış, tahsilat, alış ve diğer kayıtları bulun. Ayrıntıdan hareketleri inceleyin; satış fişini açıp yazdırın.</p></div>{liste.veri && !liste.hata && <span className="rozet notr">{liste.veri.toplam} fiş</span>}</div>
      <AracSeridi etiket="Fiş filtreleri" sag={filtreVar && <Dugme tur="metin" onClick={() => {setTarih('');setBitis('');setFisNo('');setSayfa(1);}}>Filtreleri temizle</Dugme>}>
        <Alan etiket="Başlangıç"><Girdi aria-label="Fiş başlangıç tarihi" type="date" value={tarih} onChange={(e) => {setTarih(e.target.value);setSayfa(1);}} /></Alan>
        <Alan etiket="Bitiş"><Girdi aria-label="Fiş bitiş tarihi" type="date" value={bitis} onChange={(e) => {setBitis(e.target.value);setSayfa(1);}} /></Alan>
        <Alan etiket="Fiş numarası"><Girdi aria-label="Fiş numarası" sayisal="tam" value={fisNo} onChange={e=>{if(/^\d{0,9}$/.test(e.target.value)){setFisNo(e.target.value.replace(/^0+/,''));setSayfa(1);}}} /></Alan>
      </AracSeridi>
      <Yuzey>
        {liste.hata ? (
          <Uyari eylem={<Dugme onClick={liste.yenile}>Tekrar dene</Dugme>}>{liste.hata}</Uyari>
        ) : liste.veri === null ? (
          <p role="status">Fişler yükleniyor…</p>
        ) : !liste.veri.kayitlar.length ? (
          <Bos>Fiş yok.</Bos>
        ) : (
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
              {liste.veri.kayitlar.map((f) => {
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
        )}
        {liste.veri && <div className="liste-sayfalama" aria-label="Fiş sayfaları"><span>{liste.veri.toplam} fiş · Sayfa {liste.veri.sayfa} / {liste.veri.sayfaAdedi}</span><Dugme disabled={liste.veri.sayfa<=1} onClick={()=>{setSayfa(liste.veri!.sayfa-1);setAcik(null);}}>Önceki</Dugme><Dugme disabled={liste.veri.sayfa>=liste.veri.sayfaAdedi} onClick={()=>{setSayfa(liste.veri!.sayfa+1);setAcik(null);}}>Sonraki</Dugme></div>}
      </Yuzey>
      {ciktiFis && <FisCiktisi fis={ciktiFis} onKapat={() => setCiktiFis(null)} />}
    </div>
  );
}
