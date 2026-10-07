// Kuyumcu etiketi: Code 128 barkod + kısa bilgi. Ölçü Ayarlar'dan gelir.
import JsBarcode from 'jsbarcode';
import { useEffect, useRef } from 'react';
import type { UrunDurumlu } from '../shared/tipler';
import { etiketOlculeri } from '../shared/etiket';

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

export function Etiketler({ urunler, genislikMm, yukseklikMm, dukkan, dpi = 203 }: { urunler: UrunDurumlu[]; genislikMm: number; yukseklikMm: number; dukkan: string; dpi?: number }) {
  return (
    <div className="etiket-alani">
      <style>{`@media print { @page { size: ${genislikMm}mm ${yukseklikMm}mm; margin: 0; } }`}</style>
      {urunler.map((u, i) => {
        try { etiketOlculeri(u.barkod,genislikMm,yukseklikMm,dpi); } catch(e) {return <p key={u.id+':'+i} className="uyari" role="alert">{(e as Error).message}</p>;}
        return (
        <div key={u.id+':'+i} className="etiket" style={{ width: `${genislikMm}mm`, height: `${yukseklikMm}mm`, boxSizing: 'border-box' }}>
          <div className="etiket-sol">
            <Barkod deger={u.barkod} genislikMm={genislikMm} yukseklikMm={yukseklikMm} dpi={dpi} />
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
