// Ayarlar bölümleri: Genel (dükkân, milyem, ürün grupları, ziynet, kur kaynağı + makas) · Kullanıcılar · Yedek · Cihazlar · Gelişmiş (yalnız yönetici).
// Genel ve Cihazlar aynı ayar taslağını düzenler; "Ayarları kaydet" ikisini birlikte kaydeder. Bölüm değişince taslak korunur.
import { useEffect, useState } from 'react';
import { BIRIMLER, FIYAT_YONTEMLERI, KUR_KODLARI, ZIYNET_BIRIMLERI, type Ayarlar as AyarlarT, type FiyatYontemi } from '../../shared/tipler';
import { api } from '../api';
import { SARRAFIYE_URL } from '../../shared/sarrafiye';
import { Baslik, useBildirim, useDurum } from '../ortak';
import { Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Radyolar, Secim, Sekmeler, TabloKabi, Yuzey } from '../kit';
import { useKimlik } from '../KimlikKapisi';
import { YedekPaneli } from '../YedekPaneli';
import { KullaniciPaneli } from '../KullaniciPaneli';
import { BulutPaneli } from '../BulutPaneli';
import { UygulamaVeLisansPaneli } from '../UygulamaVeLisansPaneli';
import { CihazlarPaneli } from '../CihazlarPaneli';

type Bolum = 'genel' | 'kullanicilar' | 'yedek' | 'cihazlar' | 'gelismis';
const BOLUMLER: { deger: Bolum; ad: string }[] = [
  { deger: 'genel', ad: 'Genel' }, { deger: 'kullanicilar', ad: 'Kullanıcılar' }, { deger: 'yedek', ad: 'Yedek' },
  { deger: 'cihazlar', ad: 'Cihazlar' }, { deger: 'gelismis', ad: 'Gelişmiş' },
];
type Guncelle = (fn: (x: AyarlarT) => void) => void;
const MILYEM_ALANLARI = [['milyem', 'Milyem'], ['satisMilyem', 'Satış milyemi'], ['hurdaMilyem', 'Hurda alış milyemi']] as const;
const YONTEMLER = (Object.keys(FIYAT_YONTEMLERI) as FiyatYontemi[]).map(y => ({ deger: y, ad: FIYAT_YONTEMLERI[y] }));
/** Yalnız rakam kabul eder (milyem, dakika). Boş alan 0 olur; sunucu doğrulaması geçersiz değeri reddeder. */
const tamSayi = (v: string) => (/^\d{0,5}$/.test(v) ? Number(v) : null);

