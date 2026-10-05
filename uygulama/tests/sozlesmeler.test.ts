import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { uygulamaKur } from '../src/server/app';
import { Magaza } from '../src/server/magaza';

let m: Magaza; let app: FastifyInstance;
beforeEach(() => { m = new Magaza(':memory:'); app = uygulamaKur(m); });
afterEach(async () => { await app.close(); m.kapat(); });
const gonder = (method: 'POST' | 'PUT', url: string, payload: any, anahtar = randomUUID()) => app.inject({ method, url, payload, headers: { 'idempotency-key': anahtar } });

describe('API sözleşmeleri ve miktar hassasiyeti', () => {
  it('eksik veya yanlış türde ayarları kaydetmez', async () => {
    const once = m.ayarlar();
    for (const payload of [{}, { ...once, kurMaxDakika: '60' }, { ...once, kurMaxDakika: 0 }, { ...once, etiket: null }, { ...once, ziynetHas: {} }, { ...once, dukkanAdi: ' ' }, { ...once, sahte: true }, { ...once, kurKaynagi: { ...once.kurKaynagi, eslesme: { a: 'GEÇERSİZ' } } }]) {
      expect((await gonder('PUT', '/api/ayarlar', payload)).statusCode).toBe(400);
      expect(m.ayarlar()).toEqual(once);
    }
    expect((await gonder('PUT', '/api/ayarlar', once)).statusCode).toBe(200);
  });

  it('cari oluşturma tekrarında aynı kartı döndürür, düzenleme gövdesini doğrular', async () => {
    const anahtar = randomUUID(); const payload = { ad: 'Müşteri', tur: 'musteri' };
    const ilk = await gonder('POST', '/api/cariler', payload, anahtar);
    const tekrar = await gonder('POST', '/api/cariler', payload, anahtar);
    expect(ilk.statusCode).toBe(200); expect(tekrar.json()).toEqual(ilk.json()); expect(m.cariler().length).toBe(1);
    const c = ilk.json();
    expect((await gonder('PUT', `/api/cariler/${c.id}`, { ...c, telefon: [] })).statusCode).toBe(400);
    expect((await gonder('PUT', `/api/cariler/${c.id}`, { ...c, telefon: '555' })).statusCode).toBe(200);
    expect(m.cari(c.id).telefon).toBe('555');
  });

  it('ürün düzenlemesinde bozuk gövdeyi ve kesirli tekil stoku reddeder', async () => {
    const { urun } = m.urunEkle({ ad: 'Bilezik', ayar: '22', gram: '10', grupId: null });
    for (const payload of [{}, { gram: ['10'] }, { gram: '0.0001' }, { ad: 42 }, { yontem: 'olmayan' }]) expect((await gonder('PUT', `/api/urunler/${urun.id}`, payload)).statusCode).toBe(400);
    expect(m.urun(urun.id).gram).toBe('10');
    const stok = await gonder('POST', '/api/fis/stok-duzeltme', { urunId: urun.id, miktar: '-0.5', aciklama: 'Kesirli tekil' });
    expect(stok.statusCode).toBe(400); expect(m.urun(urun.id).miktar).toBe('1');
  });

  it('gerçek olmayan tarihleri ve hatalı liste sınırlarını reddeder', async () => {
    for (const url of ['/api/gunsonu?tarih=2026-02-30', '/api/fisler?tarih=2026-13-01', '/api/fisler?limit=0', '/api/fisler?limit=1001', '/api/fisler?limit=1.5', '/api/fisler?limit=NaN', '/api/urunler?stokta=evet', '/api/rapor?olmayan=1', '/api/kurlar/gecmis/OLMAYAN']) expect((await app.inject({ method: 'GET', url })).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/api/gunsonu?tarih=2024-02-29' })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/api/fisler?limit=1000' })).statusCode).toBe(200);
  });

  it('para girişini sessizce yuvarlamaz ve sınır aşımında hiçbir hareket oluşturmaz', async () => {
    for (const miktar of ['0.001', '1000000000001', '-1', '0']) {
      expect((await gonder('POST', '/api/fis/kasa', { tur: 'gelir', hesap: 'KASA', birim: 'TRY', miktar, aciklama: 'Test' })).statusCode).toBe(400);
    }
    expect(m.fisler().length).toBe(0);
    expect((await gonder('POST', '/api/fis/kasa', { tur: 'gelir', hesap: 'KASA', birim: 'TRY', miktar: '0.01', aciklama: 'Geçerli' })).statusCode).toBe(200);
    expect(m.rapor().kasa.TRY).toBe('0.01');
    const c = m.cariEkle({ ad: 'Has', tur: 'musteri' });
    expect((await gonder('POST', '/api/fis/cari-acilis', { cariId: c.id, yon: 'alacak', birim: 'HAS', miktar: '0.0004', aciklama: 'Devir' })).statusCode).toBe(400);
    expect(m.cariEkstre(c.id).bakiye).toEqual({});
  });

  it('aynı kodlu veya sıfıra yuvarlanan kuru kaydetmez', async () => {
    expect((await gonder('PUT', '/api/kurlar', { kurlar: [{ kod: 'HAS', alis: '1', satis: '2' }, { kod: 'HAS', alis: '3', satis: '4' }] })).statusCode).toBe(400);
    expect((await gonder('PUT', '/api/kurlar', { kurlar: [{ kod: 'HAS', alis: '0.001', satis: '0.002' }] })).statusCode).toBe(400);
    expect(m.kurlar()).toEqual({});
  });
});
