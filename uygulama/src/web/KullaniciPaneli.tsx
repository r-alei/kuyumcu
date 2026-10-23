import { useState, type FormEvent } from 'react';
import { ROLLER, type Kullanici, type Rol } from '../shared/kimlik';
import { api } from './api';
import { useBildirim, useVeri, zamanYaz } from './ortak';
import { Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Secim, TabloKabi, Uyari, Yuzey } from './kit';
import { NesneGorseli } from './SayfaGorseli';

const BOS_FORM = { id: '', ad: '', giris: '', parola: '', rol: 'kasiyer' as Rol, aktif: true };
const ROL_SECENEKLERI = Object.entries(ROLLER).map(([deger, ad]) => ({ deger, ad }));
const DURUM_SECENEKLERI = [{ deger: 'true', ad: 'Etkin' }, { deger: 'false', ad: 'Kapalı' }];

export function KullaniciPaneli() {
  const liste = useVeri(() => api<Kullanici[]>('/kullanicilar'), []); const bildir = useBildirim();
  const [f, setF] = useState(BOS_FORM); const [mesgul, setMesgul] = useState(false);
  const [surum, setSurum] = useState(0);
  const gunluk = useVeri(() => api<{ id: number; kullaniciAd: string; islem: string; zaman: string; ayrinti: unknown }[]>('/denetim'), [surum]);
  async function kaydet(e: FormEvent) {
    e.preventDefault(); setMesgul(true);
    try {
      await api(f.id ? `/kullanicilar/${f.id}` : '/kullanicilar', { method: f.id ? 'PUT' : 'POST', govde: f.id ? { ad: f.ad, rol: f.rol, aktif: f.aktif, ...(f.parola ? { parola: f.parola } : {}) } : { ad: f.ad, giris: f.giris, parola: f.parola, rol: f.rol } });
      setF(BOS_FORM); liste.yenile(); setSurum(s => s + 1); bildir('Kullanıcı kaydedildi.');
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  return <Yuzey baslik={<span className="gorselli-alt-baslik"><NesneGorseli ad="durum-kullanici" />Kullanıcılar ve işlem geçmişi</span>}>
    <p className="aciklama">Yönetici tüm işlemleri yönetir. Muhasebe mali işlemler, iade ve iptalleri yapabilir. Kasiyer satış yapar ve müşteri kartı oluşturur; ayar, iptal, maliyet ve yedek erişimi yoktur. Hesap değişince açık oturumları sona erer.</p>
    {liste.hata && <Uyari>{liste.hata}</Uyari>}
    <TabloKabi><table className="tablo"><thead><tr><th>Kullanıcı</th><th>Rol</th><th>Durum</th><th /></tr></thead><tbody>{(liste.veri ?? []).map(k => <tr key={k.id}><td>{k.ad}<small>{k.giris}</small></td><td>{ROLLER[k.rol]}</td><td>{k.aktif ? 'Etkin' : 'Kapalı'}</td><td><Dugme onClick={() => setF({ ...k, parola: '' })}>Düzenle</Dugme></td></tr>)}</tbody></table></TabloKabi>
    <form className="ayar-alt-form" onSubmit={kaydet}>
      <Kume baslik={f.id ? 'Kullanıcıyı düzenle' : 'Yeni kullanıcı'} pasif={mesgul}>
        <FormIzgarasi sutun={2}>
          <Alan etiket="Ad"><Girdi required maxLength={100} value={f.ad} onChange={e => setF({ ...f, ad: e.target.value })} /></Alan>
          <Alan etiket="Kullanıcı adı"><Girdi required disabled={!!f.id} minLength={3} maxLength={40} pattern="[a-zA-Z0-9._-]+" value={f.giris} onChange={e => setF({ ...f, giris: e.target.value })} /></Alan>
          <Alan etiket={f.id ? 'Yeni şifre · boşsa korunur' : 'Şifre · en az 12 karakter'}><Girdi type="password" autoComplete="new-password" required={!f.id} minLength={12} maxLength={128} value={f.parola} onChange={e => setF({ ...f, parola: e.target.value })} /></Alan>
          <Alan etiket="Rol"><Secim secenekler={ROL_SECENEKLERI} value={f.rol} onChange={e => setF({ ...f, rol: e.target.value as Rol })} /></Alan>
          {f.id && <Alan etiket="Hesap durumu"><Secim secenekler={DURUM_SECENEKLERI} value={String(f.aktif)} onChange={e => setF({ ...f, aktif: e.target.value === 'true' })} /></Alan>}
        </FormIzgarasi>
        <DugmeGrubu hiza="son">{f.id && <Dugme onClick={() => setF(BOS_FORM)}>Vazgeç</Dugme>}<Dugme type="submit" tur="birincil">Kullanıcıyı kaydet</Dugme></DugmeGrubu>
      </Kume>
    </form>
    <details><summary>Son 500 denetim kaydı</summary>
      <DugmeGrubu><Dugme simge="yenile" onClick={() => setSurum(s => s + 1)}>Yenile</Dugme></DugmeGrubu>
      {gunluk.hata && <Uyari>{gunluk.hata}</Uyari>}
      <TabloKabi><table className="tablo"><thead><tr><th>Zaman</th><th>Kullanıcı</th><th>İşlem</th></tr></thead><tbody>{(gunluk.veri ?? []).map(g => <tr key={g.id}><td>{zamanYaz(g.zaman)}</td><td>{g.kullaniciAd}</td><td>{g.islem}<details><summary>Ayrıntı</summary><pre className="ayar-kod">{JSON.stringify(g.ayrinti, null, 2)}</pre></details></td></tr>)}</tbody></table></TabloKabi>
    </details>
  </Yuzey>;
}
