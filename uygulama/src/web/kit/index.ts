// Arayüz bileşen kiti. Sayfalar yeni input/düğme/tablo/pencere deseni yazmak yerine bunları kullanır.
// Görünüm: temel.css (öğe varsayılanları), ortak-tasarim.css (ortak sınıflar), kit/kit.css (kite özgü sınıflar).
export { Alan, Ekli, Girdi, Metin, Secim, Onay, Radyolar, type GirdiOzellikleri, type MetinOzellikleri, type SecimSecenegi, type RadyoSecenegi } from './Alan';
export { Dugme, DugmeGrubu, type DugmeTuru } from './Dugme';
export { Yuzey, FormIzgarasi, AracSeridi, TabloKabi, Kume, Uyari } from './Yerlesim';
export { Sekmeler, type Sekme } from './Sekmeler';
export { Pencere, type PencereOzellikleri } from './Pencere';
export { Sayfa, Olcu, OlcuSeridi, BosDurum, type OlcuTonu } from './Sayfa';
export { useDokunmatikEkran, useTelefonBaglantiDurumu, useTelefonOkuyucuHazir } from './kancalar';
