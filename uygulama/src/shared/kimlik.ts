export type Rol = 'yonetici' | 'muhasebe' | 'kasiyer';
export interface Kullanici { id:string;ad:string;giris:string;rol:Rol;aktif:boolean }
export interface OturumDurumu { gerekli:boolean;kurulum:boolean;kullanici:Kullanici|null }
export const ROLLER:Record<Rol,string>={yonetici:'Yönetici',muhasebe:'Muhasebe',kasiyer:'Kasiyer'};
