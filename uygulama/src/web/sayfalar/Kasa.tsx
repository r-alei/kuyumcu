// Kasa: güncel bakiye, gelir/gider/açılış, gün sonu ve sayım karşılaştırması.
import { useEffect, useState } from 'react';
import { KASA_TURLERI, type KasaGirdisi } from '../../shared/fis';
import { D, hassasiyetKontrol, negatifOlmayan } from '../../shared/sayi';
import { BIRIMLER, PARA_BIRIMLERI, type BirimKod } from '../../shared/tipler';
import type { ParaHesabi } from '../../shared/paraHesabi';
import { api } from '../api';
import { Baslik, Bos, miktarYaz, tlYaz, useBildirim, useVeri } from '../ortak';
import { RenkliSimge } from '../Simge';
import { AracSeridi, Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Secim, TabloKabi, Uyari, Yuzey } from '../kit';

interface GunSonu {
  hesapAdlari: Record<string, string>;
  guncelAnaKasa: Partial<Record<BirimKod, string>>;
  tarih: string;
  hesaplar: Record<string, Partial<Record<BirimKod, { giris: string; cikis: string; net: string }>>>;
  satisAdedi: number;
  satisToplam: string;
  brutSatisToplam: string;
  iptalSatisToplam: string;
  iadeSatisToplam: string;
  iptalAdedi: number;
  fisAdedi: number;
  tarihSonuKasa: Partial<Record<BirimKod, string>>;
  tarihSonuBanka: Partial<Record<BirimKod, string>>;
  guncelKasa: Partial<Record<BirimKod, string>>;
  guncelBanka: Partial<Record<BirimKod, string>>;
}

const bugun = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

/** TL dışındaki para birimlerini özet kartının altında kendi biriminde yazar. */
function Dovizler({ bakiye }: { bakiye: Partial<Record<BirimKod, string>> }) {
  return (
    <div className="muhasebe-doviz">
      {PARA_BIRIMLERI.filter(b => b !== 'TRY').map(b => <span key={b}>{miktarYaz(b, bakiye[b] ?? '0')}</span>)}
    </div>
  );
}

