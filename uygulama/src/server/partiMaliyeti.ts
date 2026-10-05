import type { DatabaseSync } from 'node:sqlite';
import { D, SIFIR, hata, Decimal } from '../shared/sayi';

export interface Tahsis { kaynak: number; giris?: number; miktar: string; maliyetTL: string | null }
interface Katman { kaynak: number; giris: number; miktar: Decimal; maliyet: Decimal | null }
type Satir = Record<string, unknown>;

/** Fiziksel hareket sırası; bilinmeyen girişler de FIFO kuyruğunda kalır. */
export function partiDurumu(db: DatabaseSync, urunId: string) {
  const katmanlar: Katman[] = [];
  const cikislar = new Map<number, Tahsis[]>();
  const hareketler = db.prepare(`SELECT s.*, f.tur, f.ozet AS fis_ozet, f.ters_edilen_fis_id, a.ozet AS alis, c.ozet AS cikis
    FROM stok_hareket s JOIN fis f ON f.id=s.fis_id
    LEFT JOIN alis_maliyeti a ON a.stok_hareket_id=s.id
    LEFT JOIN stok_maliyet c ON c.stok_hareket_id=s.id
    WHERE s.urun_id=? ORDER BY s.id`).all(urunId) as Satir[];
  const tuket = (miktar: Decimal, zorunlu?: Tahsis[], giris?: number) => {
    let kalan = miktar; const tahsis: Tahsis[] = [];
    const adaylar = zorunlu ? zorunlu.map(t => ({ ...t, hedef: D(t.miktar) })) : katmanlar.filter(k => giris === undefined || k.giris === giris).map(k => ({ kaynak: k.kaynak, hedef: kalan }));
    for (const aday of adaylar) {
      let hedef = zorunlu ? aday.hedef : kalan;
      for (const k of katmanlar.filter(k => k.kaynak === aday.kaynak && k.miktar.gt(0) && (giris === undefined || k.giris === giris))) {
        if (hedef.lte(0) || kalan.lte(0)) break;
        const alinan = Decimal.min(k.miktar, hedef, kalan);
        const maliyet = k.maliyet === null ? null : alinan.eq(k.miktar) ? k.maliyet : k.maliyet.times(alinan).div(k.miktar).toDecimalPlaces(2);
        tahsis.push({ kaynak: k.kaynak, giris: k.giris, miktar: alinan.toString(), maliyetTL: maliyet?.toFixed(2) ?? null });
        k.miktar = k.miktar.minus(alinan); if (k.maliyet !== null) k.maliyet = k.maliyet.minus(maliyet!);
        hedef = hedef.minus(alinan); kalan = kalan.minus(alinan);
      }
      if (zorunlu && hedef.gt(0)) hata('İptal için stok yetersiz: girişin kendi partisi tüketilmiş; bağlı çıkışları önce geri alın.');
    }
    if (kalan.gt(0)) hata('Maliyet partilerinde stok yetersiz.');
    return tahsis;
  };
  for (const s of hareketler) {
    const m = D(String(s.miktar));
    const asil = s.ters_edilen_fis_id ? hareketler.filter(h => h.fis_id === s.ters_edilen_fis_id) : [];
    if (m.gt(0)) {
      const tersCikis = asil.find(h => D(String(h.miktar)).lt(0));
      const iade = s.tur === 'iade' ? JSON.parse(String(s.fis_ozet)).satirlar.find((k: any) => k.urunId === urunId)?.maliyetTahsisleri as Tahsis[] : null;
      const geri = iade || (tersCikis ? cikislar.get(Number(tersCikis.id)) : null);
      if (geri) for (const t of geri) katmanlar.push({ kaynak: t.kaynak, giris: iade ? Number(s.id) : t.giris ?? t.kaynak, miktar: D(t.miktar), maliyet: t.maliyetTL === null ? null : D(t.maliyetTL) });
      else {
        const a = s.alis ? JSON.parse(String(s.alis)) : null;
        katmanlar.push({ kaynak: Number(s.id), giris: Number(s.id), miktar: m, maliyet: a ? D(a.toplamTL) : null });
      }
      katmanlar.sort((a, b) => a.kaynak - b.kaynak);
    } else if (m.lt(0)) {
      const tersGiris = asil.find(h => D(String(h.miktar)).gt(0));
      const hesaplanan = tersGiris?.tur === 'iade' ? tuket(m.negated(), undefined, Number(tersGiris.id))
        : tuket(m.negated(), tersGiris ? [{ kaynak: Number(tersGiris.id), miktar: m.negated().toString(), maliyetTL: null }] : undefined);
      cikislar.set(Number(s.id), s.cikis ? JSON.parse(String(s.cikis)) as Tahsis[] : hesaplanan);
    }
  }
  return { katmanlar, tuket, cikislar };
}

export function cikisMaliyeti(db: DatabaseSync, urunId: string, miktar: string) {
  const tahsisler = partiDurumu(db, urunId).tuket(D(miktar));
  const toplam = tahsisler.some(t => t.maliyetTL === null) ? null : tahsisler.reduce((a, t) => a.plus(t.maliyetTL!), SIFIR).toFixed(2);
  return { tahsisler, toplamTL: toplam };
}
