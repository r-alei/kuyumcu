// İşletme gelir/gider kaydı, kategori yönetimi ve aylık sabit gider planları.
import { useState } from 'react';
import type { GiderKategori } from '../shared/gider';
import type { Cari } from '../shared/tipler';
import { trSayiMetni } from '../shared/sayi';
import { api } from './api';
import { useBildirim, useVeri } from './ortak';
import { HesapSecimi } from './HesapSecimi';
import { useKimlik } from './KimlikKapisi';
import { SabitGiderPaneli } from './SabitGiderPaneli';
import { AracSeridi, Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Onay, Secim, Uyari, Yuzey } from './kit';

const bugun = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const yeni = () => ({ kategoriId: 'KIRA', yontem: 'kasa', hesapId: undefined as string | undefined, cariId: '', birim: 'TRY', miktar: '', tlKuru: '', belgeNo: '', belgeTarihi: bugun(), aciklama: '' });
const BIRIM_SECENEKLERI = ['TRY', 'USD', 'EUR'].map(b => ({ deger: b, ad: b }));

export function GiderPaneli({ surum, onDegisti }: { surum: number; onDegisti: () => void }) {
  const bildir = useBildirim(), k = useKimlik(), yonetici = !k || k.rol === 'yonetici';
  const kategoriler = useVeri(() => api<GiderKategori[]>('/gider-kategorileri'), [surum]), cariler = useVeri(() => api<Cari[]>('/cariler'), []);
  const [f, setF] = useState(yeni), [mesgul, setMesgul] = useState(false), [kategori, setKategori] = useState<(GiderKategori & { yeni?: boolean }) | null>(null);

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (mesgul) return;
    setMesgul(true);
    try {
      await api('/fis/gelir-gider', {
        govde: {
          kategoriId: f.kategoriId,
          ...(f.yontem === 'cari' ? { cariId: f.cariId } : { hesapId: f.hesapId ?? (f.yontem === 'kasa' ? 'KASA' : 'BANKA') }),
          birim: f.birim,
          miktar: trSayiMetni(f.miktar),
          ...(f.tlKuru ? { tlKuru: trSayiMetni(f.tlKuru) } : {}),
          belgeNo: f.belgeNo, belgeTarihi: f.belgeTarihi, aciklama: f.aciklama,
        },
      });
      setF({ ...f, miktar: '', belgeNo: '', aciklama: '' }); onDegisti(); bildir('Gelir/gider kaydı kesinleşti.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  async function kategoriKaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!kategori || mesgul) return;
    setMesgul(true);
    try {
      const { id, yeni, ...g } = kategori;
      await api('/gider-kategorileri' + (yeni ? '' : '/' + id), { method: yeni ? 'POST' : 'PUT', govde: g });
      setKategori(null); onDegisti(); bildir('Kategori kaydedildi.');
    } catch (e) { bildir((e as Error).message, 'hata'); } finally { setMesgul(false); }
  }

  const etkinKategoriler = (kategoriler.veri ?? []).filter(k => k.aktif).map(k => ({ deger: k.id, ad: `${k.tur === 'gider' ? 'Gider' : 'Gelir'} · ${k.ad}` }));

  return (
    <Yuzey baslik="İşletme gelirleri ve giderleri" sag={yonetici && <Dugme onClick={() => setKategori({ id: '', ad: '', tur: 'gider', aktif: true, yeni: true })}>Kategori ekle</Dugme>}>
      <p className="aciklama">
        Kayıt bugüne yazılır. Mal alışı masrafını Mal alışı ekranında girin; satış maliyetine dahil olan masraf burada tekrar gider yapılmaz. POS komisyonu yatışta ayrıca kaydedilir.
      </p>
      {kategoriler.hata && <Uyari>{kategoriler.hata}</Uyari>}
      {kategori && (
        <form onSubmit={kategoriKaydet}>
          <AracSeridi duz etiket="Gider kategorisi">
            <Alan etiket="Kategori adı">
              <Girdi required maxLength={100} value={kategori.ad} onChange={e => setKategori({ ...kategori, ad: e.target.value })} />
            </Alan>
            <Alan etiket="Kategori türü">
              <Secim
                disabled={!kategori.yeni}
                value={kategori.tur}
                onChange={e => setKategori({ ...kategori, tur: e.target.value as 'gelir' | 'gider' })}
                secenekler={[{ deger: 'gider', ad: 'Gider' }, { deger: 'gelir', ad: 'Gelir' }]}
              />
            </Alan>
            <Onay etiket="Etkin" checked={kategori.aktif} onChange={e => setKategori({ ...kategori, aktif: e.target.checked })} />
            <Dugme type="submit" tur="birincil" disabled={mesgul}>Kaydet</Dugme>
            <Dugme onClick={() => setKategori(null)}>Vazgeç</Dugme>
          </AracSeridi>
        </form>
      )}
      <form onSubmit={kaydet}>
        <FormIzgarasi sutun={3}>
          <Alan etiket="Kategori">
            <Secim
              required
              bos="Kategori seçin"
              secenekler={etkinKategoriler}
              value={kategoriler.veri?.some(k => k.aktif && k.id === f.kategoriId) ? f.kategoriId : ''}
              onChange={e => setF({ ...f, kategoriId: e.target.value })}
            />
          </Alan>
          <Alan etiket="Ödeme / tahakkuk">
            <Secim
              value={f.yontem}
              onChange={e => setF({ ...f, yontem: e.target.value, hesapId: undefined, cariId: '' })}
              secenekler={[{ deger: 'kasa', ad: 'Kasa · şimdi' }, { deger: 'banka', ad: 'Banka · şimdi' }, { deger: 'cari', ad: 'Vadeli cari · sonra' }]}
            />
          </Alan>
          <Alan etiket="Birim">
            <Secim secenekler={BIRIM_SECENEKLERI} value={f.birim} onChange={e => setF({ ...f, birim: e.target.value, hesapId: undefined, tlKuru: '' })} />
          </Alan>
          <Alan etiket="Hesap / cari">
            {f.yontem === 'cari' ? (
              <Secim
                required
                bos="Cari seçin"
                secenekler={(cariler.veri ?? []).map(c => ({ deger: c.id, ad: c.ad }))}
                value={f.cariId}
                onChange={e => setF({ ...f, cariId: e.target.value })}
              />
            ) : (
              <HesapSecimi tur={f.yontem === 'banka' ? 'banka' : 'kasa'} birim={f.birim} value={f.hesapId} onChange={hesapId => setF({ ...f, hesapId })} />
            )}
          </Alan>
          <Alan etiket="Tutar">
            <Girdi sayisal="ondalik" required value={f.miktar} onChange={e => setF({ ...f, miktar: e.target.value })} />
          </Alan>
          {f.birim !== 'TRY' && (
            <Alan etiket="Belge TL kuru (boşsa güncel kur)">
              <Girdi sayisal="ondalik" value={f.tlKuru} onChange={e => setF({ ...f, tlKuru: e.target.value })} />
            </Alan>
          )}
          <Alan etiket="Belge no / referans">
            <Girdi maxLength={100} value={f.belgeNo} onChange={e => setF({ ...f, belgeNo: e.target.value })} />
          </Alan>
          <Alan etiket="Belge tarihi">
            <Girdi required type="date" max={bugun()} value={f.belgeTarihi} onChange={e => setF({ ...f, belgeTarihi: e.target.value })} />
          </Alan>
          <Alan etiket="Açıklama">
            <Girdi required maxLength={500} value={f.aciklama} onChange={e => setF({ ...f, aciklama: e.target.value })} />
          </Alan>
        </FormIzgarasi>
        {f.yontem === 'cari' && (
          <p className="aciklama">Gider borcu / gelir alacağı bu cariye yazılır. Sonraki Al/Ver ödemesi gideri veya geliri ikinci kez oluşturmaz.</p>
        )}
        <DugmeGrubu>
          <Dugme type="submit" tur="birincil" disabled={mesgul}>Kaydı kesinleştir</Dugme>
        </DugmeGrubu>
      </form>
      {yonetici && (
        <details>
          <summary>Kategorileri düzenle</summary>
          <DugmeGrubu>
            {kategoriler.veri?.map(k => <Dugme key={k.id} onClick={() => setKategori(k)}>{k.ad}{!k.aktif ? ' · kapalı' : ''}</Dugme>)}
          </DugmeGrubu>
        </details>
      )}
      <SabitGiderPaneli surum={surum} onDegisti={onDegisti} />
    </Yuzey>
  );
}
