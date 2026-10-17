import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { SQLInputValue } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { gecerliSemaAdiMi } from '../shared/lisans';
import { hata } from '../shared/sayi';
import type { Magaza } from './magaza';
import {
  type PgBaglantiBilgisi,
  pgDeger,
  pgSorgu,
  supabasePoolerCozumle,
} from './postgresIstemci';
import { POSTGRES_TABLOLAR, POSTGRES_TABLO_ANAHTARLARI, postgresSemaSql } from './postgresSema';
import { GUNCEL_SEMA_SURUMU } from './sema';

export interface BulutAyarlari {
  url: string;
  anahtar: string;
  otomatikSenkron: boolean;
  semaAdi?: string;
}

export interface BulutDurumu {
  etkin: boolean;
  url: string | null;
  otomatikSenkron: boolean;
  semaAdi: string;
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
  semaAdi?: string;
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
  if (u.protocol === 'postgresql:' || u.protocol === 'postgres:') {
    const eslesme = /^(?:db\.)?([a-z0-9-]+)\.supabase\.co$/i.exec(u.hostname);
    if (eslesme) {
      return `https://${eslesme[1].toLowerCase()}.supabase.co`;
    }
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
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

function semaAdiDogrula(ham?: string): string {
  if (ham === undefined || ham === null) return 'public';
  const temiz = String(ham).trim();
  if (!temiz) return 'public';
  if (!gecerliSemaAdiMi(temiz)) {
    return hata('Geçersiz PostgreSQL şema adı.');
  }
  return temiz;
}

export function databseTxtOku(ozelYol?: string): { url: string; anahtar: string } | null {
  const adayYollar: string[] = [];
  if (ozelYol) {
    adayYollar.push(ozelYol);
  } else {
    try {
      adayYollar.push(fileURLToPath(new URL('../../databse.txt', import.meta.url)));
    } catch {
      // import.meta.url çözülemezse çalışma dizini adaylarına bakılır.
    }
    adayYollar.push(resolve(process.cwd(), 'databse.txt'));
    adayYollar.push(resolve(process.cwd(), 'uygulama', 'databse.txt'));
  }

  for (const yol of adayYollar) {
    if (!existsSync(yol)) continue;
    try {
      const satirlar = readFileSync(yol, 'utf8')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (satirlar.length < 2) continue;
      const urlSatiri = satirlar.find((s) => /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(s));
      const ilkSatir = satirlar[0];
      if (urlSatiri && ilkSatir && !ilkSatir.startsWith('http')) {
        return { url: urlDogrula(urlSatiri), anahtar: ilkSatir };
      }
    } catch {
      // Okunamayan dosya yoksayılır.
    }
  }
  return null;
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
    semaAdi: 'public',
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
        if (typeof kayitli.semaAdi === 'string' && kayitli.semaAdi.trim()) {
          this.ayarlar.semaAdi = semaAdiDogrula(kayitli.semaAdi);
        }
        this.sonSenkronZaman = kayitli.sonSenkronZaman ?? null;
        this.sonSenkronYonu = kayitli.sonSenkronYonu ?? null;
        this.sonHata = kayitli.sonHata ?? null;
      } catch {
        // Bozuk yerel kayıt varsa ortam değişkenlerine veya varsayılana dönülür.
      }
    }

    const ortamUrl = process.env.SUPABASE_URL?.trim();
    const ortamAnahtar = (
      process.env.SUPABASE_ANAHTAR ||
      process.env.SUPABASE_DB_PASSWORD ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      ''
    ).trim();

