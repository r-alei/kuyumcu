// Ürünler: tekil ürün kaydı, ziynet/parti stoku, etiket basma.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { etkinYontem, urunFiyati } from '../../shared/fiyat';
import { ayniOlcu, urunOlcusu, type UrunOlcusu } from '../../shared/urunOlcu';
import { D, sayi } from '../../shared/sayi';
import { BIRIMLER, BIRIM_KODLARI, FIYAT_YONTEMLERI, type BirimKod, type Cari, type FiyatYontemi, type UrunDurumlu } from '../../shared/tipler';
import { api } from '../api';
import { useKimlik } from '../KimlikKapisi';
import { Etiketler } from '../Etiket';
import { etiketOlculeri, qrEtiketOlculeri, type EtiketKodTuru } from '../../shared/etiket';
import { KameraOkuyucuModal } from '../KameraOkuyucuModal';
import { etiketKuyrugunuHazirla, useEtiketKuyrugu } from '../EtiketKuyrugu';
import { urunListesiniHazirla, type UrunSirasi } from '../urunListesi';
import { UrunAktarimPaneli } from '../UrunAktarimPaneli';
import { UrunGorseli } from '../UrunGorseli';
import { Simge, SimgeIslem } from '../Simge';
import { Baslik, gramYaz, hasYaz, tlYaz, useBildirim, useDurum, useVeri } from '../ortak';
import { AracSeridi, Alan, BosDurum, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Onay, Pencere, Secim, Sekmeler, TabloKabi, Uyari, Yuzey, useDokunmatikEkran } from '../kit';

const URUN_SEKMELERI = [{ deger: 'tekil', ad: 'Tekil ürünler' }, { deger: 'diger', ad: 'Ziynet ve hurda/has partileri' }] as const;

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
  oncekiOlcu?: UrunOlcusu;
  olcuGerekcesi?: string;
}

const bosForm = (): Form => ({ barkod: '', ad: '', grupId: 'bilezik', ayar: '22', gram: '', yontem: '', deger: '', kaynak: 'acilis', borcCari: '', borcBirim: 'HAS', borcMiktar: '' });

