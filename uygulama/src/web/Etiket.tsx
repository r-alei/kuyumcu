// Kuyumcu etiketi: Code 128 barkod + kısa bilgi. Ölçü Ayarlar'dan gelir.
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import type { UrunDurumlu } from '../shared/tipler';
import { etiketOlculeri, qrEtiketOlculeri, type EtiketKodTuru } from '../shared/etiket';

function Barkod({ deger, genislikMm, yukseklikMm, dpi }: { deger: string; genislikMm: number; yukseklikMm: number; dpi: number }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    try {
      const olcu=etiketOlculeri(deger,genislikMm,yukseklikMm,dpi);
      JsBarcode(ref.current, deger, { format: 'CODE128', displayValue: false, margin: 0, marginLeft: olcu.boslukNokta, marginRight: olcu.boslukNokta, height: olcu.yukseklikNokta, width: olcu.modulNokta });
      ref.current.style.width = `${olcu.genislikMm}mm`;
      ref.current.style.height = `${olcu.yukseklikMm}mm`;
    } catch {
      /* geçersiz barkod: boş bırak */
    }
  }, [deger, genislikMm, yukseklikMm, dpi]);
  return <svg ref={ref} className="etiket-barkod" />;
}
function QrKod({ deger, genislikMm, yukseklikMm, dpi }: { deger: string; genislikMm: number; yukseklikMm: number; dpi: number }) {
  const [svg, setSvg] = useState('');
  const olcu = qrEtiketOlculeri(deger, genislikMm, yukseklikMm, dpi);
  useEffect(() => {
    let etkin = true;
    void QRCode.toString(deger, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then(s => {
      if (etkin) setSvg(s.replace('<svg ', '<svg style="width:100%;height:100%;display:block" '));
    }).catch(() => {});
    return () => { etkin = false; };
  }, [deger]);
  return <div className="etiket-barkod etiket-qr" style={{ width: `${olcu.kenarMm}mm`, height: `${olcu.kenarMm}mm` }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Etiketler({ urunler, genislikMm, yukseklikMm, dukkan, dpi = 203, kodTuru = 'code128' }: { urunler: UrunDurumlu[]; genislikMm: number; yukseklikMm: number; dukkan: string; dpi?: number; kodTuru?: EtiketKodTuru }) {
  return (
    <div className="etiket-alani">
      <style>{`@media print { @page { size: ${genislikMm}mm ${yukseklikMm}mm; margin: 0; } }`}</style>
      {urunler.map((u, i) => {
        try {
          if (kodTuru === 'qr') qrEtiketOlculeri(u.barkod, genislikMm, yukseklikMm, dpi);
          else etiketOlculeri(u.barkod, genislikMm, yukseklikMm, dpi);
        } catch(e) {return <p key={u.id+':'+i} className="uyari" role="alert">{(e as Error).message}</p>;}
        return (
        <div key={u.id+':'+i} className="etiket" style={{ width: `${genislikMm}mm`, height: `${yukseklikMm}mm`, boxSizing: 'border-box' }}>
          <div className="etiket-sol">
            {kodTuru === 'qr'
              ? <QrKod deger={u.barkod} genislikMm={genislikMm} yukseklikMm={yukseklikMm} dpi={dpi} />
              : <Barkod deger={u.barkod} genislikMm={genislikMm} yukseklikMm={yukseklikMm} dpi={dpi} />}
            <div className="etiket-kod">{u.barkod}</div>
          </div>
          <div className="etiket-sag">
            <div className="etiket-ad">{u.ad}</div>
            <div>
              {u.tur === 'tekil' ? (
                <>
                  {Number(u.gram).toLocaleString('tr-TR', { maximumFractionDigits: 3 })} g · {u.ayar}K
                </>
              ) : null}
            </div>
            <div className="etiket-dukkan">{dukkan}</div>
          </div>
        </div>
      );})}
    </div>
  );
}
