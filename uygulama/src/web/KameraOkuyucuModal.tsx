import { useEffect, useRef, useState } from 'react';
import type { IScannerControls } from '@zxing/browser';
import { telefonBarkodu } from '../shared/telefonOkuyucu';
import { mobilTara, mobilUygulama } from './mobilOkuyucu';

export function KameraOkuyucuModal({
  acik,
  baslik = 'Kamerayla barkod / QR okut',
  onKapat,
  onOkundu,
}: {
  acik: boolean;
  baslik?: string;
  onKapat: () => void;
  onOkundu: (kod: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const kontrollerRef = useRef<IScannerControls | null>(null);
  const guncelRef = useRef({ onKapat, onOkundu });
  guncelRef.current = { onKapat, onOkundu };
  const [hata, setHata] = useState('');
  const [deneme, setDeneme] = useState(0);

  function kamerayiDurdur() {
    kontrollerRef.current?.stop();
    kontrollerRef.current = null;
    const akis = videoRef.current?.srcObject as MediaStream | null;
    akis?.getTracks().forEach(t => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  useEffect(() => {
    if (!acik) {
      kamerayiDurdur();
      setHata('');
      return;
    }
    let etkin = true;
    setHata('');

    const koduIsle = (hamKod: string) => {
      if (!etkin) return;
      kamerayiDurdur();
      const temiz = hamKod.trim().toUpperCase();
      if (!telefonBarkodu(temiz)) {
        setHata('Bu etiketin barkod veya QR kodu geçersiz.');
        return;
      }
      guncelRef.current.onOkundu(temiz);
      guncelRef.current.onKapat();
    };

    const baslat = async () => {
      const native = mobilUygulama();
      if (!native && !navigator.mediaDevices?.getUserMedia) {
        setHata('Kamera için güvenli bağlantı (HTTPS) ve kamera izni gerekli. Barkodu elle de yazabilirsiniz.');
        return;
      }
      try {
        if (native) {
          const okunan = await mobilTara('barkod');
          koduIsle(okunan);
          return;
        }
        const { kamerayiAc } = await import('./telefonKamera');
        if (!etkin || !videoRef.current) return;
        const c = await kamerayiAc(videoRef.current, okunan => {
          koduIsle(okunan);
        });
        if (!etkin) c.stop();
        else kontrollerRef.current = c;
      } catch (e) {
        if (!etkin) return;
        kamerayiDurdur();
        setHata(
          (e as Error).name === 'NotAllowedError'
            ? 'Kamera izni verilmedi. Tarayıcı ayarlarından kamera iznini açın.'
            : 'Kamera açılamadı. Kamera iznini ve bağlantıyı kontrol edin.'
        );
      }
    };

    void baslat();

    const gizlendi = () => {
      if (document.visibilityState === 'hidden') {
        kamerayiDurdur();
        guncelRef.current.onKapat();
      }
    };
    const tusBasildi = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        kamerayiDurdur();
        guncelRef.current.onKapat();
      }
    };
    document.addEventListener('visibilitychange', gizlendi);
    window.addEventListener('keydown', tusBasildi);
    return () => {
      etkin = false;
      kamerayiDurdur();
      document.removeEventListener('visibilitychange', gizlendi);
      window.removeEventListener('keydown', tusBasildi);
    };
  }, [acik, deneme]);

  if (!acik) return null;

  return (
    <div className="panel kamera-okuyucu-modal" role="dialog" aria-modal="true" aria-label={baslik}>
      <div className="telefon-baglanti-baslik">
        <strong>{baslik}</strong>
        <div className="dugmeler">
          {hata && (
            <button type="button" className="ikincil" onClick={() => setDeneme(d => d + 1)}>
              Yeniden dene
            </button>
          )}
          <button type="button" onClick={onKapat}>
            Kamerayı kapat
          </button>
        </div>
      </div>
      <p className="alan-ipucu">Ürünün QR kodunu veya Code 128 barkodunu kameraya tutun.</p>
      <video ref={videoRef} muted playsInline aria-label="Kamera barkod ve QR görüntüsü" className="telefon-video" />
      {hata && (
        <p className="uyari" role="alert">
          {hata}
        </p>
      )}
    </div>
  );
}