export function Ayarlar() {
  const { durum, yenile } = useDurum();
  const bildir = useBildirim();
  const kullanici = useKimlik(), yonetici = !kullanici || kullanici.rol === 'yonetici';
  const [a, setA] = useState<AyarlarT | null>(null);
  const [bolum, setBolum] = useState<Bolum>('genel');
  const [kaydediliyor, setKaydediliyor] = useState(false);

  useEffect(() => {
    if (durum && !a) setA(structuredClone(durum.ayarlar));
  }, [durum, a]);
  if (!a) return null;

  const guncelle: Guncelle = (fn) =>
    setA((eski) => {
      const y = structuredClone(eski!);
      fn(y);
      return y;
    });

  async function kaydet() {
    setKaydediliyor(true);
    try {
      const yeni = await api<AyarlarT>('/ayarlar', { method: 'PUT', govde: a });
      setA(yeni);
      await yenile();
      bildir('Ayarlar kaydedildi.');
    } catch (e) {
      bildir((e as Error).message, 'hata');
    } finally {
      setKaydediliyor(false);
    }
  }

  const bolumler = BOLUMLER.filter(b => b.deger !== 'gelismis' || yonetici);
  const etkin = bolumler.some(b => b.deger === bolum) ? bolum : 'genel';
  const formBolumu = etkin === 'genel' || etkin === 'cihazlar';
  const degisiklikVar = !!durum && JSON.stringify(a) !== JSON.stringify(durum.ayarlar);

  return (
    <>
      <Baslik baslik="Ayarlar" />
      <Sekmeler<Bolum> etiket="Ayar bölümleri" panelId="ayar-bolumu" secenekler={bolumler} deger={etkin} onChange={setBolum} />
      <div id="ayar-bolumu" role="tabpanel" aria-labelledby={`ayar-bolumu-sekme-${etkin}`} className="ayar-bolumu">
        {etkin === 'genel' && <GenelAyarlar a={a} guncelle={guncelle} />}
        {etkin === 'kullanicilar' && <KullaniciPaneli />}
        {etkin === 'yedek' && <YedekPaneli />}
        {etkin === 'cihazlar' && <CihazlarPaneli etiket={a.etiket} guncelle={fn => guncelle(x => fn(x.etiket))} />}
        {etkin === 'gelismis' && <GelismisAyarlar />}
        {formBolumu && (
          <div className={`ayar-alt-popup${degisiklikVar || kaydediliyor ? ' degisti' : ''}`} role="region" aria-label="Ayarları kaydetme çubuğu">
            <div className="ayar-popup-bilgi">
              <span className={`nokta ${degisiklikVar ? 'altin' : 'yesil'}`} />
              <div>
                <strong>{degisiklikVar ? 'Kaydedilmemiş değişiklikler var' : 'Tüm ayarlar güncel'}</strong>
                <small>{degisiklikVar ? 'Değişiklikleri uygulamak için kaydedin' : 'Dükkân, milyem ve etiket ayarları'}</small>
              </div>
            </div>
            <DugmeGrubu hiza="son">
              {degisiklikVar && durum && (
                <Dugme disabled={kaydediliyor} onClick={() => setA(structuredClone(durum.ayarlar))}>
                  Vazgeç
                </Dugme>
              )}
              <Dugme tur="birincil" yukleniyor={kaydediliyor} onClick={kaydet}>Ayarları kaydet</Dugme>
            </DugmeGrubu>
          </div>
        )}
      </div>
    </>
  );
}

