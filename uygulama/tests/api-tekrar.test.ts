import { afterEach, expect, it, vi } from 'vitest';
import { api } from '../src/web/api';

afterEach(() => vi.unstubAllGlobals());

it('kaybolan ağ yanıtından sonra aynı anahtarla dener, başarıdan sonra yeni anahtar üretir', async () => {
  const depo = new Map<string, string>();
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => depo.get(k) ?? null, setItem: (k: string, v: string) => depo.set(k, v) });
  const anahtarlar: string[] = [];
  let deneme = 0;
  vi.stubGlobal('fetch', vi.fn(async (_url, options) => {
    anahtarlar.push(options.headers['Idempotency-Key']);
    if (++deneme === 1) throw new Error('Ağ koptu');
    return { ok: true, status: 200, json: async () => ({ id: 'ilk-fis' }) };
  }));
  const secenek = { govde: { miktar: '100', aciklama: 'Ağ tekrar testi' } };
  await expect(api('/fis/kasa', secenek)).rejects.toThrow('Ağ koptu');
  expect(JSON.parse(depo.values().next().value!)).not.toEqual({});
  expect(await api('/fis/kasa', secenek)).toEqual({ id: 'ilk-fis' });
  await api('/fis/kasa', secenek);
  expect(anahtarlar[0]).toBe(anahtarlar[1]);
  expect(anahtarlar[2]).not.toBe(anahtarlar[1]);
});
