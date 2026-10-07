import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
let m:Magaza;
beforeEach(()=>{m=new Magaza(':memory:');});afterEach(()=>{m.kapat();vi.useRealTimers();});
const ekle=()=>m.kasaIslem({tur:'acilis',hesap:'KASA',birim:'TRY',miktar:'1',aciklama:'Sayfalama'});
it('300 üzeri geçmişi boşluk/tekrar bırakmadan gezdirir; son sayfa ve toplamı doğru verir',async()=>{
  for(let i=0;i<351;i++)ekle();const app=uygulamaKur(m);
  try {
    const nos:number[]=[];
    for(let p=1;p<=8;p++){const r=await app.inject({url:`/api/fisler?limit=50&sayfa=${p}`});expect(r.statusCode).toBe(200);const v=r.json();expect(v.toplam).toBe(351);expect(v.sayfaAdedi).toBe(8);nos.push(...v.kayitlar.map((f:any)=>f.no));}
    expect(nos).toEqual(Array.from({length:351},(_,i)=>351-i));
    expect((await app.inject({url:'/api/fisler?limit=50&sayfa=99'})).json().sayfa).toBe(8);
    expect(Array.isArray((await app.inject({url:'/api/fisler?limit=1000'})).json())).toBe(true);
  } finally {await app.close();}
});
it('tarih aralığı, cari ve numara birleşik filtreleri sayım ve listeye aynı uygulanır',()=>{
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-10-06T10:00:00Z'));ekle();
  vi.setSystemTime(new Date('2026-10-07T10:00:00Z'));const c=m.cariEkle({ad:'Cari',tur:'musteri'}),f=m.cariAcilis({cariId:c.id,birim:'TRY',miktar:'5',yon:'borc',aciklama:'Devir'});ekle();
  const s=m.fisSayfasi({baslangic:'2026-10-07',bitis:'2026-10-07',cariId:c.id,no:f.no});expect(s.toplam).toBe(1);expect(s.kayitlar[0].id).toBe(f.id);
  expect(m.fisSayfasi({no:999})).toMatchObject({toplam:0,kayitlar:[],sayfa:1,sayfaAdedi:1});
});
it('geçersiz sayfa/numara/tarih aralığına açık hata verir',async()=>{
  const app=uygulamaKur(m);try{for(const q of ['sayfa=0','sayfa=-1','sayfa=1.5','no=NaN','no=0','baslangic=2026-10-08&bitis=2026-10-07'])expect((await app.inject({url:'/api/fisler?'+q})).statusCode).toBe(400);}finally{await app.close();}
});
