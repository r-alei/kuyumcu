export interface PosTerminal {id:string;ad:string;bankaId:string;komisyon:string;blokeGun:number;aktif:boolean}
export interface PosTaksit {id:string;tahsilatId:string;fisId:string;fisNo:number;terminalId:string;terminalAd:string;bankaId:string;sira:number;taksit:number;brut:string;beklenenKomisyon:string;beklenenNet:string;beklenenTarih:string;yatanBrut:string;gercekKomisyon:string;kalanBrut:string}
export interface PosYatisGirdisi {taksitId:string;bankaId:string;brut:string;komisyon:string;aciklama:string}
