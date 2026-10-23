// Gün/dönem kapanışı: sayım ve ekstre karşılaştırması, tarih kilidi ve saklanan kapanış kopyaları.
import { useEffect, useState } from 'react';
import type { ParaHesabi } from '../shared/paraHesabi';
import type { Kapanis, TarihliDefter } from '../shared/kapanis';
import { BIRIMLER, type BirimKod } from '../shared/tipler';
import { D, sayi } from '../shared/sayi';
import { api } from './api';
import { Baslik, miktarYaz, useBildirim, useVeri, zamanYaz } from './ortak';
import { useKimlik } from './KimlikKapisi';
import { KapanisKopyasi } from './KapanisKopyasi';
import { Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, TabloKabi, Uyari, Yuzey } from './kit';

const bugun = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

export function KapanisPaneli({ surum, onDegisti }: { surum: number; onDegisti: () => void }) {
  const bildir = useBildirim(); const k = useKimlik(); const [tik, setTik] = useState(0);
  const [tarih, setTarih] = useState(bugun);
  const liste = useVeri(() => api<Kapanis[]>('/kapanislar'), [tik, surum]);
  const defter = useVeri(() => api<TarihliDefter>(`/tarihli-defter?tarih=${tarih}`), [tarih, tik, surum]);
  const hesaplar = useVeri(() => api<ParaHesabi[]>('/para-hesaplari'), [surum, tik]);
  const guncelDefter = defter.veri?.tarih === tarih && !defter.hata ? defter.veri : null;
  const hazir = !!guncelDefter && !!hesaplar.veri && !!liste.veri && !hesaplar.hata && !liste.hata;
  const ayir = (key: string) => [key.slice(0, key.lastIndexOf(':')), key.slice(key.lastIndexOf(':') + 1)];
  const [baslangic, setBaslangic] = useState(tarih); const [sayim, setSayim] = useState<Record<string, string>>({});
  const [aciklama, setAciklama] = useState(''); const [farkAciklama, setFarkAciklama] = useState(''); const [mesgul, setMesgul] = useState(false);
  useEffect(() => { setBaslangic(tarih); setSayim({}); }, [tarih]);
  const zorunlu = new Set(['KASA:TRY']);
  for (const hesap of (hesaplar.veri ?? []).map(h => h.id))
    for (const [birim, m] of Object.entries(guncelDefter?.hesapBakiyeleri[hesap] ?? {}))
      if (!D(m!).isZero()) zorunlu.add(hesap + ':' + birim);
  const kapali = (liste.veri ?? []).filter(g => g.kapali && g.baslangic <= tarih && g.bitis >= tarih);
  const oku = (v: string) => { try { return sayi(v, 'Sayım'); } catch { return null; } };

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (mesgul) return;
    if (!hazir) { bildir('Kapanış için seçilen tarih defteri ve hesaplar yüklenmeli.', 'hata'); return; }
    setMesgul(true);
    try {
      const r = await api<Kapanis>('/fis/kapanis', {
        govde: {
          baslangic, bitis: tarih,
          sayim: [...zorunlu].map(key => { const [hesap, birim] = ayir(key); return { hesap, birim, miktar: sayim[key] ?? '' }; }),
          aciklama, farkAciklama,
        },
      });
      bildir(`${r.baslangic} – ${r.bitis} kapatıldı.`); setTik(x => x + 1); setSayim({}); setAciklama(''); setFarkAciklama(''); onDegisti();
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  async function ac(id: string) {
    const neden = prompt('Kapalı dönemi yeniden açma gerekçesi:');
    if (neden === null) return;
    setMesgul(true);
    try {
      await api(`/fis/kapanis/${id}/ac`, { govde: { aciklama: neden } });
      setTik(x => x + 1); bildir('Kapanış yeniden açıldı. Başka bir kapanış bu tarihi kapsıyorsa tarih kilitli kalır.'); onDegisti();
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  const durumRozeti = (
    <span className={`rozet ${liste.veri && !liste.hata && kapali.length ? 'borc' : 'notr'}`}>
      {liste.hata ? 'Tarih kilidi doğrulanamadı' : !liste.veri ? 'Durum yükleniyor…' : kapali.length ? 'Seçilen tarih kapalı' : 'Seçilen tarih açık'}
    </span>
  );

  return (
    <>
      <Baslik baslik="Dönem kapanışı" />
      <Yuzey baslik="Gün / dönem mutabakatı" sag={durumRozeti}>
        {(defter.hata || liste.hata || hesaplar.hata) && (
          <Uyari eylem={<Dugme onClick={() => { defter.yenile(); liste.yenile(); hesaplar.yenile(); }}>Kapanış verilerini tekrar yükle</Dugme>}>
            {defter.hata || liste.hata || hesaplar.hata}
          </Uyari>
        )}
        {!hazir && !defter.hata && !liste.hata && !hesaplar.hata && <p className="aciklama" role="status">Seçilen tarihin defteri yükleniyor…</p>}
        <form className="kapanis-formu" onSubmit={kaydet}>
          <Kume pasif={mesgul || !hazir}>
            <FormIzgarasi sutun={2}>
              <Alan etiket="Başlangıç">
                <Girdi required type="date" max={tarih} value={baslangic} onChange={e => setBaslangic(e.target.value)} />
              </Alan>
              <Alan etiket="Kapanış tarihi">
                <Girdi required type="date" max={bugun()} value={tarih} onChange={e => { const v = e.target.value; if (v) setTarih(v); }} />
              </Alan>
            </FormIzgarasi>
          <TabloKabi etiket="Kapanış sayımı">
            <table className="tablo">
              <thead>
                <tr>
                  <th>Hesap</th>
                  <th className="sag">Beklenen</th>
                  <th className="sag">Sayılan / ekstre</th>
                  <th className="sag">Fark</th>
                </tr>
              </thead>
              <tbody>
                {[...zorunlu].map(key => {
                  const [h, b] = ayir(key);
                  const birim = b as BirimKod;
                  const beklenen = guncelDefter?.hesapBakiyeleri[h]?.[birim] ?? '0';
                  const m = oku(sayim[key] ?? '');
                  return (
                    <tr key={key}>
                      <td>{hesaplar.veri?.find(k => k.id === h)?.ad ?? h} · {BIRIMLER[birim].ad}</td>
                      <td className="sag">{guncelDefter ? miktarYaz(birim, beklenen) : '—'}</td>
                      <td>
                        <Girdi sayisal="ondalik" aria-label={`${h} ${b} sayımı`} required className="sag" value={sayim[key] ?? ''} onChange={e => setSayim({ ...sayim, [key]: e.target.value })} />
                      </td>
                      <td className="sag">{m && guncelDefter ? miktarYaz(birim, m.minus(beklenen).toString()) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TabloKabi>
          <FormIzgarasi sutun={2}>
            <Alan etiket="Kapanış açıklaması">
              <Girdi required maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} />
            </Alan>
            <Alan etiket="Fark gerekçesi · fark varsa zorunlu">
              <Girdi maxLength={500} value={farkAciklama} onChange={e => setFarkAciklama(e.target.value)} />
            </Alan>
          </FormIzgarasi>
          <DugmeGrubu hiza="yay">
            <span className="aciklama">Seçilen dönem kilitlenir, sayım ve defter kopyası saklanır.</span>
            <Dugme type="submit" tur="birincil">{mesgul ? 'Kaydediliyor…' : 'Sayımı sakla ve dönemi kapat'}</Dugme>
          </DugmeGrubu>
        </Kume>
      </form>
      <details>
        <summary>Kapanış geçmişi ({liste.veri?.length ?? 0})</summary>
        {(liste.veri ?? []).map(g => (
          <div key={g.id} className="kapanis-gecmis-kaydi">
            <div className="liste-satir">
              <span>
                <strong>{g.baslangic} → {g.bitis}</strong>
                <small>{g.kullaniciAd} · {zamanYaz(g.zaman)} · {g.kapali ? 'Kapalı' : 'Yeniden açıldı'}</small>
              </span>
              {g.kapali && (!k || k.rol === 'yonetici') && <Dugme disabled={mesgul} onClick={() => void ac(g.id)}>Gerekçeyle yeniden aç</Dugme>}
            </div>
            <p>{g.aciklama}</p>
            <TabloKabi>
              <table className="tablo">
                <thead>
                  <tr>
                    <th>Hesap</th>
                    <th className="sag">Açılış</th>
                    <th className="sag">Dönem neti</th>
                    <th className="sag">Kapanış</th>
                    <th className="sag">Sayım farkı</th>
                  </tr>
                </thead>
                <tbody>
                  {g.snapshot.mutabakat.map(s => (
                    <tr key={s.hesap + s.birim}>
                      <td>{s.hesapAd ?? s.hesap} · {s.birim}</td>
                      <td className="sag">{miktarYaz(s.birim, g.snapshot.acilisHesapBakiyeleri[s.hesap]?.[s.birim] ?? '0')}</td>
                      <td className="sag">{miktarYaz(s.birim, g.snapshot.donemHareketleri[s.hesap]?.[s.birim] ?? '0')}</td>
                      <td className="sag">{miktarYaz(s.birim, s.beklenen)}</td>
                      <td className="sag">{miktarYaz(s.birim, s.fark)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TabloKabi>
            {g.snapshot.farkAciklama && <p>Fark: {g.snapshot.farkAciklama}</p>}
            <small>
              {g.snapshot.defter.fisAdedi} fiş · Son fiş #{g.snapshot.defter.sonFisNo}. Ürün ad/barkod bilgisi kopyanın alındığı zamana aittir; geçmiş metal değerlemesi değildir.
            </small>
            <details>
              <summary>Saklanan stok ve cari bakiyeleri</summary>
              <KapanisKopyasi snapshot={g.snapshot} />
            </details>
            {g.olaylar.map((o, i) => <p key={i}>Yeniden açma: {o.kullaniciAd} · {zamanYaz(o.zaman)} · {o.aciklama}</p>)}
          </div>
        ))}
      </details>
      </Yuzey>
    </>
  );
}
