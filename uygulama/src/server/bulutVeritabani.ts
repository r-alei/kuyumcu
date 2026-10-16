import type { SQLInputValue } from 'node:sqlite';
import { hata } from '../shared/sayi';
import type { Magaza } from './magaza';
import { POSTGRES_TABLOLAR, POSTGRES_TABLO_ANAHTARLARI } from './postgresSema';
import { GUNCEL_SEMA_SURUMU } from './sema';

export interface BulutAyarlari {
  url: string;
  anahtar: string;
  otomatikSenkron: boolean;
}

export interface BulutDurumu {
  etkin: boolean;
  url: string | null;
  otomatikSenkron: boolean;
  tabloSayisi: number;
  sonSenkronZaman: string | null;
  sonSenkronYonu: 'gonder' | 'yukle' | null;
  sonHata: string | null;
  yerelKayitSayisi: number;
}

interface KayitliBulutVerisi {
  url?: string;
  anahtar?: string;
  otomatikSenkron?: boolean;
  sonSenkronZaman?: string | null;
  sonSenkronYonu?: 'gonder' | 'yukle' | null;
  sonHata?: string | null;
}

const AYAR_ANAHTARI = 'bulut_veritabani';

function urlDogrula(ham: string): string {
  const metin = String(ham ?? '').trim();
  if (!metin) hata('Bulut veritabanı adresi (URL) gerekli.');
  let u: URL;
  try {
    u = new URL(metin);
  } catch {
    return hata('Geçerli bir bulut veritabanı adresi (URL) girin.');
  }
  if (u.username || u.password || u.search || u.hash) {
    hata('Bulut veritabanı adresi kimlik bilgisi veya sorgu parametresi içeremez.');
  }
  const yerelTest =
    u.protocol === 'http:' &&
    (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '[::1]');
  if (u.protocol !== 'https:' && !yerelTest) {
    hata('Bulut veritabanı adresi https:// ile başlamalıdır.');
  }
  const temizYol = u.pathname.replace(/\/+$/, '');
  return `${u.origin}${temizYol}`;
}

function satirSerilestir(tablo: string, satir: Record<string, unknown>): Record<string, unknown> {
  if (tablo !== 'belge_eki') return satir;
  const kopya: Record<string, unknown> = { ...satir };
  if (kopya.icerik instanceof Uint8Array) {
    kopya.icerik = `\\x${Buffer.from(kopya.icerik).toString('hex')}`;
  }
  return kopya;
}

function degerCoz(tablo: string, kolon: string, deger: unknown): SQLInputValue {
  if (deger === undefined || deger === null) return null;
  if (tablo === 'belge_eki' && kolon === 'icerik') {
    if (deger instanceof Uint8Array) return Buffer.from(deger);
    if (typeof deger === 'string') {
      if (deger.startsWith('\\x')) return Buffer.from(deger.slice(2), 'hex');
      return Buffer.from(deger, 'base64');
    }
  }
  if (typeof deger === 'number' || typeof deger === 'bigint' || typeof deger === 'string') {
    return deger;
  }
  if (deger instanceof Uint8Array) return deger;
  return String(deger);
}

export class BulutVeritabani {
  private ayarlar: BulutAyarlari = {
    url: '',
    anahtar: '',
    otomatikSenkron: false,
  };
  private sonSenkronZaman: string | null = null;
  private sonSenkronYonu: 'gonder' | 'yukle' | null = null;
  private sonHata: string | null = null;
  private senkronDevamEdiyor = false;
  private bekleyenSenkron = false;

  constructor(readonly magaza: Magaza, baslangic?: Partial<BulutAyarlari>) {
    this.yukle(baslangic);
  }

