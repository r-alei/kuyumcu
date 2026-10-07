import { readFileSync } from 'node:fs';
import { createSecureContext } from 'node:tls';

/** Ağ erişimi TLS olmadan açılmaz; yerel HTTP varsayılanı korunur. */
export function agAyarlariniOku(env: NodeJS.ProcessEnv = process.env) {
  const ag=env.KUYUMCU_AG==='1';
  const sertifika=env.KUYUMCU_TLS_SERTIFIKA,anahtar=env.KUYUMCU_TLS_ANAHTAR;
  if(!!sertifika!==!!anahtar)throw new Error('HTTPS için KUYUMCU_TLS_SERTIFIKA ve KUYUMCU_TLS_ANAHTAR birlikte gerekli.');
  if(ag&&!sertifika)throw new Error('Ağ erişimi HTTPS gerektirir. Sertifika ve anahtar yollarını ayarlayın; yerel kullanım için KUYUMCU_AG değişkenini kaldırın.');
  const port=Number(env.PORT??8787);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT 1–65535 arasında tam sayı olmalı.');
  const https=sertifika&&anahtar?{cert:readFileSync(sertifika),key:readFileSync(anahtar),minVersion:'TLSv1.2' as const}:undefined;
  if(https)createSecureContext(https);
  return {host:ag?'0.0.0.0':'127.0.0.1',port,https};
}
