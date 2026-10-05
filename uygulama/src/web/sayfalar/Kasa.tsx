// Kasa: güncel bakiye, gelir/gider/açılış, gün sonu ve sayım karşılaştırması.
import { useState } from 'react';
import { KASA_TURLERI, type KasaGirdisi } from '../../shared/fis';
import { D, trSayiMetni } from '../../shared/sayi';
import { BIRIMLER, PARA_BIRIMLERI, type BirimKod } from '../../shared/tipler';
import { api } from '../api';
import { GiderPaneli } from '../GiderPaneli';
import { PosPaneli } from '../PosPaneli';
import { ParaHesapPaneli } from '../ParaHesapPaneli';
import type { ParaHesabi } from '../../shared/paraHesabi';
import { KapanisPaneli } from '../KapanisPaneli';
import { Alan, Baslik, Bos, Kart, miktarYaz, tlYaz, useBildirim, useVeri } from '../ortak';

interface GunSonu {
  hesapAdlari:Record<string,string>;
  guncelAnaKasa:Partial<Record<BirimKod,string>>;
  tarih: string;
  hesaplar: Record<string, Partial<Record<BirimKod, { giris: string; cikis: string; net: string }>>>;
  satisAdedi: number;
  satisToplam: string;
  brutSatisToplam: string;
  iptalSatisToplam: string;
  iadeSatisToplam: string;
  iptalAdedi: number;
  fisAdedi: number;
  tarihSonuKasa:Partial<Record<BirimKod,string>>;
  tarihSonuBanka:Partial<Record<BirimKod,string>>;
  guncelKasa: Partial<Record<BirimKod, string>>;
  guncelBanka: Partial<Record<BirimKod, string>>;
}

const bugun = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});

