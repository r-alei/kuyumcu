package com.kuyumcu.okuyucu;
import java.security.MessageDigest;
import java.security.cert.X509Certificate;

/** Android TLS istemcisinin kullandığı kimlik denetimi; Android dışı JVM'de de sınanır. */
public final class YerelPinDogrulama {
    public static String fingerprint(X509Certificate c) throws Exception {
        byte[] b=MessageDigest.getInstance("SHA-256").digest(c.getEncoded());StringBuilder s=new StringBuilder();
        for(byte v:b)s.append(String.format("%02x",v & 255));return s.toString();
    }
    public static boolean ipMatches(X509Certificate c,String host) throws Exception {
        if(c.getSubjectAlternativeNames()==null)return false;
        for(java.util.List<?> a:c.getSubjectAlternativeNames())if(Integer.valueOf(7).equals(a.get(0))&&host.equals(a.get(1)))return true;
        return false;
    }
    public static void verify(X509Certificate c,String host,String pin) throws Exception {
        if(!fingerprint(c).equals(pin)||!ipMatches(c,host))throw new java.security.cert.CertificateException("Bilgisayar kimliği uyuşmuyor.");
        c.checkValidity();java.util.List<String> eku=c.getExtendedKeyUsage();
        if(eku==null||!eku.contains("1.3.6.1.5.5.7.3.1"))throw new java.security.cert.CertificateException("Sunucu sertifikası gerekli.");
    }
}