  private yukle(baslangic?: Partial<BulutAyarlari>): void {
    const satir = this.magaza.db
      .prepare('SELECT deger FROM ayar WHERE anahtar = ?')
      .get(AYAR_ANAHTARI) as { deger?: string } | undefined;

    if (satir?.deger) {
      try {
        const kayitli = JSON.parse(String(satir.deger)) as KayitliBulutVerisi;
        if (typeof kayitli.url === 'string' && kayitli.url.trim()) {
          this.ayarlar.url = urlDogrula(kayitli.url);
        }
        if (typeof kayitli.anahtar === 'string') {
          this.ayarlar.anahtar = kayitli.anahtar.trim();
        }
        if (typeof kayitli.otomatikSenkron === 'boolean') {
          this.ayarlar.otomatikSenkron = kayitli.otomatikSenkron;
        }
        this.sonSenkronZaman = kayitli.sonSenkronZaman ?? null;
        this.sonSenkronYonu = kayitli.sonSenkronYonu ?? null;
        this.sonHata = kayitli.sonHata ?? null;
      } catch {
        // Bozuk yerel kayıt varsa ortam değişkenlerine veya varsayılana dönülür.
      }
    }

    if (!this.ayarlar.url && process.env.SUPABASE_URL?.trim()) {
      try {
        this.ayarlar.url = urlDogrula(process.env.SUPABASE_URL);
      } catch {
        // Geçersiz ortam değişkeni yoksayılır.
      }
    }
    if (!this.ayarlar.anahtar && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
      this.ayarlar.anahtar = process.env.SUPABASE_SERVICE_ROLE_KEY.trim();
    }

    if (baslangic) {
      if (baslangic.url !== undefined) {
        this.ayarlar.url = baslangic.url.trim() ? urlDogrula(baslangic.url) : '';
      }
      if (baslangic.anahtar !== undefined) {
        this.ayarlar.anahtar = baslangic.anahtar.trim();
      }
      if (typeof baslangic.otomatikSenkron === 'boolean') {
        this.ayarlar.otomatikSenkron = baslangic.otomatikSenkron;
      }
      if (this.ayarlar.url && this.ayarlar.anahtar) {
        this.durumuSakla();
      }
    }
  }

  private durumuSakla(): void {
    const veri: KayitliBulutVerisi = {
      url: this.ayarlar.url,
      anahtar: this.ayarlar.anahtar,
      otomatikSenkron: this.ayarlar.otomatikSenkron,
      sonSenkronZaman: this.sonSenkronZaman,
      sonSenkronYonu: this.sonSenkronYonu,
      sonHata: this.sonHata,
    };
    this.magaza.db
      .prepare(
        'INSERT INTO ayar (anahtar, deger) VALUES (?, ?) ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger',
      )
      .run(AYAR_ANAHTARI, JSON.stringify(veri));
  }

  private yerelKayitSayisiHesapla(): number {
    let toplam = 0;
    for (const tablo of POSTGRES_TABLOLAR) {
      const sorgu =
        tablo === 'ayar'
          ? `SELECT COUNT(*) AS n FROM ayar WHERE anahtar <> '${AYAR_ANAHTARI}'`
          : `SELECT COUNT(*) AS n FROM "${tablo}"`;
      const s = this.magaza.db.prepare(sorgu).get() as { n?: number } | undefined;
      toplam += Number(s?.n ?? 0);
    }
    return toplam;
  }

  private etkinKontrol(): void {
    if (!this.ayarlar.url || !this.ayarlar.anahtar) {
      hata('Bulut veritabanı bağlantısı henüz yapılandırılmadı.');
    }
  }

  private istekBasliklari(ek?: Record<string, string>): Record<string, string> {
    const basliklar: Record<string, string> = {
      apikey: this.ayarlar.anahtar,
      Authorization: `Bearer ${this.ayarlar.anahtar}`,
      Accept: 'application/json',
    };
    if (ek) Object.assign(basliklar, ek);
    return basliklar;
  }

  private hataKaydet(mesaj: string): void {
    this.sonHata = mesaj;
    try {
      this.durumuSakla();
    } catch {
      // Salt okunur veya işlem içi durumda sessizce geç.
    }
  }

