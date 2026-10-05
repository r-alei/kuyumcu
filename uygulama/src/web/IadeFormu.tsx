import { useState } from 'react';
import type { Fis } from '../shared/tipler';
import { api } from './api';
import { HesapSecimi } from './HesapSecimi';
import { Alan, useBildirim } from './ortak';

export function IadeFormu({ fis, onDegisti }: { fis: Fis; onDegisti: () => void }) {
  const bildir = useBildirim(); const [miktarlar, setMiktarlar] = useState<Record<string, string>>({});
  const [hesapId,setHesapId]=useState<string|undefined>();
  const [hesap, setHesap] = useState('KASA'); const [aciklama, setAciklama] = useState(''); const [mesgul, setMesgul] = useState(false);
  if (fis.tur !== 'satis' || fis.tersFisId) return null;
  async function kaydet(e: React.FormEvent) {
    e.preventDefault(); setMesgul(true);
    try {
      const kalemler = Object.entries(miktarlar).filter(([, m]) => m && m !== '0').map(([urunId, miktar]) => ({ urunId, miktar }));
      const f = await api<Fis>('/fis/iade', { govde: { satisFisId: fis.id, kalemler, hesap,hesapId:hesap==='CARI'?undefined:hesapId, aciklama } });
      bildir(`İade #${f.no} kaydedildi.`); setMiktarlar({}); setAciklama(''); onDegisti();
    } catch (e) { bildir((e as Error).message, 'hata'); }
    finally { setMesgul(false); }
  }
  return <details><summary>Kısmi / tam ürün iadesi</summary><form onSubmit={kaydet}><fieldset disabled={mesgul} style={{ border: 0, padding: 0 }}>
    <p className="aciklama">Özgün satış fiyatıyla iade edilir. Bedeli tamamen ödenmiş satışta değişim formuyla iki işlemi birlikte kaydedebilirsiniz. İade edilen ürünün maliyeti korunur; aynı miktar ikinci kez iade edilemez.</p>
    {((fis.ozet.satirlar ?? []) as { urunId: string; ad: string; miktar: string }[]).map(k => <Alan key={k.urunId} etiket={`${k.ad} · Satılan: ${k.miktar}`}><input inputMode="decimal" placeholder="İade miktarı (boşsa iade edilmez)" value={miktarlar[k.urunId] ?? ''} onChange={e => setMiktarlar({ ...miktarlar, [k.urunId]: e.target.value })} /></Alan>)}
    <Alan etiket="İade tutarının karşılığı"><select value={hesap} onChange={e => {setHesapId(undefined);setHesap(e.target.value);}}><option value="KASA">Kasadan TL ödeme</option><option value="BANKA">Bankadan TL ödeme</option>{fis.cariId && <option value="CARI">Cari alacağını azalt / cariye borç yaz</option>}</select></Alan>
    {hesap!=='CARI'&&<Alan etiket="Para hesabı"><HesapSecimi tur={hesap==='KASA'?'kasa':'banka'} birim="TRY" value={hesapId} onChange={setHesapId}/></Alan>}
    {hesap === 'CARI' && <p className="aciklama">Satış kalanı has olarak yazılmışsa özgün satışın has kuruyla has hesabına; diğer satışlarda TL hesabına alacak kaydedilir.</p>}
    <Alan etiket="İade nedeni"><input required maxLength={500} value={aciklama} onChange={e => setAciklama(e.target.value)} /></Alan><button className="birincil" disabled={mesgul}>İadeyi kaydet</button>
  </fieldset></form></details>;
}
