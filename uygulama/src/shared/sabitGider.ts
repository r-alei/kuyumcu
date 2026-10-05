import type { ParaBirim } from './paraHesabi';
export interface SabitGiderGirdisi {ad:string;kategoriId:string;hesapId?:string;cariId?:string;birim:ParaBirim;miktar:string;baslangic:string;bitis:string|null;gun:number;aktif:boolean}
export interface SabitGider extends SabitGiderGirdisi {id:string;surum:number}
export interface SabitGiderDonemi {plan:SabitGider;donem:string;vade:string;durum:'kapsamdisi'|'taslak'|'iptal'|'kayitli';fisId:string|null;fisNo:number|null;gecmis:{fisId:string;fisNo:number;iptal:boolean;snapshot:Record<string,unknown>}[]}
export interface SabitGiderIsle {planId:string;donem:string;beklenenSurum:number;miktar:string;tlKuru?:string;belgeNo:string;belgeTarihi:string;aciklama:string}
export const ayMi=(v:string)=>typeof v==='string'&&/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(v);
export function ayinGunu(ay:string,gun:number){const [y,m]=ay.split('-').map(Number),son=new Date(Date.UTC(y,m,0)).getUTCDate();return ay+'-'+String(Math.min(gun,son)).padStart(2,'0');}
