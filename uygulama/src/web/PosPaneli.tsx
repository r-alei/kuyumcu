// POS: terminal tanımları, bekleyen kart taksitleri ve gerçek banka yatışının kesinleştirilmesi.
import { useState } from 'react';
import type { PosTerminal, PosTaksit } from '../shared/pos';
import { trSayiMetni, D } from '../shared/sayi';
import { api } from './api';
import { tlYaz, useVeri, useBildirim } from './ortak';
import { HesapSecimi } from './HesapSecimi';
import { useKimlik } from './KimlikKapisi';
import { Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Onay, TabloKabi, Uyari, Yuzey } from './kit';

const bos = (): PosTerminal => ({ id: '', ad: '', bankaId: 'BANKA', komisyon: '0', blokeGun: 1, aktif: true });
type Yatis = { taksitId: string; bankaId: string; brut: string; komisyon: string; aciklama: string };

export function PosPaneli({ surum, onDegisti }: { surum: number; onDegisti: () => void }) {
  const k = useKimlik(), yonetici = !k || k.rol === 'yonetici', bildir = useBildirim();
  const terminal = useVeri(() => api<PosTerminal[]>('/pos/terminaller'), [surum]), taksit = useVeri(() => api<PosTaksit[]>('/pos/taksitler'), [surum]);
  const rapor = useVeri(() => api<{ bekleyenBrutTL: string; gercekKomisyonTL: string; netYatisTL: string }>('/pos/rapor'), [surum]);
  const [f, setF] = useState<PosTerminal | null>(null), [yat, setYat] = useState<Yatis | null>(null), [mesgul, setMesgul] = useState(false), [tamam, setTamam] = useState(false);

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!f || mesgul) return;
    setMesgul(true);
    try {
      const { id, ...g } = f;
      await api('/pos/terminaller' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', govde: { ...g, komisyon: trSayiMetni(g.komisyon) } });
      setF(null); onDegisti(); bildir('POS terminali kaydedildi.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  async function yatis(e: React.FormEvent) {
    e.preventDefault();
    if (!yat || mesgul) return;
    setMesgul(true);
    try {
      await api('/fis/pos-yatis', { govde: { ...yat, brut: trSayiMetni(yat.brut), komisyon: trSayiMetni(yat.komisyon) } });
      setYat(null); onDegisti(); bildir('POS bekleyen alacak kapatıldı; net tutar bankaya, gerçek komisyon ayrı kayda yazıldı.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  const satirlar = (taksit.veri ?? []).filter(t => tamam || D(t.kalanBrut).gt(0));
  const netYatis = (y: Yatis) => {
    try { return tlYaz(D(trSayiMetni(y.brut) ?? '').minus(trSayiMetni(y.komisyon) ?? '').toFixed(2)); } catch { return '—'; }
  };

  return (
    <Yuzey baslik="POS tahsilatları" sag={yonetici && <Dugme onClick={() => setF(bos())}>Terminal ekle</Dugme>}>
      <p className="aciklama">Kart çekimi önce bekleyen alacaktır. Banka ekstresindeki gerçek yatışla net tutar ve komisyon kesinleşir.</p>
      {rapor.veri && (
        <div className="pos-ozet">
          <strong>Bekleyen brüt: {tlYaz(rapor.veri.bekleyenBrutTL)}</strong>
          <span>Gerçek komisyon: {tlYaz(rapor.veri.gercekKomisyonTL)}</span>
          <span>Net banka yatışı: {tlYaz(rapor.veri.netYatisTL)}</span>
        </div>
      )}
      {(terminal.hata || taksit.hata) && <Uyari>{terminal.hata || taksit.hata}</Uyari>}
      {yonetici && !!terminal.veri?.length && (
        <DugmeGrubu>
          {terminal.veri.map(t => <Dugme key={t.id} onClick={() => setF(t)}>{t.ad}{!t.aktif ? ' · kapalı' : ''} · düzenle</Dugme>)}
        </DugmeGrubu>
      )}
      {f && (
        <form onSubmit={kaydet}>
          <Kume baslik={f.id ? 'Terminali düzenle' : 'Yeni terminal'}>
            <FormIzgarasi sutun={4}>
              <Alan etiket="Terminal adı">
                <Girdi required maxLength={100} value={f.ad} onChange={e => setF({ ...f, ad: e.target.value })} />
              </Alan>
              <Alan etiket="Banka hesabı">
                <HesapSecimi tur="banka" birim="TRY" value={f.bankaId} onChange={bankaId => setF({ ...f, bankaId: bankaId ?? '' })} />
              </Alan>
              <Alan etiket="Beklenen komisyon (%)">
                <Girdi sayisal="ondalik" required value={f.komisyon} onChange={e => setF({ ...f, komisyon: e.target.value })} />
              </Alan>
              <Alan etiket="İlk yatış için bloke (takvim günü)">
                <Girdi sayisal="tam" type="number" required min={0} max={365} value={f.blokeGun} onChange={e => setF({ ...f, blokeGun: Number(e.target.value) })} />
              </Alan>
            </FormIzgarasi>
            <Onay etiket="Etkin" checked={f.aktif} onChange={e => setF({ ...f, aktif: e.target.checked })} />
            <p className="aciklama">
              Sonraki taksitler aylık tahmin edilir. Hafta sonu/tatil kaydırması veya bankanın taksitli komisyon tarifesi otomatik uygulanmaz. Eski tahsilatlar kendi koşul kopyasını korur.
            </p>
            <DugmeGrubu>
              <Dugme type="submit" tur="birincil" disabled={mesgul}>Kaydet</Dugme>
              <Dugme onClick={() => setF(null)}>Vazgeç</Dugme>
            </DugmeGrubu>
          </Kume>
        </form>
      )}
      <div className="pos-liste-secimi">
        <Onay etiket="Tamamlanan taksitleri de göster" checked={tamam} onChange={e => setTamam(e.target.checked)} />
      </div>
      {!satirlar.length ? (
        <p className="aciklama">Bekleyen POS tahsilatı yok.</p>
      ) : (
        <TabloKabi etiket="POS taksitleri">
          <table className="tablo">
            <thead>
              <tr>
                <th>Satış / terminal</th>
                <th>Beklenen tarih</th>
                <th>Taksit</th>
                <th className="sag">Brüt</th>
                <th className="sag">Beklenen komisyon / net</th>
                <th className="sag">Yatan brüt / gerçek komisyon</th>
                <th className="sag">Kalan</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {satirlar.map(t => (
                <tr key={t.id}>
                  <td>#{t.fisNo}<small>{t.terminalAd}</small></td>
                  <td>{t.beklenenTarih}</td>
                  <td>{t.sira}/{t.taksit}</td>
                  <td className="sag">{tlYaz(t.brut)}</td>
                  <td className="sag">{tlYaz(t.beklenenKomisyon)}<small>{tlYaz(t.beklenenNet)}</small></td>
                  <td className="sag">{tlYaz(t.yatanBrut)}<small>{tlYaz(t.gercekKomisyon)}</small></td>
                  <td className="sag">{tlYaz(t.kalanBrut)}</td>
                  <td>
                    {D(t.kalanBrut).gt(0) && (
                      <Dugme
                        onClick={() => setYat({ taksitId: t.id, bankaId: t.bankaId, brut: t.kalanBrut, komisyon: D(t.beklenenKomisyon).times(t.kalanBrut).div(t.brut).toFixed(2), aciklama: '' })}
                      >
                        Yatış kaydet
                      </Dugme>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TabloKabi>
      )}
      {yat && (
        <form onSubmit={yatis}>
          <Kume baslik="Gerçek banka yatışı">
            <FormIzgarasi sutun={4}>
              <Alan etiket="Banka hesabı">
                <HesapSecimi tur="banka" birim="TRY" value={yat.bankaId} onChange={bankaId => setYat({ ...yat, bankaId: bankaId ?? '' })} />
              </Alan>
              <Alan etiket="Kapanan brüt TL">
                <Girdi sayisal="ondalik" required value={yat.brut} onChange={e => setYat({ ...yat, brut: e.target.value })} />
              </Alan>
              <Alan etiket="Gerçek kesilen komisyon TL">
                <Girdi sayisal="ondalik" required value={yat.komisyon} onChange={e => setYat({ ...yat, komisyon: e.target.value })} />
              </Alan>
              <Alan etiket="Ekstre referansı / açıklama">
                <Girdi required maxLength={500} value={yat.aciklama} onChange={e => setYat({ ...yat, aciklama: e.target.value })} />
              </Alan>
            </FormIzgarasi>
            <p className="aciklama">
              Bankaya yazılacak net: {netYatis(yat)}. Kısmi yatış yapılabilir. Kayıt bugünün tarihiyle yazılır. Kaydetmeden önce ekstreyi kontrol edin.
            </p>
            <DugmeGrubu>
              <Dugme type="submit" tur="birincil" disabled={mesgul}>Yatışı kesinleştir</Dugme>
              <Dugme onClick={() => setYat(null)}>Vazgeç</Dugme>
            </DugmeGrubu>
          </Kume>
        </form>
      )}
    </Yuzey>
  );
}