export function Kasa() {
  const bildir = useBildirim();
  const [tarih, setTarih] = useState(bugun());
  const gs = useVeri(() => api<GunSonu>(`/gunsonu?tarih=${tarih}`), [tarih]);
  const [f, setF] = useState<KasaGirdisi>({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '', aciklama: '' });
  const [surum, setSurum] = useState(0);
  const hesaplar = useVeri(() => api<ParaHesabi[]>('/para-hesaplari'), [surum]);
  const [sayilan, setSayilan] = useState('');
  const [sayimAciklama, setSayimAciklama] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [hareketAcik, setHareketAcik] = useState(false);
  useEffect(() => { setSayilan(''); setSayimAciklama(''); }, [tarih]);

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (mesgul) return;
    setMesgul(true);
    try {
      const fis = await api('/fis/kasa', { govde: f });
      bildir(`Fiş #${fis.no} kaydedildi.`);
      setF({ ...f, miktar: '', aciklama: '' });
      gs.yenile(); setSurum(s => s + 1);
    } catch (err) {
      bildir((err as Error).message, 'hata');
    } finally { setMesgul(false); }
  }

  const g = gs.veri?.tarih === tarih && !gs.hata ? gs.veri : null;
  const beklenenTl = D(g?.guncelAnaKasa.TRY ?? '0');
  const sayimKontrol = (() => {
    if (!sayilan) return { miktar: null, hata: null };
    try { return { miktar: hassasiyetKontrol(negatifOlmayan(sayilan, 'Sayılan tutar'), 2, 'Sayılan tutar'), hata: null }; }
    catch (err) { return { miktar: null, hata: (err as Error).message }; }
  })();
  const fark = sayimKontrol.miktar?.minus(beklenenTl) ?? null;

  async function farkiIsle() {
    if (tarih !== bugun()) { bildir('Sayım farkı bugüne yazılır; önce bugünü seçin.', 'hata'); return; }
    if (mesgul || !g || !fark || fark.isZero()) return;
    if (!sayimAciklama.trim()) { bildir('Sayım farkı için gerekçe yazın.', 'hata'); return; }
    setMesgul(true);
    try {
      await api('/fis/kasa', { govde: { tur: 'duzeltme', hesap: 'KASA', birim: 'TRY', miktar: fark.toFixed(2), beklenenBakiye: beklenenTl.toFixed(2), aciklama: `Kasa sayımı (${tarih}) · ${sayimAciklama.trim()}` } });
      bildir('Sayım farkı kasaya işlendi.');
      setSayilan('');
      setSayimAciklama('');
      gs.yenile(); setSurum(s => s + 1);
    } catch (err) {
      bildir((err as Error).message, 'hata');
      gs.yenile();
    } finally { setMesgul(false); }
  }

  const turSecenekleri = (Object.keys(KASA_TURLERI).filter(t => t === 'acilis' || t === 'duzeltme') as (keyof typeof KASA_TURLERI)[])
    .map(t => ({ deger: t, ad: KASA_TURLERI[t] }));
  const hesapSecenekleri = (hesaplar.veri ?? []).filter(h => h.aktif).map(h => ({ deger: h.id, ad: h.ad }));
  const birimSecenekleri = (hesaplar.veri?.find(h => h.id === f.hesap)?.birimler ?? PARA_BIRIMLERI).map(b => ({ deger: b, ad: BIRIMLER[b].ad }));

  return (
    <div className="muhasebe-sayfasi kasa-sayfasi">
      <Baslik
        baslik="Kasa ve gün sonu"
        sag={
          <div className="dugmeler">
            <a className="muhasebe-kisa-yol" href="#/muhasebe">Muhasebe özeti</a>
            <a className="muhasebe-kisa-yol" href="#/fisler">Fiş geçmişi</a>
            <a className="muhasebe-kisa-yol" href="#/kapanis">Dönem kapanışı</a>
            <Dugme tur="birincil" aria-expanded={hareketAcik} onClick={() => setHareketAcik(x => !x)}>
              {hareketAcik ? 'Hareket formunu kapat' : '+ Kasa hareketi'}
            </Dugme>
          </div>
        }
      />
      <AracSeridi
        duz
        etiket="Gün sonu araçları"
        sag={<span className="kasa-tarih-notu">{tarih === bugun() ? 'Bugünün hareketleri' : 'Seçilen tarihteki defter bakiyesi'}</span>}
      >
        <Alan etiket="Rapor tarihi">
          <Girdi type="date" value={tarih} disabled={mesgul} onChange={e => setTarih(e.target.value)} />
        </Alan>
        <Dugme disabled={mesgul || tarih === bugun()} onClick={() => setTarih(bugun())}>Bugün</Dugme>
        <Dugme disabled={mesgul} onClick={gs.yenile}>Yenile</Dugme>
      </AracSeridi>
      {gs.hata && <Uyari eylem={<Dugme onClick={gs.yenile}>Tekrar dene</Dugme>}>{gs.hata}</Uyari>}
      {!g && !gs.hata && <Yuzey><p className="aciklama" role="status">Gün sonu raporu yükleniyor…</p></Yuzey>}

      {g && (
        <div className="muhasebe-ozet-grid">
          <section className="muhasebe-ozet-karti">
            <RenkliSimge ad="kasa" ton="mavi" />
            <span>Kasa bakiyesi · {tarih}</span>
            <strong>{tlYaz(g.tarihSonuKasa.TRY ?? '0')}</strong>
            <Dovizler bakiye={g.tarihSonuKasa} />
          </section>
          <section className="muhasebe-ozet-karti">
            <RenkliSimge ad="banka" ton="mor" />
            <span>Banka bakiyesi · {tarih}</span>
            <strong>{tlYaz(g.tarihSonuBanka.TRY ?? '0')}</strong>
            <Dovizler bakiye={g.tarihSonuBanka} />
          </section>
          <section className="muhasebe-ozet-karti">
            <RenkliSimge ad="kurlar" ton="yesil" />
            <span>Net satış · {g.satisAdedi} satış</span>
            <strong>{tlYaz(g.satisToplam)}</strong>
            <small>Brüt {tlYaz(g.brutSatisToplam)} · İptal {tlYaz(g.iptalSatisToplam)} · İade {tlYaz(g.iadeSatisToplam)}</small>
          </section>
          <section className="muhasebe-ozet-karti altin">
            <RenkliSimge ad="fisler" ton="altin" />
            <span>Kaydedilen işlemler</span>
            <strong>{g.fisAdedi} fiş</strong>
            <a href="#/fisler">İşlem geçmişine git →</a>
          </section>
        </div>
      )}

      <div className={`kasa-calisma${hareketAcik ? ' hareket-acik' : ''}`}>
        <div>
          {g && (
            <Yuzey
              className="kasa-sayim"
              baslik={<span className="simgeli-baslik"><RenkliSimge ad="sayim" />Ana kasa sayımı</span>}
              sag={<span className="rozet notr">Bugün · TL</span>}
            >
              {tarih !== bugun() ? (
                <p className="aciklama">
                  Geçmiş gün raporu açık. Güncel ana kasayı saymak için{' '}
                  <Dugme tur="metin" onClick={() => setTarih(bugun())}>Bugünü seç</Dugme>
                </p>
              ) : (
                <>
                  <div className="kasa-sayim-ozet">
                    <span>Defterdeki nakit<strong>{tlYaz(beklenenTl.toFixed(2))}</strong></span>
                    <span>Sayım farkı<strong className={fark?.isZero() ? 'yesil-yazi' : 'kirmizi-yazi'}>{fark ? tlYaz(fark.toFixed(2)) : '—'}</strong></span>
                  </div>
                  <form onSubmit={e => { e.preventDefault(); void farkiIsle(); }}>
                    <Kume pasif={mesgul}>
                      <FormIzgarasi sutun={2}>
                        <Alan etiket="Sayılan nakit (TL)" hata={sayimKontrol.hata}>
                          <Girdi sayisal="ondalik" required value={sayilan} onChange={e => setSayilan(e.target.value)} placeholder="Kasadaki gerçek tutar" />
                        </Alan>
                        <Alan etiket="Farkın gerekçesi">
                          <Girdi required maxLength={400} value={sayimAciklama} onChange={e => setSayimAciklama(e.target.value)} placeholder="Farkı deftere yazacaksanız belirtin" />
                        </Alan>
                      </FormIzgarasi>
                      <DugmeGrubu hiza="yay">
                        <span className="aciklama">Farkı işlemek gerekçeli düzeltme fişi oluşturur.</span>
                        <Dugme type="submit" tur="birincil" disabled={!fark || fark.isZero() || !sayimAciklama.trim()}>
                          {mesgul ? 'Kaydediliyor…' : 'Sayım farkını işle'}
                        </Dugme>
                      </DugmeGrubu>
                    </Kume>
                  </form>
                </>
              )}
            </Yuzey>
          )}
          {g && (
            <Yuzey
              baslik={<span className="simgeli-baslik"><RenkliSimge ad="transfer" ton="mavi" />Hesap hareketleri</span>}
              sag={<span className="rozet notr">{tarih}</span>}
            >
              {!Object.keys(g.hesaplar).length ? (
                <Bos>Bu tarihte kasa/banka hareketi yok.</Bos>
              ) : (
                <TabloKabi kartli etiket="Hesap hareketleri tablosu">
                  <table className="tablo kasa-hareket-tablosu">
                    <thead>
                      <tr>
                        <th>Hesap</th>
                        <th className="sag">Giriş</th>
                        <th className="sag">Çıkış</th>
                        <th className="sag">Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(g.hesaplar).flatMap(([hesap, birimler]) =>
                        (Object.entries(birimler) as [BirimKod, { giris: string; cikis: string; net: string }][]).map(([b, x]) => (
                          <tr key={hesap + b}>
                            <td>
                              <div className="kasa-hesap-kimlik">
                                <span className={`kasa-hesap-rozet ${hesap === 'KASA' ? 'kasa' : 'banka'}`}>
                                  {hesap === 'KASA' ? 'KS' : 'BN'}
                                </span>
                                <div>
                                  <strong>{g.hesapAdlari[hesap] ?? hesap}</strong>
                                  <small>{BIRIMLER[b].ad}</small>
                                </div>
                              </div>
                            </td>
                            <td className="sag" data-etiket="Giriş"><span className="kasa-deger-giris">+{miktarYaz(b, x.giris)}</span></td>
                            <td className="sag" data-etiket="Çıkış"><span className={`kasa-deger-cikis${D(x.cikis).gt(0) ? ' aktif' : ''}`}>{D(x.cikis).gt(0) ? '−' : ''}{miktarYaz(b, x.cikis)}</span></td>
                            <td className="sag tutar" data-etiket="Net"><span className={`kasa-net-hap ${D(x.net).lt(0) ? 'eksi' : 'arti'}`}>{miktarYaz(b, x.net)}</span></td>
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                </TabloKabi>
              )}
            </Yuzey>
          )}
        </div>
        {hareketAcik && (
          <Yuzey className="kasa-hareket-formu" onSubmit={kaydet} baslik="Kasa hareketi" sag={<span className="rozet notr">Bugün · {bugun()}</span>}>
            <Kume pasif={mesgul || !hesaplar.veri || !!hesaplar.hata}>
              <FormIzgarasi sutun={2}>
                <Alan etiket="Tür">
                  <Secim secenekler={turSecenekleri} value={f.tur} onChange={e => setF({ ...f, tur: e.target.value as KasaGirdisi['tur'] })} />
                </Alan>
                <Alan etiket="Birim">
                  <Secim secenekler={birimSecenekleri} value={f.birim} onChange={e => setF({ ...f, birim: e.target.value as BirimKod })} />
                </Alan>
                <Alan etiket="Hesap">
                  <Secim
                    required
                    bos="Hesap seçin"
                    secenekler={hesapSecenekleri}
                    value={f.hesap}
                    onChange={e => {
                      const h = hesaplar.veri?.find(h => h.id === e.target.value);
                      setF({ ...f, hesap: e.target.value, birim: h?.birimler.some(b => b === f.birim) ? f.birim : h?.birimler[0] ?? 'TRY', miktar: '' });
                    }}
                  />
                </Alan>
                <Alan etiket="Miktar" ipucu={f.tur === 'duzeltme' ? 'Eksiltmek için başına − yazın' : undefined}>
                  <Girdi sayisal="ondalik" required value={f.miktar} onChange={e => setF({ ...f, miktar: e.target.value })} />
                </Alan>
                <Alan etiket="Açıklama" genis>
                  <Girdi required maxLength={500} value={f.aciklama} onChange={e => setF({ ...f, aciklama: e.target.value })} placeholder="Örn. ilk açılış, sayım farkı gerekçesi" />
                </Alan>
              </FormIzgarasi>
              <DugmeGrubu hiza="yay">
                <span className="aciklama">Açılış ve düzeltme bugüne yazılır · <a href="#/giderler">Gelir / giderler</a></span>
                <Dugme type="submit" tur="birincil">{mesgul ? 'Kaydediliyor…' : 'Hareketi kaydet'}</Dugme>
              </DugmeGrubu>
            </Kume>
            {hesaplar.hata && <Uyari eylem={<Dugme onClick={hesaplar.yenile}>Hesapları tekrar yükle</Dugme>}>{hesaplar.hata}</Uyari>}
          </Yuzey>
        )}
      </div>
    </div>
  );
}
