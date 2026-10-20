// Kasa ve banka hesapları: hesap kartları, hesap düzenleme ve aynı birimde hesaplar arası transfer.
import { useState } from 'react';
import type { ParaHesabi, ParaHesabiGirdisi } from '../shared/paraHesabi';
import { api } from './api';
import { miktarYaz, useBildirim, useVeri } from './ortak';
import { RenkliSimge } from './Simge';
import { useKimlik } from './KimlikKapisi';
import { Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Onay, Secim, Uyari, Yuzey } from './kit';

const BIRIMLER = ['TRY', 'USD', 'EUR'] as const;
type HesapFormu = ParaHesabiGirdisi & { id: string; aktif: boolean };
const yeni = (): HesapFormu => ({ id: '', ad: '', tur: 'kasa', birimler: ['TRY'], negatifIzin: false, aktif: true });

export function ParaHesapPaneli({ surum, onDegisti }: { surum: number; onDegisti: () => void }) {
  const k = useKimlik(), yonetici = !k || k.rol === 'yonetici';
  const bildir = useBildirim();
  const [tik, setTik] = useState(0);
  const veri = useVeri(() => api<ParaHesabi[]>('/para-hesaplari'), [tik, surum]);
  const [f, setF] = useState<HesapFormu | null>(null);
  const [transferAcik, setTransferAcik] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [t, setT] = useState({ kaynak: 'KASA', hedef: 'BANKA', birim: 'TRY', miktar: '', aciklama: '' });
  const kaynak = veri.veri?.find(k => k.id === t.kaynak), hedef = veri.veri?.find(k => k.id === t.hedef);

  async function hesapKaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!f) return;
    setMesgul(true);
    try {
      const { id, aktif, ...g } = f;
      await api(id ? `/para-hesaplari/${id}` : '/para-hesaplari', { method: id ? 'PUT' : 'POST', govde: id ? { ...g, aktif } : g });
      setF(null); setTik(x => x + 1); onDegisti(); bildir('Para hesabı kaydedildi.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  async function transferKaydet(e: React.FormEvent) {
    e.preventDefault();
    setMesgul(true);
    try {
      const fis = await api('/fis/transfer', { govde: t });
      setT({ ...t, miktar: '', aciklama: '' }); setTik(x => x + 1); onDegisti(); bildir(`Transfer #${fis.no} kaydedildi.`);
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  const etkinHesaplar = (veri.veri ?? []).filter(h => h.aktif).map(h => ({ deger: h.id, ad: h.ad }));

  return (
    <Yuzey
      baslik={<span className="simgeli-baslik"><RenkliSimge ad="banka" ton="mavi" />Para hesapları</span>}
      sag={
        <div className="dugmeler">
          <Dugme tur={transferAcik ? 'ikincil' : 'birincil'} simge="transfer" onClick={() => setTransferAcik(a => !a)}>
            {transferAcik ? 'Transferi kapat' : 'Hesaplar arası transfer'}
          </Dugme>
          {yonetici && <Dugme onClick={() => setF(yeni())}>+ Hesap</Dugme>}
        </div>
      }
    >
      <p className="aciklama">Nakit kasalarınızı ve banka hesaplarınızı ayrı izleyin. Aynı para biriminde hesaplar arası transfer yapabilirsiniz.</p>
      <details className="hesap-transfer" open={transferAcik} onToggle={e => setTransferAcik((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>Hesaplar arasında transfer</summary>
        <p className="aciklama">Aynı para birimi kaynaktan düşer, hedefe eklenir. Gelir ve gider değildir; kur dönüşümü yapılmaz.</p>
        <form onSubmit={transferKaydet}>
          <Kume pasif={mesgul}>
            <FormIzgarasi sutun={3}>
              <Alan etiket="Kaynak">
                <Secim required bos="Seçin" secenekler={etkinHesaplar} value={kaynak?.aktif ? t.kaynak : ''} onChange={e => setT({ ...t, kaynak: e.target.value })} />
              </Alan>
              <Alan etiket="Hedef">
                <Secim required bos="Seçin" secenekler={etkinHesaplar} value={hedef?.aktif ? t.hedef : ''} onChange={e => setT({ ...t, hedef: e.target.value })} />
              </Alan>
              <Alan etiket="Birim">
                <Secim
                  required
                  bos="Seçin"
                  secenekler={BIRIMLER.filter(b => kaynak?.birimler.includes(b) && hedef?.birimler.includes(b)).map(b => ({ deger: b, ad: b }))}
                  value={t.birim}
                  onChange={e => setT({ ...t, birim: e.target.value })}
                />
              </Alan>
              <Alan etiket="Miktar">
                <Girdi sayisal="ondalik" required value={t.miktar} onChange={e => setT({ ...t, miktar: e.target.value })} />
              </Alan>
              <Alan etiket="Açıklama">
                <Girdi required maxLength={500} value={t.aciklama} onChange={e => setT({ ...t, aciklama: e.target.value })} />
              </Alan>
            </FormIzgarasi>
            <DugmeGrubu>
              <Dugme type="submit" tur="birincil">Transferi kaydet</Dugme>
            </DugmeGrubu>
          </Kume>
        </form>
      </details>
      {veri.hata
        ? <Uyari eylem={<Dugme onClick={veri.yenile}>Tekrar dene</Dugme>}>{veri.hata}</Uyari>
        : veri.veri === null ? <p className="aciklama" role="status">Hesaplar yükleniyor…</p>
        : !veri.veri.length ? <p className="aciklama">Henüz para hesabı yok.</p> : null}
      <div className="hesap-kartlari">
        {(veri.veri ?? []).map(h => (
          <article key={h.id} className={`hesap-karti${h.aktif ? '' : ' hesap-kapali'}`}>
            <div className="hesap-karti-ust">
              <RenkliSimge ad={h.tur === 'kasa' ? 'kasa' : 'banka'} ton={h.tur === 'kasa' ? 'altin' : 'mavi'} />
              <span className="rozet notr">{h.aktif ? 'Etkin' : 'Kapalı'}</span>
            </div>
            <h3>{h.ad}</h3>
            <p className="aciklama">{h.tur === 'kasa' ? 'Nakit kasası' : 'Banka hesabı'}</p>
            <div className="hesap-bakiyeleri">
              {h.birimler.map(b => <div key={b}><span>{b === 'TRY' ? 'TL' : b}</span><strong>{miktarYaz(b, h.bakiye[b] ?? '0')}</strong></div>)}
            </div>
            <footer>
              <small>{h.negatifIzin ? 'Negatif bakiye izinli' : 'Yetersiz bakiyede işlem durdurulur'}</small>
              {yonetici && (
                <Dugme
                  tur="simge"
                  simge="duzenle"
                  etiket={`${h.ad} hesabını düzenle`}
                  onClick={() => setF({ id: h.id, ad: h.ad, tur: h.tur, birimler: h.birimler, negatifIzin: h.negatifIzin, aktif: h.aktif })}
                />
              )}
            </footer>
          </article>
        ))}
      </div>

      {f && (
        <form onSubmit={hesapKaydet}>
          <Kume pasif={mesgul} baslik={f.id ? 'Hesap düzenle' : 'Yeni hesap'}>
            <FormIzgarasi sutun={f.id ? 4 : 3}>
              <Alan etiket="Ad">
                <Girdi required maxLength={100} value={f.ad} onChange={e => setF({ ...f, ad: e.target.value })} />
              </Alan>
              <Alan etiket="Tür">
                <Secim
                  disabled={!!f.id}
                  value={f.tur}
                  onChange={e => setF({ ...f, tur: e.target.value as 'kasa' | 'banka' })}
                  secenekler={[{ deger: 'kasa', ad: 'Kasa' }, { deger: 'banka', ad: 'Banka' }]}
                />
              </Alan>
              <Alan etiket="Negatif bakiye">
                <Secim
                  value={String(f.negatifIzin)}
                  onChange={e => setF({ ...f, negatifIzin: e.target.value === 'true' })}
                  secenekler={[{ deger: 'false', ad: 'İzin verme' }, { deger: 'true', ad: 'İzin ver' }]}
                />
              </Alan>
              {f.id && (
                <Alan etiket="Durum">
                  <Secim
                    value={String(f.aktif)}
                    onChange={e => setF({ ...f, aktif: e.target.value === 'true' })}
                    secenekler={[{ deger: 'true', ad: 'Etkin' }, { deger: 'false', ad: 'Kapalı · bakiye sıfır olmalı' }]}
                  />
                </Alan>
              )}
            </FormIzgarasi>
            <Kume baslik="Para birimleri">
              <DugmeGrubu>
                {BIRIMLER.map(b => (
                  <Onay
                    key={b}
                    etiket={b}
                    checked={f.birimler.includes(b)}
                    onChange={e => setF({ ...f, birimler: e.target.checked ? [...f.birimler, b] : f.birimler.filter(x => x !== b) })}
                  />
                ))}
              </DugmeGrubu>
            </Kume>
            <DugmeGrubu hiza="son">
              <Dugme onClick={() => setF(null)}>Vazgeç</Dugme>
              <Dugme type="submit" tur="birincil">Kaydet</Dugme>
            </DugmeGrubu>
          </Kume>
        </form>
      )}

    </Yuzey>
  );
}
