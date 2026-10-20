package com.kuyumcu.okuyucu;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "MobilGuncelleme")
public class MobilGuncellemePlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private void ilerlemeBildir(int yuzde, String durum) {
        JSObject veri = new JSObject();
        veri.put("yuzde", yuzde);
        veri.put("durum", durum);
        notifyListeners("ilerleme", veri);
    }

    private String sha256Hesapla(byte[] icerik) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] ozet = md.digest(icerik);
        StringBuilder sb = new StringBuilder(ozet.length * 2);
        for (byte b : ozet) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    private byte[] urlOku(String adres, String uygulamaAnahtari) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URI(adres).toURL().openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(30000);
        conn.setUseCaches(false);
        if (uygulamaAnahtari != null && !uygulamaAnahtari.trim().isEmpty()) {
            conn.setRequestProperty("X-Kuyumcu-Uygulama-Anahtari", uygulamaAnahtari.trim());
        }
        try {
            int kod = conn.getResponseCode();
            if (kod < 200 || kod >= 300) {
                throw new Exception("Sunucu yanıt kodu: " + kod);
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = conn.getInputStream()) {
                byte[] tampon = new byte[8192];
                int okunan;
                while ((okunan = in.read(tampon)) != -1) {
                    if (out.size() + okunan > 50 * 1024 * 1024) {
                        throw new Exception("Dosya boyutu sınırı aşıldı.");
                    }
                    out.write(tampon, 0, okunan);
                }
            }
            return out.toByteArray();
        } finally {
            conn.disconnect();
        }
    }

    private void dizinSil(File hedef) {
        if (hedef == null || !hedef.exists()) return;
        if (hedef.isDirectory()) {
            File[] altlar = hedef.listFiles();
            if (altlar != null) {
                for (File alt : altlar) {
                    dizinSil(alt);
                }
            }
        }
        hedef.delete();
    }

    @PluginMethod
    public void guncelleVeYenidenBaslat(PluginCall call) {
        final String sunucuAdresi = call.getString("sunucuAdresi", "").trim().replaceAll("/+$", "");
        final String uygulamaAnahtari = call.getString("uygulamaAnahtari", "");
        if (sunucuAdresi.isEmpty() || (!sunucuAdresi.startsWith("https://") && !sunucuAdresi.startsWith("http://127.0.0.1") && !sunucuAdresi.startsWith("http://localhost"))) {
            call.reject("Geçerli bir güvenli sunucu adresi gerekli.");
            return;
        }

        executor.execute(() -> {
            File geciciDizin = null;
            try {
                ilerlemeBildir(5, "indiriliyor");
                byte[] manifestBytes = urlOku(sunucuAdresi + "/api/uygulama/arayuz-paketi", uygulamaAnahtari);
                JSONObject manifest = new JSONObject(new String(manifestBytes, StandardCharsets.UTF_8));
                String yeniSurum = manifest.getString("surum");
                JSONArray dosyalar = manifest.getJSONArray("dosyalar");
                if (dosyalar.length() == 0) {
                    throw new Exception("Güncelleme paketi boş.");
                }

                File anaDizin = getContext().getFilesDir();
                geciciDizin = new File(anaDizin, "ota-gecici-" + System.currentTimeMillis());
                if (!geciciDizin.mkdirs()) {
                    throw new Exception("Güncelleme dizini oluşturulamadı.");
                }

                int toplam = dosyalar.length();
                for (int i = 0; i < toplam; i++) {
                    JSONObject dosyaBilgi = dosyalar.getJSONObject(i);
                    String yol = dosyaBilgi.getString("yol");
                    String beklenenSha256 = dosyaBilgi.getString("sha256").toLowerCase();
                    if (yol.contains("..") || yol.startsWith("/") || yol.startsWith(".")) {
                        throw new Exception("Geçersiz güncelleme dosya yolu.");
                    }

                    byte[] icerik = urlOku(sunucuAdresi + "/api/uygulama/arayuz/" + yol, uygulamaAnahtari);
                    String gercekSha256 = sha256Hesapla(icerik);
                    if (!gercekSha256.equals(beklenenSha256)) {
                        throw new Exception("Dosya bütünlük doğrulaması başarısız: " + yol);
                    }

                    File hedefDosya = new File(geciciDizin, yol);
                    File ustDizin = hedefDosya.getParentFile();
                    if (ustDizin != null && !ustDizin.exists() && !ustDizin.mkdirs()) {
                        throw new Exception("Alt klasör oluşturulamadı.");
                    }
                    try (FileOutputStream fos = new FileOutputStream(hedefDosya)) {
                        fos.write(icerik);
                    }

                    int yuzde = 10 + (int) (((i + 1) * 85L) / toplam);
                    ilerlemeBildir(yuzde, "indiriliyor");
                }

                File canliDizin = new File(anaDizin, "ota-public");
                dizinSil(canliDizin);
                if (!geciciDizin.renameTo(canliDizin)) {
                    throw new Exception("Güncelleme paketi etkinleştirilemedi.");
                }
                geciciDizin = null;

                ilerlemeBildir(100, "indirildi");

                getActivity().runOnUiThread(() -> {
                    try {
                        bridge.setServerBasePath(canliDizin.getAbsolutePath());
                        JSObject sonuc = new JSObject();
                        sonuc.put("tamam", true);
                        sonuc.put("surum", yeniSurum);
                        call.resolve(sonuc);
                    } catch (Exception e) {
                        call.reject("Yeni sürüm yüklenemedi: " + e.getMessage());
                    }
                });
            } catch (Exception e) {
                if (geciciDizin != null) {
                    dizinSil(geciciDizin);
                }
                call.reject("Güncelleme indirilemedi: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void apkIndirVeKur(PluginCall call) {
        final String apkAdresi = call.getString("apkAdresi", "").trim();
        if (!apkAdresi.startsWith("https://")) {
            call.reject("Güvenli HTTPS APK adresi gerekli.");
            return;
        }
        executor.execute(() -> {
            try {
                ilerlemeBildir(10, "indiriliyor");
                byte[] apkBytes = urlOku(apkAdresi, "");
                File apkDizin = new File(getContext().getCacheDir(), "apk-guncelleme");
                if (!apkDizin.exists()) apkDizin.mkdirs();
                File apkDosya = new File(apkDizin, "Kuyumcu-Yonetim-Guncelleme.apk");
                try (FileOutputStream fos = new FileOutputStream(apkDosya)) {
                    fos.write(apkBytes);
                }
                ilerlemeBildir(100, "indirildi");
                Uri apkUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    apkDosya
                );
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
                JSObject sonuc = new JSObject();
                sonuc.put("tamam", true);
                call.resolve(sonuc);
            } catch (Exception e) {
                call.reject("APK kurulumu başlatılamadı: " + e.getMessage());
            }
        });
    }
}