export function Kasa() {
  const bildir = useBildirim();
  const [tarih, setTarih] = useState(bugun());
  const gs = useVeri(() => api<GunSonu>(`/gunsonu?tarih=${tarih}`), [tarih]);
  const [f, setF] = useState<KasaGirdisi>({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '', aciklama: '' });
  const [surum,setSurum]=useState(0);
  const hesaplar=useVeri(()=>api<ParaHesabi[]>('/para-hesaplari'),[surum]);
  const [sayilan, setSayilan] = useState('');

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    try {
      const fis = await api('/fis/kasa', { govde: f });
      bildir(`Fiş #${fis.no} kaydedildi.`);
      setF({ ...f, miktar: '', aciklama: '' });
      gs.yenile();setSurum(s=>s+1);
    } catch (err) {
      bildir((err as Error).message, 'hata');
    }
  }

  const g = gs.veri;
  const beklenenTl = D(g?.guncelAnaKasa.TRY ?? '0');
  const fark = (() => {
    const m = sayilan ? trSayiMetni(sayilan) : null;
    return m === null ? null : D(m).minus(beklenenTl);
  })();

  async function farkiIsle() {
    if(tarih!==bugun()){bildir('Sayım farkı bugüne yazılır; önce bugünü seçin.','hata');return;}
    if (!fark || fark.isZero()) return;
    try {
      await api('/fis/kasa', { govde: { tur: 'duzeltme', hesap: 'KASA', birim: 'TRY', miktar: fark.toFixed(2), aciklama: `Kasa sayımı (${tarih})` } });
      bildir('Sayım farkı kasaya işlendi.');
      setSayilan('');
      gs.yenile();setSurum(s=>s+1);
    } catch (err) {
      bildir((err as Error).message, 'hata');
    }
  }

  return (
    <>
      <Baslik ust="PARA" baslik="Kasa ve gün sonu" aciklama="Kasadaki nakit ve bankadaki para birim birim ayrı tutulur. Fiziksel altın kasada değil, stokta izlenir." sag={<input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} />} />

      {g && (
        <div className="kartlar">
          {PARA_BIRIMLERI.map((b) => (
            <Kart key={b} etiket={`Kasa toplamı · ${BIRIMLER[b].ad} · ${tarih}`} deger={miktarYaz(b, g.tarihSonuKasa[b] ?? '0')} alt={g.tarihSonuBanka[b] ? `Banka: ${miktarYaz(b, g.tarihSonuBanka[b])}` : undefined} vurgu={b === 'TRY'} />
          ))}
          <Kart etiket={`Net satış (${g.tarih})`} deger={tlYaz(g.satisToplam)} alt={`Brüt: ${tlYaz(g.brutSatisToplam)} · Satış iptali: ${tlYaz(g.iptalSatisToplam)} · İade: ${tlYaz(g.iadeSatisToplam)} · ${g.satisAdedi} satış · ${g.fisAdedi} fiş`} />
        </div>
      )}

      <GiderPaneli surum={surum} onDegisti={()=>{setSurum(s=>s+1);gs.yenile();}}/>
      <PosPaneli surum={surum} onDegisti={()=>{setSurum(s=>s+1);gs.yenile();}}/>
      <ParaHesapPaneli surum={surum} onDegisti={()=>{setSurum(s=>s+1);gs.yenile();}} />
      <KapanisPaneli tarih={tarih} surum={surum} onDegisti={() => gs.yenile()} />
      <div className="iki-kolon">
        <section className="panel">
          <h2>Gün sonu · {tarih}</h2>
          {!g || !Object.keys(g.hesaplar).length ? (
            <Bos>Bu tarihte kasa/banka hareketi yok.</Bos>
          ) : (
            <table className="tablo">
              <thead>
                <tr>
                  <th>Hesap</th>
                  <th className="sag">Giriş</th>
                  <th className="sag">Çıkış</th>
                  <th className="sag">Net</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(g.hesaplar).flatMap(([hesap, birimler]) =>
                  (Object.entries(birimler) as [BirimKod, { giris: string; cikis: string; net: string }][]).map(([b, x]) => (
                    <tr key={hesap + b}>
                      <td>
                        {g.hesapAdlari[hesap]??hesap} <small>{BIRIMLER[b].ad}</small>
                      </td>
                      <td className="sag">{miktarYaz(b, x.giris)}</td>
                      <td className="sag">{miktarYaz(b, x.cikis)}</td>
                      <td className="sag tutar">{miktarYaz(b, x.net)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          )}

          <h3>Bugünün ana kasa sayımı (TL)</h3>{tarih!==bugun()&&<p className="aciklama">Geçmiş raporu görüntülüyorsunuz. Yeni sayım farkı yazmak için bugünü seçin.</p>}
          <div className="satir-form">
            <input inputMode="decimal" disabled={tarih!==bugun()} placeholder="Bugün sayılan nakit TL" value={sayilan} onChange={(e) => setSayilan(e.target.value)} />
            <span className="satir-sonuc">
              Beklenen {tlYaz(beklenenTl.toFixed(2))}
              {fark && (
                <>
                  {' '}
                  · Fark <strong className={fark.isZero() ? 'yesil-yazi' : 'kirmizi-yazi'}>{tlYaz(fark.toFixed(2))}</strong>
                </>
              )}
            </span>
            <button disabled={tarih!==bugun()||!fark || fark.isZero()} onClick={farkiIsle}>
              Farkı işle
            </button>
          </div>
        </section>

        <form className="panel" onSubmit={kaydet}>
          <h2>Bugüne kasa hareketi · {bugun()}</h2><p className="aciklama">Bu form açılış ve sayım düzeltmesi içindir; gelir/gideri yukarıdaki kategorili formdan kaydedin. Yukarıdaki tarih seçimi rapor ve kapanış içindir.</p>
          <div className="izgara">
            <Alan etiket="Tür">
              <select value={f.tur} onChange={(e) => setF({ ...f, tur: e.target.value as KasaGirdisi['tur'] })}>
                {(Object.keys(KASA_TURLERI).filter(t=>t==='acilis'||t==='duzeltme') as (keyof typeof KASA_TURLERI)[]).map((t) => (
                  <option key={t} value={t}>
                    {KASA_TURLERI[t]}
                  </option>
                ))}
              </select>
            </Alan>
            <Alan etiket="Hesap">
              <select value={f.hesap} onChange={e=>{const h=hesaplar.veri?.find(h=>h.id===e.target.value);setF({...f,hesap:e.target.value,birim:h?.birimler.includes(f.birim as any)?f.birim:h?.birimler[0]??'TRY',miktar:''});}}>
                {(hesaplar.veri??[]).filter(h=>h.aktif).map(h=><option key={h.id} value={h.id}>{h.ad}</option>)}
              </select>
            </Alan>
            <Alan etiket="Birim">
              <select value={f.birim} onChange={(e) => setF({ ...f, birim: e.target.value as BirimKod })}>
                {(hesaplar.veri?.find(h=>h.id===f.hesap)?.birimler??PARA_BIRIMLERI).map((b) => (
                  <option key={b} value={b}>
                    {BIRIMLER[b].ad}
                  </option>
                ))}
              </select>
            </Alan>
            <Alan etiket="Miktar" ipucu={f.tur === 'duzeltme' ? 'Eksiltmek için başına − yazın' : undefined}>
              <input value={f.miktar} onChange={(e) => setF({ ...f, miktar: e.target.value })} required inputMode="decimal" />
            </Alan>
            <Alan etiket="Açıklama">
              <input value={f.aciklama} onChange={(e) => setF({ ...f, aciklama: e.target.value })} required placeholder="Örn. kira, elektrik, devir" />
            </Alan>
          </div>
          <div className="dugmeler sag">
            <button className="birincil">Kaydet</button>
          </div>
        </form>
      </div>
    </>
  );
}
