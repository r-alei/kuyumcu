import { expect, it } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';

it('sayım karşılaştırmasından sonra hareket olursa eski farkı atomik reddeder; güncel onay ve tekrar tek fiş yazar', async () => {
  const m = new Magaza(':memory:'), app = uygulamaKur(m);
  try {
    m.kasaIslem({ tur: 'acilis', hesap: 'KASA', birim: 'TRY', miktar: '100', aciklama: 'Başlangıç' });
    m.kasaIslem({ tur: 'duzeltme', hesap: 'KASA', birim: 'TRY', miktar: '20', aciklama: 'Aradaki işlem' });
    const govde = { tur: 'duzeltme', hesap: 'KASA', birim: 'TRY', miktar: '5', beklenenBakiye: '100.00', aciklama: 'Fiziksel sayım' };
    const eski = await app.inject({ method: 'POST', url: '/api/fis/kasa', payload: govde, headers: { 'idempotency-key': 'eski-sayim-anahtari-01' } });
    expect(eski.statusCode).toBe(400); expect(eski.json().hata).toContain('bakiyesi değişti');
    expect(m.fisler()).toHaveLength(2); expect(m.bakiyeler().KASA.TRY).toBe('120.00');
    const istek = { method: 'POST' as const, url: '/api/fis/kasa', payload: { ...govde, miktar: '-15', beklenenBakiye: '120.00' }, headers: { 'idempotency-key': 'guncel-sayim-anahtari-01' } };
    const yeni = await app.inject(istek), tekrar = await app.inject(istek);
    expect(yeni.statusCode).toBe(200); expect(tekrar.json().id).toBe(yeni.json().id);
    expect(m.fisler()).toHaveLength(3); expect(m.bakiyeler().KASA.TRY).toBe('105.00');
    expect(yeni.json().ozet.beklenenBakiye).toBe('120.00');
  } finally { await app.close(); m.kapat(); }
});
