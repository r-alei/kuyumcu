// Ürünler: tekil ürün kaydı, ziynet/parti stoku, etiket basma.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { etkinYontem, urunFiyati } from '../../shared/fiyat';
import { D } from '../../shared/sayi';
import { BIRIMLER, BIRIM_KODLARI, FIYAT_YONTEMLERI, type BirimKod, type Cari, type FiyatYontemi, type UrunDurumlu } from '../../shared/tipler';
import { api } from '../api';
import { useKimlik } from '../KimlikKapisi';
import { Etiketler } from '../Etiket';
import { UrunGorseli } from '../UrunGorseli';
import { Simge } from '../Simge';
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

export function Urunler({ gorunum = 'liste' }: { gorunum?: 'ekle' | 'liste' | 'etiket' }) {
  const { durum } = useDurum();
  const bildir = useBildirim();
  const kullanici = useKimlik();
  const silebilir = !kullanici || kullanici.rol === 'yonetici';
  const [sekme, setSekme] = useState<'tekil' | 'diger'>('tekil');
  const [arama, setArama] = useState('');
  const [sadeceStok, setSadeceStok] = useState(true);
  const urunler = useVeri(() => api<UrunDurumlu[]>('/urunler'), []);
  const cariler = useVeri(() => api<Cari[]>('/cariler'), []);
  const [form, setForm] = useState<Form | null>(() => gorunum === 'ekle' ? bosForm() : null);
  const [mesgul, setMesgul] = useState(false);
  const [sonUrun, setSonUrun] = useState<UrunDurumlu | null>(null);
  const [secili, setSecili] = useState<Set<string>>(new Set());
  const [yazdir, setYazdir] = useState<UrunDurumlu[] | null>(null);
  const [duzeltme, setDuzeltme] = useState<{ urun: UrunDurumlu; miktar: string; aciklama: string } | null>(null);
  const [silinecek, setSilinecek] = useState<UrunDurumlu | null>(null);
  const silmeOnayi = useRef<HTMLElement>(null);
  useEffect(() => { if (silinecek) silmeOnayi.current?.focus(); }, [silinecek]);

  useEffect(() => {
    if (gorunum === 'ekle') setForm(f => f && !f.id ? f : bosForm());
  }, [gorunum]);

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
        (gorunum === 'etiket' || sekme === 'tekil' ? u.tur === 'tekil' : u.tur !== 'tekil') &&
        (!sadeceStok || (gorunum !== 'etiket' && sekme !== 'tekil') || D(u.miktar).gt(0)) &&
        (!q || u.ad.toLocaleLowerCase('tr-TR').includes(q) || u.barkod.toLocaleLowerCase('tr-TR').includes(q)),
    );
  }, [urunler.veri, arama, sekme, sadeceStok, gorunum]);
  const tekilListe = gorunum === 'etiket' || sekme === 'tekil';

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
    if (!form) return null;
    const a = ayarlar.ayarlar.find((x) => x.ayar === form.ayar);
    const sahte: UrunDurumlu = {
      id: '', tur: 'tekil', barkod: '', ad: form.ad, grupId: form.grupId || null, ayar: form.ayar, milyem: a?.milyem ?? null,
      gram: form.gram.replace(',', '.'), yontem: form.yontem || null, deger: form.deger.replace(',', '.') || null, birim: null, olusturma: '', miktar: '1',
    };
    try {
      const e = etkinYontem(sahte, ayarlar);
      return { ...(form.gram ? fiyatDene(sahte) : { f: null, h: null }), yontem: e };
    } catch (err) {
      return { f: null, h: (err as Error).message, yontem: null };
    }
  })();

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    if (!form || mesgul) return;
    setMesgul(true);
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
        const { barkod: _barkod, ...alanlar } = govde;
        await api(`/urunler/${form.id}`, { method: 'PUT', govde: alanlar });
        bildir('Ürün güncellendi.');
        setForm(null);
      } else {
        const r = await api<{ urun: UrunDurumlu }>('/urunler', {
          govde: { ...govde, borc: form.kaynak === 'toptanci' ? { cariId: form.borcCari, birim: form.borcBirim, miktar: form.borcMiktar } : null },
        });
        bildir(`${r.urun.ad} kaydedildi (${r.urun.barkod}).`);
        setSonUrun(r.urun);
        setSecili(s => new Set([...s, r.urun.id]));
        // Sonraki ürün için ayar/grup/kaynak korunur, hızlı giriş
        setForm({ ...bosForm(), grupId: form.grupId, ayar: form.ayar, yontem: form.yontem, kaynak: form.kaynak, borcCari: form.borcCari, borcBirim: form.borcBirim });
      }
      urunler.yenile();
    } catch (err) {
      bildir((err as Error).message, 'hata');
    } finally {
      setMesgul(false);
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

  async function sil() {
    if (!silinecek || mesgul) return;
    setMesgul(true);
    try {
      await api(`/urunler/${silinecek.id}`, { method: 'DELETE', govde: {} });
      setSecili(s => { const yeni = new Set(s); yeni.delete(silinecek.id); return yeni; });
      if (form?.id === silinecek.id) setForm(null);
      if (sonUrun?.id === silinecek.id) setSonUrun(null);
      if (duzeltme?.urun.id === silinecek.id) setDuzeltme(null);
      setSilinecek(null); await urunler.yenile();
      bildir('Ürün silindi. İşlem geçmişi korundu.');
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }

  const seciliUrunler = (urunler.veri ?? []).filter((u) => u.tur === 'tekil' && secili.has(u.id));
  const f = (alan: keyof Form) => ({
    value: (form?.[alan] as string) ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((x) => (x ? { ...x, [alan]: e.target.value } : x)),
  });

  return (
    <div className="urun-sayfasi">
      <Baslik baslik={gorunum === 'ekle' ? 'Ürün ekle' : gorunum === 'etiket' ? 'Barkod ve etiket' : 'Ürün listesi'} />

      {form && (gorunum === 'ekle' || (gorunum === 'liste' && form.id)) && (
        <form className="panel urun-kayit-formu" onSubmit={kaydet}>
          <fieldset disabled={mesgul}>
          {form.id && <h2>Ürünü düzenle</h2>}
          <div className="urun-form-duzeni">
          <div className="urun-form-alanlari">
          <section className="urun-form-bolumu" aria-labelledby="urun-bilgileri-baslik">
          <h2 id="urun-bilgileri-baslik">Ürün bilgileri</h2>
          <div className="izgara">
            <Alan etiket="Ürün adı" genis>
              <input {...f('ad')} required autoFocus placeholder="Örn. 22 ayar burgu bilezik" />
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
            <Alan etiket="Barkod" ipucu={form.id ? 'Barkod değiştirilemez' : 'Boş bırakırsanız otomatik oluşturulur.'}>
              <input {...f('barkod')} disabled={!!form.id} placeholder="Otomatik" />
            </Alan>
          </div>
          </section>
          <section className="urun-form-bolumu" aria-labelledby="urun-olcu-baslik">
          <h2 id="urun-olcu-baslik">Ölçü ve satış</h2>
          <div className="izgara">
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
              ipucu={!form.deger && onizleme?.yontem ? `Varsayılan: ${onizleme.yontem.deger || '—'}` : undefined}
            >
              <input {...f('deger')} inputMode="decimal" placeholder="Varsayılan" />
            </Alan>
          </div>
          </section>

          {!form.id && (
            <section className="urun-form-bolumu" aria-labelledby="urun-stok-baslik">
            <h2 id="urun-stok-baslik">Stok girişi</h2>
            <div className="izgara">
              <Alan etiket="Bu ürün nereden geldi?" genis>
                <select {...f('kaynak')}>
                  <option value="acilis">Dükkânda zaten var (açılış stoğu)</option>
                  <option value="toptanci">Eski toptancı girişi (maliyet bilinmiyor)</option>
                </select>
              </Alan>
              {form.kaynak === 'toptanci' && (
                <>
                  <Alan etiket="Toptancı" genis>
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
            </section>
          )}
          </div>
          <aside className="urun-form-ozeti" aria-label="Ürün özeti">
            <div className="urun-ozet-kimligi">
              <UrunGorseli grup={ayarlar.gruplar.find(g => g.id === form.grupId)?.ad} />
              <strong>{form.ad.trim() || 'Ürün adı'}</strong>
              <span>{ayarlar.gruplar.find(g => g.id === form.grupId)?.ad || 'Grup seçin'}</span>
            </div>
            <dl className="urun-ozet-olculeri">
              <div><dt>Ayar</dt><dd>{form.ayar} ayar</dd></div>
              <div><dt>Ağırlık</dt><dd>{form.gram ? `${form.gram} g` : '—'}</dd></div>
              <div className="urun-ozet-barkod"><dt>Barkod</dt><dd className="mono">{form.barkod || 'Kaydedilince oluşturulur'}</dd></div>
            </dl>
          <div className="urun-ozet-fiyati" aria-live="polite">
            <span>Güncel satış fiyatı</span>
            {onizleme?.f ? (
              <>
                <strong>{tlYaz(onizleme.f.tutar)}</strong><small>{onizleme.f.aciklama}</small>
              </>
            ) : (
              <><strong>—</strong><small className={onizleme?.h ? 'kirmizi-yazi' : ''}>{onizleme?.h ?? 'Gram girildiğinde hesaplanır.'}</small></>
            )}
          </div>
          </aside>
          </div>
          <footer className="urun-form-islemleri">
            {gorunum === 'ekle' && sonUrun && <div className="urun-kayit-sonucu" role="status"><div><strong>{sonUrun.ad} kaydedildi.</strong><span>Barkod: {sonUrun.barkod}</span></div>{silebilir && <button type="button" className="tehlike" onClick={() => setSilinecek(sonUrun)}>Ürünü sil</button>}</div>}
            {form.id && silebilir && <button type="button" className="tehlike" onClick={() => setSilinecek(urunler.veri?.find(u => u.id === form.id) ?? null)}>Ürünü sil</button>}
          <div className="dugmeler">
            <button type="button" onClick={() => gorunum === 'ekle' ? setForm(bosForm()) : setForm(null)}>
              {gorunum === 'ekle' ? 'Alanları temizle' : 'Kapat'}
            </button>
            <button className="birincil">{mesgul ? 'Kaydediliyor…' : form.id ? 'Güncelle' : 'Kaydet ve barkod oluştur'}</button>
          </div>
          </footer>
          </fieldset>
        </form>
      )}

      {silinecek && <section ref={silmeOnayi} tabIndex={-1} className="panel urun-silme-onayi" role="alertdialog" aria-labelledby="urun-silme-baslik" aria-describedby="urun-silme-aciklama">
        <h2 id="urun-silme-baslik">{silinecek.ad} silinsin mi?</h2>
        <p className="mono">{silinecek.barkod}</p>
        <p id="urun-silme-aciklama">Ürün listeden ve etiket seçiminden kaldırılır. {D(silinecek.miktar).gt(0) && 'Stoktaki parça için kayıtlı bir stok çıkışı oluşturulur. '}Geçmiş fişler, satışlar ve cari borç/alacaklar korunur. {D(silinecek.miktar).gt(0) && 'Stok çıkışını Fişler’den iptal edersen ürün yeniden görünür.'}</p>
        <div className="dugmeler"><button disabled={mesgul} onClick={() => setSilinecek(null)}>Vazgeç</button><button className="tehlike" disabled={mesgul} onClick={sil}>{mesgul ? 'Siliniyor…' : 'Silmeyi onayla'}</button></div>
      </section>}

      {gorunum === 'liste' && duzeltme && (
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

      {gorunum !== 'ekle' && <div className={gorunum === 'etiket' ? 'etiket-duzen' : ''}>
      <section className={`panel urun-listesi ${gorunum === 'etiket' ? 'urun-listesi-etiket' : ''}`}>
        <div className="sekmeler">
          {gorunum === 'liste' && <>
          <button className={sekme === 'tekil' ? 'aktif' : ''} onClick={() => setSekme('tekil')}>
            Tekil ürünler
          </button>
          <button className={sekme === 'diger' ? 'aktif' : ''} onClick={() => setSekme('diger')}>
            Ziynet ve hurda/has partileri
          </button>
          </>}
          <label className="urun-arama"><Simge ad="ara" /><input className="arama" aria-label="Ürün veya barkod ara" placeholder="Ad veya barkod ara…" value={arama} onChange={(e) => setArama(e.target.value)} /></label>
          {tekilListe && (
            <label className="secenek">
              <input type="checkbox" checked={sadeceStok} onChange={(e) => setSadeceStok(e.target.checked)} /> Yalnız stoktakiler
            </label>
          )}
        </div>
        <div className="liste-ozeti"><span>{liste.length} {tekilListe ? `ürün · ${seciliUrunler.length} etiket seçili` : 'stok kalemi'}</span>{tekilListe && seciliUrunler.length > 0 && <button type="button" className="metin" onClick={() => setSecili(new Set())}>Seçimi temizle</button>}</div>

        {urunler.hata && <div className="uyari">{urunler.hata}</div>}
        {!liste.length ? (
          <Bos gorsel="durum-arama">{tekilListe ? <>Ürün bulunamadı. <a href="#/urunekle">Ürün ekle</a> ile ilk barkodunuzu oluşturun veya filtreleri değiştirin.</> : 'Kayıt yok.'}</Bos>
        ) : (
          <table className="tablo">
            <colgroup><col className="urun-secim-sutunu" /><col /><col className="urun-olcu-sutunu" />{gorunum !== 'etiket' && <col className="urun-fiyat-sutunu" />}<col className="urun-islem-sutunu" /></colgroup>
            <thead>
              <tr>
                  <th>
                    {tekilListe &&
                    <input
                      type="checkbox"
                      aria-label="Tümünü seç"
                      checked={liste.length > 0 && liste.every((u) => secili.has(u.id))}
                      onChange={(e) => { const checked = e.target.checked; setSecili(s => { const n = new Set(s); for (const u of liste) { if (checked) n.add(u.id); else n.delete(u.id); } return n; }); }}
                    />}
                  </th>
                <th>Ürün</th>
                <th className="urun-olcu-baslik">{tekilListe ? 'Gram / ayar' : 'Stok'}</th>
                {gorunum !== 'etiket' && <th className="sag">Güncel fiyat</th>}
                <th><span className="yalniz-okuyucu">İşlemler</span></th>
              </tr>
            </thead>
            <tbody>
              {liste.map((u) => {
                const fy = u.tur !== 'gram' ? fiyatDene(u) : null;
                const stokta = D(u.miktar).gt(0);
                const grup = u.tur === 'tekil' ? (ayarlar.gruplar.find(g => g.id === u.grupId)?.ad ?? '') : u.tur === 'adet' ? 'Ziynet' : 'Has / hurda';
                const birimHas = u.tur === 'adet' && u.birim ? D(ayarlar.ziynetHas[u.birim]).times(u.miktar) : u.tur === 'gram' ? D(u.milyem ?? 0).div(1000).times(u.miktar) : D(u.gram ?? 0).times(u.milyem ?? 0).div(1000);
                return (
                  <tr key={u.id} className={secili.has(u.id) && tekilListe ? 'urun-secili' : ''}>
                      <td>
                        {tekilListe &&
                        <input
                          type="checkbox"
                          aria-label={`${u.ad} etiketini seç`}
                          checked={secili.has(u.id)}
                          onChange={(e) =>
                            setSecili((s) => {
                              const n = new Set(s);
                              if (e.target.checked) n.add(u.id);
                              else n.delete(u.id);
                              return n;
                            })
                          }
                        />}
                      </td>
                    <td className="urun-kimlik-hucresi">
                      <div className="urun-kimligi"><UrunGorseli grup={grup} tur={u.tur} /><div className="urun-kimlik-metin">
                        <strong title={u.ad}>{u.ad}</strong>
                        <div className="urun-alt-bilgi"><span className="mono" title={u.barkod}>{u.barkod}</span><span title={grup}>{grup || 'Diğer'}</span>{u.tur === 'tekil' && <span className={`urun-stok ${stokta ? 'stokta' : ''}`}>{stokta ? 'Stokta' : 'Stokta yok'}</span>}</div>
                      </div></div>
                    </td>
                    <td className="urun-olcu">{u.tur === 'tekil' ? <>{gramYaz(u.gram, 3)}<span className="urun-ayar">{u.ayar} ayar</span></> : u.tur === 'adet' ? `${u.miktar} adet` : gramYaz(u.miktar, 3)}{gorunum !== 'etiket' && <small>{hasYaz(birimHas.toFixed(3))}</small>}</td>
                    {gorunum !== 'etiket' && <td className="sag urun-fiyat">{fy?.f ? tlYaz(fy.f.tutar) : <small className="kirmizi-yazi">{fy?.h ?? '—'}</small>}</td>}
                    <td className="sag urun-islemler">
                      {gorunum === 'etiket' ? <span className="mono">{secili.has(u.id) ? 'Seçili' : '—'}</span> : u.tur === 'tekil' ? (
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
                      {gorunum === 'liste' && u.tur === 'tekil' && silebilir && <button className="tehlike" disabled={mesgul} onClick={() => setSilinecek(u)} aria-label={`${u.ad} ürününü sil`}>Sil</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
      {gorunum === 'etiket' && <aside className="etiket-hazirlik">
        <h2>Etiket önizlemesi</h2>
        <p>{ayarlar.etiket.genislikMm} × {ayarlar.etiket.yukseklikMm} mm · Code 128</p>
        {seciliUrunler.length ? <div className="etiket-onizleme"><Etiketler urunler={seciliUrunler} genislikMm={ayarlar.etiket.genislikMm} yukseklikMm={ayarlar.etiket.yukseklikMm} dukkan={ayarlar.dukkanAdi} /></div> : <div className="etiket-bos">Listeden ürün seçin.<br />Barkodları burada göreceksiniz.</div>}
        <button className="birincil" disabled={!seciliUrunler.length} onClick={() => setYazdir(seciliUrunler)}>Seçilen {seciliUrunler.length} etiketi yazdır</button>
        <small>Tekrar baskı aynı barkodu kullanır. Etiket ölçüsünü <a href="#/ayarlar">Ayarlar</a> ekranından değiştirebilirsiniz.</small>
      </aside>}
      </div>}

      {yazdir && createPortal(<Etiketler urunler={yazdir} genislikMm={ayarlar.etiket.genislikMm} yukseklikMm={ayarlar.etiket.yukseklikMm} dukkan={ayarlar.dukkanAdi} />, document.body)}
    </div>
  );
}
