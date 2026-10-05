import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { yetkili } from '../src/server/kimlik';

let m: Magaza;
let saat = Date.parse('2026-10-05T08:00:00Z');
const ilerle = (dk = 1) => { saat += dk * 60_000; vi.setSystemTime(new Date(saat)); };
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); saat = Date.parse('2026-10-05T08:00:00Z'); vi.setSystemTime(new Date(saat)); m = new Magaza(':memory:'); });
afterEach(() => { m.kapat(); vi.useRealTimers(); });

const tekil = (ad: string) => { const u = m.urunEkle({ ad, grupId: null, ayar: '22', gram: '5' }).urun; ilerle(); return u; };
const has = () => m.urunler().find(u => u.barkod === 'HAS-ALTIN')!;
const stok = (id: string) => m.urun(id).miktar;

describe('stok sayımı', () => {
  it('okutulanı eşler, eksik ve fazlayı ayırır; aynı barkod iki kez sayılmaz, açıkken stok değişmez', () => {
    const a = tekil('Bilezik A'), b = tekil('Bilezik B'), c = tekil('Kolye C');
    m.stokDuzeltme({ urunId: c.id, miktar: '-1', aciklama: 'Satılmış gibi' }); ilerle();
    const s = m.sayimAc({ ad: 'Ekim vitrin sayımı' }); ilerle();
    const fisOnce = m.fisler().length;
    m.sayimOkut(s.id, a.barkod.toLowerCase()); ilerle();
    expect(() => m.sayimOkut(s.id, a.barkod)).toThrow(/zaten okutuldu/);
    m.sayimOkut(s.id, c.barkod); ilerle();
    expect(() => m.sayimOkut(s.id, 'YOK123')).toThrow(/bulunamadı/);
    expect(() => m.sayimOkut(s.id, 'HAS-ALTIN')).toThrow(/parti/);
    const k = m.sayim(s.id).karsilastirma!;
    expect(k.tekil.eslesen.map(x => x.urunId)).toEqual([a.id]);
    expect(k.tekil.eksik.map(x => x.urunId)).toEqual([b.id]);
    expect(k.tekil.fazla.map(x => x.urunId)).toEqual([c.id]);
    expect(k.farkVar).toBe(true);
    expect(m.fisler().length).toBe(fisOnce);
    expect([stok(a.id), stok(b.id), stok(c.id)]).toEqual(['1', '1', '0']);
  });

  it('onayda gerekçe ister; düzeltme seçilirse eksik tekili ve parti farkını tek işlemde stoğa işler', () => {
    const a = tekil('Yüzük A'), b = tekil('Yüzük B');
    m.stokDuzeltme({ urunId: has().id, miktar: '10', aciklama: 'Devir' }); ilerle();
    const s = m.sayimAc({ ad: 'Ay sonu' }); ilerle();
    m.sayimOkut(s.id, a.barkod); ilerle();
    m.sayimMiktar(s.id, has().id, '9.5'); ilerle();
    expect(() => m.sayimMiktar(s.id, has().id, '1.2345')).toThrow();
    expect(() => m.sayimMiktar(s.id, a.id, '1')).toThrow(/barkod/);
    expect(() => m.sayimOnayla(s.id, { aciklama: 'Onay', farkAciklama: '', duzelt: true })).toThrow(/gerekçe/);
    const o = m.sayimOnayla(s.id, { aciklama: 'Onay', farkAciklama: 'Yüzük B kayıp; has tartı farkı', duzelt: true });
    expect(o.durum).toBe('onaylandi');
    expect(o.sonuc!.duzeltmeFisleri.map(f => [f.ad, f.miktar])).toEqual([['Yüzük B', '-1'], ['Has altın (külçe/gram)', '-0.5']]);
    expect(stok(b.id)).toBe('0'); expect(stok(has().id)).toBe('9.5'); expect(stok(a.id)).toBe('1');
    expect(o.sonuc!.duzeltmeFisleri.every(f => m.fis(f.fisId).tur === 'stokDuzeltme')).toBe(true);
  });

  it('parti farkı sayım anındaki beklenene göre; sonradan giren/çıkan ürün yanlış fark üretmez', () => {
    m.stokDuzeltme({ urunId: has().id, miktar: '10', aciklama: 'Devir' }); ilerle();
    const a = tekil('Küpe A');
    const s = m.sayimAc({ ad: 'Gün içi' }); ilerle();
    m.sayimMiktar(s.id, has().id, '10'); ilerle();
    m.sayimOkut(s.id, a.barkod); ilerle();
    m.stokDuzeltme({ urunId: has().id, miktar: '2', aciklama: 'Sayımdan sonra giriş' }); ilerle();
    m.stokDuzeltme({ urunId: a.id, miktar: '-1', aciklama: 'Okutmadan sonra çıktı' }); ilerle();
    const yeni = tekil('Sonradan gelen');
    const k = m.sayim(s.id).karsilastirma!;
    expect(k.partiler[0]).toMatchObject({ sayilan: '10', beklenen: '10', fark: '0' });
    expect(k.tekil.eslesen[0]).toMatchObject({ urunId: a.id, not: 'Okutmadan sonra stoktan çıktı' });
    expect(k.tekil.sonradanGirdi.map(x => x.urunId)).toEqual([yeni.id]);
    expect(k.tekil.eksik).toEqual([]); expect(k.farkVar).toBe(false);
    const o = m.sayimOnayla(s.id, { aciklama: 'Tamam', farkAciklama: '', duzelt: true });
    expect(o.sonuc!.duzeltmeFisleri).toEqual([]); expect(stok(yeni.id)).toBe('1');
  });

  it('tek açık sayım; iptal stok değiştirmez; kapanan sayım ve kalemleri değiştirilemez/silinemez', () => {
    const a = tekil('Bilezik');
    const s = m.sayimAc({ ad: 'Birinci' });
    expect(() => m.sayimAc({ ad: 'İkinci' })).toThrow(/Açık bir sayım/);
    expect(() => m.sayimOnayla(s.id, { aciklama: 'x', farkAciklama: '', duzelt: false })).toThrow(/Hiç kalem/);
    m.sayimOkut(s.id, a.barkod);
    m.sayimKalemSil(s.id, a.id); m.sayimOkut(s.id, a.barkod);
    const fisOnce = m.fisler().length;
    const i = m.sayimIptal(s.id, 'Yanlış başlatıldı');
    expect(i.durum).toBe('iptal'); expect(m.fisler().length).toBe(fisOnce); expect(stok(a.id)).toBe('1');
    expect(() => m.sayimOkut(s.id, a.barkod)).toThrow(/kapanmış/);
    expect(() => m.db.prepare("UPDATE sayim SET durum='acik' WHERE id=?").run(s.id)).toThrow(/değiştirilemez/);
    expect(() => m.db.prepare('DELETE FROM sayim_kalem WHERE sayim_id=?').run(s.id)).toThrow(/silinemez/);
    expect(() => m.db.prepare('DELETE FROM sayim WHERE id=?').run(s.id)).toThrow(/silinemez/);
    expect(m.sayimAc({ ad: 'İkinci' }).durum).toBe('acik');
  });

  it('kapalı güne düzeltme yazılamaz; onay tamamen geri alınır ve sayım açık kalır', () => {
    const a = tekil('Bilezik'); tekil('Kayıp');
    const s = m.sayimAc({ ad: 'Kapanış günü' });
    m.sayimOkut(s.id, a.barkod);
    m.kapanisKaydet({ baslangic: '2026-10-05', bitis: '2026-10-05', sayim: [{ hesap: 'KASA', birim: 'TRY', miktar: '0' }], aciklama: 'Gün sonu', farkAciklama: '' });
    expect(() => m.sayimOnayla(s.id, { aciklama: 'Onay', farkAciklama: 'Kayıp', duzelt: true })).toThrow(/kapalı/);
    expect(m.sayim(s.id).durum).toBe('acik');
    expect(m.sayimOnayla(s.id, { aciklama: 'Yalnız kayıt', farkAciklama: 'Kayıp ertesi gün işlenecek', duzelt: false }).durum).toBe('onaylandi');
  });

  it('API tekrar korumalı; kasiyer sayım yazamaz, muhasebe yazabilir', async () => {
    const app = uygulamaKur(m);
    const a = tekil('API ürünü');
    const anahtar = randomUUID();
    const ac = () => app.inject({ method: 'POST', url: '/api/sayimlar', payload: { ad: 'API' }, headers: { 'idempotency-key': anahtar } });
    const r1 = await ac(); const r2 = await ac();
    expect(r1.statusCode).toBe(200); expect(r2.json().id).toBe(r1.json().id);
    const okut = await app.inject({ method: 'POST', url: `/api/sayimlar/${r1.json().id}/okut`, payload: { barkod: a.barkod }, headers: { 'idempotency-key': randomUUID() } });
    expect(okut.json().stokta).toBe(true);
    const bozuk = await app.inject({ method: 'POST', url: `/api/sayimlar/${r1.json().id}/onay`, payload: { aciklama: 'x' }, headers: { 'idempotency-key': randomUUID() } });
    expect(bozuk.statusCode).toBe(400);
    await app.close();
    expect(yetkili({ rol: 'kasiyer' } as any, 'POST', '/api/sayimlar')).toBe(false);
    expect(yetkili({ rol: 'kasiyer' } as any, 'GET', '/api/sayimlar')).toBe(false);
    expect(yetkili({ rol: 'muhasebe' } as any, 'POST', '/api/sayimlar/abc/onay')).toBe(true);
  });
});