export function Urunler({ gorunum = 'liste' }: { gorunum?: 'ekle' | 'liste' | 'etiket' }) {
  const { durum } = useDurum();
  const bildir = useBildirim();
  const kullanici = useKimlik();
  const silebilir = !kullanici || kullanici.rol === 'yonetici';
  const [sekme, setSekme] = useState<'tekil' | 'diger'>('tekil');
  const [arama, setArama] = useState('');
  const [kameraAramaAcik, setKameraAramaAcik] = useState(false);
  const dokunmatik = useDokunmatikEkran();
  const [filtreAcik, setFiltreAcik] = useState(false);
  const filtreId = useId();
  const formKutusu = useRef<HTMLFormElement>(null);
  const [kodTuru, setKodTuru] = useState<EtiketKodTuru>('code128');
  const [sadeceStok, setSadeceStok] = useState(true);
  const [grupFiltre,setGrupFiltre]=useState('');
  const [ayarFiltre,setAyarFiltre]=useState('');
  const [gramMin,setGramMin]=useState('');
  const [gramMax,setGramMax]=useState('');
  const [sira,setSira]=useState<UrunSirasi>('kayit');
  const [sayfa,setSayfa]=useState(1);
  const urunler = useVeri(() => api<UrunDurumlu[]>('/urunler'), []);
  const cariler = useVeri(() => api<Cari[]>('/cariler'), []);
  const [form, setForm] = useState<Form | null>(() => gorunum === 'ekle' ? bosForm() : null);
  const [mesgul, setMesgul] = useState(false);
  const [sonUrun, setSonUrun] = useState<UrunDurumlu | null>(null);
  const {secili,setSecili,adetler,setAdetler,depoHatasi}=useEtiketKuyrugu();
  const [baskiHazirlaniyor,setBaskiHazirlaniyor]=useState(false);
  const baskiKilidi=useRef(false);
  const [yazdir, setYazdir] = useState<{urunler:UrunDurumlu[];genislikMm:number;yukseklikMm:number;dukkan:string;dpi:number;kodTuru:EtiketKodTuru} | null>(null);
  const [duzeltme, setDuzeltme] = useState<{ urun: UrunDurumlu; miktar: string; aciklama: string } | null>(null);
  const [silinecek, setSilinecek] = useState<UrunDurumlu | null>(null);
  // Listede "Düzenle" uzun listenin altından basılsa da form görünür olsun (özellikle telefonda).
  const duzenlenenId = form?.id;
  useEffect(() => { if (gorunum === 'liste' && duzenlenenId) formKutusu.current?.scrollIntoView?.({ block: 'start' }); }, [gorunum, duzenlenenId]);

  useEffect(() => {
    if (gorunum === 'ekle') setForm(f => f && !f.id ? f : bosForm());
  }, [gorunum]);

  useEffect(() => {
    if (!yazdir) return;
    const t = setTimeout(() => {
      try {window.print();}
      catch {bildir('Baskı penceresi açılamadı. Kuyruk korundu; tekrar deneyin.','hata');}
      finally {setYazdir(null);}
    }, 300);
    return () => clearTimeout(t);
  }, [yazdir]);

  const tekilListe = gorunum === 'etiket' || sekme === 'tekil';
  const sonuc=useMemo(()=>urunListesiniHazirla(urunler.veri??[],{tekil:tekilListe,arama,sadeceStok,grup:grupFiltre,ayar:ayarFiltre,gramMin,gramMax,sira}),[urunler.veri,tekilListe,arama,sadeceStok,grupFiltre,ayarFiltre,gramMin,gramMax,sira]);
  const liste=sonuc.liste;
  const sayfaAdedi=Math.max(1,Math.ceil(liste.length/50));
  const etkinSayfa=Math.min(sayfa,sayfaAdedi);
  const sayfadakiUrunler=liste.slice((etkinSayfa-1)*50,etkinSayfa*50);
  useEffect(()=>setSayfa(1),[arama,sekme,sadeceStok,gorunum,grupFiltre,ayarFiltre,gramMin,gramMax,sira]);
  useEffect(()=>setSayfa(s=>Math.min(s,sayfaAdedi)),[sayfaAdedi]);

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
        await api(`/urunler/${form.id}`, { method: 'PUT', govde: { ...alanlar, ...(form.oncekiOlcu ? { olcuDuzeltme: { aciklama: form.olcuGerekcesi ?? '', beklenen: form.oncekiOlcu } } : {}) } });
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

  const kuyruk=etiketKuyrugunuHazirla(secili,adetler,urunler.veri??[]);
  const seciliUrunler=kuyruk.satirlar.flatMap(s=>s.urun?[s.urun]:[]);
  const etiketHatalari=[...kuyruk.hatalar,...seciliUrunler.flatMap(u=>{try{if(kodTuru==='qr')qrEtiketOlculeri(u.barkod,ayarlar.etiket.genislikMm,ayarlar.etiket.yukseklikMm,ayarlar.etiket.dpi??203);else etiketOlculeri(u.barkod,ayarlar.etiket.genislikMm,ayarlar.etiket.yukseklikMm,ayarlar.etiket.dpi??203);return [];}catch(e){return [(e as Error).message];}})];
  const kuyruguTemizle=()=>{setSecili(new Set());setAdetler({});};
  const kuyruktanCikar=(id:string)=>{setSecili(s=>{const n=new Set(s);n.delete(id);return n;});setAdetler(a=>{const n={...a};delete n[id];return n;});};
  async function etiketYazdir() {
    if(baskiKilidi.current||yazdir||!kuyruk.toplam||etiketHatalari.length||urunler.hata||!urunler.veri)return;
    baskiKilidi.current=true;setBaskiHazirlaniyor(true);
    const is=structuredClone({urunler:kuyruk.etiketler,genislikMm:ayarlar.etiket.genislikMm,yukseklikMm:ayarlar.etiket.yukseklikMm,dukkan:ayarlar.dukkanAdi,dpi:ayarlar.etiket.dpi??203,kodTuru});
    try {
      const guncel=await api<UrunDurumlu[]>('/urunler');
      const ayniEtiket=(u:UrunDurumlu)=>[u.tur,u.barkod,u.ad,u.gram,u.ayar];
      if(is.urunler.some(u=>{const yeni=guncel.find(x=>x.id===u.id);return !yeni||JSON.stringify(ayniEtiket(yeni))!==JSON.stringify(ayniEtiket(u));})) {
        await urunler.yenile();bildir('Kuyruktaki ürün bilgisi değişmiş. Güncel önizlemeyi kontrol edip tekrar yazdırın.','hata');return;
      }
      setYazdir(is);
    } catch(e) {bildir((e as Error).message,'hata');}
    finally {baskiKilidi.current=false;setBaskiHazirlaniyor(false);}
  }
  const f = (alan: keyof Form) => ({
    value: (form?.[alan] as string) ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((x) => (x ? { ...x, [alan]: e.target.value } : x)),
  });

  const grupSecenekleri = ayarlar.gruplar.map(g => ({ deger: g.id, ad: g.ad }));
  const ayarSecenekleri = ayarlar.ayarlar.map(a => ({ deger: a.ayar, ad: `${a.ayar} ayar` }));
  const etkinFiltre = [grupFiltre, ayarFiltre, gramMin, gramMax, sira !== 'kayit' ? sira : ''].filter(Boolean).length;
  const filtreVar = !!(arama || etkinFiltre);
  const filtreleriTemizle = () => { setArama(''); setGrupFiltre(''); setAyarFiltre(''); setGramMin(''); setGramMax(''); setSira('kayit'); };
  const kuyrukKilitli = baskiHazirlaniyor || !!yazdir;

  return (
    <div className="urun-sayfasi">
      <Baslik
        baslik={gorunum === 'ekle' ? 'Ürün ekle' : gorunum === 'etiket' ? 'Barkod ve etiket' : 'Ürün listesi'}
        sag={gorunum === 'liste' && (!kullanici || kullanici.rol !== 'kasiyer')
          ? <Dugme tur="birincil" simge="arti" onClick={() => { location.hash = '#/urunekle'; }}>Ürün ekle</Dugme>
          : undefined}
      />
      {gorunum==='liste'&&(!kullanici||kullanici.rol!=='kasiyer')&&<UrunAktarimPaneli yenile={urunler.yenile} />}
      {depoHatasi && <Uyari tur="dikkat">Etiket seçimi bu oturumda korunuyor; tarayıcı deposu kullanılamadığı için yenilemede kaybolabilir.</Uyari>}

      {form && (gorunum === 'ekle' || (gorunum === 'liste' && form.id)) && (
        <form ref={formKutusu} className="urun-kayit-formu" onSubmit={kaydet} aria-label={form.id ? 'Ürünü düzenle' : 'Yeni ürün'}>
          <Kume pasif={mesgul}>
          {form.id && <h2 className="urun-form-basligi">Ürünü düzenle</h2>}
          <div className="urun-form-duzeni">
          <div className="urun-form-alanlari">
            <Kume baslik="Ürün bilgileri">
              <FormIzgarasi sutun={4}>
                <Alan etiket="Ürün adı" genis>
                  <Girdi {...f('ad')} required autoFocus placeholder="Örn. 22 ayar burgu bilezik" />
                </Alan>
                <Alan etiket="Grup">
                  <Secim {...f('grupId')} secenekler={grupSecenekleri} />
                </Alan>
                <Alan etiket="Barkod" ipucu={form.id ? 'Barkod değiştirilemez' : 'Boş bırakırsanız otomatik oluşturulur.'}>
                  <Girdi {...f('barkod')} disabled={!!form.id} placeholder="Otomatik" autoComplete="off" />
                </Alan>
              </FormIzgarasi>
            </Kume>
            <Kume baslik="Ölçü ve satış">
              {form.id && form.oncekiOlcu && <Alan etiket="Gram/ayar düzeltme gerekçesi" ipucu="Ölçü değişirse eski/yeni ölçü ve has farkı ayrı bir fişle kaydedilir.">
                <Girdi {...f('olcuGerekcesi')} maxLength={500} required={(() => { try { return !ayniOlcu(form.oncekiOlcu!, { ayar: form.ayar, gram: sayi(form.gram,'Gram').toString(), milyem: ayarlar.ayarlar.find(a=>a.ayar===form.ayar)?.milyem ?? 0 }); } catch { return true; } })()} />
              </Alan>}
              <FormIzgarasi sutun={2}>
                <Alan etiket="Ayar">
                  <Secim {...f('ayar')} secenekler={ayarlar.ayarlar.map(a => ({ deger: a.ayar, ad: `${a.ayar} ayar (${a.milyem})` }))} />
                </Alan>
                <Alan etiket="Gram (terazi)">
                  <Girdi {...f('gram')} sayisal="ondalik" ek="g" required placeholder="0,00" />
                </Alan>
                <Alan etiket="Fiyat yöntemi">
                  <Secim {...f('yontem')} bos="Grubun varsayılanı" secenekler={(Object.keys(FIYAT_YONTEMLERI) as FiyatYontemi[]).map(y => ({ deger: y, ad: FIYAT_YONTEMLERI[y] }))} />
                </Alan>
                <Alan
                  etiket={
                    (onizleme?.yontem?.yontem ?? form.yontem) === 'sabit' ? 'Sabit fiyat (₺)' : (onizleme?.yontem?.yontem ?? form.yontem) === 'gramTl' ? 'Gram başı işçilik (₺)' : 'Satış milyemi'
                  }
                  ipucu={!form.deger && onizleme?.yontem ? `Varsayılan: ${onizleme.yontem.deger || '—'}` : undefined}
                >
                  <Girdi {...f('deger')} sayisal="ondalik" placeholder="Varsayılan" />
                </Alan>
              </FormIzgarasi>
            </Kume>

            {!form.id && (
              <Kume baslik="Stok girişi">
                <FormIzgarasi sutun={2}>
                  <Alan etiket="Bu ürün nereden geldi?" genis>
                    <Secim {...f('kaynak')} secenekler={[{ deger: 'acilis', ad: 'Dükkânda zaten var (açılış stoğu)' }, { deger: 'toptanci', ad: 'Eski toptancı girişi (maliyet bilinmiyor)' }]} />
                  </Alan>
                  {form.kaynak === 'toptanci' && (
                    <>
                      <Alan etiket="Toptancı" genis>
                        <Secim {...f('borcCari')} required bos="Seçin" secenekler={(cariler.veri ?? []).filter((c) => c.tur !== 'musteri').map(c => ({ deger: c.id, ad: c.ad }))} />
                      </Alan>
                      <Alan etiket="Borç birimi">
                        <Secim {...f('borcBirim')} secenekler={BIRIM_KODLARI.map(b => ({ deger: b, ad: BIRIMLER[b].ad }))} />
                      </Alan>
                      <Alan etiket="Borç miktarı" ipucu="Örn. 10 g × 0,950 = 9,500 has">
                        <Girdi {...f('borcMiktar')} sayisal="ondalik" required />
                      </Alan>
                    </>
                  )}
                </FormIzgarasi>
              </Kume>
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
            {gorunum === 'ekle' && sonUrun && <div className="urun-kayit-sonucu" role="status"><div><strong>{sonUrun.ad} kaydedildi.</strong><span>Barkod: {sonUrun.barkod}</span></div>{silebilir && <Dugme tur="tehlike" onClick={() => setSilinecek(sonUrun)}>Ürünü sil</Dugme>}</div>}
            {form.id && silebilir && <Dugme tur="tehlike" onClick={() => setSilinecek(urunler.veri?.find(u => u.id === form.id) ?? null)}>Ürünü sil</Dugme>}
            <DugmeGrubu hiza="son">
              <Dugme onClick={() => gorunum === 'ekle' ? setForm(bosForm()) : setForm(null)}>
                {gorunum === 'ekle' ? 'Alanları temizle' : 'Kapat'}
              </Dugme>
              <Dugme tur="birincil" type="submit">{mesgul ? 'Kaydediliyor…' : form.id ? 'Güncelle' : 'Kaydet ve barkod oluştur'}</Dugme>
            </DugmeGrubu>
          </footer>
          </Kume>
        </form>
      )}

      <Pencere
        acik={!!silinecek}
        rol="alertdialog"
        genislik="dar"
        baslik={silinecek ? `${silinecek.ad} silinsin mi?` : ''}
        aciklama={silinecek?.barkod}
        kilitli={mesgul}
        onKapat={() => setSilinecek(null)}
        alt={<>
          <Dugme disabled={mesgul} onClick={() => setSilinecek(null)}>Vazgeç</Dugme>
          <Dugme tur="tehlike" yukleniyor={mesgul} onClick={sil}>{mesgul ? 'Siliniyor…' : 'Silmeyi onayla'}</Dugme>
        </>}
      >
        {silinecek && <p>Ürün listeden ve etiket seçiminden kaldırılır. {D(silinecek.miktar).gt(0) && 'Stoktaki parça için kayıtlı bir stok çıkışı oluşturulur. '}Geçmiş fişler, satışlar ve cari borç/alacaklar korunur. {D(silinecek.miktar).gt(0) && 'Stok çıkışını Fişler’den iptal edersen ürün yeniden görünür.'}</p>}
      </Pencere>

      {gorunum === 'liste' && duzeltme && (
        <Yuzey baslik={`Stok düzelt: ${duzeltme.urun.ad}`} onSubmit={stokDuzelt} className="urun-stok-duzeltme">
          <p className="aciklama">
            Mevcut: {duzeltme.urun.miktar} {duzeltme.urun.tur === 'gram' ? 'g' : 'adet'}. Açılış stoğu veya sayım farkı için kullanın. Eksiltmek için başına − yazın. Yeni tekil ürün alışını Mal alışı ekranından, satışı Tezgâh ekranından kaydedin. Sayım girişi alış maliyeti oluşturmaz.
          </p>
          <FormIzgarasi sutun={2}>
            <Alan etiket="Değişim (+/−)">
              {/* Eksi işareti gerektiği için sayısal klavye zorlanmaz (iOS ondalık klavyesinde − yok). */}
              <Girdi value={duzeltme.miktar} onChange={(e) => setDuzeltme({ ...duzeltme, miktar: e.target.value })} required autoComplete="off" autoFocus />
            </Alan>
            <Alan etiket="Açıklama">
              <Girdi value={duzeltme.aciklama} onChange={(e) => setDuzeltme({ ...duzeltme, aciklama: e.target.value })} required placeholder="Örn. Açılış sayımı" />
            </Alan>
          </FormIzgarasi>
          <DugmeGrubu hiza="son">
            <Dugme onClick={() => setDuzeltme(null)}>Vazgeç</Dugme>
            <Dugme tur="birincil" type="submit">Kaydet</Dugme>
          </DugmeGrubu>
        </Yuzey>
      )}

      {gorunum !== 'ekle' && <div className={gorunum === 'etiket' ? 'etiket-duzen' : 'urun-liste-duzen'}>
      <Yuzey className={`urun-listesi ${gorunum === 'etiket' ? 'urun-listesi-etiket' : ''}`} etiket="Ürünler">
        {(gorunum === 'liste' || (tekilListe && secili.size > 0)) && (
          <div className="urun-ust-cubuk">
            {gorunum === 'liste' && <Sekmeler etiket="Ürün türü" secenekler={URUN_SEKMELERI} deger={sekme} onChange={setSekme} />}
            {tekilListe && secili.size > 0 && <div className="liste-ozeti"><Dugme tur="metin" disabled={kuyrukKilitli} onClick={kuyruguTemizle}>Seçimi temizle</Dugme></div>}
          </div>
        )}
        <AracSeridi duz etiket="Ürün arama ve filtreleri">
          <div className="urun-arama-satiri">
            <label className="urun-arama"><Simge ad="ara" /><input className="arama" enterKeyHint="search" aria-label="Ürün veya barkod ara" placeholder="Ad veya barkod ara…" autoComplete="off" value={arama} onChange={(e) => setArama(e.target.value)} /></label>
            {dokunmatik && <Dugme tur="simge" simge="kamera" etiket="Kamerayla ara" onClick={() => setKameraAramaAcik(true)} />}
            <Dugme className="urun-filtre-dugmesi" simge="ayarlar" aria-expanded={filtreAcik} aria-controls={filtreId} onClick={() => setFiltreAcik(a => !a)}>
              Filtreler{etkinFiltre ? ` (${etkinFiltre})` : ''}
            </Dugme>
          </div>
          <div id={filtreId} className={`urun-filtreleri${filtreAcik ? ' acik' : ''}`}>
            {tekilListe && <>
              <Alan etiket="Grup"><Secim value={grupFiltre} onChange={e=>setGrupFiltre(e.target.value)} secenekler={[{ deger: '', ad: 'Tüm gruplar' }, { deger: 'grupsuz', ad: 'Grupsuz' }, ...grupSecenekleri]} /></Alan>
              <Alan etiket="Ayar"><Secim value={ayarFiltre} onChange={e=>setAyarFiltre(e.target.value)} bos="Tüm ayarlar" secenekler={ayarSecenekleri} /></Alan>
              <Alan etiket="En az gram"><Girdi sayisal="ondalik" ek="g" value={gramMin} onChange={e=>setGramMin(e.target.value)} placeholder="0,000" /></Alan>
              <Alan etiket="En çok gram"><Girdi sayisal="ondalik" ek="g" value={gramMax} onChange={e=>setGramMax(e.target.value)} placeholder="Sınırsız" /></Alan>
            </>}
            <Alan etiket="Sıralama"><Secim value={!tekilListe&&sira.startsWith('gram')?'kayit':sira} onChange={e=>setSira(e.target.value as UrunSirasi)} secenekler={[{ deger: 'kayit', ad: 'Kayıt sırası' }, { deger: 'ad', ad: 'Ad A–Z' }, { deger: 'barkod', ad: 'Barkod A–Z' }, ...(tekilListe ? [{ deger: 'gramArtan', ad: 'Gram artan' }, { deger: 'gramAzalan', ad: 'Gram azalan' }] : [])]} /></Alan>
            {tekilListe && <Onay etiket="Yalnız stoktakiler" checked={sadeceStok} onChange={(e) => setSadeceStok(e.target.checked)} />}
            {filtreVar && <Dugme tur="metin" onClick={filtreleriTemizle}>Filtreleri temizle</Dugme>}
          </div>
        </AracSeridi>
        <KameraOkuyucuModal acik={kameraAramaAcik} baslik="Ürünü kamerayla bul" onKapat={() => setKameraAramaAcik(false)} onOkundu={kod => setArama(kod)} />
        {urunler.hata && <Uyari>{urunler.hata}</Uyari>}
        {sonuc.hata && <Uyari>{sonuc.hata}</Uyari>}
        {!liste.length ? (
          filtreVar ? (
            <BosDurum gorsel="durum-arama" baslik="Bu filtrede ürün bulunamadı" eylem={<Dugme onClick={filtreleriTemizle}>Filtreleri temizle</Dugme>} />
          ) : (
            <BosDurum ortala gorsel="kategori-genel" baslik={tekilListe ? 'Henüz kayıtlı ürün yok' : 'Stok kalemi yok'}
              eylem={tekilListe && (!kullanici || kullanici.rol !== 'kasiyer') ? <Dugme tur="birincil" onClick={() => { location.hash = '#/urunekle'; }}>Ürün ekle</Dugme> : undefined}>
              {tekilListe ? 'İlk ürününüzü kaydederek barkod ve etiket oluşturabilirsiniz.' : undefined}
            </BosDurum>
          )
        ) : (
          <TabloKabi kartli etiket="Ürün tablosu">
          <table className="tablo">
            <colgroup><col className="urun-secim-sutunu" /><col /><col className="urun-olcu-sutunu" />{gorunum !== 'etiket' && <col className="urun-fiyat-sutunu" />}<col className="urun-islem-sutunu" /></colgroup>
            <thead>
              <tr>
                  <th>
                    {tekilListe &&
                    <input
                      type="checkbox"
                      aria-label="Tümünü seç"
                      title="Bu sayfadaki ürünleri seç"
                      disabled={kuyrukKilitli}
                      checked={sayfadakiUrunler.length > 0 && sayfadakiUrunler.every((u) => secili.has(u.id))}
                      onChange={(e) => { const checked = e.target.checked; setSecili(s => { const n = new Set(s); for (const u of sayfadakiUrunler) { if (checked) n.add(u.id); else n.delete(u.id); } return n; }); }}
                    />}
                  </th>
                <th>Ürün</th>
                <th className="urun-olcu-baslik">{tekilListe ? 'Gram / ayar' : 'Stok'}</th>
                {gorunum !== 'etiket' && <th className="sag">Güncel fiyat</th>}
                <th><span className="yalniz-okuyucu">İşlemler</span></th>
              </tr>
            </thead>
            <tbody>
              {sayfadakiUrunler.map((u) => {
                const fy = u.tur !== 'gram' ? fiyatDene(u) : null;
                const stokta = D(u.miktar).gt(0);
                const grup = u.tur === 'tekil' ? (ayarlar.gruplar.find(g => g.id === u.grupId)?.ad ?? '') : u.tur === 'adet' ? 'Ziynet' : 'Has / hurda';
                const birimHas = u.tur === 'adet' && u.birim ? D(ayarlar.ziynetHas[u.birim]).times(u.miktar) : u.tur === 'gram' ? D(u.milyem ?? 0).div(1000).times(u.miktar) : D(u.gram ?? 0).times(u.milyem ?? 0).div(1000);
                return (
                  <tr key={u.id} className={secili.has(u.id) && tekilListe ? 'urun-secili' : ''}>
                      <td className="urun-secim">
                        {tekilListe &&
                        <input
                          type="checkbox"
                          aria-label={`${u.ad} etiketini seç`}
                          disabled={kuyrukKilitli}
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
                        <SimgeIslem ad="duzenle" etiket="Düzenle"
                          onClick={() =>
                            setForm({ ...bosForm(), id: u.id, barkod: u.barkod, ad: u.ad, grupId: u.grupId ?? '', ayar: u.ayar ?? '22', gram: u.gram ?? '', yontem: u.yontem ?? '', deger: u.deger ?? '', oncekiOlcu: urunOlcusu(u), olcuGerekcesi: '' })
                          }
                        />
                      ) : (
                        <SimgeIslem ad="stokduzelt" etiket="Stok düzelt" onClick={() => setDuzeltme({ urun: u, miktar: '', aciklama: '' })} />
                      )}
                      {gorunum === 'liste' && u.tur === 'tekil' && silebilir && <SimgeIslem ad="sil" etiket="Sil" className="tehlike" disabled={mesgul} onClick={() => setSilinecek(u)} aria-label={`${u.ad} ürününü sil`} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </TabloKabi>
        )}
        {liste.length>0&&<nav className="urun-sayfalama" aria-label="Ürün sayfaları"><span>{(etkinSayfa-1)*50+1}–{Math.min(etkinSayfa*50,liste.length)} / {liste.length} · Sayfa {etkinSayfa} / {sayfaAdedi}</span><DugmeGrubu><Dugme disabled={etkinSayfa<=1} onClick={()=>setSayfa(etkinSayfa-1)}>Önceki</Dugme><Dugme disabled={etkinSayfa>=sayfaAdedi} onClick={()=>setSayfa(etkinSayfa+1)}>Sonraki</Dugme></DugmeGrubu></nav>}
      </Yuzey>
      {gorunum === 'etiket' && <aside className="etiket-hazirlik" aria-labelledby="etiket-kuyrugu-baslik">
        <h2 id="etiket-kuyrugu-baslik">Baskı kuyruğu</h2>
        <p>{ayarlar.etiket.genislikMm} × {ayarlar.etiket.yukseklikMm} mm · {kodTuru === 'qr' ? 'QR kod' : 'Code 128'}</p>
        <Alan etiket="Kod türü"><Secim value={kodTuru} onChange={e => setKodTuru(e.target.value as EtiketKodTuru)} secenekler={[{ deger: 'code128', ad: 'Code 128 barkod' }, { deger: 'qr', ad: 'QR kod' }]} /></Alan>
        {secili.size>0 && <>
          <ul className="etiket-kuyruk-satirlari" aria-label="Etiket baskı kuyruğu">{kuyruk.satirlar.map(s=><li className="etiket-kuyruk-satiri" key={s.id}>
            <span><strong>{s.urun?.ad??'Listede olmayan ürün'}</strong><small className="mono">{s.urun?.barkod??s.id}</small></span>
            <Alan etiket="Adet"><Girdi sayisal="tam" aria-label={`${s.urun?.ad??s.id} etiket adedi`} value={s.adet} disabled={kuyrukKilitli} onChange={e=>{const adet=e.target.value;setAdetler(a=>({...a,[s.id]:adet}));}} /></Alan>
            <Dugme tur="simge" simge="sil" className="tehlike" etiket={`${s.urun?.ad??s.id} etiketini kuyruktan çıkar`} disabled={kuyrukKilitli} onClick={()=>kuyruktanCikar(s.id)} />
          </li>)}</ul>
          <p className="etiket-kuyruk-toplami" role="status">{secili.size} ürün · {kuyruk.hatalar.length?'Adetleri kontrol edin':`${kuyruk.toplam} etiket`}</p>
        </>}
        {etiketHatalari.length>0 && <Uyari>{etiketHatalari.map((h,i)=><p key={i}>{h}</p>)}</Uyari>}
        {secili.size ? (!etiketHatalari.length && <div className="etiket-onizleme" aria-label="Baskıya gidecek etiketler"><Etiketler urunler={kuyruk.etiketler} genislikMm={ayarlar.etiket.genislikMm} yukseklikMm={ayarlar.etiket.yukseklikMm} dukkan={ayarlar.dukkanAdi} dpi={ayarlar.etiket.dpi??203} kodTuru={kodTuru} /></div>) : <div className="etiket-bos">Listeden ürün seçin.<br />Barkodları burada göreceksiniz.</div>}
        <Dugme tur="birincil" disabled={!kuyruk.toplam||etiketHatalari.length>0||!!urunler.hata||!urunler.veri||kuyrukKilitli} onClick={()=>void etiketYazdir()}>{baskiHazirlaniyor?'Ürünler kontrol ediliyor…':yazdir?'Baskı hazırlanıyor…':`${kuyruk.toplam} etiketi yazdır`}</Dugme>
        <small>Tekrar baskı aynı barkodu kullanır. Etiket ölçüsünü <a href="#/ayarlar">Ayarlar</a> ekranından değiştirebilirsiniz.</small>
        <small>Baskı penceresini kapatmak kuyruğu silmez. Seçim aynı kullanıcı ve sekmede yenilemeden sonra 8 saat korunur; çıkışta temizlenir.</small>
      </aside>}
      {gorunum === 'liste' && secili.size > 0 && (
        <div className="barkod-alt-popup" role="region" aria-label="Seçili barkod aksiyonu">
          <div className="barkod-popup-bilgi">
            <span className="barkod-popup-rozet">{secili.size}</span>
            <div>
              <strong>{secili.size} ürün seçildi · {kuyruk.toplam} etiket hazır</strong>
              <small>{ayarlar.etiket.genislikMm} × {ayarlar.etiket.yukseklikMm} mm · {kodTuru === 'qr' ? 'QR kod' : 'Code 128'}</small>
            </div>
          </div>
          <div className="barkod-popup-dugmeler">
            <Dugme tur="metin" disabled={kuyrukKilitli} onClick={kuyruguTemizle}>Seçimi temizle</Dugme>
            <a className="muhasebe-kisa-yol" href="#/etiketler">Kuyruğu düzenle</a>
            <Dugme
              tur="birincil"
              simge="barkod"
              disabled={!kuyruk.toplam || etiketHatalari.length > 0 || !!urunler.hata || !urunler.veri || kuyrukKilitli}
              onClick={() => void etiketYazdir()}
            >
              {baskiHazirlaniyor ? 'Kontrol ediliyor…' : yazdir ? 'Hazırlanıyor…' : `${kuyruk.toplam} etiketi yazdır`}
            </Dugme>
          </div>
        </div>
      )}
      {gorunum === 'etiket' && secili.size > 0 && (
        <div className="barkod-alt-popup etiket-mobil-popup" role="region" aria-label="Hızlı etiket yazdırma çubuğu">
          <div className="barkod-popup-bilgi">
            <span className="barkod-popup-rozet">{kuyruk.toplam}</span>
            <div>
              <strong>{secili.size} ürün · {kuyruk.toplam} etiket</strong>
              <small>{kodTuru === 'qr' ? 'QR kod' : 'Code 128'} baskıya hazır</small>
            </div>
          </div>
          <div className="barkod-popup-dugmeler">
            <Dugme tur="metin" disabled={kuyrukKilitli} onClick={kuyruguTemizle}>Temizle</Dugme>
            <Dugme
              tur="birincil"
              simge="barkod"
              disabled={!kuyruk.toplam || etiketHatalari.length > 0 || !!urunler.hata || !urunler.veri || kuyrukKilitli}
              onClick={() => void etiketYazdir()}
            >
              {baskiHazirlaniyor ? 'Kontrol ediliyor…' : yazdir ? 'Hazırlanıyor…' : `${kuyruk.toplam} etiketi yazdır`}
            </Dugme>
          </div>
        </div>
      )}
      </div>}

      {yazdir && createPortal(<Etiketler {...yazdir} />, document.body)}
    </div>
  );
}
