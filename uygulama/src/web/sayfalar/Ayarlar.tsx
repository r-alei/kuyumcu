// Ayarlar: milyem tablosu, ürün grupları, ziynet has karşılıkları, kur kaynağı, etiket ölçüsü.
import { useEffect, useState } from 'react';
import { BIRIMLER, FIYAT_YONTEMLERI, KUR_KODLARI, ZIYNET_BIRIMLERI, type Ayarlar as AyarlarT, type FiyatYontemi, type KurKod } from '../../shared/tipler';
import { api, type KaynakDurumu } from '../api';
import { BINGOLDER_URL } from '../../shared/bingolder';
import { SARRAFIYE_URL, SARRAFIYE_KAYNAK } from '../../shared/sarrafiye';
import { Alan, Baslik, tlYaz, useBildirim, useDurum } from '../ortak';
import { YedekPaneli } from '../YedekPaneli';
import { KullaniciPaneli } from '../KullaniciPaneli';

export function Ayarlar() {
  const { durum, yenile } = useDurum();
  const bildir = useBildirim();
  const [a, setA] = useState<AyarlarT | null>(null);
  const [deneme, setDeneme] = useState<KaynakDurumu['satirlar'] | null>(null);
  const [deneniyor, setDeneniyor] = useState(false);
  const [sarrafiyeHata, setSarrafiyeHata] = useState<string | null>(null);
  const [sarrafiyeDeneniyor, setSarrafiyeDeneniyor] = useState(false);

  useEffect(() => {
    if (durum && !a) setA(structuredClone(durum.ayarlar));
  }, [durum, a]);
  if (!a) return null;

  const guncelle = (fn: (x: AyarlarT) => void) =>
    setA((eski) => {
      const y = structuredClone(eski!);
      fn(y);
      return y;
    });

  async function kaydet() {
    try {
      const yeni = await api<AyarlarT>('/ayarlar', { method: 'PUT', govde: a });
      setA(yeni);
      await yenile();
      bildir('Ayarlar kaydedildi.');
    } catch (e) {
      bildir((e as Error).message, 'hata');
    }
  }

  async function kaynakDene() {
    setDeneniyor(true);
    try {
      const r = await api<{ satirlar: KaynakDurumu['satirlar'] }>('/kurlar/dene', { govde: a!.kurKaynagi });
      setDeneme(r.satirlar);
      bildir(`${r.satirlar.length} satır okundu.`);
    } catch (e) {
      bildir((e as Error).message, 'hata');
    } finally {
      setDeneniyor(false);
    }
  }

  async function sarrafiyeDene() {
    setSarrafiyeDeneniyor(true); setSarrafiyeHata(null);
    try {
      await api('/kurlar/dene', { govde: { ...a!.kurKaynagi, tur: 'sarrafiye', url: SARRAFIYE_URL } });
    } catch (e) {
      setSarrafiyeHata((e as Error).message);
    } finally { setSarrafiyeDeneniyor(false); }
  }

  const k = a.kurKaynagi;

  return (
    <>
      <Baslik
        baslik="Ayarlar"
        sag={
          <button className="birincil" onClick={kaydet}>
            Ayarları kaydet
          </button>
        }
      />

      <KullaniciPaneli />
      <YedekPaneli />
      <section className="panel">
        <h2>Genel</h2>
        <div className="izgara">
          <Alan etiket="Dükkân adı">
            <input value={a.dukkanAdi} onChange={(e) => guncelle((x) => (x.dukkanAdi = e.target.value))} />
          </Alan>
          <Alan etiket="Kur geçerlilik süresi (dk)" ipucu="Bundan eski kurla satış yapılmaz">
            <input type="number" min={1} value={a.kurMaxDakika} onChange={(e) => guncelle((x) => (x.kurMaxDakika = Number(e.target.value)))} />
          </Alan>
          <Alan etiket="Etiket genişliği (mm)">
            <input type="number" min={10} value={a.etiket.genislikMm} onChange={(e) => guncelle((x) => (x.etiket.genislikMm = Number(e.target.value)))} />
          </Alan>
          <Alan etiket="Etiket yüksekliği (mm)">
            <input type="number" min={10} value={a.etiket.yukseklikMm} onChange={(e) => guncelle((x) => (x.etiket.yukseklikMm = Number(e.target.value)))} />
          </Alan>
          <Alan etiket="Etiket yazıcı çözünürlüğü" ipucu="Yazıcının dpi değeriyle eşleştirin; fiziksel baskı provası gerekir."><select value={a.etiket.dpi??203} onChange={e=>guncelle(x=>(x.etiket.dpi=Number(e.target.value)))}>{[203,300,600].map(d=><option key={d} value={d}>{d} dpi</option>)}</select></Alan>
        </div>
      </section>

      <section className="panel">
        <h2>Ayar ve milyem tablosu</h2>
        <p className="aciklama">
          <strong>Milyem:</strong> saf altın oranı. <strong>Satış milyemi:</strong> işçilik dahil satış (ör. 22 ayar bilezik 950’den). <strong>Hurda milyemi:</strong> müşteriden eski altın alırken.
        </p>
        <table className="tablo">
          <thead>
            <tr>
              <th>Ayar</th>
              <th>Milyem</th>
              <th>Satış milyemi</th>
              <th>Hurda alış milyemi</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {a.ayarlar.map((s, i) => (
              <tr key={i}>
                <td>
                  <input value={s.ayar} onChange={(e) => guncelle((x) => (x.ayarlar[i].ayar = e.target.value))} />
                </td>
                {(['milyem', 'satisMilyem', 'hurdaMilyem'] as const).map((alan) => (
                  <td key={alan}>
                    <input type="number" value={s[alan]} onChange={(e) => guncelle((x) => (x.ayarlar[i][alan] = Number(e.target.value)))} />
                  </td>
                ))}
                <td>
                  <button className="sil" onClick={() => guncelle((x) => x.ayarlar.splice(i, 1))}>×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => guncelle((x) => x.ayarlar.push({ ayar: '', milyem: 0, satisMilyem: 0, hurdaMilyem: 0 }))}>+ Ayar ekle</button>
      </section>

      <section className="panel">
        <h2>Ürün grupları ve varsayılan fiyat yöntemi</h2>
        <table className="tablo">
          <thead>
            <tr>
              <th>Grup</th>
              <th>Fiyat yöntemi</th>
              <th>Değer</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {a.gruplar.map((g, i) => (
              <tr key={g.id}>
                <td>
                  <input value={g.ad} onChange={(e) => guncelle((x) => (x.gruplar[i].ad = e.target.value))} />
                </td>
                <td>
                  <select value={g.yontem} onChange={(e) => guncelle((x) => (x.gruplar[i].yontem = e.target.value as FiyatYontemi))}>
                    {(Object.keys(FIYAT_YONTEMLERI) as FiyatYontemi[]).map((y) => (
                      <option key={y} value={y}>
                        {FIYAT_YONTEMLERI[y]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    value={g.deger}
                    placeholder={g.yontem === 'milyem' ? 'Boş: ayar tablosu' : g.yontem === 'gramTl' ? 'TL / gram' : 'Ürün başına girilir'}
                    disabled={g.yontem === 'sabit'}
                    onChange={(e) => guncelle((x) => (x.gruplar[i].deger = e.target.value))}
                  />
                </td>
                <td>
                  <button className="sil" onClick={() => guncelle((x) => x.gruplar.splice(i, 1))}>×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => guncelle((x) => x.gruplar.push({ id: 'g' + Date.now().toString(36), ad: 'Yeni grup', yontem: 'milyem', deger: '' }))}>+ Grup ekle</button>
      </section>

      <section className="panel">
        <h2>Ziynet has karşılıkları</h2>
        <p className="aciklama">Bir adet ziynetin içerdiği saf altın (gram). Has raporu ve pozisyon hesabında kullanılır.</p>
        <div className="izgara">
          {ZIYNET_BIRIMLERI.map((b) => (
            <Alan key={b} etiket={BIRIMLER[b].ad}>
              <input value={a.ziynetHas[b]} onChange={(e) => guncelle((x) => (x.ziynetHas[b] = e.target.value))} inputMode="decimal" />
            </Alan>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Kur kaynağı</h2>
        <div className="kur-kaynak-adayi">
          <div><strong>{SARRAFIYE_KAYNAK}</strong> · <a href={SARRAFIYE_URL} target="_blank" rel="noreferrer">Fiyat sayfası ↗</a></div>
          <p>Yeni kaynağa otomatik geçiş için veri erişimi ve canlı fiyatların doğrulanması bekleniyor. Bağlantı testi mevcut kaynak seçimini veya kayıtlı fiyatları değiştirmez.</p>
          <button type="button" onClick={sarrafiyeDene} disabled={sarrafiyeDeneniyor}>{sarrafiyeDeneniyor ? 'Erişim kontrol ediliyor…' : 'Sarrafiye veri erişimini dene'}</button>
          {sarrafiyeHata && <p role="alert" className="kirmizi-yazi">{sarrafiyeHata}</p>}
        </div>
        <div className="izgara">
          <Alan etiket="Altın / CSV kaynağı">
            <select value={k.tur} onChange={(e) => { setDeneme(null); guncelle((x) => { x.kurKaynagi.tur = e.target.value as typeof k.tur; if (e.target.value === 'bingolder') { x.kurKaynagi.url = BINGOLDER_URL; x.kurKaynagi.yenilemeDakika = 5; } }); }}>
              <option value="elle">Elle giriş</option>
              <option value="csv">Otomatik: yayınlanmış Google E-Tablo (CSV)</option>
              <option value="bingolder">Bingöl Derneği · eski Google tablo kaynağı</option>
            </select>
          </Alan>
          <Alan etiket="USD / EUR kaynağı" ipucu="Trunçgil: gün içi piyasa alış/satış, 30 saniyede bir kontrol; kaynak verisi en fazla 10 dakika eski olabilir. TCMB: günlük döviz alış/satış; bülten sınırı 7 gün. Her iki kaynak 4 haneyle aktarılır.">
            <select value={k.doviz ?? 'tcmb'} onChange={e => guncelle(x => { x.kurKaynagi.doviz = e.target.value as typeof k.doviz; })}>
              <option value="truncgil">Trunçgil · Serbest piyasa USD / EUR</option>
              <option value="tcmb">TCMB · Günlük gösterge kurları</option>
              <option value="elle">Elle giriş / seçili CSV</option>
            </select>
          </Alan>
          <Alan etiket="Yenileme aralığı (dk)">
            <input type="number" min={1} value={k.yenilemeDakika} onChange={(e) => guncelle((x) => (x.kurKaynagi.yenilemeDakika = Number(e.target.value)))} />
            <small>Bu aralık altın/CSV içindir. Döviz bağımsız kontrol edilir: Trunçgil 30 saniye, TCMB 1 dakika.</small>
          </Alan>
        </div>
        {k.tur !== 'elle' && <Alan etiket={k.tur === 'bingolder' ? 'Eski Dernek fiyat sayfası' : 'CSV bağlantısı'} ipucu={k.tur === 'bingolder' ? 'Bu eski Google tablo kaynağıdır; bingol.sarrafiye.net canlı beslemesi değildir. Kur × katsayı hesabı ve 5 TL yuvarlaması uygulanır. Döviz aktarılmaz.' : "Google E-Tablolar → Dosya → Paylaş → Web'de yayınla → CSV. Çıkan bağlantıyı buraya yapıştırın."}>
          <div className="satir-form">
            <input value={k.tur === 'bingolder' ? BINGOLDER_URL : k.url} readOnly={k.tur === 'bingolder'} onChange={(e) => guncelle((x) => (x.kurKaynagi.url = e.target.value))} placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv" />
            <button onClick={kaynakDene} disabled={!k.url || deneniyor}>
              {deneniyor ? 'Deneniyor…' : 'Bağlantıyı dene'}
            </button>
          </div>
        </Alan>}

        {deneme && (
          <table className="tablo">
            <thead>
              <tr>
                <th>Kaynak satırı</th>
                <th>Alış</th>
                <th>Satış</th>
                <th>Hangi kalem?</th>
              </tr>
            </thead>
            <tbody>
              {deneme.map((s, i) => {
                const anahtar = s.ad.toLocaleLowerCase('tr-TR').trim();
                const secim = k.eslesme[anahtar] ?? '';
                return (
                  <tr key={i} className={s.kod ? 'eslesti' : ''}>
                    <td>{s.ad}</td>
                    <td>{s.alis ? tlYaz(s.alis) : '—'}</td>
                    <td>{s.satis ? tlYaz(s.satis) : '—'}</td>
                    <td>
                      {k.tur === 'bingolder' ? (s.kod ? BIRIMLER[s.kod as KurKod].ad : 'Bilgi amaçlı') : <select
                        value={secim}
                        onChange={(e) =>
                          guncelle((x) => {
                            if (e.target.value) x.kurKaynagi.eslesme[anahtar] = e.target.value as KurKod;
                            else delete x.kurKaynagi.eslesme[anahtar];
                          })
                        }
                      >
                        <option value="">{s.kod && !secim ? `Otomatik: ${BIRIMLER[s.kod as KurKod].ad}` : '— kullanma / otomatik'}</option>
                        {KUR_KODLARI.map((kod) => (
                          <option key={kod} value={kod}>
                            {BIRIMLER[kod].ad}
                          </option>
                        ))}
                      </select>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <h3>Dükkân makası</h3>
        <p className="aciklama">Altın / CSV kaynağına eklenecek fark (TL). Örn. dernek satışının 20 TL üstünden satmak için satış: 20. Boş = fark yok. TCMB ve Trunçgil döviz fiyatları aynen aktarılır.</p>
        <table className="tablo">
          <thead>
            <tr>
              <th>Kalem</th>
              <th>Alış farkı (₺)</th>
              <th>Satış farkı (₺)</th>
            </tr>
          </thead>
          <tbody>
            {KUR_KODLARI.filter(kod => (k.doviz !== 'tcmb' && k.doviz !== 'truncgil') || (kod !== 'USD' && kod !== 'EUR')).map((kod) => (
              <tr key={kod}>
                <td>{BIRIMLER[kod].ad}</td>
                {(['alis', 'satis'] as const).map((yon) => (
                  <td key={yon}>
                    <input
                      inputMode="decimal"
                      value={k.makas[kod]?.[yon] ?? ''}
                      onChange={(e) =>
                        guncelle((x) => {
                          const m = (x.kurKaynagi.makas[kod] ??= { alis: '', satis: '' });
                          m[yon] = e.target.value;
                        })
                      }
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="dugmeler sag">
        <button className="birincil" onClick={kaydet}>
          Ayarları kaydet
        </button>
      </div>
    </>
  );
}
