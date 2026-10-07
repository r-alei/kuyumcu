// Kuyumcu etiketi: Code 128 barkod + kısa bilgi. Ölçü Ayarlar'dan gelir.
import JsBarcode from 'jsbarcode';
import { useEffect, useRef } from 'react';
import type { UrunDurumlu } from '../shared/tipler';

function Barkod({ deger, yukseklikMm }: { deger: string; yukseklikMm: number }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    try {
      JsBarcode(ref.current, deger, { format: 'CODE128', displayValue: false, margin: 0, height: 40, width: 1.2 });
      ref.current.setAttribute('preserveAspectRatio', 'none');
      ref.current.style.height = `${Math.max(4, yukseklikMm - 4)}mm`;
    } catch {
      /* geçersiz barkod: boş bırak */
    }
  }, [deger, yukseklikMm]);
  return <svg ref={ref} className="etiket-barkod" />;
}

export function Etiketler({ urunler, genislikMm, yukseklikMm, dukkan }: { urunler: UrunDurumlu[]; genislikMm: number; yukseklikMm: number; dukkan: string }) {
  return (
    <div className="etiket-alani">
      <style>{`@media print { @page { size: ${genislikMm}mm ${yukseklikMm}mm; margin: 0; } }`}</style>
      {urunler.map((u) => (
        <div key={u.id} className="etiket" style={{ width: `${genislikMm}mm`, height: `${yukseklikMm}mm` }}>
          <div className="etiket-sol">
            <Barkod deger={u.barkod} yukseklikMm={yukseklikMm} />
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
      ))}
    </div>
  );
}