  private async yanitHatasi(yanit: Response, islem: string): Promise<never> {
    let detay = `${yanit.status} ${yanit.statusText}`.trim();
    try {
      const metin = await yanit.text();
      if (metin) {
        try {
          const j = JSON.parse(metin) as { message?: string; error?: string; details?: string };
          detay = j.message || j.error || j.details || metin.slice(0, 200);
        } catch {
          detay = metin.slice(0, 200);
        }
      }
    } catch {
      // Gövde okunamadıysa HTTP durum kodu kullanılır.
    }
    const mesaj = `${islem} başarısız: ${detay}`;
    this.hataKaydet(mesaj);
    return hata(mesaj);
  }

  durum(): BulutDurumu {
    return {
      etkin: Boolean(this.ayarlar.url && this.ayarlar.anahtar),
      url: this.ayarlar.url || null,
      otomatikSenkron: this.ayarlar.otomatikSenkron,
      tabloSayisi: POSTGRES_TABLOLAR.length,
      sonSenkronZaman: this.sonSenkronZaman,
      sonSenkronYonu: this.sonSenkronYonu,
      sonHata: this.sonHata,
      yerelKayitSayisi: this.yerelKayitSayisiHesapla(),
    };
  }

  ayarlariKaydet(ayar: { url: string; anahtar?: string; otomatikSenkron?: boolean }): BulutDurumu {
    if (!ayar || typeof ayar !== 'object') hata('Bulut ayarları geçersiz.');
    const temizUrl = urlDogrula(ayar.url);
    const girilenAnahtar = typeof ayar.anahtar === 'string' ? ayar.anahtar.trim() : '';
    const temizAnahtar = girilenAnahtar || this.ayarlar.anahtar;
    if (!temizAnahtar) {
      hata('Bulut veritabanı erişim anahtarı (Service Role Key) gerekli.');
    }
    if (/[\r\n\0]/.test(temizAnahtar)) {
      hata('Erişim anahtarı geçersiz karakter içeriyor.');
    }
    const otomatikSenkron =
      typeof ayar.otomatikSenkron === 'boolean' ? ayar.otomatikSenkron : this.ayarlar.otomatikSenkron;

    this.ayarlar = {
      url: temizUrl,
      anahtar: temizAnahtar,
      otomatikSenkron,
    };
    this.sonHata = null;
    this.durumuSakla();
    return this.durum();
  }

  async baglantiTesti(): Promise<{ tamam: boolean; mesaj: string; uzakSemaSurumu: number | null }> {
    this.etkinKontrol();
    let yanit: Response;
    try {
      yanit = await fetch(`${this.ayarlar.url}/rest/v1/sema?select=surum&limit=1`, {
        method: 'GET',
        headers: this.istekBasliklari(),
      });
    } catch (e: unknown) {
      const hataMesaji = e instanceof Error ? e.message : 'Ağ hatası';
      const mesaj = `Bulut sunucusuna ulaşılamadı: ${hataMesaji}`;
      this.hataKaydet(mesaj);
      return hata(mesaj);
    }

    if (!yanit.ok) {
      return this.yanitHatasi(yanit, 'Bulut bağlantı testi');
    }

    const veri = (await yanit.json()) as Array<{ surum?: number }>;
    const uzakSemaSurumu =
      Array.isArray(veri) && veri.length > 0 && veri[0]?.surum !== undefined
        ? Number(veri[0].surum)
        : null;

    this.sonHata = null;
    this.durumuSakla();
    return {
      tamam: true,
      mesaj:
        uzakSemaSurumu !== null
          ? `Bulut bağlantısı başarılı (Şema sürümü: ${uzakSemaSurumu}).`
          : 'Bulut bağlantısı başarılı (Tablolar hazır, veri bekleniyor).',
      uzakSemaSurumu,
    };
  }

