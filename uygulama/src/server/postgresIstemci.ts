import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto';
import { resolve4 } from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';
import { hata } from '../shared/sayi';

export interface PgBaglantiBilgisi {
  host: string;
  port: number;
  kullanici: string;
  parola: string;
  veritabani: string;
}

const SUPABASE_BOLGELERI: readonly string[] = [
  'ap-southeast-2',
  'eu-central-1',
  'eu-central-2',
  'eu-west-1',
  'eu-west-2',
  'eu-west-3',
  'eu-north-1',
  'ap-southeast-1',
  'ap-northeast-1',
  'ap-northeast-2',
  'ap-south-1',
  'us-east-1',
  'us-east-2',
  'us-west-1',
  'us-west-2',
  'sa-east-1',
  'ca-central-1',
];

const poolerOnbellek: Record<string, { host: string; port: number; kullanici: string }> = {};

function startupPaketiOlustur(kullanici: string, veritabani: string): Buffer {
  const govde = Buffer.from(
    `user\0${kullanici}\0database\0${veritabani}\0client_encoding\0UTF8\0\0`,
    'utf8',
  );
  const paket = Buffer.alloc(8 + govde.length);
  paket.writeInt32BE(8 + govde.length, 0);
  paket.writeInt32BE(196608, 4);
  govde.copy(paket, 8);
  return paket;
}

function hataMesajiCoz(payload: Buffer): string {
  let ofset = 0;
  let mesaj = 'PostgreSQL sorgu hatası.';
  let detay = '';
  while (ofset < payload.length && payload[ofset] !== 0) {
    const alanTuru = String.fromCharCode(payload[ofset]);
    ofset += 1;
    const bitis = payload.indexOf(0, ofset);
    if (bitis < 0) break;
    const metin = payload.toString('utf8', ofset, bitis);
    ofset = bitis + 1;
    if (alanTuru === 'M') mesaj = metin;
    else if (alanTuru === 'D') detay = metin;
  }
  return detay ? `${mesaj} (${detay})` : mesaj;
}

async function tlsBaglantisiKur(host: string, port: number, zamanAsimiMs: number): Promise<tls.TLSSocket> {
  return new Promise<tls.TLSSocket>((resolve, reject) => {
    let tamamlandi = false;
    const hamSoket = net.connect({ host, port });

    const zamanlayici = setTimeout(() => {
      if (tamamlandi) return;
      tamamlandi = true;
      hamSoket.destroy();
      reject(new Error(`PostgreSQL bağlantı zaman aşımı (${host}:${port})`));
    }, zamanAsimiMs);

    hamSoket.once('error', (err) => {
      if (tamamlandi) return;
      tamamlandi = true;
      clearTimeout(zamanlayici);
      reject(err);
    });

    hamSoket.once('connect', () => {
      const sslIstek = Buffer.alloc(8);
      sslIstek.writeInt32BE(8, 0);
      sslIstek.writeInt32BE(80877103, 4);
      hamSoket.write(sslIstek);

      hamSoket.once('data', (ilkBayt: Buffer) => {
        if (tamamlandi) return;
        if (ilkBayt[0] !== 0x53) {
          tamamlandi = true;
          clearTimeout(zamanlayici);
          hamSoket.destroy();
          reject(new Error(`PostgreSQL sunucusu TLS kabul etmedi (${host}:${port})`));
          return;
        }

        const tlsSoket = tls.connect({
          socket: hamSoket,
          servername: host,
          rejectUnauthorized: false,
        });

        tlsSoket.once('error', (err) => {
          if (tamamlandi) return;
          tamamlandi = true;
          clearTimeout(zamanlayici);
          reject(err);
        });

        tlsSoket.once('secureConnect', () => {
          if (tamamlandi) return;
          tamamlandi = true;
          clearTimeout(zamanlayici);
          resolve(tlsSoket);
        });
      });
    });
  });
}

