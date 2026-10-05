export const BELGE_EKI_MAX = 3 * 1024 * 1024;
export const BELGE_EKI_BASE64_MAX = Math.ceil(BELGE_EKI_MAX / 3) * 4;
export interface BelgeEkiGirdisi {ad:string;base64:string;aciklama:string}
export interface BelgeEki {id:string;fisId:string;ad:string;mime:string;boyut:number;sha256:string;aciklama:string;zaman:string;kullaniciAd:string;aktif:boolean;gecmis:{aktif:boolean;aciklama:string;zaman:string;kullaniciAd:string}[]}