  async bulutaGonder(): Promise<{ tamam: boolean; tabloSayisi: number; satirSayisi: number; zaman: string }> {
    this.etkinKontrol();
    let satirSayisi = 0;

    for (const tablo of POSTGRES_TABLOLAR) {
      const sorgu =
        tablo === 'ayar'
          ? `SELECT * FROM ayar WHERE anahtar <> '${AYAR_ANAHTARI}'`
          : `SELECT * FROM "${tablo}"`;
      const hamSatirlar = this.magaza.db.prepare(sorgu).all() as Array<Record<string, unknown>>;
      if (hamSatirlar.length === 0) continue;

      const satirlar = hamSatirlar.map((s) => satirSerilestir(tablo, s));
      const anahtarlar = POSTGRES_TABLO_ANAHTARLARI[tablo];
      const hedef = `${this.ayarlar.url}/rest/v1/${tablo}?on_conflict=${anahtarlar.join(',')}`;

      let yanit: Response;
      try {
        yanit = await fetch(hedef, {
          method: 'POST',
          headers: this.istekBasliklari({
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=minimal',
          }),
          body: JSON.stringify(satirlar),
        });
      } catch (e: unknown) {
        const hataMesaji = e instanceof Error ? e.message : 'Bilinmeyen hata';
        const mesaj = `Buluta gönderim sırasında ağ hatası (${tablo}): ${hataMesaji}`;
        this.hataKaydet(mesaj);
        return hata(mesaj);
      }

      if (!yanit.ok) {
        return this.yanitHatasi(yanit, `"${tablo}" tablosu gönderimi`);
      }

      satirSayisi += satirlar.length;
    }

    const zaman = new Date().toISOString();
    this.sonSenkronZaman = zaman;
    this.sonSenkronYonu = 'gonder';
    this.sonHata = null;
    this.durumuSakla();

    return {
      tamam: true,
      tabloSayisi: POSTGRES_TABLOLAR.length,
      satirSayisi,
      zaman,
    };
  }

