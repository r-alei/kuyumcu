// Kurlar: elle giriş ve otomatik kaynak durumu.
import { useEffect, useState } from 'react';
import { BIRIMLER, KUR_KODLARI, type KurKod } from '../../shared/tipler';
import { api } from '../api';
import { useKimlik } from '../KimlikKapisi';
import { Baslik, dakikaOnce, tlYaz, useBildirim, useDurum, zamanYaz } from '../ortak';

type Taslak = Partial<Record<KurKod, { alis: string; satis: string }>>;

// Kuyumcunun alışık olduğu sıra: önce altın, sonra döviz
const SIRA: KurKod[] = ['HAS', 'GRAMALTIN', 'CEYREK', 'YARIM', 'TAM', 'ATA', 'USD', 'EUR'];
const KODLAR = [...SIRA, ...KUR_KODLARI.filter((k) => !SIRA.includes(k))];

export function Kurlar() {
  const kullanici=useKimlik(); const yazabilir=!kullanici||kullanici.rol==='yonetici';
  const { durum, yenile } = useDurum();
  const bildir = useBildirim();
  const [taslak, setTaslak] = useState<Taslak>({});
  const [degisti, setDegisti] = useState(false);
  const [cekiliyor, setCekiliyor] = useState(false);

  useEffect(() => {
    if (!durum || degisti) return;
    const t: Taslak = {};
    for (const k of KUR_KODLARI) {
      const kur = durum.kurlar[k];
      const bicim = (v: string) => Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      t[k] = { alis: kur ? bicim(kur.alis) : '', satis: kur ? bicim(kur.satis) : '' };
    }
    setTaslak(t);
  }, [durum, degisti]);

  if (!durum) return null;
  const max = durum.ayarlar.kurMaxDakika;
  const otomatik = durum.ayarlar.kurKaynagi.tur !== 'elle';

  async function kaydet() {
    const liste = KUR_KODLARI.filter((k) => taslak[k]?.alis && taslak[k]?.satis).map((k) => ({ kod: k, ...taslak[k]! }));
    try {
      await api('/kurlar', { method: 'PUT', govde: { kurlar: liste } });
      setDegisti(false);
      await yenile();
      bildir('Kurlar kaydedildi.');
    } catch (e) {
      bildir((e as Error).message, 'hata');
    }
  }

  async function cek() {
    setCekiliyor(true);
    try {
      const r = await api('/kurlar/cek', { govde: {} });
      setDegisti(false);
      await yenile();
      if (r.kaynak.hata) bildir(r.kaynak.hata, 'hata');
      else bildir(`${r.kaynak.guncellenen.length} kur güncellendi.`);
    } catch (e) {
      bildir((e as Error).message, 'hata');
    } finally {
      setCekiliyor(false);
    }
  }

  const alan = (k: KurKod, yon: 'alis' | 'satis') => (
    <input
      disabled={!yazabilir}
      inputMode="decimal"
      aria-label={`${BIRIMLER[k].ad} ${yon === 'alis' ? 'alış' : 'satış'} fiyatı`}
      placeholder="—"
      value={taslak[k]?.[yon] ?? ''}
      onChange={(e) => {
        setDegisti(true);
        setTaslak((t) => ({ ...t, [k]: { ...{ alis: '', satis: '' }, ...t[k], [yon]: e.target.value } }));
      }}
    />
  );

  return (
    <>
      <Baslik
        ust="FİYAT"
        baslik="Kurlar"
        aciklama={
          <>
            Dükkânın alış (müşteriden alırken) ve satış (müşteriye satarken) fiyatları. Satışta en fazla <strong>{max} dakika</strong> önceki kur kabul edilir.
          </>
        }
        sag={
          otomatik && yazabilir && (
            <button onClick={cek} disabled={cekiliyor || !yazabilir}>
              {cekiliyor ? 'Çekiliyor…' : 'Kaynaktan şimdi çek'}
            </button>
          )
        }
      />

      <section className="panel">
        <div className="kaynak-durum">
          {otomatik ? (
            <>
              <span className={`nokta ${durum.kaynak.hata ? 'kirmizi' : 'yesil'}`} />
              {durum.ayarlar.kurKaynagi.tur === 'bingolder' ? 'Bingöl Kuyumcular Derneği' : 'Otomatik kaynak açık'} · her {durum.ayarlar.kurKaynagi.yenilemeDakika} dk · son başarılı: {zamanYaz(durum.kaynak.sonBasari)}
              {durum.kaynak.hata && <div className="uyari">{durum.kaynak.hata}</div>}
            </>
          ) : (
            <>
              <span className="nokta gri" /> Kurlar elle giriliyor. Otomatik kaynak (dernek tablosu) <a href="#/ayarlar">Ayarlar</a> ekranından açılır.
            </>
          )}
        </div>

        <table className="tablo kur-tablosu">
          <colgroup><col className="kur-kalem-sutun" /><col className="kur-fiyat-sutun" /><col className="kur-fiyat-sutun" /><col className="kur-zaman-sutun" /></colgroup>
          <thead>
            <tr>
              <th>Kalem</th>
              <th className="sag kur-fiyat-hucre">Alış (₺)</th>
              <th className="sag kur-fiyat-hucre">Satış (₺)</th>
              <th>Güncelleme</th>
            </tr>
          </thead>
          <tbody>
            {KODLAR.map((k) => {
              const kur = durum.kurlar[k];
              const yas = dakikaOnce(kur?.zaman);
              return (
                <tr key={k}>
                  <td>
                    <strong>{BIRIMLER[k].ad}</strong>
                    <small>{k === 'HAS' ? '1 gram saf altın · ürün fiyatları buna bağlı' : BIRIMLER[k].tur === 'ziynet' ? '1 adet' : '1 birim'}</small>
                  </td>
                  <td className="sag kur-fiyat-hucre">{alan(k, 'alis')}</td>
                  <td className="sag kur-fiyat-hucre">{alan(k, 'satis')}</td>
                  <td className={yas !== null && yas > max ? 'kirmizi-yazi' : ''}>
                    {kur ? (
                      <>
                        {yas} dk önce
                        <small>{kur.kaynak}</small>
                      </>
                    ) : (
                      <small>Girilmedi</small>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="dugmeler sag">
          {degisti && <span className="ipucu">Kaydedilmemiş değişiklik var</span>}
          <button className="birincil" disabled={!yazabilir || !degisti} onClick={kaydet}>
            Kurları kaydet
          </button>
        </div>
      </section>

      {otomatik && durum.kaynak.satirlar.length > 0 && (
        <section className="panel">
          <h2>Kaynaktaki satırlar</h2>
          <p className="aciklama">{durum.ayarlar.kurKaynagi.tur === 'bingolder' ? 'Derneğin TL fiyatları. Kur satırı has fiyatının temelidir; diğer eşleşen ziynetler otomatik güncellenir. Bilezik ve işçilikli ürün satırları bilgi içindir; ürünlerin kayıtlı işçilik ayarları kullanılır. Döviz ve ons bu kaynaktan aktarılmaz. Kaynak yayın zamanını vermediğinden güncelleme saati son okuma zamanıdır.' : 'Kaynakta tanınan satırlar yeşil. Tanınmayanları Ayarlar → Kur kaynağı bölümünden eşleştirebilirsiniz.'}</p>
          <table className="tablo kaynak-fiyat-tablosu">
            <thead>
              <tr>
                <th>Kaynak satırı</th>
                <th className="sag">Alış</th>
                <th className="sag">Satış</th>
                <th>Eşleşen kalem</th>
              </tr>
            </thead>
            <tbody>
              {durum.kaynak.satirlar.map((s, i) => (
                <tr key={i} className={s.kod ? 'eslesti' : ''}>
                  <td>{s.ad}</td>
                  <td className="sag tutar">{s.alis ? tlYaz(s.alis) : '—'}</td>
                  <td className="sag tutar">{s.satis ? tlYaz(s.satis) : '—'}</td>
                  <td>{s.kod ? BIRIMLER[s.kod as KurKod].ad : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
