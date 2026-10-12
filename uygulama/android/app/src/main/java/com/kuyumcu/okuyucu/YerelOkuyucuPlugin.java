package com.kuyumcu.okuyucu;

import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.cert.X509Certificate;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import javax.net.ssl.*;

@CapacitorPlugin(name = "YerelOkuyucu")
public class YerelOkuyucuPlugin extends Plugin {
    private String origin = null;
    private String pin = "";
    private long generation = 0;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private boolean localIP(String host) {
        if (host == null || !host.matches("[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+")) return false;
        String[] a = host.split("\\."); int[] n = new int[4];
        try { for (int i=0;i<4;i++) { n[i]=Integer.parseInt(a[i]); if(n[i]>255) return false; } } catch(Exception e) { return false; }
        return n[0]==10 || (n[0]==192 && n[1]==168) || (n[0]==172 && n[1]>=16 && n[1]<=31);
    }
    @PluginMethod public synchronized void configure(PluginCall call) {
        try {
            URI u = new URI(call.getString("adres", "")); String p=call.getString("parmakIzi", "");
            if(!"https".equals(u.getScheme()) || !localIP(u.getHost()) || u.getUserInfo()!=null || u.getQuery()!=null || u.getFragment()!=null ||
                !(u.getPath().isEmpty() || u.getPath().equals("/")) || !p.matches("[a-f0-9]{64}")) throw new Exception();
            origin=u.toString().replaceAll("/$", ""); pin=p; generation++; call.resolve();
        } catch(Exception e) { call.reject("Yerel eşleştirme bilgisi geçersiz."); }
    }
    @PluginMethod public synchronized void disconnect(PluginCall call) { origin=null;pin="";generation++;call.resolve(); }
    @PluginMethod public void request(PluginCall call) {
        final String base, hash; final long version;
        synchronized(this){base=origin;hash=pin;version=generation;}
        final String path=call.getString("yol", ""), method=call.getString("method", ""), token=call.getString("token", "");
        final String body=call.getString("body");
        if(base==null || !java.util.Arrays.asList("/baglan","/durum","/oku").contains(path) || !method.equals(path.equals("/durum")?"GET":"POST") ||
           (!token.isEmpty() && !token.matches("[a-f0-9]{64}")) || (!path.equals("/baglan") && token.isEmpty()) ||
           (method.equals("GET") && body!=null) || (method.equals("POST") && (body==null || body.getBytes(StandardCharsets.UTF_8).length>1024))) {
            call.reject("Okuyucu isteği veya eşleştirme geçersiz.");return;
        }
        executor.execute(()->{
            HttpsURLConnection conn=null;
            try {
                synchronized(this){if(version!=generation) throw new Exception();}
                final String host=new URI(base).getHost();
                X509TrustManager trust=new X509TrustManager(){
                    public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
                    public void checkClientTrusted(X509Certificate[] chain,String auth) throws java.security.cert.CertificateException {throw new java.security.cert.CertificateException();}
                    public void checkServerTrusted(X509Certificate[] chain,String auth) throws java.security.cert.CertificateException {
                        try {
                            if(chain.length==0)throw new Exception();YerelPinDogrulama.verify(chain[0],host,hash);
                        }catch(Exception e){throw new java.security.cert.CertificateException("Bilgisayarın TLS kimliği uyuşmuyor.");}
                    }
                };
                SSLContext ctx=SSLContext.getInstance("TLS");ctx.init(null,new TrustManager[]{trust},null);
                conn=(HttpsURLConnection)new URI(base+"/api/telefon"+path).toURL().openConnection();
                conn.setSSLSocketFactory(ctx.getSocketFactory());
                conn.setHostnameVerifier((name,session)->{
                    try{if(!host.equals(name))return false;YerelPinDogrulama.verify((X509Certificate)session.getPeerCertificates()[0],host,hash);return true;}catch(Exception e){return false;}
                });
                conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(8000);conn.setReadTimeout(8000);conn.setUseCaches(false);conn.setRequestMethod(method);
                if(!token.isEmpty()) conn.setRequestProperty("Authorization","Bearer "+token);
                if(body!=null){conn.setDoOutput(true);conn.setRequestProperty("Content-Type","application/json");try(java.io.OutputStream out=conn.getOutputStream()){out.write(body.getBytes(StandardCharsets.UTF_8));}}
                int status=conn.getResponseCode();InputStream stream=status>=400?conn.getErrorStream():conn.getInputStream();
                if(stream==null)throw new Exception();
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                try(InputStream in=stream){byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){if(out.size()+n>65536)throw new Exception();out.write(b,0,n);}}
                synchronized(this){if(version!=generation)throw new Exception();}
                JSObject result=new JSObject();result.put("status",status);result.put("body",out.toString(StandardCharsets.UTF_8.name()));call.resolve(result);
            }catch(Exception e){call.reject("Güvenli yerel bağlantı kurulamadı; Wi-Fi ve eşleştirmeyi kontrol edin.");}
            finally{if(conn!=null)conn.disconnect();}
        });
    }
    @Override protected void handleOnDestroy(){executor.shutdownNow();super.handleOnDestroy();}
}
