import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Arayüz geliştirme sunucusu 5173'te çalışır, /api isteklerini Fastify'a (8787) yönlendirir.
// KUYUMCU_AG=1 → aynı Wi-Fi'deki telefon/tablet de bağlanabilir (kullanıcı girişi etkin).
export default defineConfig({
  root: 'src/web',
  plugins: [react()],
  server: {
    host: process.env.KUYUMCU_AG === '1',
    port: 5173,
    // /api.ts arayüz modülüdür; yalnız gerçek /api/... isteklerini sunucuya gönder.
    // Kaynak kontrolü tarayıcının Origin ve Host değerlerini karşılaştırır.
    // Vite'ın string kısayolu Host'u değiştirir; mağaza adresini koru.
    proxy: { '^/api(?:/|$)': { target: 'http://127.0.0.1:8787', changeOrigin: false } },
  },
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    manifest: true,
  },
});
