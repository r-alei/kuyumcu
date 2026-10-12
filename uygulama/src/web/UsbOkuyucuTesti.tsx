import { useRef, useState } from 'react';
import { telefonBarkodu } from '../shared/telefonOkuyucu';

/** HID testi yalnız bu formda; ürün, stok veya fiş komutu çalıştırmaz. */
export function UsbOkuyucuTesti() {
  const [beklenen,setBeklenen]=useState('');const [kod,setKod]=useState('');
  const [son,setSon]=useState('');const [say,setSay]=useState(0);const girdi=useRef<HTMLInputElement>(null);
  function okut(e:React.FormEvent){
    e.preventDefault();const k=kod.trim();
    if(!telefonBarkodu(k)){setSon('Geçerli 1–32 karakterlik barkod alınamadı. Okuyucu ayarını kontrol edin.');return;}
    setSay(s=>s+1);setSon(beklenen.trim() ? k===beklenen.trim() ? 'Barkod etiketle birebir eşleşti; Enter alındı.' : `Alınan kod: ${k}. Etiketteki kodla uyuşmuyor; klavye dili ve okuyucu ayarını kontrol edin.` : `Alınan kod: ${k}. Enter alındı; etiketteki kodla karşılaştırın.`);
    setKod('');girdi.current?.focus();
  }
  return <details className="usb-okuyucu-testi"><summary>USB okuyucuyu dene</summary>
    <p>USB klavye (HID) modu, Code 128 ve kod sonunda Enter seçili olmalı. Bu test ürün eklemez.</p>
    <label>Etikette yazan kod (isteğe bağlı)<input aria-label="USB test beklenen barkod" autoComplete="off" maxLength={32} value={beklenen} onChange={e=>setBeklenen(e.target.value)} /></label>
    <form onSubmit={okut}><label>Bu alana tıklayıp okutun<input ref={girdi} aria-label="USB test okutma alanı" autoComplete="off" maxLength={128} value={kod} onChange={e=>setKod(e.target.value)} /></label><button type="submit">Okutmayı kontrol et</button></form>
    {son&&<p role="status">{son} · Kontrol edilen okutma: {say}</p>}
  </details>;
}
