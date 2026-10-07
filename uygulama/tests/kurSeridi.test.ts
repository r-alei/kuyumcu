import { expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { kurDegisimi } from '../src/web/kurDegisimi';
import { TCMB_KAYNAK } from '../src/shared/kur';

it('50 aynı fiyat okumasından sonra son gerçek yönü API üzerinden korur', async () => {
  const m = new Magaza(':memory:');
  const app = uygulamaKur(m);
  try {
    const yaz = (satis: string, dakika: number) => m.kurKaydet([{ kod: 'HAS', alis: '90', satis }], 'Deneme', new Date(Date.UTC(2026, 9, 7, 9, dakika)).toISOString());
    yaz('100', 0); yaz('110', 1);
    for (let i = 2; i <= 65; i++) yaz('110', i);
    expect(m.kurGecmisi('HAS')).toHaveLength(50);
    const r = await app.inject({ method: 'GET', url: '/api/durum' });
    expect(r.statusCode).toBe(200);
    const { kurlar, kurOncekiFiyatlar } = r.json();
    expect(kurOncekiFiyatlar.HAS.satis).toBe('100.00');
    expect(kurDegisimi(kurOncekiFiyatlar.HAS, kurlar.HAS)).toEqual({ yon: 'artis', fark: '10.00', yuzde: '10.00' });
    yaz('105', 66);
    expect(kurDegisimi(m.kurOncekiFiyatlar().HAS, m.kurlar().HAS)?.yon).toBe('azalis');
  } finally { await app.close(); m.kapat(); }
});

it('kaynak değişimini, alış değişimini ve eski biçimdeki aynı satış değerini artış gibi sunmaz', () => {
  const m = new Magaza(':memory:');
  try {
    m.kurKaydet([{ kod: 'USD', alis: '48', satis: '49.18' }], 'CSV', '2026-10-05T12:30:00.000Z');
    m.kurKaydet([{ kod: 'USD', alis: '48', satis: '49.18' }], TCMB_KAYNAK, '2026-10-06T12:30:00.000Z');
    m.db.prepare('UPDATE kur_gecmis SET satis = ? WHERE kaynak = ?').run('49.18', TCMB_KAYNAK);
    m.kurKaydet([{ kod: 'USD', alis: '48.1', satis: '49.18' }], TCMB_KAYNAK, '2026-10-07T12:30:00.000Z');
    expect(m.kurOncekiFiyatlar().USD).toBeUndefined();
    m.kurKaydet([{ kod: 'USD', alis: '48.1', satis: '49.1801' }], TCMB_KAYNAK, '2026-10-07T12:31:00.000Z');
    expect(kurDegisimi(m.kurOncekiFiyatlar().USD, m.kurlar().USD)?.fark).toBe('0.0001');
    m.kurKaydet([{ kod: 'EUR', alis: '54', satis: '55' }], TCMB_KAYNAK);
    expect(m.kurOncekiFiyatlar().EUR).toBeUndefined();
  } finally { m.kapat(); }
});
