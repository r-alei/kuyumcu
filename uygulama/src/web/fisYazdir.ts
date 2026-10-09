/** Yalnız fiş içeriğini ayrı belgeye taşır; kullanıcı metni HTML olarak yorumlanmaz. */
export function fisYazdir(icerik: HTMLElement, baslik: string): void {
  const oncekiOdak = document.activeElement as HTMLElement | null;
  const cerceve = document.createElement('iframe');
  cerceve.title = 'İşlem fişi baskısı';
  cerceve.setAttribute('aria-hidden', 'true');
  cerceve.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0;';
  document.body.append(cerceve);
  let zamanlayici: number | undefined;
  const temizle = () => {
    if (zamanlayici !== undefined) window.clearTimeout(zamanlayici);
    const odagiGeriAl = document.activeElement === cerceve || document.activeElement === document.body;
    cerceve.remove();
    if (odagiGeriAl && oncekiOdak?.isConnected) oncekiOdak.focus();
  };
  try {
    const belge = cerceve.contentDocument, pencere = cerceve.contentWindow;
    if (!belge || !pencere) throw new Error('Fiş baskı belgesi açılamadı.');
    belge.documentElement.lang = 'tr';
    belge.title = baslik;
    const stil = belge.createElement('style');
    stil.textContent = `
      @page { size: A5; margin: 10mm; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #111; font: 12px/1.45 Arial, sans-serif; }
      h2 { font-size: 18px; margin: 0 0 4px; }
      h3 { font-size: 13px; margin: 16px 0 6px; }
      p { margin: 5px 0; overflow-wrap: anywhere; }
      .fis-kunye { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px solid #aaa; padding-bottom: 12px; }
      .fis-kunye p, .fis-bilgi { color: #444; }
      .fis-kunye-no { text-align: right; white-space: nowrap; }
      .fis-kunye-no strong { display: block; }
      .fis-kalemler { width: 100%; border-collapse: collapse; margin-top: 16px; table-layout: fixed; }
      .fis-kalemler th, .fis-kalemler td { text-align: left; padding: 6px 4px; border-bottom: 1px solid #ddd; overflow-wrap: anywhere; vertical-align: top; }
      .fis-kalemler th:nth-child(1) { width: 49%; }
      .fis-kalemler th:nth-child(2) { width: 12%; }
      .fis-kalemler th:nth-child(3) { width: 19%; }
      .fis-kalemler th:nth-child(4) { width: 20%; }
      .fis-kalemler .sag { text-align: right; }
      .fis-kalemler small { display: block; color: #555; }
      .fis-odeme-satiri, .fis-toplam-satiri { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; }
      .fis-toplamlar { margin-top: 16px; border-top: 1px solid #aaa; padding-top: 6px; }
      .fis-toplam-satiri:first-child { font-size: 15px; }
      .fis-iptal { border: 1px solid #111; padding: 8px; font-weight: bold; }
      .fis-not { white-space: pre-wrap; }
      .fis-belge-aciklamasi { border-top: 1px solid #aaa; margin-top: 18px; padding-top: 8px; font-size: 10px; }
      tr, .fis-toplamlar, .fis-odeme-satiri { break-inside: avoid; }
    `;
    belge.head.append(stil);
    belge.body.append(belge.importNode(icerik, true));
    pencere.addEventListener('afterprint', temizle, { once: true });
    // afterprint üretmeyen tarayıcılarda da baskı belgesi kalıcı olmaz.
    zamanlayici = window.setTimeout(temizle, 60_000);
    pencere.focus();
    pencere.print();
  } catch (e) {
    temizle();
    throw e;
  }
}
