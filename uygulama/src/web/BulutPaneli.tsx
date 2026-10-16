import { useEffect, useState } from 'react';
import { api } from './api';
import { Alan, useBildirim, useDurum, useVeri, zamanYaz } from './ortak';
import { NesneGorseli } from './SayfaGorseli';

interface BulutDurumu {
  etkin: boolean;
  url: string | null;
  otomatikSenkron: boolean;
  tabloSayisi: number;
  sonSenkronZaman: string | null;
  sonSenkronYonu: 'gonder' | 'yukle' | null;
  sonHata: string | null;
  yerelKayitSayisi: number;
}

export function BulutPaneli() {
  const bildir = useBildirim();
  const { yenile: durumYenile } = useDurum();
  const veri = useVeri(() => api<BulutDurumu>('/bulut/durum'), []);
  const [url, setUrl] = useState('');
  const [anahtar, setAnahtar] = useState('');
  const [otomatikSenkron, setOtomatikSenkron] = useState(false);
  const [ilkYuklendi, setIlkYuklendi] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [testSonucu, setTestSonucu] = useState<{ tamam: boolean; mesaj: string; uzakSemaSurumu: number | null } | null>(null);
  const [semaSql, setSemaSql] = useState<string | null>(null);

  useEffect(() => {
    if (veri.veri && !ilkYuklendi) {
      setUrl(veri.veri.url ?? '');
      setOtomatikSenkron(veri.veri.otomatikSenkron);
      setIlkYuklendi(true);
    }
  }, [veri.veri, ilkYuklendi]);

  async function ayarlariKaydet() {
    setMesgul(true);
    try {
      const yeni = await api<BulutDurumu>('/bulut/ayarlar', {
        method: 'PUT',
        govde: { url: url.trim(), ...(anahtar.trim() ? { anahtar: anahtar.trim() } : {}), otomatikSenkron },
      });
      setAnahtar('');
      setUrl(yeni.url ?? '');
      setOtomatikSenkron(yeni.otomatikSenkron);
      veri.yenile();
      await durumYenile();
      bildir('Bulut veritabanı ayarları kaydedildi.');
    } catch (e) {
      bildir((e as Error).message, 'hata');
    } finally {
      setMesgul(false);
    }
  }

  async function baglantiTestEt() {
    setMesgul(true);
    try {
      const sonuc = await api<{ tamam: boolean; mesaj: string; uzakSemaSurumu: number | null }>('/bulut/baglanti-testi', { govde: {} });
      setTestSonucu(sonuc);
      veri.yenile();
      bildir(sonuc.mesaj, sonuc.tamam ? 'basari' : 'hata');
    } catch (e) {
      bildir((e as Error).message, 'hata');
    } finally {
      setMesgul(false);
    }
  }

  async function senkronizeEt(yon: 'gonder' | 'yukle') {
    setMesgul(true);
    try {
      const sonuc = await api<{ tamam: boolean; tabloSayisi: number; satirSayisi: number; zaman: string }>('/bulut/senkronize', { govde: { yon } });
      veri.yenile();
      await durumYenile();
      bildir(yon === 'gonder' ? `Yerel veri buluta gönderildi (${sonuc.tabloSayisi} tablo, ${sonuc.satirSayisi} kayıt).` : `Bulut verisi yerel veritabanına çekildi (${sonuc.tabloSayisi} tablo, ${sonuc.satirSayisi} kayıt).`);
    } catch (e) {
      veri.yenile();
      bildir((e as Error).message, 'hata');
    } finally {
      setMesgul(false);
    }
  }

  async function semaSqlHazirla() {
    setMesgul(true);
    try {
      const sonuc = await api<{ sql: string; tabloSayisi: number }>('/bulut/sema-sql');
      setSemaSql(sonuc.sql);
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(sonuc.sql);
          bildir(`PostgreSQL şeması (${sonuc.tabloSayisi} tablo) panoya kopyalandı.`);
          return;
        } catch {
          /* Pano izni yoksa aşağıda gösterilir ve indirilebilir. */
        }
      }
      if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = new Blob([sonuc.sql], { type: 'application/sql;charset=utf-8' });
        const bag = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = bag;
        a.download = 'kuyumcu-postgres-sema.sql';
        a.click();
        URL.revokeObjectURL(bag);
      }
      bildir(`PostgreSQL şeması (${sonuc.tabloSayisi} tablo) hazırlandı.`);
    } catch (e) {
      bildir((e as Error).message, 'hata');
    } finally {
      setMesgul(false);
    }
  }

  const d = veri.veri;

  return (
    <section className="panel">
      <div className="bolum-baslik">
        <div>
          <h2 className="gorselli-alt-baslik">
            <NesneGorseli ad="durum-yedek" />
            Bulut veritabanı (Supabase / PostgreSQL)
          </h2>
          <p className="aciklama">
            Supabase proje adresi ve PostgreSQL parolasıyla bağlanıldığında 36 tablo, 39 değişmezlik tetikleyicisi ve Row Level Security (RLS) kuralları Supabase üzerinde otomatik kurulur ve doğrulanır. Bilgisayar ve telefon aynı güncel mağaza verisini görür.
          </p>
        </div>
        <span className={d?.etkin ? 'yesil-yazi' : ''}>{d?.etkin ? 'Etkin' : 'Yapılandırılmadı'}</span>
      </div>

      {d && (
        <div role="status">
          <p>
            Durum: <strong>{d.etkin ? 'Etkin' : 'Yapılandırılmadı'}</strong>
            {` · Tablo sayısı: ${d.tabloSayisi}`}
            {` · Yerel kayıt sayısı: ${d.yerelKayitSayisi}`}
            {` · Son senkronizasyon: ${d.sonSenkronZaman ? zamanYaz(d.sonSenkronZaman) : 'Henüz yapılmadı'}`}
            {d.sonSenkronYonu === 'gonder' ? ' (Gönderildi)' : d.sonSenkronYonu === 'yukle' ? ' (Çekildi)' : ''}
          </p>
          {d.sonHata && (
            <p className="kirmizi-yazi" role="alert">
              Son hata: {d.sonHata}
            </p>
          )}
        </div>
      )}
      {veri.hata && <p className="kirmizi-yazi">{veri.hata}</p>}
      {testSonucu && (
        <p className={testSonucu.tamam ? 'yesil-yazi' : 'kirmizi-yazi'} role="status">
          {testSonucu.mesaj}
          {testSonucu.uzakSemaSurumu !== null ? ` (Uzak şema sürümü: v${testSonucu.uzakSemaSurumu})` : ''}
        </p>
      )}

      <div className="izgara">
        <Alan etiket="Supabase Proje Adresi (https://...supabase.co)">
          <input
            type="url"
            placeholder="https://ornek-proje.supabase.co"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </Alan>
        <Alan etiket="Veritabanı Parolası veya Service Role Anahtarı">
          <input
            type="password"
            autoComplete="new-password"
            placeholder={d?.etkin ? 'Kayıtlı anahtar korunur · PostgreSQL parolası veya service_role anahtarı' : 'PostgreSQL parolası veya service_role anahtarı'}
            value={anahtar}
            onChange={(e) => setAnahtar(e.target.value)}
          />
        </Alan>
      </div>

      <label className="onay-satiri" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0' }}>
        <input
          type="checkbox"
          checked={otomatikSenkron}
          onChange={(e) => setOtomatikSenkron(e.target.checked)}
        />
        Her işlemde otomatik bulut senkronizasyonu
      </label>

      <div className="dugmeler">
        <button type="button" className="birincil" disabled={mesgul} onClick={ayarlariKaydet}>
          Bulut ayarlarını kaydet
        </button>
        <button type="button" disabled={mesgul} onClick={baglantiTestEt}>
          Bağlantıyı test et
        </button>
        <button type="button" disabled={mesgul || !d?.etkin} onClick={() => senkronizeEt('gonder')}>
          Yerel veriyi buluta gönder (Push)
        </button>
        <button type="button" disabled={mesgul || !d?.etkin} onClick={() => senkronizeEt('yukle')}>
          Buluttan yerel veritabanına çek (Pull)
        </button>
        <button type="button" disabled={mesgul} onClick={semaSqlHazirla}>
          PostgreSQL Şema SQL&apos;ini kopyala / indir
        </button>
      </div>

      {semaSql && (
        <details open style={{ marginTop: 10 }}>
          <summary>Supabase SQL Editor için PostgreSQL Şema SQL&apos;i</summary>
          <pre style={{ maxHeight: 240, overflow: 'auto', whiteSpace: 'pre-wrap' }}>
            <code>{semaSql}</code>
          </pre>
        </details>
      )}
    </section>
  );
}
