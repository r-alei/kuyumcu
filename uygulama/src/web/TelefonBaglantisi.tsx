import { useEffect, useRef, useState } from 'react';
import type { TelefonDurumu, TelefonHedefi, TelefonSonucu } from '../shared/telefonOkuyucu';
import { TelefonApiHatasi, telefonApi } from './telefonApi';
import { mobilEslesmeMetni } from '../shared/mobilEslesme';

export function TelefonBaglantisi({ hedef, hazir, okut }: { hedef: TelefonHedefi; hazir: boolean; okut: (kod: string, halaHazir: () => boolean) => Promise<TelefonSonucu> }) {
  const [oturum, setOturum] = useState<{ id: string; kod: string; adres: string; parmakIzi: string | null } | null>(null);
  const [durum, setDurum] = useState<TelefonDurumu | null>(null);
  const [qr, setQr] = useState(''); const [hata, setHata] = useState('');
  const [mesgul, setMesgul] = useState(false); const [son, setSon] = useState('');
  const guncel = useRef({ hazir, okut }); guncel.current = { hazir, okut };
  const etkin = useRef(true); const baglantiRef = useRef<string | null>(null);
  const islenen = useRef<{ id: string; sonuc: TelefonSonucu } | null>(null);
  useEffect(() => {
    etkin.current = true;
    return () => { etkin.current = false; const id = baglantiRef.current; baglantiRef.current = null; if (id) void telefonApi(`/oturum/${id}/kapat`, {}).catch(() => {}); };
  }, []);
  async function ac() {
    if (mesgul) return;
    setMesgul(true); setHata('');
    try {
      const { adres, parmakIzi } = await telefonApi<{ adres: string | null; parmakIzi: string | null }>('/baglanti');
      if (!adres || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(adres).hostname)) throw new Error('Telefon için bu bilgisayarın güvenli yerel ağ bağlantısı hazırlanmalı. Kurulum rehberini kullanın.');
      const o = await telefonApi<{ id: string; kod: string }>('/oturum', { hedef });
      if (!etkin.current) { void telefonApi(`/oturum/${o.id}/kapat`, {}).catch(() => {}); return; }
      baglantiRef.current = o.id; islenen.current = null; setOturum({ ...o, adres, parmakIzi: parmakIzi ?? null }); setSon('');
    } catch (e) { if (etkin.current) setHata((e as Error).message); }
    finally { if (etkin.current) setMesgul(false); }
  }
  useEffect(() => {
    if (!oturum) { setQr(''); return; }
    let acik = true;
    const metin=oturum.parmakIzi ? mobilEslesmeMetni({adres:oturum.adres,kod:oturum.kod,parmakIzi:oturum.parmakIzi}) : `${oturum.adres}/#/telefon?kod=${oturum.kod}`;
    import('qrcode').then(m => m.toDataURL(metin, { width: 240, margin: 2, errorCorrectionLevel: 'M' })).then(v => { if (acik) setQr(v); }, () => { if (acik) setHata('QR oluşturulamadı. Bağlantıyı kapatıp yeniden açın.'); });
    return () => { acik = false; };
  }, [oturum]);
  useEffect(() => {
    if (!oturum) return;
    let acik = true; let zamanlayici: ReturnType<typeof setTimeout>;
    const id = oturum.id;
    const yokla = async () => {
      try {
        const uygun = guncel.current.hazir && document.visibilityState !== 'hidden';
        const d = await telefonApi<TelefonDurumu>(`/oturum/${id}/yokla`, { hazir: uygun });
        if (!acik) return;
        setDurum(d); setHata('');
        if (d.olay) {
          if (islenen.current?.id !== d.olay.id) {
            let sonuc: TelefonSonucu;
            if (!guncel.current.hazir || document.visibilityState === 'hidden') sonuc = { tamam: false, mesaj: 'Hedef ekran şu anda okutmaya hazır değil.' };
            else {
              try { sonuc = await guncel.current.okut(d.olay.barkod, () => acik && baglantiRef.current === id && guncel.current.hazir && document.visibilityState !== 'hidden'); }
              catch { sonuc = { tamam: false, mesaj: 'Okutma sonucu doğrulanamadı. Bilgisayardaki listeyi kontrol edin.' }; }
            }
            islenen.current = { id: d.olay.id, sonuc };
          }
          if (!acik) return;
          const sonuc = islenen.current!.sonuc;
          await telefonApi(`/oturum/${id}/sonuc`, { olayId: d.olay.id, ...sonuc, mesaj: sonuc.mesaj.slice(0, 200) });
          if (acik) setSon(sonuc.mesaj);
        }
      } catch (e) {
        if (!acik) return;
        setHata(e instanceof TelefonApiHatasi ? e.message : 'Bağlantı kesildi. Yeni okutma durduruldu; yeniden bağlanılıyor.');
        if (e instanceof TelefonApiHatasi && e.status && e.status < 500) { baglantiRef.current = null; setOturum(null); setDurum(null); return; }
      }
      if (acik) zamanlayici = setTimeout(() => void yokla(), 750);
    };
    void yokla();
    return () => { acik = false; clearTimeout(zamanlayici); };
  }, [oturum]);
  async function kapat() {
    const id = baglantiRef.current;
    baglantiRef.current = null; setOturum(null); setDurum(null); setQr('');
    if (id) { try { await telefonApi(`/oturum/${id}/kapat`, {}); } catch { setHata('Telefon en geç 30 saniye içinde ayrılır.'); } }
  }
  async function onayla() {
    if (!oturum || !durum || mesgul) return;
    setMesgul(true);
    try { setDurum(await telefonApi(`/oturum/${oturum.id}/onay`, { esleme: durum.esleme })); }
    catch (e) { setHata((e as Error).message); }
    finally { setMesgul(false); }
  }
  return <div className="telefon-baglanti">
    {!oturum ? <button type="button" className="ikincil" disabled={mesgul || !hazir} onClick={() => void ac()}>Telefonu okuyucu olarak bağla</button> : <>
      <div className="telefon-baglanti-baslik"><strong>{hedef.tur === 'tezgah' ? 'Tezgâh okuyucusu' : 'Sayım okuyucusu'}</strong><button type="button" onClick={() => void kapat()}>Bağlantıyı kapat</button></div>
      {durum?.durum !== 'bagli' ? <div className="telefon-eslestirme">
        {qr && <img src={qr} width="200" height="200" alt="Telefon okuyucusunu açan eşleştirme QR kodu" />}
        <div><p>{oturum.parmakIzi ? 'Kuyumcu Okuyucu mobil uygulamasında “Bilgisayarı eşleştir” ile QR’ı okutun.' : 'iPhone kamerasıyla QR’ı okutun; Safari’de açın.'}</p><p>{oturum.adres}</p><p>Eşleştirme kodu: <strong className="mono">{oturum.kod}</strong></p>
          {durum?.durum === 'onay' ? <><p>Telefonda da <strong>{durum.esleme}</strong> görünüyor mu?</p><button type="button" className="birincil" disabled={mesgul} onClick={() => void onayla()}>Bu telefonu onayla</button></> : <p>İki dakika içinde bağlayın. Bu ekranı açık tutun.</p>}
        </div>
      </div> : <p role="status">{hazir && !hata ? 'Telefon bağlı. Barkod okutabilirsiniz.' : 'Telefon bağlı; okutma duraklatıldı.'}</p>}
      {son && <p role="status">{son}</p>}
    </>}
    {hata && <p className="uyari" role="alert">{hata}</p>}
  </div>;
}