    if (!this.ayarlar.url && ortamUrl) {
      try {
        this.ayarlar.url = urlDogrula(ortamUrl);
      } catch {
        // Geçersiz ortam değişkeni yoksayılır.
      }
    }
    if (!this.ayarlar.anahtar && ortamAnahtar) {
      this.ayarlar.anahtar = ortamAnahtar;
    }
    if (!satir?.deger && this.ayarlar.url && this.ayarlar.anahtar) {
      this.ayarlar.otomatikSenkron = process.env.SUPABASE_OTOMATIK_SENKRON !== '0';
    }
    if (
      !this.ayarlar.url &&
      !this.ayarlar.anahtar &&
      !baslangic &&
      this.magaza.yol !== ':memory:' &&
      !process.env.VITEST
    ) {
      const dosyaBilgisi = databseTxtOku();
      if (dosyaBilgisi) {
        this.ayarlar = {
          url: dosyaBilgisi.url,
          anahtar: dosyaBilgisi.anahtar,
          otomatikSenkron: true,
          semaAdi: this.ayarlar.semaAdi || 'public',
        };
        this.durumuSakla();
      }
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
      if (baslangic.semaAdi !== undefined) {
        this.ayarlar.semaAdi = semaAdiDogrula(baslangic.semaAdi);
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
      semaAdi: this.ayarlar.semaAdi || 'public',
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

  private tabloSatirlari(tablo: string): Array<Record<string, unknown>> {
    const sorgu =
      tablo === 'ayar'
        ? `SELECT * FROM ayar WHERE anahtar <> '${AYAR_ANAHTARI}'`
        : tablo === 'kur_gecmis'
          ? 'SELECT * FROM (SELECT * FROM "kur_gecmis" ORDER BY id DESC LIMIT 400) ORDER BY id ASC'
          : `SELECT * FROM "${tablo}"`;
    return this.magaza.db.prepare(sorgu).all() as Array<Record<string, unknown>>;
  }

  private yerelKayitSayisiHesapla(): number {
    let toplam = 0;
    for (const tablo of POSTGRES_TABLOLAR) {
      const sorgu =
        tablo === 'ayar'
          ? `SELECT COUNT(*) AS n FROM ayar WHERE anahtar <> '${AYAR_ANAHTARI}'`
          : tablo === 'kur_gecmis'
            ? 'SELECT COUNT(*) AS n FROM (SELECT 1 FROM "kur_gecmis" LIMIT 400)'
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

  private dogrudanPgModuMu(): boolean {
    if (
      this.ayarlar.url.startsWith('http://127.0.0.1') ||
      this.ayarlar.url.startsWith('http://localhost') ||
      this.ayarlar.url.startsWith('http://[::1]')
    ) {
      return false;
    }
    if (/^(eyJ|sb_secret_|sb_publishable_|sbp_|test-|service-|gizli-|super-gizli-)/i.test(this.ayarlar.anahtar)) {
      return false;
    }
    if (
      this.ayarlar.url.startsWith('postgresql://') ||
      this.ayarlar.url.startsWith('postgres://')
    ) {
      return true;
    }
    return /^https:\/\/([a-z0-9-]+)\.supabase\.co$/i.test(this.ayarlar.url);
  }

  private async pgBaglantiHazirla(): Promise<PgBaglantiBilgisi> {
    if (
      this.ayarlar.url.startsWith('postgresql://') ||
      this.ayarlar.url.startsWith('postgres://')
    ) {
      const u = new URL(this.ayarlar.url);
      return {
        host: u.hostname,
        port: u.port ? Number(u.port) : 5432,
        kullanici: decodeURIComponent(u.username || 'postgres'),
        parola: this.ayarlar.anahtar,
        veritabani: u.pathname.replace(/^\/+/, '') || 'postgres',
      };
    }
    const eslesme = /^https:\/\/([a-z0-9-]+)\.supabase\.co$/i.exec(this.ayarlar.url);
    if (!eslesme) {
      return hata('Supabase proje referansı URL adresinden çözümlenemedi.');
    }
    const havuz = await supabasePoolerCozumle(eslesme[1].toLowerCase());
    return {
      host: havuz.host,
      port: havuz.port,
      kullanici: havuz.kullanici,
      parola: this.ayarlar.anahtar,
      veritabani: 'postgres',
    };
  }

  private aktifSemaAdi(): string {
    const aday = this.ayarlar.semaAdi?.trim();
    return aday && gecerliSemaAdiMi(aday) ? aday : 'public';
  }

  private pgSearchPathSql(): string {
    const sema = this.aktifSemaAdi();
    return sema === 'public' ? '' : `SET search_path TO "${sema}";\n`;
  }

  private async pgSemaKuruluMuKontrolEt(baglanti: PgBaglantiBilgisi): Promise<void> {
    const sema = this.aktifSemaAdi();
    const kontrol = await pgSorgu(baglanti, `SELECT to_regclass('${sema}.sema') AS tablo;`);
    if (!kontrol[0]?.tablo) {
      await pgSorgu(baglanti, postgresSemaSql(sema));
    }
  }

  private istekBasliklari(ek?: Record<string, string>): Record<string, string> {
    const sema = this.aktifSemaAdi();
    const basliklar: Record<string, string> = {
      apikey: this.ayarlar.anahtar,
      Authorization: `Bearer ${this.ayarlar.anahtar}`,
      Accept: 'application/json',
    };
    if (sema !== 'public') {
      basliklar['Accept-Profile'] = sema;
      basliklar['Content-Profile'] = sema;
    }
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

  ayarlarOku(): BulutAyarlari {
    return {
      url: this.ayarlar.url,
      anahtar: this.ayarlar.anahtar,
      otomatikSenkron: this.ayarlar.otomatikSenkron,
      semaAdi: this.aktifSemaAdi(),
    };
  }

  durum(): BulutDurumu {
    return {
      etkin: Boolean(this.ayarlar.url && this.ayarlar.anahtar),
      url: this.ayarlar.url || null,
      otomatikSenkron: this.ayarlar.otomatikSenkron,
      semaAdi: this.aktifSemaAdi(),
      tabloSayisi: POSTGRES_TABLOLAR.length,
      sonSenkronZaman: this.sonSenkronZaman,
      sonSenkronYonu: this.sonSenkronYonu,
      sonHata: this.sonHata,
      yerelKayitSayisi: this.yerelKayitSayisiHesapla(),
    };
  }

  ayarlariKaydet(ayar: {
    url: string;
    anahtar?: string;
    otomatikSenkron?: boolean;
    semaAdi?: string;
  }): BulutDurumu {
    if (!ayar || typeof ayar !== 'object') hata('Bulut ayarları geçersiz.');
    const temizUrl = urlDogrula(ayar.url);
    const girilenAnahtar = typeof ayar.anahtar === 'string' ? ayar.anahtar.trim() : '';
    const temizAnahtar = girilenAnahtar || this.ayarlar.anahtar;
    if (!temizAnahtar) {
      hata('Bulut veritabanı erişim anahtarı (Service Role Key veya Veritabanı Parolası) gerekli.');
    }
    if (/[\r\n\0]/.test(temizAnahtar)) {
      hata('Erişim anahtarı geçersiz karakter içeriyor.');
    }
    const otomatikSenkron =
      typeof ayar.otomatikSenkron === 'boolean' ? ayar.otomatikSenkron : this.ayarlar.otomatikSenkron;
    const semaAdi =
      ayar.semaAdi !== undefined ? semaAdiDogrula(ayar.semaAdi) : this.aktifSemaAdi();

    this.ayarlar = {
      url: temizUrl,
      anahtar: temizAnahtar,
      otomatikSenkron,
      semaAdi,
    };
    this.sonHata = null;
    this.durumuSakla();
    return this.durum();
  }

  async baglantiTesti(): Promise<{ tamam: boolean; mesaj: string; uzakSemaSurumu: number | null }> {
    this.etkinKontrol();

    if (this.dogrudanPgModuMu()) {
      try {
        const baglanti = await this.pgBaglantiHazirla();
        await this.pgSemaKuruluMuKontrolEt(baglanti);
        const satirlar = await pgSorgu(
          baglanti,
          `${this.pgSearchPathSql()}SELECT surum FROM sema ORDER BY surum DESC LIMIT 1;`,
        );
        const uzakSemaSurumu =
          satirlar.length > 0 && satirlar[0]?.surum !== null && satirlar[0]?.surum !== undefined
            ? Number(satirlar[0].surum)
            : null;
        this.sonHata = null;
        this.durumuSakla();
        return {
          tamam: true,
          mesaj: `Supabase PostgreSQL bağlantısı başarılı (${baglanti.host}, Şema sürümü: ${uzakSemaSurumu ?? GUNCEL_SEMA_SURUMU}).`,
          uzakSemaSurumu,
        };
      } catch (e: unknown) {
        const hataMesaji = e instanceof Error ? e.message : 'PostgreSQL bağlantı hatası';
        this.hataKaydet(hataMesaji);
        return hata(hataMesaji);
      }
    }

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

  private pgGonderimSqlOlustur(): { sql: string; satirSayisi: number } {
    const degismezTablolar: Record<string, true> = {
      sema: true,
      kur_gecmis: true,
      denetim: true,
      fis: true,
      hareket: true,
      stok_hareket: true,
      alis_maliyeti: true,
      stok_maliyet: true,
      iade_bag: true,
      degisim_bag: true,
      cari_tahsis: true,
      tahsis_iptal: true,
      cari_vade: true,
      kapanis: true,
      kapanis_olay: true,
      pos_tahsilat: true,
      pos_taksit: true,
      pos_yatis: true,
      gider_kaydi: true,
      sabit_gider_donem: true,
      belge_eki: true,
      belge_eki_olay: true,
      sayim: true,
      urun_silme: true,
    };
    const sekansTablolar: Record<string, true> = {
      kur_gecmis: true,
      denetim: true,
      hareket: true,
      stok_hareket: true,
      cari_vade: true,
      kapanis_olay: true,
      belge_eki_olay: true,
    };
    const sema = this.aktifSemaAdi();
    const komutlar: string[] =
      sema === 'public' ? ['BEGIN;'] : [`SET search_path TO "${sema}";`, 'BEGIN;'];
    const sonradanTersFisler: Array<{ id: string; tersFisId: string }> = [];
    const sonradanKapaliSayimlar: Array<Record<string, unknown>> = [];
    let satirSayisi = 0;

    for (const tablo of POSTGRES_TABLOLAR) {
      const satirlar = this.tabloSatirlari(tablo);
      if (satirlar.length === 0) continue;

      const kolonBilgisi = this.magaza.db
        .prepare(`PRAGMA table_info("${tablo}")`)
        .all() as Array<{ name: string }>;
      const kolonlar = kolonBilgisi.map((k) => k.name);
      const kolonListesi = kolonlar.map((k) => `"${k}"`).join(', ');
      const pkKolonlar = POSTGRES_TABLO_ANAHTARLARI[tablo];
      const pkListesi = pkKolonlar.map((k) => `"${k}"`).join(', ');
      const guncellenebilirKolonlar = kolonlar.filter((k) => {
        if (pkKolonlar.includes(k)) return false;
        if (tablo === 'para_hesabi' && (k === 'tur' || k === 'zaman')) return false;
        if (tablo === 'gider_kategori' && k === 'tur') return false;
        return true;
      });
      const degerDemetleri: string[] = [];

      for (const satir of satirlar) {
        if (tablo === 'urun') {
          const idDeger = pgDeger(satir.id);
          const barkodDeger = pgDeger(satir.barkod);
          const lotKosul =
            satir.lot_anahtar !== null && satir.lot_anahtar !== undefined
              ? ` OR (u.lot_anahtar IS NOT NULL AND u.lot_anahtar = ${pgDeger(satir.lot_anahtar)})`
              : '';
          komutlar.push(
            `DELETE FROM "urun" u WHERE u.id <> ${idDeger} AND (u.barkod = ${barkodDeger}${lotKosul}) AND NOT EXISTS (SELECT 1 FROM "stok_hareket" s WHERE s.urun_id = u.id) AND NOT EXISTS (SELECT 1 FROM "iade_bag" i WHERE i.urun_id = u.id) AND NOT EXISTS (SELECT 1 FROM "sayim_kalem" k WHERE k.urun_id = u.id) AND NOT EXISTS (SELECT 1 FROM "urun_silme" d WHERE d.urun_id = u.id);`,
          );
        }

        const islenecek: Record<string, unknown> = { ...satir };
        if (tablo === 'fis' && islenecek.ters_fis_id) {
          sonradanTersFisler.push({
            id: String(islenecek.id),
            tersFisId: String(islenecek.ters_fis_id),
          });
          islenecek.ters_fis_id = null;
        }
        if (tablo === 'sayim' && islenecek.durum !== 'acik') {
          sonradanKapaliSayimlar.push({ ...satir });
          islenecek.durum = 'acik';
        }

        const degerListesi = kolonlar
          .map((k) => pgDeger(islenecek[k], tablo === 'belge_eki' && k === 'icerik'))
          .join(', ');

        degerDemetleri.push(`(${degerListesi})`);
        satirSayisi += 1;
      }

      const onConflictSonEk =
        guncellenebilirKolonlar.length === 0 || degismezTablolar[tablo]
          ? `ON CONFLICT (${pkListesi}) DO NOTHING;`
          : `ON CONFLICT (${pkListesi}) DO UPDATE SET ${guncellenebilirKolonlar
              .map((k) => `"${k}" = EXCLUDED."${k}"`)
              .join(', ')};`;

      for (let i = 0; i < degerDemetleri.length; i += 200) {
        const parca = degerDemetleri.slice(i, i + 200);
        komutlar.push(
          `INSERT INTO "${tablo}" (${kolonListesi}) VALUES ${parca.join(', ')} ${onConflictSonEk}`,
        );
      }
      if (sekansTablolar[tablo]) {
        komutlar.push(
          `SELECT setval(pg_get_serial_sequence('"${tablo}"', 'id'), COALESCE((SELECT MAX(id) FROM "${tablo}"), 1), true);`,
        );
      }
      if (tablo === 'fis' && sonradanTersFisler.length > 0) {
        for (const tf of sonradanTersFisler) {
          komutlar.push(
            `UPDATE "fis" SET "ters_fis_id" = ${pgDeger(tf.tersFisId)} WHERE "id" = ${pgDeger(tf.id)} AND "ters_fis_id" IS NULL;`,
          );
        }
      }
      if (tablo === 'sayim_kalem' && sonradanKapaliSayimlar.length > 0) {
        for (const ks of sonradanKapaliSayimlar) {
          komutlar.push(
            `UPDATE "sayim" SET "aciklama" = ${pgDeger(ks.aciklama)}, "durum" = ${pgDeger(ks.durum)}, "bitis" = ${pgDeger(ks.bitis)}, "bitiren_id" = ${pgDeger(ks.bitiren_id)}, "bitiren_ad" = ${pgDeger(ks.bitiren_ad)}, "sonuc" = ${pgDeger(ks.sonuc)} WHERE "id" = ${pgDeger(ks.id)} AND "durum" = 'acik';`,
          );
        }
        sonradanKapaliSayimlar.length = 0;
      }
    }

    for (const ks of sonradanKapaliSayimlar) {
      komutlar.push(
        `UPDATE "sayim" SET "aciklama" = ${pgDeger(ks.aciklama)}, "durum" = ${pgDeger(ks.durum)}, "bitis" = ${pgDeger(ks.bitis)}, "bitiren_id" = ${pgDeger(ks.bitiren_id)}, "bitiren_ad" = ${pgDeger(ks.bitiren_ad)}, "sonuc" = ${pgDeger(ks.sonuc)} WHERE "id" = ${pgDeger(ks.id)} AND "durum" = 'acik';`,
      );
    }

    komutlar.push('COMMIT;');
    return { sql: komutlar.join('\n'), satirSayisi };
  }

  async bulutaGonder(): Promise<{ tamam: boolean; tabloSayisi: number; satirSayisi: number; zaman: string }> {
    this.etkinKontrol();

    if (this.dogrudanPgModuMu()) {
      try {
        const baglanti = await this.pgBaglantiHazirla();
        await this.pgSemaKuruluMuKontrolEt(baglanti);
        const { sql, satirSayisi } = this.pgGonderimSqlOlustur();
        await pgSorgu(baglanti, sql);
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
      } catch (e: unknown) {
        const hataMesaji = e instanceof Error ? e.message : 'PostgreSQL gönderim hatası';
        this.hataKaydet(hataMesaji);
        return hata(hataMesaji);
      }
    }

    let satirSayisi = 0;

    for (const tablo of POSTGRES_TABLOLAR) {
      const hamSatirlar = this.tabloSatirlari(tablo);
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

  private uzakTablolariYerelVeritabaninaUygula(
    uzakTablolar: Record<string, Array<Record<string, unknown>>>,
  ): { tamam: boolean; tabloSayisi: number; satirSayisi: number; zaman: string } {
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

  async buluttanYukle(): Promise<{ tamam: boolean; tabloSayisi: number; satirSayisi: number; zaman: string }> {
    this.etkinKontrol();

    if (this.dogrudanPgModuMu()) {
      let uzakTablolar: Record<string, Array<Record<string, unknown>>> = {};
      try {
        const baglanti = await this.pgBaglantiHazirla();
        await this.pgSemaKuruluMuKontrolEt(baglanti);
        const parcalar = POSTGRES_TABLOLAR.map((tablo) => {
          if (tablo === 'belge_eki') {
            return `'belge_eki', COALESCE((SELECT json_agg(json_build_object('id', b.id, 'fis_id', b.fis_id, 'ad', b.ad, 'mime', b.mime, 'boyut', b.boyut, 'sha256', b.sha256, 'icerik', '\\x' || encode(b.icerik, 'hex'), 'aciklama', b.aciklama, 'zaman', b.zaman, 'kullanici_id', b.kullanici_id, 'kullanici_ad', b.kullanici_ad)) FROM "belge_eki" b), '[]'::json)`;
          }
          return `'${tablo}', COALESCE((SELECT json_agg(t) FROM "${tablo}" t), '[]'::json)`;
        });
        const sql = `${this.pgSearchPathSql()}SELECT json_build_object(${parcalar.join(', ')}) AS veri;`;
        const sonuc = await pgSorgu(baglanti, sql);
        const hamJson = sonuc[0]?.veri;
        if (!hamJson) {
          return hata('Bulut veritabanından tablo verileri okunamadı.');
        }
        uzakTablolar = JSON.parse(hamJson) as Record<string, Array<Record<string, unknown>>>;
      } catch (e: unknown) {
        const hataMesaji = e instanceof Error ? e.message : 'PostgreSQL çekim hatası';
        this.hataKaydet(hataMesaji);
        return hata(hataMesaji);
      }
      return this.uzakTablolariYerelVeritabaninaUygula(uzakTablolar);
    }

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

    return this.uzakTablolariYerelVeritabaninaUygula(uzakTablolar);
  }

  async baslangictaSenkronizeEt(): Promise<{ yuklendi: boolean; satirSayisi: number }> {
    if (!this.ayarlar.url || !this.ayarlar.anahtar) {
      return { yuklendi: false, satirSayisi: 0 };
    }
    const kullaniciVarMi = Boolean(
      this.magaza.db.prepare('SELECT 1 FROM kullanici LIMIT 1').get(),
    );
    const bulutSunucuMu =
      process.env.KUYUMCU_BULUT_SUNUCU === '1' ||
      process.env.RENDER === 'true' ||
      Boolean(process.env.RAILWAY_ENVIRONMENT);
    if (!kullaniciVarMi || bulutSunucuMu) {
      const sonuc = await this.buluttanYukle();
      return { yuklendi: true, satirSayisi: sonuc.satirSayisi };
    }
    return { yuklendi: false, satirSayisi: 0 };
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
