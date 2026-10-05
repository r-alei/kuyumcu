import type { BirimKod } from './tipler';
export type ParaBirim = Extract<BirimKod,'TRY'|'USD'|'EUR'>;
export interface ParaHesabi {id:string;ad:string;tur:'kasa'|'banka';birimler:ParaBirim[];negatifIzin:boolean;aktif:boolean;zaman:string;bakiye:Partial<Record<BirimKod,string>>}
export interface ParaHesabiGirdisi {ad:string;tur:'kasa'|'banka';birimler:ParaBirim[];negatifIzin:boolean}
export interface TransferGirdisi {kaynak:string;hedef:string;birim:ParaBirim;miktar:string;aciklama:string}