async function poolerAdayiniDene(host: string, kullanici: string): Promise<boolean> {
  let soket: tls.TLSSocket | null = null;
  try {
    soket = await tlsBaglantisiKur(host, 5432, 3500);
    return await new Promise<boolean>((resolve) => {
      let tampon = Buffer.alloc(0);
      const zamanlayici = setTimeout(() => {
        soket?.destroy();
        resolve(false);
      }, 3500);

      soket!.on('data', (parca: Buffer) => {
        tampon = Buffer.concat([tampon, parca]);
        if (tampon.length < 5) return;
        const uzunluk = tampon.readInt32BE(1);
        if (tampon.length < 1 + uzunluk) return;
        const tur = String.fromCharCode(tampon[0]);
        clearTimeout(zamanlayici);
        soket?.destroy();
        resolve(tur === 'R');
      });

      soket!.once('error', () => {
        clearTimeout(zamanlayici);
        resolve(false);
      });

      soket!.write(startupPaketiOlustur(kullanici, 'postgres'));
    });
  } catch {
    soket?.destroy();
    return false;
  }
}

export async function supabasePoolerCozumle(
  projeRef: string,
): Promise<{ host: string; port: number; kullanici: string }> {
  const temizRef = projeRef.trim();
  if (poolerOnbellek[temizRef]) {
    return poolerOnbellek[temizRef];
  }

  const dogrudanHost = `db.${temizRef}.supabase.co`;
  try {
    const adresler = await resolve4(dogrudanHost);
    if (adresler.length > 0) {
      const sonuc = { host: dogrudanHost, port: 5432, kullanici: 'postgres' };
      poolerOnbellek[temizRef] = sonuc;
      return sonuc;
    }
  } catch {
    // Doğrudan adres yalnızca IPv6 ise IPv4 Supavisor havuzlayıcısı taranır.
  }

  const kullanici = `postgres.${temizRef}`;
  const adaylar: string[] = [];
  for (const bolge of SUPABASE_BOLGELERI) {
    adaylar.push(`aws-0-${bolge}.pooler.supabase.com`);
    adaylar.push(`aws-1-${bolge}.pooler.supabase.com`);
  }

  const grupBoyutu = 6;
  for (let i = 0; i < adaylar.length; i += grupBoyutu) {
    const grup = adaylar.slice(i, i + grupBoyutu);
    const sonuclar = await Promise.all(
      grup.map(async (host) => ((await poolerAdayiniDene(host, kullanici)) ? host : null)),
    );
    const bulunan = sonuclar.find((h): h is string => h !== null);
    if (bulunan) {
      const sonuc = { host: bulunan, port: 5432, kullanici };
      poolerOnbellek[temizRef] = sonuc;
      return sonuc;
    }
  }

  return hata(`Supabase projesi (${temizRef}) için IPv4 bağlantı havuzlayıcısı bulunamadı.`);
}