function GenelAyarlar({ a, guncelle }: { a: AyarlarT; guncelle: Guncelle }) {
  const k = a.kurKaynagi;
  const ayriDoviz = k.doviz === 'tcmb' || k.doviz === 'truncgil';
  const [koyuTema, setKoyuTema] = useState(() => {
    try { return document.documentElement.dataset.tema === 'koyu' || localStorage.getItem('kuyumcu_tema') === 'koyu'; } catch { return false; }
  });
  function temaDegistir(yeniKoyu: boolean) {
    setKoyuTema(yeniKoyu);
    if (yeniKoyu) document.documentElement.dataset.tema = 'koyu';
    else delete document.documentElement.dataset.tema;
    try {
      if (yeniKoyu) localStorage.setItem('kuyumcu_tema', 'koyu');
      else localStorage.removeItem('kuyumcu_tema');
    } catch { /* test / gizli sekme */ }
    window.dispatchEvent(new Event('kuyumcu-tema-degisti'));
  }
  return (
    <>
      <Yuzey baslik="Dükkân">
        <FormIzgarasi sutun={2}>
          <Alan etiket="Dükkân adı">
            <Girdi value={a.dukkanAdi} onChange={(e) => guncelle((x) => (x.dukkanAdi = e.target.value))} />
          </Alan>
          <Alan etiket="Görünüm teması">
            <Secim
              aria-label="Görünüm teması"
              value={koyuTema ? 'koyu' : 'acik'}
              onChange={e => temaDegistir(e.target.value === 'koyu')}
              secenekler={[
                { deger: 'acik', ad: 'Açık tema (Qonto)' },
                { deger: 'koyu', ad: 'Koyu tema (Linear)' },
              ]}
            />
          </Alan>
        </FormIzgarasi>
      </Yuzey>

      <Yuzey baslik="Ayar ve milyem tablosu">
        <p className="aciklama">
          <strong>Milyem:</strong> saf altın oranı. <strong>Satış milyemi:</strong> işçilik dahil satış (ör. 22 ayar bilezik 950’den). <strong>Hurda milyemi:</strong> müşteriden eski altın alırken.
        </p>
        <div className="ayar-satirlari">
          {a.ayarlar.map((s, i) => (
            <div className="ayar-satiri" key={i}>
              <Alan etiket="Ayar">
                <Girdi value={s.ayar} onChange={(e) => guncelle((x) => (x.ayarlar[i].ayar = e.target.value))} />
              </Alan>
              {MILYEM_ALANLARI.map(([alan, ad]) => (
                <Alan key={alan} etiket={ad}>
                  <Girdi sayisal="tam" value={String(s[alan])} onChange={(e) => { const v = tamSayi(e.target.value); if (v !== null) guncelle((x) => (x.ayarlar[i][alan] = v)); }} />
                </Alan>
              ))}
              <Dugme tur="simge" simge="sil" etiket={`${s.ayar || 'Boş'} ayar satırını sil`} onClick={() => guncelle((x) => x.ayarlar.splice(i, 1))} />
            </div>
          ))}
        </div>
        <Dugme simge="arti" onClick={() => guncelle((x) => x.ayarlar.push({ ayar: '', milyem: 0, satisMilyem: 0, hurdaMilyem: 0 }))}>Ayar ekle</Dugme>
      </Yuzey>

      <Yuzey baslik="Ürün grupları ve varsayılan fiyat yöntemi">
        <div className="ayar-satirlari">
          {a.gruplar.map((g, i) => (
            <div className="ayar-satiri grup-satiri" key={g.id}>
              <Alan etiket="Grup">
                <Girdi value={g.ad} onChange={(e) => guncelle((x) => (x.gruplar[i].ad = e.target.value))} />
              </Alan>
              <Alan etiket="Fiyat yöntemi">
                <Secim secenekler={YONTEMLER} value={g.yontem} onChange={(e) => guncelle((x) => (x.gruplar[i].yontem = e.target.value as FiyatYontemi))} />
              </Alan>
              <Alan etiket="Değer">
                <Girdi
                  sayisal="ondalik"
                  value={g.deger}
                  placeholder={g.yontem === 'milyem' ? 'Boş: ayar tablosu' : g.yontem === 'gramTl' ? 'TL / gram' : 'Ürün başına girilir'}
                  disabled={g.yontem === 'sabit'}
                  onChange={(e) => guncelle((x) => (x.gruplar[i].deger = e.target.value))}
                />
              </Alan>
              <Dugme tur="simge" simge="sil" etiket={`${g.ad || 'Adsız'} grubunu sil`} onClick={() => guncelle((x) => x.gruplar.splice(i, 1))} />
            </div>
          ))}
        </div>
        <Dugme simge="arti" onClick={() => guncelle((x) => x.gruplar.push({ id: 'g' + Date.now().toString(36), ad: 'Yeni grup', yontem: 'milyem', deger: '' }))}>Grup ekle</Dugme>
      </Yuzey>

      <Yuzey baslik="Ziynet has karşılıkları">
        <p className="aciklama">Bir adet ziynetin içerdiği saf altın (gram). Has raporu ve pozisyon hesabında kullanılır.</p>
        <FormIzgarasi sutun={4}>
          {ZIYNET_BIRIMLERI.map((b) => (
            <Alan key={b} etiket={BIRIMLER[b].ad}>
              <Girdi sayisal="ondalik" ek="g" value={a.ziynetHas[b]} onChange={(e) => guncelle((x) => (x.ziynetHas[b] = e.target.value))} />
            </Alan>
          ))}
        </FormIzgarasi>
      </Yuzey>

      <Yuzey baslik="Kur kaynağı">
        {/* Yalnız iki seçenek. Eski kaynak kayıtları (CSV, Bingöl Derneği, TCMB, Trunçgil) okunur ama buradan seçilemez. */}
        <Radyolar
          etiket="Kur kaynağı"
          ad="kur-kaynagi"
          deger={ayriDoviz ? '' : k.tur === 'sarrafiye' ? 'sarrafiye' : k.tur === 'elle' ? 'elle' : ''}
          secenekler={[
            { deger: 'sarrafiye', ad: 'Bingöl Sarrafiye (canlı)' },
            { deger: 'elle', ad: 'Elle' },
          ]}
          onChange={secim => guncelle(x => {
            x.kurKaynagi = secim === 'sarrafiye'
              ? { ...x.kurKaynagi, tur: 'sarrafiye', doviz: 'elle', url: SARRAFIYE_URL, yenilemeDakika: 5 }
              : { ...x.kurKaynagi, tur: 'elle', doviz: 'elle' };
          })}
        />
        {(k.tur === 'csv' || k.tur === 'bingolder') && <p className="aciklama">Kayıtlı eski kaynak ayarı artık seçilemiyor; iki seçenekten birini seçip kaydedin.</p>}
        {ayriDoviz && <p className="aciklama">Döviz şu an ayrı {k.doviz === 'tcmb' ? 'TCMB' : 'Trunçgil'} kaynağından okunuyor (artık sunulmayan eski ayar). Bir seçenek seçip kaydederseniz döviz de o kaynağa geçer.</p>}
        <p className="aciklama"><a href={SARRAFIYE_URL} target="_blank" rel="noreferrer">Bingöl Sarrafiye</a> canlı altın, döviz, ons ve bilezik fiyatlarını verir; piyasa kapalıyken son kapanış fiyatı kullanılır. Her iki modda da <a href="#/kurlar">Kurlar</a> ekranından elle düzeltme yapılabilir.</p>
        <FormIzgarasi sutun={2}>
          <Alan etiket="Kur geçerlilik süresi" ipucu="Bundan eski kurla satış yapılmaz">
            <Girdi sayisal="tam" ek="dk" value={String(a.kurMaxDakika)} onChange={(e) => { const v = tamSayi(e.target.value); if (v !== null) guncelle((x) => (x.kurMaxDakika = v)); }} />
          </Alan>
        </FormIzgarasi>

        <Kume baslik="Dükkân makası">
          <p className="aciklama">İşlem fiyatına eklenecek fark (TL). Boş = fark yok. Üst şerit ve piyasa ekranı sitenin fiyatlarını gösterir; bu fark yalnız mağaza işlemlerine uygulanır.</p>
          <TabloKabi>
            <table className="tablo makas-tablosu">
              <thead>
                <tr>
                  <th>Kalem</th>
                  <th>Alış farkı (₺)</th>
                  <th>Satış farkı (₺)</th>
                </tr>
              </thead>
              <tbody>
                {KUR_KODLARI.filter(kod => !ayriDoviz || (kod !== 'USD' && kod !== 'EUR')).map((kod) => (
                  <tr key={kod}>
                    <td>{BIRIMLER[kod].ad}</td>
                    {(['alis', 'satis'] as const).map((yon) => (
                      <td key={yon}>
                        <Girdi
                          sayisal="ondalik"
                          aria-label={`${BIRIMLER[kod].ad} ${yon === 'alis' ? 'alış' : 'satış'} farkı`}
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
          </TabloKabi>
        </Kume>
      </Yuzey>
    </>
  );
}

/** Tek mağazada gerekmeyen uygulama kapısı/lisans ve bulut ayarları. Varsayılan kapalı; açılmadan paneller yüklenmez. */
function GelismisAyarlar() {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <Yuzey baslik="Gelişmiş" sag={<Dugme aria-expanded={acik} onClick={() => setAcik(v => !v)}>{acik ? 'Gizle' : 'Göster'}</Dugme>}>
        <p className="aciklama">Tek mağaza için gerekmez. Uygulama kapısı, abonelik lisansı ve bulut veritabanı ayarları burada durur.</p>
      </Yuzey>
      {acik && <div className="ayar-gelismis-paneller"><UygulamaVeLisansPaneli /><BulutPaneli /></div>}
    </>
  );
}
