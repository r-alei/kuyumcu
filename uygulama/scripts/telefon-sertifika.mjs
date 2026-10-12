import 'reflect-metadata';
import { webcrypto, X509Certificate } from 'node:crypto';
import { createSecureContext } from 'node:tls';

export async function telefonSertifikasi(ip) {
  const x = await import('@peculiar/x509'); x.cryptoProvider.set(webcrypto);
  const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', publicExponent: new Uint8Array([1, 0, 1]), modulusLength: 2048 };
  const caKeys = await webcrypto.subtle.generateKey(alg, false, ['sign', 'verify']);
  const keys = await webcrypto.subtle.generateKey(alg, true, ['sign', 'verify']);
  const baslangic = new Date(Date.now() - 300_000), bitis = new Date(Date.now() + 365 * 86400_000);
  const ca = await x.X509CertificateGenerator.createSelfSigned({ name: 'CN=Kuyumcu Yerel Telefon Koku', keys: caKeys, signingAlgorithm: alg, notBefore: baslangic, notAfter: bitis,
    extensions: [new x.BasicConstraintsExtension(true, 0, true), new x.KeyUsagesExtension(x.KeyUsageFlags.keyCertSign | x.KeyUsageFlags.cRLSign, true), await x.SubjectKeyIdentifierExtension.create(caKeys.publicKey)] });
  const cert = await x.X509CertificateGenerator.create({ subject: 'CN=Kuyumcu Yerel Telefon', issuer: ca.subject, publicKey: keys.publicKey, signingKey: caKeys.privateKey, signingAlgorithm: alg, notBefore: baslangic, notAfter: bitis,
    extensions: [new x.BasicConstraintsExtension(false, undefined, true), new x.KeyUsagesExtension(x.KeyUsageFlags.digitalSignature | x.KeyUsageFlags.keyEncipherment, true), new x.ExtendedKeyUsageExtension(['1.3.6.1.5.5.7.3.1']), new x.SubjectAlternativeNameExtension([{ type: 'ip', value: ip }, { type: 'ip', value: '127.0.0.1' }, { type: 'dns', value: 'localhost' }]), await x.AuthorityKeyIdentifierExtension.create(ca), await x.SubjectKeyIdentifierExtension.create(keys.publicKey)] });
  const key = Buffer.from(await webcrypto.subtle.exportKey('pkcs8', keys.privateKey)).toString('base64');
  const pem = `-----BEGIN PRIVATE KEY-----\n${key.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
  const sunucuPem = cert.toString('pem'); createSecureContext({ cert: sunucuPem, key: pem });
  const der = new Uint8Array(ca.rawData);
  return { cert: sunucuPem, key: pem, ca: der, fingerprint: new X509Certificate(der).fingerprint256 };
}