  async buluttanYukle(): Promise<{ tamam: boolean; tabloSayisi: number; satirSayisi: number; zaman: string }> {
    this.etkinKontrol();
    const uzakTablolar: Record<string, Array<Record<string, unknown>>> = {};

    for (const tablo of POSTGRES_TABLOLAR) {
      const hedef = `${this.ayarlar.url}/rest/v1/${tablo}?select=*`;
      let yanit: Response;
      try {
        yanit = await fetch(hedef, {
          method: 'GET',
          headers: this.istekBasliklari(),
        });
      } catch (e: unknown) {
        const hataMesaji = e instanceof Error ? e.message : 'Bilinmeyen hata';
        const mesaj = `Buluttan veri çekilirken ağ hatası (${tablo}): ${hataMesaji}`;
        this.hataKaydet(mesaj);
        return hata(mesaj);
      }

      if (!yanit.ok) {
        return this.yanitHatasi(yanit, `"${tablo}" tablosu çekimi`);
      }

      const veri = (await yanit.json()) as unknown;
      if (!Array.isArray(veri)) {
        const mesaj = `"${tablo}" tablosu için geçersiz yanıt alındı.`;
        this.hataKaydet(mesaj);
        return hata(mesaj);
      }
      uzakTablolar[tablo] = veri as Array<Record<string, unknown>>;
    }

    const semaSatirlari = uzakTablolar.sema ?? [];
    if (semaSatirlari.length > 0) {
      const uzakSurum = Number(semaSatirlari[0]?.surum ?? 0);
      if (!Number.isInteger(uzakSurum) || uzakSurum <= 0) {
        const mesaj = 'Buluttaki şema sürümü geçersiz.';
        this.hataKaydet(mesaj);
        hata(mesaj);
      }
      if (uzakSurum > GUNCEL_SEMA_SURUMU) {
        const mesaj = `Buluttaki veritabanı sürümü (${uzakSurum}) bu uygulamadan (${GUNCEL_SEMA_SURUMU}) daha yeni.`;
        this.hataKaydet(mesaj);
        hata(mesaj);
      }
    }

    const db = this.magaza.db;
    let satirSayisi = 0;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('PRAGMA defer_foreign_keys = ON');
      const tetikleyiciler = db
        .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND sql IS NOT NULL")
        .all() as Array<{ name: string; sql: string }>;

      for (const t of tetikleyiciler) {
        db.exec(`DROP TRIGGER IF EXISTS "${t.name.replace(/"/g, '""')}"`);
      }

      for (const tablo of POSTGRES_TABLOLAR) {
        const satirlar = uzakTablolar[tablo] ?? [];
        if (satirlar.length === 0) continue;

        if (tablo === 'sema') {
          db.prepare('DELETE FROM sema').run();
          db.prepare('INSERT INTO sema (surum) VALUES (?)').run(GUNCEL_SEMA_SURUMU);
          satirSayisi += satirlar.length;
          continue;
        }

        const kolonBilgisi = db.prepare(`PRAGMA table_info("${tablo}")`).all() as Array<{ name: string }>;
        const kolonlar = kolonBilgisi.map((k) => k.name);
        const kolonListesi = kolonlar.map((k) => `"${k}"`).join(', ');
        const yerTutucular = kolonlar.map(() => '?').join(', ');
        const ekleKomutu = db.prepare(
          `INSERT OR REPLACE INTO "${tablo}" (${kolonListesi}) VALUES (${yerTutucular})`,
        );

        for (const satir of satirlar) {
          if (tablo === 'ayar' && satir.anahtar === AYAR_ANAHTARI) {
            continue;
          }

          if (tablo === 'urun') {
            const yeniId = String(satir.id);
            const barkod = String(satir.barkod);
            const lotAnahtar =
              satir.lot_anahtar === undefined || satir.lot_anahtar === null
                ? null
                : String(satir.lot_anahtar);
            const cakisanlar = db
              .prepare(
                'SELECT id FROM urun WHERE id <> ? AND (barkod = ? OR (lot_anahtar IS NOT NULL AND lot_anahtar = ?))',
              )
              .all(yeniId, barkod, lotAnahtar) as Array<{ id: string }>;

            for (const c of cakisanlar) {
              db.prepare('UPDATE stok_hareket SET urun_id = ? WHERE urun_id = ?').run(yeniId, c.id);
              db.prepare('UPDATE iade_bag SET urun_id = ? WHERE urun_id = ?').run(yeniId, c.id);
              db.prepare('UPDATE sayim_kalem SET urun_id = ? WHERE urun_id = ?').run(yeniId, c.id);
              db.prepare('UPDATE urun_silme SET urun_id = ? WHERE urun_id = ?').run(yeniId, c.id);
              db.prepare('DELETE FROM urun WHERE id = ?').run(c.id);
            }
          }

          const degerler = kolonlar.map((k) => degerCoz(tablo, k, satir[k]));
          ekleKomutu.run(...degerler);
          satirSayisi += 1;
        }
      }

      for (const t of tetikleyiciler) {
        db.exec(t.sql);
      }

      db.exec('COMMIT');
    } catch (e: unknown) {
      db.exec('ROLLBACK');
      const hataMesaji = e instanceof Error ? e.message : 'Veritabanı hatası';
      const mesaj = `Buluttan yükleme başarısız: ${hataMesaji}`;
      this.hataKaydet(mesaj);
      throw e;
    }

    const zaman = new Date().toISOString();
    this.sonSenkronZaman = zaman;
    this.sonSenkronYonu = 'yukle';
    this.sonHata = null;
    this.durumuSakla();
    this.magaza.piyasaDegisiminiBildir();

    return {
      tamam: true,
      tabloSayisi: POSTGRES_TABLOLAR.length,
      satirSayisi,
      zaman,
    };
  }

  degisiklikBildir(): void {
    if (!this.ayarlar.url || !this.ayarlar.anahtar || !this.ayarlar.otomatikSenkron) return;
    if (this.senkronDevamEdiyor) {
      this.bekleyenSenkron = true;
      return;
    }
    this.senkronDevamEdiyor = true;
    queueMicrotask(async () => {
      try {
        do {
          this.bekleyenSenkron = false;
          await this.bulutaGonder();
        } while (this.bekleyenSenkron);
      } catch {
        // Arka plan senkronizasyon hatası sonHata alanına yazılır; ana işlemi düşürmez.
      } finally {
        this.senkronDevamEdiyor = false;
      }
    });
  }
}
