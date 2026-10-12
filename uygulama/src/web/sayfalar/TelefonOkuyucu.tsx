import { useEffect, useRef, useState } from 'react';
import type { IScannerControls } from '@zxing/browser';
import { telefonBarkodu, type TelefonDurumu } from '../../shared/telefonOkuyucu';
import { okutmaKimligi, telefonApi, TelefonApiHatasi } from '../telefonApi';
import { mobilUygulama, mobilTara, mobilQrBagla, mobilAyril } from '../mobilOkuyucu';

function ilkKod() {
  const kod = new URLSearchParams(location.hash.split('?')[1] ?? '').get('kod') ?? '';
  return /^[0-9]{8}$/.test(kod) ? kod : '';
}
export function TelefonOkuyucu() {
  const [eslestirmeKodu, setEslestirmeKodu] = useState(ilkKod);
  const [token, setToken] = useState(''); const [durum, setDurum] = useState<TelefonDurumu | null>(null);
  const [kod, setKod] = useState(''); const [hata, setHata] = useState(''); const [mesaj, setMesaj] = useState('');
  const [mesgul, setMesgul] = useState(false); const [kamera, setKamera] = useState(false);
  const [bekleyen, setBekleyen] = useState<{ id: string; barkod: string } | null>(null);
  const video = useRef<HTMLVideoElement>(null); const kontroller = useRef<IScannerControls | null>(null);
  const kameraSurumu = useRef(0); const kilit = useRef(false); const etkin = useRef(true);
  const native = mobilUygulama();
  const guvenli = native || window.isSecureContext;
  function kamerayiKapat() {
    kameraSurumu.current++; kontroller.current?.stop(); kontroller.current = null;
    const stream = video.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach(t => t.stop()); if (video.current) video.current.srcObject = null;
    setKamera(false);
  }
  useEffect(() => {
    etkin.current = true;
    history.replaceState(null, '', location.pathname + location.search + '#/telefon');
    const gizlendi = () => { if (document.visibilityState === 'hidden') kamerayiKapat(); };
    document.addEventListener('visibilitychange', gizlendi);
    return () => { etkin.current = false; kameraSurumu.current++; kontroller.current?.stop(); (video.current?.srcObject as MediaStream | null)?.getTracks().forEach(t => t.stop()); document.removeEventListener('visibilitychange', gizlendi); };
  }, []);
  useEffect(() => {
    if (!token) return;
    let acik = true; let zamanlayici: ReturnType<typeof setTimeout>;
    const yokla = async () => {
      try {
        const d = await telefonApi<TelefonDurumu>('/durum', undefined, token);
        if (!acik) return;
        setDurum(d); setHata('');
        if (!d.hazir) kamerayiKapat();
        if (bekleyen && d.sonuc?.id === bekleyen.id) {
          setMesaj(d.sonuc.mesaj); setBekleyen(null); setKod(''); if (!d.sonuc.tamam) setHata(d.sonuc.mesaj);
        }
      } catch (e) {
        if (!acik) return;
        kamerayiKapat(); setDurum(d => d ? { ...d, hazir: false } : d);
        setHata(e instanceof TelefonApiHatasi ? e.message : 'Bilgisayarla bağlantı kesildi. Okutma durduruldu.');
        if (e instanceof TelefonApiHatasi && e.status && e.status < 500) { setToken(''); setDurum(null); setBekleyen(null); return; }
      }
      if (acik) zamanlayici = setTimeout(() => void yokla(), 750);
    };
    void yokla(); return () => { acik = false; clearTimeout(zamanlayici); };
  }, [token, bekleyen]);
  async function baglan(e: React.FormEvent) {
    e.preventDefault(); if (kilit.current || !guvenli) return;
    kilit.current = true; setMesgul(true); setHata('');
    try {
      const r = await telefonApi<TelefonDurumu & { token: string }>('/baglan', { kod: eslestirmeKodu.trim() });
      if (etkin.current) { setToken(r.token); setDurum(r); setEslestirmeKodu(''); setMesaj('Bilgisayardan telefonu onaylayın.'); }
    } catch (e) { if (etkin.current) setHata((e as Error).message); }
    finally { kilit.current = false; if (etkin.current) setMesgul(false); }
  }
  async function qrEsle() {
    if (kilit.current || bekleyen) return;
    kilit.current=true;setMesgul(true);setHata('');setToken('');setDurum(null);
    try {
      const metin=await mobilTara('qr');
      if(!etkin.current)return;
      const yeni=await mobilQrBagla(metin);
      const r=await telefonApi<TelefonDurumu & {token:string}>('/baglan',{kod:yeni.kod});
      if(etkin.current){setToken(r.token);setDurum(r);setMesaj('Bilgisayardan telefonu onaylayın.');}
    }catch(e){if(etkin.current)setHata((e as Error).message);}
    finally{kilit.current=false;if(etkin.current)setMesgul(false);}
  }
  async function ayril() {
    kamerayiKapat();setToken('');setDurum(null);setBekleyen(null);setKod('');setMesaj('');
    try{await mobilAyril();}catch{setHata('Bağlantı kapandı. Yeniden eşleştirebilirsiniz.');}
  }
  async function kameraBaslat() {
    if (kilit.current || !durum?.hazir || bekleyen || !video.current) return;
    if (!native && !navigator.mediaDevices?.getUserMedia) { setHata('Kamera için güvenilen HTTPS ve Safari kamera izni gerekli. Barkodu elle de yazabilirsiniz.'); return; }
    kamerayiKapat(); const surum = ++kameraSurumu.current;
    setKamera(true); setHata(''); setKod(''); setMesaj('Barkodun tamamını yatay olarak görüntüye alın.');
    try {
      if(native){
        const kod=await mobilTara('barkod');
        if(!etkin.current||surum!==kameraSurumu.current)return;
        kamerayiKapat();if(!telefonBarkodu(kod)){setHata('Bu etiketin barkodu geçersiz.');return;}
        setKod(kod);setMesaj('Barkod okundu. Bilgisayara gönderebilirsiniz.');return;
      }
      const { kamerayiAc } = await import('../telefonKamera');
      if (!etkin.current || surum !== kameraSurumu.current || !video.current) return;
      const c = await kamerayiAc(video.current, kod => {
        if (!etkin.current || surum !== kameraSurumu.current) return;
        kamerayiKapat(); if (!telefonBarkodu(kod)) { setHata('Bu etiketin barkodu geçersiz.'); return; }
        setKod(kod); setMesaj('Barkod okundu. Bilgisayara gönderebilirsiniz.');
      });
      if (!etkin.current || surum !== kameraSurumu.current) c.stop(); else kontroller.current = c;
    } catch (e) {
      if (etkin.current && surum === kameraSurumu.current) { kamerayiKapat(); setHata(native ? 'Tarama tamamlanmadı. Kamera iznini kontrol edip yeniden deneyin; elle giriş de kullanılabilir.' : (e as Error).name === 'NotAllowedError' ? 'Kamera izni verilmedi. Safari’nin site ayarlarından izin verin.' : 'Kamera açılamadı. Kamera iznini ve HTTPS bağlantısını kontrol edin; elle giriş kullanılabilir.'); }
    }
  }
  async function gonder(e: React.FormEvent) {
    e.preventDefault(); if (kilit.current || bekleyen || !durum?.hazir || !telefonBarkodu(kod.trim())) return;
    kamerayiKapat(); kilit.current = true; setMesgul(true); setHata('');
    const olay = { id: okutmaKimligi(), barkod: kod.trim() };
    setBekleyen(olay); setMesaj('Bilgisayarın sonucu bekleniyor…');
    try { await telefonApi('/oku', olay, token); }
    catch (e) {
      if (etkin.current) {
        if (e instanceof TelefonApiHatasi && e.status && e.status < 500) { setBekleyen(null); setHata(e.message); }
        else setHata('Gönderim sonucu belirsiz. Sonucu kontrol edin; yeni okutma yapmayın.');
      }
    } finally { kilit.current = false; if (etkin.current) setMesgul(false); }
  }
  async function sonucuKontrolEt() {
    if (!bekleyen || kilit.current) return;
    kilit.current = true; setMesgul(true);
    try { await telefonApi('/oku', bekleyen, token); }
    catch (e) { setHata((e as Error).message); }
    finally { kilit.current = false; setMesgul(false); }
  }
  return <main className="telefon-okuyucu">
    <header><h1>Telefon okuyucu</h1><p>{durum ? durum.hedef.tur === 'tezgah' ? 'Bilgisayardaki Tezgâh' : 'Bilgisayardaki stok sayımı' : 'Bilgisayarınıza bağlayın'}</p></header>
    {!guvenli && <p className="uyari" role="alert">Bu sayfa güvenilen HTTPS bağlantısıyla açılmalı. Bilgisayardaki telefon kurulumunu tamamlayın.</p>}
    {!token ? native ? <><p>Bilgisayarda Tezgâh veya Stok sayımını açıp “Telefonu okuyucu olarak bağla” düğmesine basın.</p><button type="button" className="birincil" disabled={mesgul} onClick={()=>void qrEsle()}>Bilgisayarı eşleştir</button></> : <form onSubmit={baglan}><label>Eşleştirme kodu<input aria-label="Eşleştirme kodu" inputMode="numeric" autoComplete="off" maxLength={8} value={eslestirmeKodu} onChange={e => setEslestirmeKodu(e.target.value.replace(/\D/g, ''))} /></label><button className="birincil" disabled={!guvenli || mesgul || eslestirmeKodu.length !== 8}>Bilgisayara bağlan</button></form> : <>
      {durum?.durum === 'onay' ? <p role="status">Doğrulama numarası: <strong className="telefon-numara">{durum.esleme}</strong>Bilgisayarda aynı numarayı görüp onaylayın.</p> : <p role="status">{durum?.hazir ? 'Bağlı · Okutmaya hazır' : 'Bilgisayar hazır değil · Okutma duraklatıldı'}</p>}
      <video ref={video} muted playsInline aria-label="Barkod kamera görüntüsü" className={kamera ? 'telefon-video' : 'telefon-video kapali'} />
      <div className="dugmeler"><button type="button" className="birincil" disabled={!guvenli || !durum?.hazir || mesgul || !!bekleyen || kamera} onClick={() => void kameraBaslat()}>Kamerayla barkod oku</button>{kamera && <button type="button" onClick={kamerayiKapat}>Kamerayı kapat</button>}</div>
      <form onSubmit={gonder}><label>Barkod<input aria-label="Telefon barkodu" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={32} value={kod} disabled={!!bekleyen || mesgul} onChange={e => setKod(e.target.value)} /></label><button className="birincil" disabled={!durum?.hazir || mesgul || !!bekleyen || !telefonBarkodu(kod.trim())}>Bilgisayara gönder</button></form>
      {bekleyen && <button type="button" disabled={mesgul} onClick={() => void sonucuKontrolEt()}>Aynı okutmanın sonucunu kontrol et</button>}
      {native && <button type="button" disabled={mesgul||!!bekleyen} onClick={()=>void ayril()}>Bağlantıyı kapat</button>}
    </>}
    {mesaj && <p role="status">{mesaj}</p>}{hata && <p className="uyari" role="alert">{hata}</p>}
    <footer>Yalnız yerel ağ. Kamera görüntüsü ve ayrı tarama geçmişi kaydedilmez.{!native&&<p>Safari → Paylaş → Ana Ekrana Ekle ile kısayol oluşturabilirsiniz.</p>}</footer>
  </main>;
}
