import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BelgeEkleri } from '../src/server/belgeEkleri';
import { BulutVeritabani } from '../src/server/bulutVeritabani';
import { Kimlik } from '../src/server/kimlik';
import { Magaza } from '../src/server/magaza';
import { pgDeger } from '../src/server/postgresIstemci';
import { POSTGRES_TABLOLAR, POSTGRES_TABLO_ANAHTARLARI, postgresSemaSql } from '../src/server/postgresSema';

interface SahtePostgrest {
  url: string;
  tablolar: Record<string, Array<Record<string, unknown>>>;
  kapat: () => Promise<void>;
}

async function sahtePostgrestBaslat(beklenenAnahtar = 'test-service-role-key'): Promise<SahtePostgrest> {
  const tablolar: Record<string, Array<Record<string, unknown>>> = {};
  for (const t of POSTGRES_TABLOLAR) {
    tablolar[t] = t === 'sema' ? [{ surum: 15 }] : [];
  }

  const sunucu: Server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const apiKey = req.headers.apikey;
    const auth = req.headers.authorization;
    if (apiKey !== beklenenAnahtar || auth !== `Bearer ${beklenenAnahtar}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Yetkisiz erişim anahtarı.' }));
      return;
    }

    const u = new URL(req.url ?? '/', 'http://127.0.0.1');
    const eslesme = /^\/rest\/v1\/([a-z_]+)$/.exec(u.pathname);
    if (!eslesme) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Tablo bulunamadı.' }));
      return;
    }

    const tablo = eslesme[1];
    if (!(tablo in tablolar)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: `Bilinmeyen tablo: ${tablo}` }));
      return;
    }

    if (req.method === 'GET') {
      const mevcut = tablolar[tablo] ?? [];
      const limitParam = u.searchParams.get('limit');
      const sonuc = limitParam ? mevcut.slice(0, Number(limitParam)) : mevcut;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(sonuc));
      return;
    }

    if (req.method === 'POST') {
      const parcalar: Buffer[] = [];
      req.on('data', (parca: Buffer) => parcalar.push(parca));
      req.on('end', () => {
        const ham = Buffer.concat(parcalar).toString('utf8');
        const gelen = JSON.parse(ham) as Array<Record<string, unknown>>;
        const onConflict = (u.searchParams.get('on_conflict') ?? '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const anahtarlar = onConflict.length > 0 ? onConflict : POSTGRES_TABLO_ANAHTARLARI[tablo] ?? [];
        const hedefListe = tablolar[tablo];

        for (const yeniSatir of gelen) {
          const indeks = hedefListe.findIndex((mevcut) =>
            anahtarlar.every((k) => String(mevcut[k]) === String(yeniSatir[k])),
          );
          if (indeks >= 0) {
            hedefListe[indeks] = yeniSatir;
          } else {
            hedefListe.push(yeniSatir);
          }
        }

        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end('');
      });
      return;
    }

    res.writeHead(405, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Yöntem desteklenmiyor.' }));
  });

  await new Promise<void>((resolve) => {
    sunucu.listen(0, '127.0.0.1', () => resolve());
  });
  const adres = sunucu.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${adres.port}`,
    tablolar,
    kapat: () =>
      new Promise<void>((resolve, reject) => {
        sunucu.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

describe('PostgreSQL şeması ve BulutVeritabani senkronizasyonu', () => {
  let kaynakMagaza: Magaza;
  let hedefMagaza: Magaza;

  beforeEach(() => {
    kaynakMagaza = new Magaza(':memory:');
    hedefMagaza = new Magaza(':memory:');
  });

  afterEach(() => {
    kaynakMagaza.kapat();
    hedefMagaza.kapat();
  });

  it('POSTGRES_TABLOLAR tüm 36 SQLite tablosunu eksiksiz ve anahtarlarıyla içerir', () => {
    const sqliteTablolar = kaynakMagaza.db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all() as Array<{ name: string }>;

    const sqliteAdlari = sqliteTablolar.map((t) => t.name).sort();
    const postgresAdlari = [...POSTGRES_TABLOLAR].sort();

    expect(POSTGRES_TABLOLAR).toHaveLength(36);
    expect(postgresAdlari).toEqual(sqliteAdlari);

    for (const tablo of POSTGRES_TABLOLAR) {
      const anahtarlar = POSTGRES_TABLO_ANAHTARLARI[tablo];
      expect(Array.isArray(anahtarlar)).toBe(true);
      expect(anahtarlar.length).toBeGreaterThan(0);
    }
  });

  it('postgresSemaSql() 36 tablonun tamamını, RLS kurallarını ve idempotent tetikleyicileri üretir', () => {
    const sql = postgresSemaSql();
    for (const tablo of POSTGRES_TABLOLAR) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${tablo} (`);
      expect(sql).toContain(`ALTER TABLE "${tablo}" ENABLE ROW LEVEL SECURITY;`);
    }
    expect(sql).toContain('DROP TRIGGER IF EXISTS hareket_degismez ON hareket;');
    expect(sql).toContain('CREATE TRIGGER hareket_degismez BEFORE UPDATE ON hareket');
    expect(sql).toContain('DROP TRIGGER IF EXISTS fis_degismez ON fis;');
    expect(sql).toContain('CREATE TRIGGER fis_degismez BEFORE UPDATE ON fis');
    expect(sql).toContain('DROP TRIGGER IF EXISTS fis_kapali_tarih ON fis;');
    expect(sql).toContain('CREATE TRIGGER fis_kapali_tarih BEFORE INSERT ON fis');
    expect(sql).toContain('DROP TRIGGER IF EXISTS sayim_kalem_ekle_kapali ON sayim_kalem;');
    expect(sql).toContain('CREATE TRIGGER sayim_kalem_ekle_kapali BEFORE INSERT ON sayim_kalem');
    expect(sql).toContain('INSERT INTO sema (surum) VALUES (15) ON CONFLICT (surum) DO NOTHING;');
  });

  it('pgDeger() SQL sabitlerini ve bytea verilerini güvenli biçimler', () => {
    expect(pgDeger(null)).toBe('NULL');
    expect(pgDeger(undefined)).toBe('NULL');
    expect(pgDeger(15)).toBe('15');
    expect(pgDeger("O'Reilly & Co")).toBe("'O''Reilly & Co'");
    expect(pgDeger(new Uint8Array([0x25, 0x50, 0x44, 0x46]), true)).toBe("decode('25504446', 'hex')");
    expect(pgDeger('\\x25504446', true)).toBe("decode('25504446', 'hex')");
  });

  it('bulut ayarlarını doğrular, gizli anahtarı sızdırmaz ve genel mağaza ayarlarını bozmaz', () => {
    const bulut = new BulutVeritabani(kaynakMagaza);
    expect(bulut.durum().etkin).toBe(false);
    expect(bulut.durum().tabloSayisi).toBe(36);

    expect(() => bulut.ayarlariKaydet({ url: 'http://ornek-sunucu.com', anahtar: 'gizli' })).toThrow(
      /https:\/\//,
    );
    expect(() => bulut.ayarlariKaydet({ url: 'https://proje.supabase.co', anahtar: '' })).toThrow(
      /anahtar/i,
    );

    const durum = bulut.ayarlariKaydet({
      url: 'https://proje.supabase.co/',
      anahtar: 'super-gizli-anahtar',
      otomatikSenkron: true,
    });

    expect(durum.etkin).toBe(true);
    expect(durum.url).toBe('https://proje.supabase.co');
    expect(durum.otomatikSenkron).toBe(true);
    expect(JSON.stringify(durum)).not.toContain('super-gizli-anahtar');

    // Anahtarı tekrar göndermeden yalnız otomatikSenkron güncellenebilmeli
    const guncel = bulut.ayarlariKaydet({
      url: 'https://proje.supabase.co',
      otomatikSenkron: false,
    });
    expect(guncel.otomatikSenkron).toBe(false);
    expect(kaynakMagaza.ayarlar().dukkanAdi).toBeTruthy();
  });

  it('sahte PostgREST sunucusu üzerinden iki mağaza arasında tam gönderim ve yükleme yapar', async () => {
    const sunucu = await sahtePostgrestBaslat('gizli-test-anahtari');
    try {
      kaynakMagaza.kasaIslem({
        tur: 'acilis',
        hesap: 'KASA',
        birim: 'TRY',
        miktar: '25000.00',
        aciklama: 'Açılış kasası',
      });
      const cari = kaynakMagaza.cariEkle({
        ad: 'Ahmet Kuyumculuk',
        telefon: '05551112233',
        tur: 'musteri',
        notlar: 'Özel müşteri',
      });
      const eklenenUrun = kaynakMagaza.urunEkle({
        barkod: 'BLZ-22-001',
        ad: '22 Ayar Burma Bilezik',
        grupId: null,
        ayar: '22',
        gram: '15.45',
      }).urun;

      kaynakMagaza.cariAcilis({
        cariId: cari.id,
        yon: 'alacak',
        birim: 'HAS',
        miktar: '12.500',
        aciklama: 'Eski hesap devri',
      });

      const fisId = kaynakMagaza.fisler()[0].id;
      const belgeServisi = new BelgeEkleri(kaynakMagaza);
      const pdfBayt = Buffer.from('%PDF-1.4\nBulut senkron testi\n%%EOF');
      const ek = belgeServisi.kaydet(fisId, {
        ad: 'Dekont.pdf',
        base64: pdfBayt.toString('base64'),
        aciklama: 'Kasa açılış dekontu',
      });

      const sayim = kaynakMagaza.sayimAc({ ad: 'Akşam Sayımı', aciklama: 'Vitrin kontrolü' });
      kaynakMagaza.sayimOkut(sayim.id, eklenenUrun.barkod);
      kaynakMagaza.sayimOnayla(sayim.id, { aciklama: 'Tam mutabakat', farkAciklama: '', duzelt: false });

      const kaynakBulut = new BulutVeritabani(kaynakMagaza, {
        url: sunucu.url,
        anahtar: 'gizli-test-anahtari',
        otomatikSenkron: false,
      });

      const testSonucu = await kaynakBulut.baglantiTesti();
      expect(testSonucu.tamam).toBe(true);
      expect(testSonucu.uzakSemaSurumu).toBe(15);

      const gonderim = await kaynakBulut.bulutaGonder();
      expect(gonderim.tamam).toBe(true);
      expect(gonderim.tabloSayisi).toBe(36);
      expect(gonderim.satirSayisi).toBe(kaynakBulut.durum().yerelKayitSayisi);
      expect(kaynakBulut.durum().sonSenkronYonu).toBe('gonder');

      const hedefBulut = new BulutVeritabani(hedefMagaza, {
        url: sunucu.url,
        anahtar: 'gizli-test-anahtari',
        otomatikSenkron: false,
      });

      const yukleme = await hedefBulut.buluttanYukle();
      expect(yukleme.tamam).toBe(true);
      expect(yukleme.tabloSayisi).toBe(36);
      expect(hedefBulut.durum().sonSenkronYonu).toBe('yukle');

      expect(hedefMagaza.bakiyeler()).toEqual(kaynakMagaza.bakiyeler());
      expect(hedefMagaza.cariler()).toEqual(kaynakMagaza.cariler());
      expect(hedefMagaza.urun(eklenenUrun.id).ad).toBe('22 Ayar Burma Bilezik');
      expect(hedefMagaza.fisler()).toEqual(kaynakMagaza.fisler());
      expect(hedefMagaza.sayim(sayim.id).durum).toBe('onaylandi');

      const hedefBelgeler = new BelgeEkleri(hedefMagaza);
      expect(hedefBelgeler.indir(fisId, ek.id).icerik).toEqual(pdfBayt);

      // Yükleme sonrasında SQLite değişmezlik tetikleyicileri aktif kalmalı
      expect(() => hedefMagaza.db.exec('DELETE FROM fis')).toThrow(/Fişler silinemez/);
    } finally {
      await sunucu.kapat();
    }
  });

  it('baslangictaSenkronizeEt() boş mağaza açılışında kullanıcı, ürün ve fişleri buluttan otomatik çeker', async () => {
    const sunucu = await sahtePostgrestBaslat('gizli-test-anahtari');
    try {
      const kimlik = new Kimlik(kaynakMagaza.db);
      kimlik.ekle(
        { ad: 'Bulut Yönetici', giris: 'yonetici', parola: 'Guclu-Parola-123456', rol: 'yonetici' },
        null,
        true,
      );
      const urun = kaynakMagaza.urunEkle({
        barkod: 'BLT-14-001',
        ad: '14 Ayar Kolye',
        grupId: null,
        ayar: '14',
        gram: '4.25',
      }).urun;
      kaynakMagaza.kasaIslem({
        tur: 'acilis',
        hesap: 'KASA',
        birim: 'TRY',
        miktar: '10000.00',
        aciklama: 'Bulut başlangıç kasası',
      });

      const kaynakBulut = new BulutVeritabani(kaynakMagaza, {
        url: sunucu.url,
        anahtar: 'gizli-test-anahtari',
        otomatikSenkron: true,
      });
      await kaynakBulut.bulutaGonder();

      const hedefBulut = new BulutVeritabani(hedefMagaza, {
        url: sunucu.url,
        anahtar: 'gizli-test-anahtari',
        otomatikSenkron: true,
      });

      const ilkSenkron = await hedefBulut.baslangictaSenkronizeEt();
      expect(ilkSenkron.yuklendi).toBe(true);
      expect(ilkSenkron.satirSayisi).toBeGreaterThan(0);

      const hedefKimlik = new Kimlik(hedefMagaza.db);
      expect(hedefKimlik.liste().some((k) => k.giris === 'yonetici')).toBe(true);
      expect(hedefMagaza.urun(urun.id).ad).toBe('14 Ayar Kolye');
      expect(hedefMagaza.bakiyeler().KASA.TRY).toBe('10000.00');

      // Kullanıcılar artık mevcut olduğundan normal yerel açılışta tekrar çekmez
      const ikinciSenkron = await hedefBulut.baslangictaSenkronizeEt();
      expect(ikinciSenkron.yuklendi).toBe(false);
    } finally {
      await sunucu.kapat();
    }
  });
});
