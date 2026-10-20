import { BingolSeridi } from './BingolPiyasasi';
import { BIRIMLER, type KurKod } from '../shared/tipler';
import { useDurum, dakikaOnce, saatYaz, zamanYaz } from './ortak';
import { kurDegisimi } from './kurDegisimi';
import { kurSureSiniri, kurYaz, TCMB_KAYNAK, TRUNCGIL_KAYNAK } from '../shared/kur';

const KODLAR: KurKod[] = ['HAS', 'GRAMALTIN', 'CEYREK', 'USD', 'EUR'];
const ADLAR: Partial<Record<KurKod, string>> = { HAS: 'HAS ALTIN', GRAMALTIN: 'GRAM ALTIN', CEYREK: 'ÇEYREK', USD: 'DOLAR', EUR: 'EURO' };
// Telefonda (≤600 px) bant ferah 3'lü kart şeridi: Gram Altın, Dolar ve Euro alış/satışla görünür (cerceve.css).
const TELEFONDA: KurKod[] = ['GRAMALTIN', 'USD', 'EUR'];
export function KurSeridi({ baglanti }: { baglanti: boolean }) {
  const { durum } = useDurum();
  return durum?.ayarlar.kurKaynagi.tur === 'sarrafiye' ? <BingolSeridi baglanti={baglanti} /> : <KayitliKurSeridi baglanti={baglanti} />;
}
function KayitliKurSeridi({ baglanti }: { baglanti: boolean }) {
  const { durum } = useDurum();
  const kurlar = durum?.kurlar;
  const doviz = durum?.ayarlar.kurKaynagi.doviz;
  const altin = durum?.ayarlar.kurKaynagi.tur;
  const kaynakAdi = doviz === 'truncgil' ? 'Trunçgil · Piyasa' : doviz === 'tcmb' ? 'TCMB · Günlük' : altin === 'sarrafiye' ? 'Bingöl Sarrafiye · canlı' : 'Elle / CSV';
  const altinKaynakAdi = altin === 'bingolder' ? 'Bingöl Derneği · eski tablo' : altin === 'sarrafiye' ? 'Bingöl Sarrafiye · canlı' : altin === 'csv' ? 'CSV' : 'Elle giriş';

  const max = durum?.ayarlar.kurMaxDakika ?? 60;
  return (
    <div className="kur-seridi piyasa-seridi" aria-label="Mağaza satış kurları">
      <div className="piyasa-meta">
        <span><i className={`nokta ${baglanti ? 'yesil' : 'kirmizi'}`} />{baglanti ? 'Bağlı' : 'Bağlantı kesildi'}</span>
        <span>Altın: {altinKaynakAdi}{altin !== 'elle' && durum?.kaynak.hata ? ' · Kaynak okunamadı' : ''} · Döviz: {kaynakAdi}{durum?.dovizKaynak?.hata ? ' · Kaynak okunamadı' : doviz === 'truncgil' ? ' · 30 sn kontrol' : ''} · <a href="#/kurlar">Alış / satış →</a></span>
      </div>
      <div className="piyasa-fiyatlar">
        {KODLAR.map((kod) => {
          const kur = kurlar?.[kod];
          const yas = dakikaOnce(kur?.zaman, durum ? Date.parse(durum.sunucuZamani) : Date.now());
          const eski = kur && yas !== null && yas > kurSureSiniri(kur, max);
          const onceki = durum?.kurOncekiFiyatlar?.[kod];
          const d = onceki?.kaynak === kur?.kaynak ? kurDegisimi(onceki, kur) : null;
          const yon = d?.yon ?? 'sabit';
          const isaret = yon === 'artis' ? '+' : '';
          const fark = d && yon !== 'sabit' ? `${isaret}${kurYaz(kod, d.fark)} ₺ (${isaret}${Number(d.yuzde).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%)` : kur ? 'Önceki farklı fiyat yok' : 'Kur girilmedi';
          const tcmb = kur?.kaynak === TCMB_KAYNAK;
          return (
            <a key={kod} href="#/kurlar" className={`serit-kur degisim-${yon} ${!kur || eski ? 'eski' : ''}${TELEFONDA.includes(kod) ? ' telefonda' : ''}`} title={kur ? `${BIRIMLER[kod].ad} · ${kur.kaynak} · Alış ${kurYaz(kod, kur.alis)} ₺. ${onceki ? `Değişim aynı kaynağın ${zamanYaz(onceki.zaman)} tarihli son farklı satış fiyatına göre.` : 'Karşılaştırılacak önceki farklı satış fiyatı yok.'}` : 'Kur girilmedi'}>
              <span className="kur-ad">{ADLAR[kod]}</span>
              <strong>{kur ? `${kurYaz(kod, kur.satis)} ₺` : '—'}</strong>
              {kur && TELEFONDA.includes(kod) && <span className="kur-alis">Alış {kurYaz(kod, kur.alis)} ₺</span>}
              <span className={`kur-degisim degisim-${yon}`}>
                {d && yon !== 'sabit' && <b aria-hidden="true">{yon === 'artis' ? '▲' : '▼'} </b>}{fark}
              </span>
              {kur && <span className={`kur-kaynak ${eski ? 'kur-eski' : ''}`}>{eski && 'Eski kur · '}{tcmb ? `TCMB · ${new Date(kur.zaman).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })}` : `${kur.kaynak === TRUNCGIL_KAYNAK ? 'Kaynak' : 'Son kayıt'} ${saatYaz(kur.zaman)}`}</span>}
            </a>
          );
        })}
      </div>
    </div>
  );
}
