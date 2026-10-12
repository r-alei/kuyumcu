import { expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { X509Certificate } from 'node:crypto';
import { telefonSertifikasi } from '../scripts/telefon-sertifika.mjs';
it('Android kimlik denetimi JVM üzerinde doğru sertifikayı kabul edip başka pin/IP/kökü reddeder',async()=>{
  const c=await telefonSertifikasi('192.168.1.10');const cert=new X509Certificate(c.cert);const pin=cert.fingerprint256.replace(/:/g,'').toLowerCase();
  const dizin=mkdtempSync(join(tmpdir(),'kuyumcu-mobil-java-'));
  const java=fileURLToPath(new URL('../android/app/src/main/java/com/kuyumcu/okuyucu/YerelPinDogrulama.java',import.meta.url));
  try{
    writeFileSync(join(dizin,'sunucu.cer'),cert.raw);writeFileSync(join(dizin,'kok.cer'),c.ca);
    writeFileSync(join(dizin,'PinTest.java'),`import java.nio.file.*;import java.io.*;import java.security.cert.*;import com.kuyumcu.okuyucu.YerelPinDogrulama;public class PinTest{public static void main(String[] a)throws Exception{X509Certificate c=(X509Certificate)CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(Files.readAllBytes(Path.of(a[0]))));YerelPinDogrulama.verify(c,a[1],a[2]);System.out.print("OK");}}`);
    execFileSync('javac',['-encoding','UTF-8','-d',dizin,java,join(dizin,'PinTest.java')],{stdio:'pipe'});
    const kontrol=(dosya:string,ip:string,p:string)=>execFileSync('java',['-cp',dizin,'PinTest',join(dizin,dosya),ip,p],{stdio:'pipe'}).toString();
    expect(kontrol('sunucu.cer','192.168.1.10',pin)).toBe('OK');
    expect(()=>kontrol('sunucu.cer','192.168.1.11',pin)).toThrow();expect(()=>kontrol('sunucu.cer','192.168.1.10','0'.repeat(64))).toThrow();
    expect(()=>kontrol('kok.cer','192.168.1.10',new X509Certificate(c.ca).fingerprint256.replace(/:/g,'').toLowerCase())).toThrow();
  }finally{if(!dizin.startsWith(join(tmpdir(),'kuyumcu-mobil-java-')))throw new Error('Geçici dizin sınırı geçersiz.');rmSync(dizin,{recursive:true,force:true});}
});
