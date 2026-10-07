import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { SEMA } from '../src/server/sema';
import { sayi } from '../src/shared/sayi';

afterEach(() => vi.useRealTimers());

describe('muhasebe temel güvenilirliği', () => {
  it('ayarların Türkçe ondalıklarını fiyat hesaplarına kanonik biçimde kaydeder', () => {
    const m = new Magaza(':memory:');
    try {
      const a = m.ayarlar(); a.ziynetHas.CEYREK = '1,605'; a.gruplar[0].deger = '950,5';
      const kayit = m.ayarlarKaydet(a);
      expect(kayit.ziynetHas.CEYREK).toBe('1.605');
      expect(kayit.gruplar[0].deger).toBe('950.5');
      expect(a.ziynetHas.CEYREK).toBe('1,605');
    } finally { m.kapat(); }
  });
  it('has ondalığını binlik sayıya çevirmeden cari açılışı ve iptalini kaydeder', () => {
    const m = new Magaza(':memory:');
    try {
      expect(sayi('0.036', 'Has').toString()).toBe('0.036');
      expect(sayi('1.500,00', 'TL').toString()).toBe('1500');
      const c = m.cariEkle({ ad: 'Devir', tur: 'musteri' });
      const f = m.cariAcilis({ cariId: c.id, birim: 'HAS', yon: 'alacak', miktar: '0.036', aciklama: 'Önceki defter' });
      expect(m.cariEkstre(c.id).bakiye).toEqual({ HAS: '0.036' });
      expect(m.rapor().kasa).toEqual({});
      expect(m.rapor().stok.toplamHas).toBe('0.000');
      m.ters(f.id);
      expect(m.cariEkstre(c.id).bakiye).toEqual({});
      expect(() => m.ters(f.id)).toThrow(/zaten/);
    } finally { m.kapat(); }
  });

  it('aynı ayarın farklı milyemlerini ayırır ve belirsiz çıkışı reddeder', () => {
    const m = new Magaza(':memory:');
    try {
      const c = m.cariEkle({ ad: 'Hurda', tur: 'musteri' });
      for (const milyem of ['900', '910']) m.cariIslem({ cariId: c.id, yon: 'al', tur: 'hurda', ayar: '22', milyem, miktar: '10' });
      expect(m.rapor().stok.toplamHas).toBe('18.100');
      expect(() => m.cariIslem({ cariId: c.id, yon: 'ver', tur: 'hurda', ayar: '22', miktar: '10' })).toThrow(/partiyi/);
      const u = m.urunler().find(u => u.barkod === 'HURDA-22-900')!;
      m.cariIslem({ cariId: c.id, yon: 'ver', tur: 'hurda', ayar: '22', miktar: '10', stokUrunId: u.id });
      expect(m.cariEkstre(c.id).bakiye).toEqual({ HAS: '-9.100' });
      expect(m.rapor().stok.toplamHas).toBe('9.100');
    } finally { m.kapat(); }
  });

  it('eski kurlarla eksik değerleme toplamı göstermez', () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-10-05T10:00:00Z'));
    const m = new Magaza(':memory:');
    try {
      m.kurKaydet([{ kod: 'HAS', alis: '3950', satis: '4000' }], 'Test');
      m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '4000', aciklama: 'Devir' });
      expect(m.rapor().hasRaporu).toBe('1.000');
      vi.setSystemTime(new Date('2026-10-06T10:00:00Z'));
      expect(m.rapor().hasRaporu).toBeNull();
      expect(m.rapor().hasKalemleri.find(k => k.ad === 'Kasa (nakit)')!.has).toBeNull();
      expect(m.rapor().altinPozisyonu).toBe('0.000');
    } finally { m.kapat(); }
  });

  it('kesinleşmiş fişi ve iptal bağlantısını veritabanında korur', () => {
    const m = new Magaza(':memory:');
    try {
      const f = m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '100', aciklama: 'Devir' });
      for (const sutun of ['ozet', 'kurlar', 'tarih', 'aciklama']) expect(() => m.db.prepare(`UPDATE fis SET ${sutun} = ? WHERE id = ?`).run('sahte', f.id)).toThrow(/değiştirilemez/);
      expect(() => m.db.prepare('UPDATE fis SET ters_fis_id = ? WHERE id = ?').run('olmayan', f.id)).toThrow();
      m.ters(f.id);
      expect(() => m.db.prepare('UPDATE fis SET ters_fis_id = NULL WHERE id = ?').run(f.id)).toThrow();
    } finally { m.kapat(); }
  });

  it('iptali gerçekleştiği günde düşer; önceki satış gününü değiştirmez', () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-10-05T10:00:00Z'));
    const m = new Magaza(':memory:');
    try {
      const { urun } = m.urunEkle({ ad: 'Yüzük', grupId: null, ayar: '14', gram: '2,5', yontem: 'sabit', deger: '1.500,00' });
      expect(urun.gram).toBe('2.5');
      const f = m.satis({ cariId: null, kalemler: [{ urunId: urun.id }], hurdalar: [], odemeler: [{ yontem: 'nakit', birim: 'TRY', miktar: '1500' }], kalanBirimi: 'TRY' });
      vi.setSystemTime(new Date('2026-10-06T10:00:00Z')); m.ters(f.id);
      expect(m.gunSonu('2026-10-05').satisToplam).toBe('1500.00');
      expect(m.gunSonu('2026-10-06').satisToplam).toBe('-1500.00');
      expect(m.gunSonu('2026-10-06').iptalSatisToplam).toBe('1500.00');
    } finally { m.kapat(); }
  });

  it('gün sonunu 1000 fiş sınırından bağımsız hesaplar', () => {
    const m = new Magaza(':memory:');
    try {
      for (let i = 0; i < 1001; i++) m.kasaIslem({ tur: 'gelir', hesap: 'KASA', birim: 'TRY', miktar: '1', aciklama: 'Test' });
      expect(m.gunSonu().fisAdedi).toBe(1001);
      expect(m.gunSonu().hesaplar.KASA.TRY!.net).toBe('1001.00');
    } finally { m.kapat(); }
  }, 20_000);

  it('aynı işlem anahtarıyla eşzamanlı tekrar yalnız bir fiş oluşturur', async () => {
    const m = new Magaza(':memory:'); const app = uygulamaKur(m);
    try {
      const anahtar = randomUUID(); const body = { tur: 'gelir', hesap: 'KASA', birim: 'TRY', miktar: '100', aciklama: 'Tahsilat' };
      const gonder = (payload = body) => app.inject({ method: 'POST', url: '/api/fis/kasa', headers: { 'idempotency-key': anahtar }, payload });
      const [a, b] = await Promise.all([gonder(), gonder()]);
      expect(a.statusCode).toBe(200); expect(b.json()).toEqual(a.json());
      expect(m.fisler({}).length).toBe(1); expect(m.rapor().kasa.TRY).toBe('100.00');
      expect((await gonder({ ...body, miktar: '200' })).statusCode).toBe(400);
      const eksik = await app.inject({ method: 'POST', url: '/api/fis/kasa', payload: body });
      expect(eksik.statusCode).toBe(400);
      for (const payload of [{ ...body, miktar: 100 }, { ...body, sahte: true }, { tur: 'gelir' }]) {
        expect((await app.inject({ method: 'POST', url: '/api/fis/kasa', headers: { 'idempotency-key': randomUUID() }, payload })).statusCode).toBe(400);
      }
      expect(m.fisler({}).length).toBe(1);
    } finally { await app.close(); m.kapat(); }
  });

  it('başarısız işlemi geri alır ve aynı anahtarla yeniden denenmesine izin verir', () => {
    const m = new Magaza(':memory:');
    try {
      const anahtar = randomUUID(); const c = m.cariEkle({ ad: 'Test', tur: 'musteri' });
      const g = { cariId: c.id, yon: 'ver' as const, tur: 'altin' as const, birim: 'HAS' as const, miktar: '1' };
      expect(() => m.tekrarGuvenli(anahtar, 'cari', g, () => m.cariIslem(g))).toThrow(/stok/);
      expect(m.fisler({}).length).toBe(0);
      m.cariIslem({ ...g, yon: 'al' });
      m.tekrarGuvenli(anahtar, 'cari', g, () => m.cariIslem(g));
      expect(m.cariEkstre(c.id).bakiye).toEqual({});
    } finally { m.kapat(); }
  });

  it('sürüm geçişinde eski defteri yedekler ve bir daha yedek oluşturmaz', () => {
    const dizin = mkdtempSync(join(tmpdir(), 'kuyumcu-gecis-')); const yol = join(dizin, 'kuyumcu.db');
    try {
      const eski = new DatabaseSync(yol); eski.exec(SEMA); eski.prepare('INSERT INTO sema VALUES (1)').run();
      eski.prepare('INSERT INTO fis (id,no,tur,tarih,zaman,ozet,kurlar) VALUES (?,?,?,?,?,?,?)').run('eski', 1, 'kasa', '2026-10-04', '2026-10-04T10:00:00Z', '{}', '{}'); eski.close();
      const m = new Magaza(yol); expect(m.fis('eski').no).toBe(1); m.kapat();
      const yedekler = readdirSync(join(dizin, 'yedekler')); expect(yedekler.length).toBe(1);
      const yedek = new DatabaseSync(join(dizin, 'yedekler', yedekler[0]), { readOnly: true });
      expect(yedek.prepare('SELECT surum FROM sema').get()!.surum).toBe(1);
      expect(yedek.prepare('SELECT count(*) AS n FROM fis').get()!.n).toBe(1); yedek.close();
      const ikinci = new Magaza(yol); ikinci.kapat(); expect(readdirSync(join(dizin, 'yedekler')).length).toBe(1);
    } finally { rmSync(dizin, { recursive: true, force: true }); }
  });
});
