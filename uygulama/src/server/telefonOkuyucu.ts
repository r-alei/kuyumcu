import { randomBytes, randomInt } from 'node:crypto';
import type { TelefonDurumu, TelefonHedefi, TelefonOlayi, TelefonSonucu } from '../shared/telefonOkuyucu';
import { telefonBarkodu } from '../shared/telefonOkuyucu';
import { IsHatasi } from '../shared/sayi';

type Oturum = {
  id: string; sahip: string; hedef: TelefonHedefi; kod: string; bitis: number;
  nabiz: number; hazir: boolean; telefon?: string; esleme: string; onay: boolean;
  olay?: TelefonOlayi & { zaman: number }; sonuclar: Map<string, TelefonSonucu & { barkod: string }>;
};
function reddet(mesaj: string): never { throw new IsHatasi(mesaj); }
const anahtar = () => randomBytes(32).toString('hex');

/** Yalnız RAM; barkod geçmişi, görüntü veya yetki anahtarı DB'ye yazılmaz. */
export class TelefonOkuyucular {
  private oturumlar = new Map<string, Oturum>();
  private denemeler = new Map<string, { say: number; bitis: number }>();
  private temizleyici: ReturnType<typeof setInterval>;
  constructor(private yetki: (sahip: string, hedef: TelefonHedefi) => boolean, private zaman = Date.now) {
    this.temizleyici = setInterval(() => this.temizle(), 15_000);
    this.temizleyici.unref();
  }
  private temizle() {
    const simdi = this.zaman();
    for (const [id, o] of this.oturumlar) if (o.bitis <= simdi || simdi - o.nabiz > 30_000 || !this.yetki(o.sahip, o.hedef)) this.oturumlar.delete(id);
    for (const [ip, d] of this.denemeler) if (d.bitis <= simdi) this.denemeler.delete(ip);
  }
  ac(sahip: string, hedef: TelefonHedefi) {
    this.temizle();
    if (!this.yetki(sahip, hedef)) reddet('Bu hedef için yetkiniz yok veya sayım kapalı.');
    if (this.oturumlar.size >= 100) reddet('Telefon bağlantısı sınırına ulaşıldı.');
    let kod: string;
    do { kod = String(randomInt(10_000_000, 100_000_000)); } while ([...this.oturumlar.values()].some(o => o.kod === kod));
    const o: Oturum = { id: anahtar(), sahip, hedef, kod, bitis: this.zaman() + 120_000, nabiz: this.zaman(), hazir: false, esleme: '', onay: false, sonuclar: new Map() };
    this.oturumlar.set(o.id, o);
    return { id: o.id, kod: o.kod, bitis: o.bitis };
  }
  private al(id: string) { this.temizle(); return this.oturumlar.get(id) ?? reddet('Telefon bağlantısı kapandı. Bilgisayardan yeniden eşleştirin.'); }
  private sahip(id: string, sahip: string) { const o = this.al(id); if (o.sahip !== sahip) reddet('Bu bağlantı başka bir oturuma ait.'); return o; }
  private mobil(token: string) {
    this.temizle();
    return [...this.oturumlar.values()].find(o => !!token && o.telefon === token) ?? reddet('Telefon bağlantısı kapandı. Bilgisayardan yeniden eşleştirin.');
  }
  baglan(kod: string, ip: string) {
    this.temizle();
    const once = this.denemeler.get(ip);
    if ((once?.say ?? 0) >= 10) reddet('Çok fazla eşleştirme denemesi. İki dakika sonra deneyin.');
    if (!once && this.denemeler.size >= 200) reddet('Eşleştirme yoğun. Biraz sonra deneyin.');
    this.denemeler.set(ip, { say: (once?.say ?? 0) + 1, bitis: once?.bitis ?? this.zaman() + 120_000 });
    const o = [...this.oturumlar.values()].find(o => o.kod === kod && !o.telefon);
    if (!o) reddet('Eşleştirme kodu geçersiz veya kullanılmış.');
    o.telefon = anahtar(); o.esleme = String(randomInt(1000, 10000));
    return { token: o.telefon, ...this.durum(o) };
  }
  private durum(o: Oturum): TelefonDurumu {
    if (o.olay && this.zaman() - o.olay.zaman > 30_000) {
      o.sonuclar.set(o.olay.id, { tamam: false, mesaj: 'Okutma sonucu doğrulanamadı. Bilgisayardaki listeyi kontrol edin.', barkod: o.olay.barkod });
      o.olay = undefined;
    }
    const son = [...o.sonuclar].at(-1);
    return { durum: o.onay ? 'bagli' : o.telefon ? 'onay' : 'bekliyor', hedef: o.hedef, esleme: o.esleme, hazir: o.onay && o.hazir && this.zaman() - o.nabiz < 5_000, bitis: o.bitis,
      olay: o.olay ? { id: o.olay.id, barkod: o.olay.barkod } : undefined,
      sonuc: son ? { id: son[0], tamam: son[1].tamam, mesaj: son[1].mesaj } : undefined };
  }
  yokla(id: string, sahip: string, hazir: boolean) { const o = this.sahip(id, sahip); o.nabiz = this.zaman(); o.hazir = hazir; return this.durum(o); }
  onayla(id: string, sahip: string, esleme: string) {
    const o = this.sahip(id, sahip);
    if (!o.telefon || esleme !== o.esleme) reddet('Telefonun doğrulama numarası uyuşmuyor.');
    if (!o.onay) { o.onay = true; o.bitis = this.zaman() + 2 * 3600_000; }
    return this.durum(o);
  }
  telefonDurumu(token: string) { const o = this.mobil(token); const { olay: _olay, ...durum } = this.durum(o); return durum; }
  oku(token: string, id: string, barkod: string) {
    const o = this.mobil(token); const d = this.durum(o);
    if (!telefonBarkodu(barkod) || !/^[a-f0-9]{32}$/.test(id)) reddet('Barkod veya okutma kimliği geçersiz.');
    const eski = o.sonuclar.get(id);
    if (eski) { if (eski.barkod !== barkod) reddet('Aynı okutma kimliği farklı barkodla kullanılamaz.'); return { id, ...eski }; }
    if (o.olay?.id === id) { if (o.olay.barkod !== barkod) reddet('Okutma kimliği değiştirilemez.'); return { id, bekliyor: true }; }
    if (!d.hazir) reddet('Bilgisayar okutmaya hazır değil. Hedef ekranı açık tutun.');
    if (o.olay) reddet('Önceki okutmanın sonucu bekleniyor.');
    // Oturum başına sınır: silinen tekrar anahtarı yeniden işlenmesin.
    if (o.sonuclar.size >= 500) reddet('500 okutma tamamlandı. Bağlantıyı yeniden eşleştirin.');
    o.olay = { id, barkod, zaman: this.zaman() };
    return { id, bekliyor: true };
  }
  sonuc(id: string, sahip: string, olayId: string, sonuc: TelefonSonucu) {
    const o = this.sahip(id, sahip); this.durum(o);
    if (o.sonuclar.has(olayId)) return { tamam: true };
    if (!o.olay || o.olay.id !== olayId) reddet('Okutma artık beklemiyor.');
    o.sonuclar.set(olayId, { ...sonuc, barkod: o.olay.barkod }); o.olay = undefined;
    return { tamam: true };
  }
  kapat(id: string, sahip: string) {
    this.temizle(); const o = this.oturumlar.get(id);
    if (o && o.sahip !== sahip) reddet('Bu bağlantı başka bir oturuma ait.');
    this.oturumlar.delete(id); return { tamam: true };
  }
  hepsiniKapat() { clearInterval(this.temizleyici); this.oturumlar.clear(); this.denemeler.clear(); }
}
