import { existsSync, readFileSync } from 'node:fs';
import { createSecureContext } from 'node:tls';
import { X509Certificate } from 'node:crypto';
import { join } from 'node:path';
import { networkInterfaces } from 'node:os';
import { guvenliTelefonAdresi, yerelTelefonAdresi } from '../shared/yerelAg';

/** Ağ erişimi TLS olmadan açılmaz; yerel HTTP varsayılanı korunur. Bulut sunucuda kenar vekil TLS sonlandırır. */
export function agAyarlariniOku(env: NodeJS.ProcessEnv = process.env): { host: string; port: number; https: { cert: Buffer; key: Buffer; minVersion: 'TLSv1.2' } | undefined; bulutSunucu?: boolean; sadeceApi?: boolean; uygulamaAnahtari?: string } {
  const port=Number(env.PORT??8787);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT 1–65535 arasında tam sayı olmalı.');
  const sadeceApi=env.KUYUMCU_SADECE_API==='1';
  const uygulamaAnahtari=env.KUYUMCU_UYGULAMA_ANAHTARI?.trim()||undefined;
  if(uygulamaAnahtari!==undefined&&uygulamaAnahtari.length<16)throw new Error('KUYUMCU_UYGULAMA_ANAHTARI en az 16 karakter olmalıdır.');
  const ek={...(sadeceApi?{sadeceApi:true}:{}),...(uygulamaAnahtari?{uygulamaAnahtari}:{})};
  const bulutSunucu=env.KUYUMCU_BULUT_SUNUCU==='1'||env.RENDER==='true'||Boolean(env.RAILWAY_ENVIRONMENT)||Boolean(env.FLY_APP_NAME);
  if(bulutSunucu) {
    if(env.KUYUMCU_TELEFON_ADRESI) guvenliTelefonAdresi(env.KUYUMCU_TELEFON_ADRESI, true);
    return {host:'0.0.0.0',port,https:undefined,bulutSunucu:true,...ek};
  }
  const ag=env.KUYUMCU_AG==='1';
  if(env.KUYUMCU_TELEFON_ADRESI) yerelTelefonAdresi(env.KUYUMCU_TELEFON_ADRESI);
  const sertifika=env.KUYUMCU_TLS_SERTIFIKA,anahtar=env.KUYUMCU_TLS_ANAHTAR;
  if(!!sertifika!==!!anahtar)throw new Error('HTTPS için KUYUMCU_TLS_SERTIFIKA ve KUYUMCU_TLS_ANAHTAR birlikte gerekli.');
  if(ag&&!sertifika)throw new Error('Ağ erişimi HTTPS gerektirir. Sertifika ve anahtar yollarını ayarlayın; yerel kullanım için KUYUMCU_AG değişkenini kaldırın.');
  const https=sertifika&&anahtar?{cert:readFileSync(sertifika),key:readFileSync(anahtar),minVersion:'TLSv1.2' as const}:undefined;
  if(https)createSecureContext(https);
  return {host:ag?'0.0.0.0':'127.0.0.1',port,https,...ek};
}

/** Kullanıcının telefon:hazirla ile oluşturduğu yerel yapılandırma. HTTP bilgisayar adresi korunur. */
export function telefonSunucusunuOku(dizin: string) {
  const yol=join(dizin,'ayarlar.json');
  if(!existsSync(yol)) return undefined;
  const a=JSON.parse(readFileSync(yol,'utf8')) as {ip:string;etkin?:boolean};
  if(a.etkin===false) return undefined;
  const adres=yerelTelefonAdresi(`https://${a.ip}:8788`);
  if(!Object.values(networkInterfaces()).flat().some(n=>n?.address===a.ip&&!n.internal)) throw new Error('Telefon için kayıtlı yerel IP değişmiş; telefon:hazirla komutuyla yenileyin.');
  const cert=readFileSync(join(dizin,'sunucu.pem')),key=readFileSync(join(dizin,'sunucu-anahtar.pem'));
  const sertifika=new X509Certificate(cert);
  if(!sertifika.checkIP(a.ip)||Date.parse(sertifika.validTo)<=Date.now()) throw new Error('Telefon sertifikası bu IP için geçerli değil.');
  const https={cert,key,minVersion:'TLSv1.2' as const}; createSecureContext(https);
  return {host:a.ip,port:8788,adres,https};
}