export function pgDeger(v: unknown, byteaMi = false): string {
  if (v === null || v === undefined) return 'NULL';
  if (byteaMi) {
    if (v instanceof Uint8Array) {
      return `decode('${Buffer.from(v).toString('hex')}', 'hex')`;
    }
    if (typeof v === 'string') {
      const hex = v.startsWith('\\x')
        ? v.slice(2)
        : Buffer.from(v, 'base64').toString('hex');
      return `decode('${hex}', 'hex')`;
    }
  }
  if (typeof v === 'number') {
    return Number.isFinite(v) ? String(v) : 'NULL';
  }
  if (typeof v === 'bigint') {
    return String(v);
  }
  if (typeof v === 'boolean') {
    return v ? '1' : '0';
  }
  if (v instanceof Uint8Array) {
    return `decode('${Buffer.from(v).toString('hex')}', 'hex')`;
  }
  const temiz = String(v).replace(/\0/g, '').replace(/'/g, "''");
  return `'${temiz}'`;
}

export async function pgSorgu(
  baglanti: PgBaglantiBilgisi,
  sql: string,
): Promise<Array<Record<string, string | null>>> {
  const soket = await tlsBaglantisiKur(baglanti.host, baglanti.port, 15000);

  return new Promise<Array<Record<string, string | null>>>((resolve, reject) => {
    let tampon = Buffer.alloc(0);
    let asama: 'kimlik' | 'sorgu' | 'bitti' = 'kimlik';
    let cNonce = '';
    let clientFirstBare = '';
    let kolonlar: string[] = [];
    let aktifSatirlar: Array<Record<string, string | null>> = [];
    let sonSatirlar: Array<Record<string, string | null>> = [];
    let sorguHatasi: string | null = null;

    const zamanlayici = setTimeout(() => {
      if (asama === 'bitti') return;
      asama = 'bitti';
      soket.destroy();
      reject(new Error('PostgreSQL sorgusu zaman aşımına uğradı.'));
    }, 30000);

    const bitirHata = (mesaj: string) => {
      if (asama === 'bitti') return;
      asama = 'bitti';
      clearTimeout(zamanlayici);
      soket.destroy();
      try {
        hata(mesaj);
      } catch (err) {
        reject(err);
      }
    };

    soket.once('error', (err) => {
      bitirHata(`PostgreSQL bağlantı hatası: ${err.message}`);
    });

    soket.once('close', () => {
      if (asama !== 'bitti') {
        bitirHata(sorguHatasi ?? 'PostgreSQL bağlantısı beklenmedik biçimde kapandı.');
      }
    });

    soket.on('data', (parca: Buffer) => {
      tampon = Buffer.concat([tampon, parca]);

      while (tampon.length >= 5) {
        const uzunluk = tampon.readInt32BE(1);
        if (tampon.length < 1 + uzunluk) break;

        const tur = String.fromCharCode(tampon[0]);
        const payload = tampon.subarray(5, 1 + uzunluk);
        tampon = tampon.subarray(1 + uzunluk);

        if (tur === 'E') {
          const mesaj = hataMesajiCoz(payload);
          if (asama === 'kimlik') {
            bitirHata(`PostgreSQL kimlik doğrulama hatası: ${mesaj}`);
            return;
          }
          sorguHatasi = mesaj;
          continue;
        }

        if (tur === 'R') {
          const authTuru = payload.readInt32BE(0);
          if (authTuru === 0) {
            continue;
          }
          if (authTuru === 3) {
            const pBuf = Buffer.from(`${baglanti.parola}\0`, 'utf8');
            const msg = Buffer.alloc(5 + pBuf.length);
            msg[0] = 0x70;
            msg.writeInt32BE(4 + pBuf.length, 1);
            pBuf.copy(msg, 5);
            soket.write(msg);
            continue;
          }
          if (authTuru === 10) {
            cNonce = randomBytes(18).toString('base64');
            clientFirstBare = `n=,r=${cNonce}`;
            const clientFirstMsg = Buffer.from(`n,,${clientFirstBare}`, 'utf8');
            const mech = Buffer.from('SCRAM-SHA-256\0', 'utf8');
            const govdeUzunluk = 4 + mech.length + 4 + clientFirstMsg.length;
            const msg = Buffer.alloc(1 + govdeUzunluk);
            msg[0] = 0x70;
            msg.writeInt32BE(govdeUzunluk, 1);
            mech.copy(msg, 5);
            msg.writeInt32BE(clientFirstMsg.length, 5 + mech.length);
            clientFirstMsg.copy(msg, 9 + mech.length);
            soket.write(msg);
            continue;
          }
          if (authTuru === 11) {
            const serverFirst = payload.subarray(4).toString('utf8');
            const alanlar: Record<string, string> = {};
            for (const bolum of serverFirst.split(',')) {
              const esit = bolum.indexOf('=');
              if (esit > 0) {
                alanlar[bolum.slice(0, esit)] = bolum.slice(esit + 1);
              }
            }
            const sNonce = alanlar.r ?? '';
            const salt = Buffer.from(alanlar.s ?? '', 'base64');
            const iterasyon = Number.parseInt(alanlar.i ?? '4096', 10);
            if (!sNonce.startsWith(cNonce)) {
              bitirHata('SCRAM-SHA-256 sunucu nonce doğrulaması başarısız.');
              return;
            }
            const saltedPassword = pbkdf2Sync(
              Buffer.from(baglanti.parola, 'utf8'),
              salt,
              iterasyon,
              32,
              'sha256',
            );
            const clientKey = createHmac('sha256', saltedPassword).update('Client Key').digest();
            const storedKey = createHash('sha256').update(clientKey).digest();
            const clientFinalNoProof = `c=biws,r=${sNonce}`;
            const authMsg = `${clientFirstBare},${serverFirst},${clientFinalNoProof}`;
            const clientSig = createHmac('sha256', storedKey).update(authMsg).digest();
            const proof = Buffer.alloc(clientKey.length);
            for (let i = 0; i < clientKey.length; i += 1) {
              proof[i] = clientKey[i] ^ clientSig[i];
            }
            const clientFinal = Buffer.from(
              `${clientFinalNoProof},p=${proof.toString('base64')}`,
              'utf8',
            );
            const msg = Buffer.alloc(5 + clientFinal.length);
            msg[0] = 0x70;
            msg.writeInt32BE(4 + clientFinal.length, 1);
            clientFinal.copy(msg, 5);
            soket.write(msg);
            continue;
          }
          if (authTuru === 12) {
            continue;
          }
          bitirHata(`Desteklenmeyen PostgreSQL kimlik doğrulama türü: ${authTuru}`);
          return;
        }

        if (tur === 'T') {
          const alanSayisi = payload.readInt16BE(0);
          const yeniKolonlar: string[] = [];
          let ofset = 2;
          for (let i = 0; i < alanSayisi; i += 1) {
            const bitis = payload.indexOf(0, ofset);
            const ad = payload.toString('utf8', ofset, bitis);
            yeniKolonlar.push(ad);
            ofset = bitis + 1 + 18;
          }
          kolonlar = yeniKolonlar;
          aktifSatirlar = [];
          sonSatirlar = aktifSatirlar;
          continue;
        }

        if (tur === 'D') {
          const degerSayisi = payload.readInt16BE(0);
          const satir: Record<string, string | null> = {};
          let ofset = 2;
          for (let i = 0; i < degerSayisi; i += 1) {
            const kolonAd = kolonlar[i] ?? `kolon_${i}`;
            const boy = payload.readInt32BE(ofset);
            ofset += 4;
            if (boy === -1) {
              satir[kolonAd] = null;
            } else {
              satir[kolonAd] = payload.toString('utf8', ofset, ofset + boy);
              ofset += boy;
            }
          }
          aktifSatirlar.push(satir);
          continue;
        }

        if (tur === 'Z') {
          if (asama === 'kimlik') {
            asama = 'sorgu';
            const qGovde = Buffer.from(`${sql}\0`, 'utf8');
            const qPaket = Buffer.alloc(5 + qGovde.length);
            qPaket[0] = 0x51;
            qPaket.writeInt32BE(4 + qGovde.length, 1);
            qGovde.copy(qPaket, 5);
            soket.write(qPaket);
            continue;
          }
          if (asama === 'sorgu') {
            asama = 'bitti';
            clearTimeout(zamanlayici);
            const bitisPaket = Buffer.from([0x58, 0x00, 0x00, 0x00, 0x04]);
            soket.end(bitisPaket);
            if (sorguHatasi) {
              try {
                hata(sorguHatasi);
              } catch (err) {
                reject(err);
              }
              return;
            }
            resolve(sonSatirlar);
            return;
          }
        }
      }
    });

    soket.write(startupPaketiOlustur(baglanti.kullanici, baglanti.veritabani));
  });
}
