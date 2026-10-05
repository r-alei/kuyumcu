// Ürünler: tekil ürün kaydı, ziynet/parti stoku, etiket basma.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { etkinYontem, urunFiyati } from '../../shared/fiyat';
import { D } from '../../shared/sayi';
import { BIRIMLER, BIRIM_KODLARI, FIYAT_YONTEMLERI, type BirimKod, type Cari, type FiyatYontemi, type UrunDurumlu } from '../../shared/tipler';
import { api } from '../api';
import { Etiketler } from '../Etiket';
import { Alan, Baslik, Bos, gramYaz, hasYaz, tlYaz, useBildirim, useDurum, useVeri } from '../ortak';

interface Form {
  id?: string;
  barkod: string;
  ad: string;
  grupId: string;
  ayar: string;
  gram: string;
  yontem: '' | FiyatYontemi;
  deger: string;
  kaynak: 'acilis' | 'toptanci';
  borcCari: string;
  borcBirim: BirimKod;
  borcMiktar: string;
}

const bosForm = (): Form => ({ barkod: '', ad: '', grupId: 'bilezik', ayar: '22', gram: '', yontem: '', deger: '', kaynak: 'acilis', borcCari: '', borcBirim: 'HAS', borcMiktar: '' });

export function Urunler() {
  const { durum } = useDurum();
  const bildir = useBildirim();
  const [sekme, setSekme] = useState<'tekil' | 'diger'>('tekil');
  const [arama, setArama] = useState('');
  const [sadeceStok, setSadeceStok] = useState(true);
  const urunler = useVeri(() => api<UrunDurumlu[]>('/urunler'), []);
  const cariler = useVeri(() => api<Cari[]>('/cariler'), []);
  const [form, setForm] = useState<Form | null>(null);
  const [secili, setSecili] = useState<Set<string>>(new Set());
  const [yazdir, setYazdir] = useState<UrunDurumlu[] | null>(null);
  const [duzeltme, setDuzeltme] = useState<{ urun: UrunDurumlu; miktar: string; aciklama: string } | null>(null);

  useEffect(() => {
    if (!yazdir) return;
    const t = setTimeout(() => {
      window.print();
      setYazdir(null);
    }, 300);
    return () => clearTimeout(t);
  }, [yazdir]);

  const liste = useMemo(() => {
    const q = arama.toLocaleLowerCase('tr-TR');
    return (urunler.veri ?? []).filter(
      (u) =>
        (sekme === 'tekil' ? u.tur === 'tekil' : u.tur !== 'tekil') &&
        (!sadeceStok || sekme !== 'tekil' || D(u.miktar).gt(0)) &&
        (!q || u.ad.toLocaleLowerCase('tr-TR').includes(q) || u.barkod.toLocaleLowerCase('tr-TR').includes(q)),
    );
  }, [urunler.veri, arama, sekme, sadeceStok]);

  if (!durum) return null;
  const { ayarlar, kurlar } = durum;

  const fiyatDene = (u: UrunDurumlu) => {
    try {
      return { f: urunFiyati(u, ayarlar, kurlar), h: null };
    } catch (e) {
      return { f: null, h: (e as Error).message };
    }
  };

  // Formdaki ürünün önizleme fiyatı
  const onizleme = (() => {
    if (!form || !form.gram) return null;
    const a = ayarlar.ayarlar.find((x) => x.ayar === form.ayar);
    const sahte: UrunDurumlu = {
      id: '', tur: 'tekil', barkod: '', ad: form.ad, grupId: form.grupId || null, ayar: form.ayar, milyem: a?.milyem ?? null,
      gram: form.gram.replace(',', '.'), yontem: form.yontem || null, deger: form.deger.replace(',', '.') || null, birim: null, olusturma: '', miktar: '1',
    };
    try {
      const e = etkinYontem(sahte, ayarlar);
      return { ...fiyatDene(sahte), yontem: e };
    } catch (err) {
      return { f: null, h: (err as Error).message, yontem: null };
    }
  })();

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const govde = {
      barkod: form.barkod || undefined,
      ad: form.ad,
      grupId: form.grupId || null,
      ayar: form.ayar,
      gram: form.gram,
      yontem: form.yontem || null,
      deger: form.deger || null,
    };
    try {
      if (form.id) {
        await api(`/urunler/${form.id}`, { method: 'PUT', govde });
        bildir('Ürün güncellendi.');
        setForm(null);
      } else {
        const r = await api<{ urun: UrunDurumlu }>('/urunler', {
          govde: { ...govde, borc: form.kaynak === 'toptanci' ? { cariId: form.borcCari, birim: form.borcBirim, miktar: form.borcMiktar } : null },
        });
        bildir(`${r.urun.ad} kaydedildi (${r.urun.barkod}).`);
        setSecili(new Set([r.urun.id]));
        // Sonraki ürün için ayar/grup/kaynak korunur, hızlı giriş
        setForm({ ...bosForm(), grupId: form.grupId, ayar: form.ayar, yontem: form.yontem, kaynak: form.kaynak, borcCari: form.borcCari, borcBirim: form.borcBirim });
      }
      urunler.yenile();
    } catch (err) {
      bildir((err as Error).message, 'hata');
    }
  }

  async function stokDuzelt(e: React.FormEvent) {
    e.preventDefault();
    if (!duzeltme) return;
    try {
      await api('/fis/stok-duzeltme', { govde: { urunId: duzeltme.urun.id, miktar: duzeltme.miktar, aciklama: duzeltme.aciklama } });
      bildir('Stok düzeltildi.');
      setDuzeltme(null);
      urunler.yenile();
    } catch (err) {
      bildir((err as Error).message, 'hata');
    }
  }

  const seciliUrunler = (urunler.veri ?? []).filter((u) => secili.has(u.id));
  const f = (alan: keyof Form) => ({
    value: (form?.[alan] as string) ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((x) => (x ? { ...x, [alan]: e.target.value } : x)),
  });

  return (
    <>
      <Baslik
        ust="STOK"
        baslik="Ürünler ve etiket"
        aciklama="Her parçaya ayrı barkod. Fiyat kaydedilmez; her okutmada güncel kurla hesaplanır."
        sag={
          <div className="dugmeler">
            <button disabled={!seciliUrunler.length} onClick={() => setYazdir(seciliUrunler)}>
              Etiket bas ({seciliUrunler.length})
            </button>
            <button className="birincil" onClick={() => setForm(bosForm())}>
              + Yeni ürün
            </button>
          </div>
        }
      />

      {form && (
        <form className="panel" onSubmit={kaydet}>
          <h2>{form.id ? 'Ürünü düzenle' : 'Yeni ürün'}</h2>
          <div className="izgara">
            <Alan etiket="Ürün adı">
              <input {...f('ad')} required autoFocus placeholder="Örn. 22 ayar burgu bilezik" />
            </Alan>
            <Alan etiket="Barkod" ipucu={form.id ? 'Barkod değiştirilemez' : 'Boş bırakılırsa otomatik verilir (KY000001…)'}>
              <input {...f('barkod')} disabled={!!form.id} placeholder="Otomatik" />
            </Alan>
            <Alan etiket="Grup">
              <select {...f('grupId')}>
                {ayarlar.gruplar.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.ad}
                  </option>
                ))}
              </select>
            </Alan>
            <Alan etiket="Ayar">
              <select {...f('ayar')}>
                {ayarlar.ayarlar.map((a) => (
                  <option key={a.ayar} value={a.ayar}>
                    {a.ayar} ayar ({a.milyem})
                  </option>
                ))}
              </select>
            </Alan>
            <Alan etiket="Gram (terazi)">
              <input {...f('gram')} required inputMode="decimal" placeholder="0,00" />
            </Alan>
            <Alan etiket="Fiyat yöntemi">
              <select {...f('yontem')}>
                <option value="">Grubun varsayılanı</option>
                {(Object.keys(FIYAT_YONTEMLERI) as FiyatYontemi[]).map((y) => (
                  <option key={y} value={y}>
                    {FIYAT_YONTEMLERI[y]}
                  </option>
                ))}
              </select>
            </Alan>
            <Alan
              etiket={
                (onizleme?.yontem?.yontem ?? form.yontem) === 'sabit' ? 'Sabit fiyat (₺)' : (onizleme?.yontem?.yontem ?? form.yontem) === 'gramTl' ? 'Gram başı işçilik (₺)' : 'Satış milyemi'
              }
              ipucu={(onizleme?.yontem?.yontem ?? 'milyem') === 'milyem' ? `Boşsa ayar tablosundaki değer: ${onizleme?.yontem?.deger ?? '—'}` : undefined}
            >
              <input {...f('deger')} inputMode="decimal" placeholder="Varsayılan" />
            </Alan>
          </div>

          {!form.id && (
            <div className="izgara">
              <Alan etiket="Bu ürün nereden geldi?">
                <select {...f('kaynak')}>
                  <option value="acilis">Dükkânda zaten var (açılış stoğu)</option>
                  <option value="toptanci">Eski toptancı girişi (maliyet bilinmiyor)</option>
                </select>
              </Alan>
              {form.kaynak === 'toptanci' && (
                <>
                  <Alan etiket="Toptancı">
                    <select {...f('borcCari')} required>
                      <option value="">Seçin</option>
                      {(cariler.veri ?? []).filter((c) => c.tur !== 'musteri').map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.ad}
                        </option>
                      ))}
                    </select>
                  </Alan>
                  <Alan etiket="Borç birimi">
                    <select {...f('borcBirim')}>
                      {BIRIM_KODLARI.map((b) => (
                        <option key={b} value={b}>
                          {BIRIMLER[b].ad}
                        </option>
                      ))}
                    </select>
                  </Alan>
                  <Alan etiket="Borç miktarı" ipucu="Örn. 10 g × 0,950 = 9,500 has">
                    <input {...f('borcMiktar')} required inputMode="decimal" />
                  </Alan>
                </>
              )}
            </div>
          )}

          <div className="onizleme">
            {onizleme?.f ? (
              <>
                Şu anki satış fiyatı: <strong>{tlYaz(onizleme.f.tutar)}</strong> <small>{onizleme.f.aciklama}</small>
              </>
            ) : (
              <small>{onizleme?.h ?? 'Gram girildiğinde güncel fiyat burada görünür.'}</small>
            )}
          </div>
          <div className="dugmeler sag">
            <button type="button" onClick={() => setForm(null)}>
              Kapat
            </button>
            <button className="birincil">{form.id ? 'Güncelle' : 'Kaydet'}</button>
          </div>
        </form>
      )}

      {duzeltme && (
        <form className="panel" onSubmit={stokDuzelt}>
          <h2>Stok düzelt: {duzeltme.urun.ad}</h2>
          <p className="aciklama">
            Mevcut: {duzeltme.urun.miktar} {duzeltme.urun.tur === 'gram' ? 'g' : 'adet'}. Açılış stoğu veya sayım farkı için kullanın. Eksiltmek için başına − yazın. Yeni tekil ürün alışını Mal alışı ekranından, satışı Tezgâh ekranından kaydedin. Sayım girişi alış maliyeti oluşturmaz.
          </p>
          <div className="izgara">
            <Alan etiket="Değişim (+/−)">
              <input value={duzeltme.miktar} onChange={(e) => setDuzeltme({ ...duzeltme, miktar: e.target.value })} required inputMode="decimal" autoFocus />
            </Alan>
            <Alan etiket="Açıklama">
              <input value={duzeltme.aciklama} onChange={(e) => setDuzeltme({ ...duzeltme, aciklama: e.target.value })} required placeholder="Örn. Açılış sayımı" />
            </Alan>
          </div>
          <div className="dugmeler sag">
            <button type="button" onClick={() => setDuzeltme(null)}>
              Vazgeç
            </button>
            <button className="birincil">Kaydet</button>
          </div>
        </form>
      )}

      <section className="panel">
        <div className="sekmeler">
          <button className={sekme === 'tekil' ? 'aktif' : ''} onClick={() => setSekme('tekil')}>
            Tekil ürünler
          </button>
          <button className={sekme === 'diger' ? 'aktif' : ''} onClick={() => setSekme('diger')}>
            Ziynet ve hurda/has partileri
          </button>
          <input className="arama" placeholder="Ad veya barkod ara…" value={arama} onChange={(e) => setArama(e.target.value)} />
          {sekme === 'tekil' && (
            <label className="secenek">
              <input type="checkbox" checked={sadeceStok} onChange={(e) => setSadeceStok(e.target.checked)} /> Yalnız stoktakiler
            </label>
          )}
        </div>

        {urunler.hata && <div className="uyari">{urunler.hata}</div>}
        {!liste.length ? (
          <Bos>{sekme === 'tekil' ? 'Henüz ürün yok. “+ Yeni ürün” ile başlayın.' : 'Kayıt yok.'}</Bos>
        ) : (
          <table className="tablo">
            <thead>
              <tr>
                {sekme === 'tekil' && (
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Tümünü seç"
                      checked={liste.length > 0 && liste.every((u) => secili.has(u.id))}
                      onChange={(e) => setSecili(e.target.checked ? new Set(liste.map((u) => u.id)) : new Set())}
                    />
                  </th>
                )}
                <th>Ürün</th>
                <th>Barkod</th>
                <th>{sekme === 'tekil' ? 'Gram / ayar' : 'Stok'}</th>
                <th>Has</th>
                <th className="sag">Güncel fiyat</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {liste.map((u) => {
                const fy = u.tur !== 'gram' ? fiyatDene(u) : null;
                const stokta = D(u.miktar).gt(0);
                const birimHas = u.tur === 'adet' && u.birim ? D(ayarlar.ziynetHas[u.birim]).times(u.miktar) : u.tur === 'gram' ? D(u.milyem ?? 0).div(1000).times(u.miktar) : D(u.gram ?? 0).times(u.milyem ?? 0).div(1000);
                return (
                  <tr key={u.id} className={!stokta && u.tur === 'tekil' ? 'soluk' : ''}>
                    {sekme === 'tekil' && (
                      <td>
                        <input
                          type="checkbox"
                          checked={secili.has(u.id)}
                          onChange={(e) =>
                            setSecili((s) => {
                              const n = new Set(s);
                              if (e.target.checked) n.add(u.id);
                              else n.delete(u.id);
                              return n;
                            })
                          }
                        />
                      </td>
                    )}
                    <td>
                      <strong>{u.ad}</strong>
                      <small>
                        {u.tur === 'tekil' ? (ayarlar.gruplar.find((g) => g.id === u.grupId)?.ad ?? '—') : u.tur === 'adet' ? 'Ziynet (adet)' : 'Parti (gram)'}
                        {u.tur === 'tekil' && !stokta && ' · satıldı'}
                      </small>
                    </td>
                    <td className="mono">{u.barkod}</td>
                    <td>{u.tur === 'tekil' ? `${gramYaz(u.gram)} · ${u.ayar} ayar` : u.tur === 'adet' ? `${u.miktar} adet` : gramYaz(u.miktar)}</td>
                    <td>{hasYaz(birimHas.toFixed(3))}</td>
                    <td className="sag">{fy?.f ? tlYaz(fy.f.tutar) : <small className="kirmizi-yazi">{fy?.h ?? '—'}</small>}</td>
                    <td className="sag">
                      {u.tur === 'tekil' ? (
                        <button
                          onClick={() =>
                            setForm({ ...bosForm(), id: u.id, barkod: u.barkod, ad: u.ad, grupId: u.grupId ?? '', ayar: u.ayar ?? '22', gram: u.gram ?? '', yontem: u.yontem ?? '', deger: u.deger ?? '' })
                          }
                        >
                          Düzenle
                        </button>
                      ) : (
                        <button onClick={() => setDuzeltme({ urun: u, miktar: '', aciklama: '' })}>Stok düzelt</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {yazdir && createPortal(<Etiketler urunler={yazdir} genislikMm={ayarlar.etiket.genislikMm} yukseklikMm={ayarlar.etiket.yukseklikMm} dukkan={ayarlar.dukkanAdi} />, document.body)}
    </>
  );
}
