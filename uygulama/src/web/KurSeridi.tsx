import { useEffect, useRef, useState } from 'react';
import { BIRIMLER, type KurKod, type Kurlar } from '../shared/tipler';
import { useDurum, dakikaOnce, saatYaz, tlYaz } from './ortak';
import { kurDegisimi, type KurDegisimi } from './kurDegisimi';

const KODLAR: KurKod[] = ['HAS', 'GRAMALTIN', 'CEYREK', 'USD', 'EUR'];
const ADLAR: Partial<Record<KurKod, string>> = { HAS: 'HAS ALTIN', GRAMALTIN: 'GRAM ALTIN', CEYREK: 'ÇEYREK', USD: 'DOLAR', EUR: 'EURO' };
type DegisimKaydi = KurDegisimi & { kimlik: string; zaman: string };

export function KurSeridi({ baglanti }: { baglanti: boolean }) {
  const { durum } = useDurum();
  const onceki = useRef<Kurlar | null>(null);
  const sayac = useRef(0);
  const [degisimler, setDegisimler] = useState<Partial<Record<KurKod, DegisimKaydi>>>({});
  const kurlar = durum?.kurlar;

  useEffect(() => {
    if (!kurlar) return;
    const yeni: Partial<Record<KurKod, DegisimKaydi>> = {};
    if (onceki.current) {
      for (const kod of KODLAR) {
        const kur = kurlar[kod];
        const d = kurDegisimi(onceki.current[kod], kur);
        if (d && kur) yeni[kod] = { ...d, kimlik: String(++sayac.current), zaman: kur.zaman };
      }
    }
    onceki.current = kurlar;
    if (Object.keys(yeni).length) setDegisimler((eski) => ({ ...eski, ...yeni }));
  }, [kurlar]);

  const max = durum?.ayarlar.kurMaxDakika ?? 60;
  return (
    <div className="kur-seridi piyasa-seridi" aria-label="Mağaza satış kurları">
      <div className="piyasa-meta">
        <span><i className={`nokta ${baglanti ? 'yesil' : 'kirmizi'}`} />MAĞAZA SATIŞ KURLARI</span>
        <span>{!baglanti ? 'Sunucu bağlantısı kesildi' : durum?.ayarlar.kurKaynagi.tur === 'elle' ? 'Elle giriş' : durum?.kaynak.hata ? 'Otomatik kaynak okunamadı' : 'Otomatik kaynak'} · <a href="#/kurlar">Alış / satış tablosu →</a></span>
      </div>
      <div className="piyasa-fiyatlar">
        {KODLAR.map((kod) => {
          const kur = kurlar?.[kod];
          const yas = dakikaOnce(kur?.zaman);
          const eski = yas !== null && yas > max;
          const d = degisimler[kod];
          const gecerliDegisim = d && kur && d.zaman === kur.zaman;
          const yon = gecerliDegisim ? d.yon : 'sabit';
          const isaret = yon === 'artis' ? '+' : '';
          const fark = gecerliDegisim && yon !== 'sabit' ? `${isaret}${tlYaz(d.fark)} (${isaret}${Number(d.yuzde).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}%)` : gecerliDegisim ? 'Fiyat aynı · kontrol edildi' : kur ? `Son okuma ${saatYaz(kur.zaman)}` : 'Kur girilmedi';
          return (
            <a key={kod} href="#/kurlar" className={`serit-kur ${!kur || eski ? 'eski' : ''}`} title={kur ? `${BIRIMLER[kod].ad} · ${kur.kaynak} · Alış ${tlYaz(kur.alis)} · ${yas} dk önce. Değişim: bu oturumda önceki okunan satış fiyatına göre.` : 'Kur girilmedi'}>
              <span className="kur-ad">{ADLAR[kod]}</span>
              <strong>{kur ? tlYaz(kur.satis) : '—'}</strong>
              <span key={d?.kimlik ?? 'ilk'} className={`kur-degisim ${gecerliDegisim ? `degisim-${yon} kur-yanip` : ''}`}>
                {gecerliDegisim && yon !== 'sabit' && <b aria-hidden="true">{yon === 'artis' ? '▲' : '▼'} </b>}{eski ? 'Kur eski · güncelleyin' : fark}
              </span>
            </a>
          );
        })}
      </div>
      <div className="piyasa-aciklama">▲ Yeşil: yükseldi · ▼ Kırmızı: düştü · Değişim önceki okumaya göre; günlük değişim değildir.</div>
    </div>
  );
}
