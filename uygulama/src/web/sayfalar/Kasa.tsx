// Kasa: güncel bakiye, gelir/gider/açılış, gün sonu ve sayım karşılaştırması.
import { useEffect, useId, useState } from 'react';
import { KASA_TURLERI, type KasaGirdisi } from '../../shared/fis';
import { D, hassasiyetKontrol, negatifOlmayan } from '../../shared/sayi';
import { BIRIMLER, PARA_BIRIMLERI, type BirimKod } from '../../shared/tipler';
import type { ParaHesabi } from '../../shared/paraHesabi';
import { api } from '../api';
import { Baslik, miktarYaz, tlYaz, useBildirim, useVeri } from '../ortak';
import { AracSeridi, Alan, BosDurum, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Olcu, OlcuSeridi, Pencere, Sayfa, Secim, TabloKabi, Uyari, Yuzey } from '../kit';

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

/** TL dışındaki sıfır olmayan para bakiyelerini özet ölçüsünün alt satırı için tek satırda yazar. */
function dovizYazi(bakiye: Partial<Record<BirimKod, string>>) {
  const satir = PARA_BIRIMLERI.filter(b => b !== 'TRY' && !D(bakiye[b] ?? '0').isZero()).map(b => miktarYaz(b, bakiye[b]!));
  return satir.length ? satir.join(' · ') : undefined;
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
  const hareketFormu = useId();
  useEffect(() => { setSayilan(''); setSayimAciklama(''); }, [tarih]);

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (mesgul) return;
    setMesgul(true);
    try {
      const fis = await api('/fis/kasa', { govde: f });
      bildir(`Fiş #${fis.no} kaydedildi.`);
      setF({ ...f, miktar: '', aciklama: '' });
      setHareketAcik(false);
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

  const iptalIade = g ? D(g.iptalSatisToplam).plus(g.iadeSatisToplam) : D(0);

  return (
    <Sayfa className="muhasebe-sayfasi kasa-sayfasi">
      <Baslik baslik="Kasa ve gün sonu" sag={<Dugme tur="birincil" simge="arti" onClick={() => setHareketAcik(true)}>Kasa hareketi</Dugme>} />
      <AracSeridi duz etiket="Rapor tarihi">
        <Alan etiket="Rapor tarihi">
          <Girdi type="date" value={tarih} disabled={mesgul} onChange={e => setTarih(e.target.value)} />
        </Alan>
        {tarih !== bugun() && <Dugme disabled={mesgul} onClick={() => setTarih(bugun())}>Bugüne dön</Dugme>}
      </AracSeridi>
      {gs.hata && <Uyari eylem={<Dugme onClick={gs.yenile}>Tekrar dene</Dugme>}>{gs.hata}</Uyari>}
      {!g && !gs.hata && <Yuzey><p className="aciklama" role="status">Gün sonu raporu yükleniyor…</p></Yuzey>}

      {g && (
        <OlcuSeridi etiket="Gün sonu özeti">
          <Olcu etiket="Kasa bakiyesi" deger={tlYaz(g.tarihSonuKasa.TRY ?? '0')} alt={dovizYazi(g.tarihSonuKasa)} gorsel="ozet-nakit" ton="mavi" />
          <Olcu etiket="Banka bakiyesi" deger={tlYaz(g.tarihSonuBanka.TRY ?? '0')} alt={dovizYazi(g.tarihSonuBanka)} gorsel="ozet-banka" ton="mor" />
          <Olcu
            etiket="Net satış"
            deger={tlYaz(g.satisToplam)}
            alt={`${g.satisAdedi} satış · ${g.fisAdedi} fiş${iptalIade.gt(0) ? ` · İptal/iade ${tlYaz(iptalIade.toFixed(2))}` : ''}`}
            gorsel="ozet-satis"
            ton="yesil"
          />
        </OlcuSeridi>
      )}

      {g && (
        <div className="kasa-calisma">
          <Yuzey className="kasa-sayim" baslik="Ana kasa sayımı">
            {tarih !== bugun() ? (
              <p className="aciklama">Ana kasa sayımı yalnız bugün için yapılır.</p>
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
                    <DugmeGrubu hiza="son">
                      <Dugme type="submit" tur="birincil" disabled={!fark || fark.isZero() || !sayimAciklama.trim()}>
                        {mesgul ? 'Kaydediliyor…' : 'Sayım farkını işle'}
                      </Dugme>
                    </DugmeGrubu>
                  </Kume>
                </form>
              </>
            )}
          </Yuzey>
          <Yuzey baslik="Hesap hareketleri">
            {!Object.keys(g.hesaplar).length ? (
              <BosDurum gorsel="durum-fis" baslik="Bu tarihte kasa/banka hareketi yok" />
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
        </div>
      )}

      <Pencere
        acik={hareketAcik}
        baslik="Kasa hareketi"
        aciklama="Açılış ve düzeltme bugüne yazılır."
        onKapat={() => setHareketAcik(false)}
        kilitli={mesgul}
        alt={<>
          <Dugme disabled={mesgul} onClick={() => setHareketAcik(false)}>Vazgeç</Dugme>
          <Dugme type="submit" form={hareketFormu} tur="birincil" disabled={mesgul || !hesaplar.veri || !!hesaplar.hata}>{mesgul ? 'Kaydediliyor…' : 'Hareketi kaydet'}</Dugme>
        </>}
      >
        <form id={hareketFormu} onSubmit={kaydet}>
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
          </Kume>
          {hesaplar.hata && <Uyari eylem={<Dugme onClick={hesaplar.yenile}>Hesapları tekrar yükle</Dugme>}>{hesaplar.hata}</Uyari>}
        </form>
      </Pencere>
    </Sayfa>
  );
}
