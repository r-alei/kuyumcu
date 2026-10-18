// Ödenmiş satışta ürün değişimi: iade ve yeni satış tek işlemde. Görünüm: kit + fisler.css.
import { useState } from 'react';
import { sayi, D } from '../shared/sayi';
import { urunFiyati } from '../shared/fiyat';
import type { Fis, UrunDurumlu } from '../shared/tipler';
import { api } from './api';
import { HesapSecimi } from './HesapSecimi';
import { tlYaz, useBildirim, useDurum, useVeri } from './ortak';
import { Alan, Dugme, DugmeGrubu, FormIzgarasi, Girdi, Kume, Secim, Uyari } from './kit';

export function DegisimFormu({ fis, onDegisti }: { fis: Fis; onDegisti: () => void }) {
  const { durum } = useDurum(); const bildir = useBildirim(); const stok = useVeri(() => api<UrunDurumlu[]>('/urunler'),[fis.id]);
  const [miktarlar,setMiktarlar] = useState<Record<string,string>>({}); const [yeni,setYeni] = useState<{ urunId: string; miktar: string }[]>([{urunId:'',miktar:'1'}]);
  const [iadeHesapId,setIadeHesapId]=useState<string|undefined>();const [odemeHesapId,setOdemeHesapId]=useState<string|undefined>();
  const [odeme,setOdeme] = useState('0'); const [yontem,setYontem] = useState('nakit'); const [aciklama,setAciklama] = useState(''); const [mesgul,setMesgul] = useState(false);
  if (fis.tur!=='satis' || fis.tersFisId || !D(String(fis.ozet.kalan ?? '0')).isZero()) return null;
  const asil = fis.ozet.satirlar as { urunId:string;ad:string;miktar:string;tutar:string }[];
  const oku=(s:string)=>{try{return sayi(s,'Miktar');}catch{return D(0);}};
  const iadeTL=asil.reduce((t,k)=>t.plus(D(k.tutar).times(oku(miktarlar[k.urunId]||'0')).div(k.miktar)),D(0));
  const fiyat = (id:string)=>{try{const u=stok.veri?.find(u=>u.id===id);return u && durum ? urunFiyati(u,durum.ayarlar,durum.kurlar).tutar : null;}catch{return null;}};
  const yeniTL=yeni.reduce((t,k)=>t.plus(D(fiyat(k.urunId)||'0').times(oku(k.miktar))),D(0));
  async function kaydet(e:React.FormEvent){e.preventDefault();setMesgul(true);try{
    const r=await api<{iade:Fis;satis:Fis}>('/fis/degisim',{govde:{iade:{hesapId:iadeHesapId,satisFisId:fis.id,kalemler:Object.entries(miktarlar).filter(([,m])=>m && m!=='0').map(([urunId,miktar])=>({urunId,miktar})),aciklama},satis:{paraUstuHesapId:iadeHesapId,cariId:fis.cariId,kalemler:yeni.map(k=>({...k,beklenenTutar:fiyat(k.urunId)??undefined})),hurdalar:[],odemeler:oku(odeme).isZero()?[]:[{hesapId:odemeHesapId,yontem,birim:'TRY',miktar:odeme}],kalanBirimi:'TRY',aciklama}}});
    bildir(`Değişim kaydedildi: iade #${r.iade.no}, yeni satış #${r.satis.no}.`);setMiktarlar({});setYeni([{urunId:'',miktar:'1'}]);setOdeme('0');setAciklama('');stok.yenile();onDegisti();
  }catch(e){bildir((e as Error).message,'hata');}finally{setMesgul(false);}}
  const urunSecenekleri=(stok.veri??[]).filter(u=>D(u.miktar).gt(0)||!!miktarlar[u.id]).map(u=>({deger:u.id,ad:`${u.barkod} · ${u.ad} · ${u.miktar}`}));
  return <details className="fis-ek-formu"><summary>Ürün değişimi · iade ve yeni satış birlikte</summary><form onSubmit={kaydet}><Kume pasif={mesgul}>
    <p className="aciklama">Bedeli tamamen ödenmiş satışlarda TL farkı tahsil edilir; daha ucuz ürün seçilirse fark kasadan ödenir. Tüm değişim birlikte kaydedilir ve birlikte iptal edilir. Vadeli satışta cari iade ve yeni satış kullanın.</p>
    <Kume baslik="Geri alınan ürünler"><FormIzgarasi sutun={2}>{asil.map(k=><Alan key={k.urunId} etiket={`${k.ad} · Satılan ${k.miktar}`}><Girdi sayisal="ondalik" placeholder="İade miktarı" value={miktarlar[k.urunId]??''} onChange={e=>setMiktarlar({...miktarlar,[k.urunId]:e.target.value})}/></Alan>)}</FormIzgarasi></Kume>
    <Kume baslik="Yeni ürünler">
      {yeni.map((k,i)=><div className="degisim-yeni-satir" key={i}>
        <Alan etiket="Ürün"><Secim required bos="Seçin" secenekler={urunSecenekleri} value={k.urunId} onChange={e=>setYeni(yeni.map((s,j)=>j===i?{...s,urunId:e.target.value}:s))}/></Alan>
        <Alan etiket="Miktar"><Girdi required sayisal="ondalik" value={k.miktar} onChange={e=>setYeni(yeni.map((s,j)=>j===i?{...s,miktar:e.target.value}:s))}/></Alan>
        <Dugme tur="metin" disabled={yeni.length===1} onClick={()=>setYeni(yeni.filter((_,j)=>j!==i))}>Kaldır</Dugme>
      </div>)}
      <DugmeGrubu><Dugme simge="arti" disabled={yeni.length>=200} onClick={()=>setYeni([...yeni,{urunId:'',miktar:'1'}])}>Yeni ürün</Dugme></DugmeGrubu>
    </Kume>
    <div className="liste-satir degisim-farki"><span>Tahmini yeni satış − iade</span><strong>{tlYaz(yeniTL.minus(iadeTL).toFixed(2))}</strong></div><p className="aciklama">Önizleme özgün fiyatı ve güncel satış fiyatlarını kullanır. Önceki kısmi iadeler ve kuruş dağılımı kayıtta kontrol edilir.</p>
    <FormIzgarasi sutun={2}>
      <Alan etiket="İade ve para üstü kasası"><HesapSecimi tur="kasa" birim="TRY" value={iadeHesapId} onChange={setIadeHesapId}/></Alan>
      <Alan etiket="Ek tahsilat hesabı"><HesapSecimi tur={yontem==='banka'?'banka':'kasa'} birim="TRY" value={odemeHesapId} onChange={setOdemeHesapId}/></Alan>
      <Alan etiket="Ek tahsilat (TL)"><Girdi required sayisal="ondalik" ek="₺" value={odeme} onChange={e=>setOdeme(e.target.value)}/></Alan>
      <Alan etiket="Tahsilat yöntemi"><Secim secenekler={[{deger:'nakit',ad:'Kasa'},{deger:'banka',ad:'Banka'}]} value={yontem} onChange={e=>{setOdemeHesapId(undefined);setYontem(e.target.value);}}/></Alan>
      <Alan etiket="Değişim nedeni" genis><Girdi required maxLength={500} value={aciklama} onChange={e=>setAciklama(e.target.value)}/></Alan>
    </FormIzgarasi>
    {stok.hata && <Uyari>{stok.hata}</Uyari>}
    <DugmeGrubu hiza="son"><Dugme tur="birincil" type="submit" yukleniyor={mesgul}>Değişimi birlikte kaydet</Dugme></DugmeGrubu>
  </Kume></form></details>;
}
