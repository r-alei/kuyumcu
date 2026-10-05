import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Magaza } from '../src/server/magaza';
import { uygulamaKur } from '../src/server/app';
import { Kimlik } from '../src/server/kimlik';
import type { ParaHesabi } from '../src/shared/paraHesabi';
let m:Magaza;let kasa:ParaHesabi;let banka:ParaHesabi;
beforeEach(()=>{m=new Magaza(':memory:');kasa=m.paraHesabiEkle({ad:'Vitrin kasası',tur:'kasa',birimler:['TRY','USD'],negatifIzin:false});banka=m.paraHesabiEkle({ad:'Banka A',tur:'banka',birimler:['TRY','USD'],negatifIzin:false});});
afterEach(()=>m.kapat());
const nakit=(hesap=kasa.id,miktar='100')=>m.kasaIslem({tur:'acilis',hesap,birim:'TRY',miktar,aciklama:'Devir'});
const aktar=(kaynak=kasa.id,hedef=banka.id,miktar='40')=>m.transfer({kaynak,hedef,birim:'TRY',miktar,aciklama:'Aktarım'});
describe('para hesapları ve transfer',()=>{
  it('hesap kartının adı değişince geçmiş fişin hesap başlığı değişmez',()=>{
    nakit();const f=aktar();
    m.paraHesabiGuncelle(banka.id,{ad:'Yeni banka adı',tur:'banka',birimler:['TRY','USD'],negatifIzin:false,aktif:true});
    expect((m.fis(f.id).ozet.hesapAdlari as Record<string,string>)[banka.id]).toBe('Banka A');
    const ters=m.ters(f.id,'Aktarım iptali');
    expect((ters.ozet.hesapAdlari as Record<string,string>)[banka.id]).toBe('Yeni banka adı');
  });
  it('değişimde geçici iade aktarımı değil birleşik işlemin gerçek bakiyesi kontrol edilir',()=>{
    const a=m.urunEkle({ad:'Yüzük A',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun;
    const b=m.urunEkle({ad:'Yüzük B',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun;
    const f=m.satis({cariId:null,kalemler:[{urunId:a.id}],hurdalar:[],odemeler:[{hesapId:banka.id,yontem:'banka',birim:'TRY',miktar:'100'}],kalanBirimi:'TRY'});
    const r=m.degisim({iade:{hesapId:kasa.id,satisFisId:f.id,kalemler:[{urunId:a.id,miktar:'1'}],aciklama:'Değişim'},satis:{cariId:null,kalemler:[{urunId:b.id}],hurdalar:[],odemeler:[],kalanBirimi:'TRY'}});
    expect(r.farkTL).toBe('0.00');expect(m.bakiyeler()[kasa.id]).toEqual({});expect(m.bakiyeler()[banka.id].TRY).toBe('100.00');
    m.degisimIptal(r.id,'İptal');expect(m.bakiyeler()[kasa.id]).toEqual({});expect(m.urun(b.id).miktar).toBe('1');
  });
  it('birleşik değişimin gerçek para üstü yetersizse iade, satış ve bağın hepsi geri alınır',()=>{
    const a=m.urunEkle({ad:'Pahalı',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun;
    const b=m.urunEkle({ad:'Ucuz',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'50'}).urun;
    const f=m.satis({cariId:null,kalemler:[{urunId:a.id}],hurdalar:[],odemeler:[{hesapId:banka.id,yontem:'banka',birim:'TRY',miktar:'100'}],kalanBirimi:'TRY'});const once=m.fisler().length;
    expect(()=>m.degisim({iade:{hesapId:kasa.id,satisFisId:f.id,kalemler:[{urunId:a.id,miktar:'1'}],aciklama:'Değişim'},satis:{paraUstuHesapId:kasa.id,cariId:null,kalemler:[{urunId:b.id}],hurdalar:[],odemeler:[],kalanBirimi:'TRY'}})).toThrow(/yetersiz/);
    expect(m.fisler()).toHaveLength(once);expect(m.urun(a.id).miktar).toBe('0');expect(m.db.prepare('SELECT COUNT(*) AS n FROM degisim_bag').get()?.n).toBe(0);
    nakit(kasa.id,'50');const r=m.degisim({iade:{hesapId:kasa.id,satisFisId:f.id,kalemler:[{urunId:a.id,miktar:'1'}],aciklama:'Değişim'},satis:{paraUstuHesapId:kasa.id,cariId:null,kalemler:[{urunId:b.id}],hurdalar:[],odemeler:[],kalanBirimi:'TRY'}});expect(r.farkTL).toBe('-50.00');expect(m.bakiyeler()[kasa.id]).toEqual({});
  });
  it('transfer aynı birimde kaynağı azaltır hedefi artırır; gelir/cari/stok üretmez',()=>{
    nakit();const f=aktar();expect(f.tur).toBe('transfer');
    expect(m.bakiyeler()[kasa.id].TRY).toBe('60.00');expect(m.bakiyeler()[banka.id].TRY).toBe('40.00');
    expect(f.hareketler.reduce((s,h)=>s+Number(h.miktar),0)).toBe(0);expect(f.stokHareketleri).toHaveLength(0);
    expect(m.rapor().kasa.TRY).toBe('60.00');expect(m.rapor().banka.TRY).toBe('40.00');expect(m.maliyetRaporu().bilinenGelirTL).toBe('0.00');
    expect(m.gunSonu().hesaplar[kasa.id].TRY?.cikis).toBe('40.00');expect(m.gunSonu().tarihSonuBanka.TRY).toBe('40.00');
    m.ters(f.id,'Aktarım iptali');expect(m.bakiyeler()[kasa.id].TRY).toBe('100.00');expect(m.bakiyeler()[banka.id]).toEqual({});
  });
  it('yetersiz bakiye, aynı hesap, uyumsuz birim ve hassasiyette hiçbir yan kayıt bırakmaz',()=>{
    const once=m.fisler().length;expect(()=>aktar()).toThrow(/yetersiz/);expect(m.fisler()).toHaveLength(once);expect(m.bakiyeler()).toEqual({});
    expect(()=>aktar(kasa.id,kasa.id)).toThrow(/farklı/);expect(()=>aktar(kasa.id,banka.id,'1.001')).toThrow(/ondalık/);
    const euro=m.paraHesabiEkle({ad:'Euro',tur:'banka',birimler:['EUR'],negatifIzin:false});expect(()=>aktar(kasa.id,euro.id)).toThrow(/uyumlu/);
  });
  it('hedefte tüketilmiş transferin iptali negatif izin yoksa reddedilir',()=>{
    nakit();const f=aktar();m.kasaIslem({tur:'gider',hesap:banka.id,birim:'TRY',miktar:'40',aciklama:'Ödeme'});
    expect(()=>m.ters(f.id,'İptal')).toThrow(/yetersiz/);expect(m.fis(f.id).tersFisId).toBeNull();expect(m.bakiyeler()[kasa.id].TRY).toBe('60.00');
  });
  it('hesap türünü/hareketli birimi korur; bakiyeli hesap kapatılamaz',()=>{
    nakit();expect(()=>m.paraHesabiGuncelle(kasa.id,{...kasa,tur:'banka',aktif:true})).toThrow(/türü/);
    expect(()=>m.paraHesabiGuncelle(kasa.id,{...kasa,birimler:['USD'],aktif:true})).toThrow(/kaldırılamaz/);
    expect(()=>m.paraHesabiGuncelle(kasa.id,{...kasa,aktif:false})).toThrow(/Bakiyesi/);
    aktar(kasa.id,banka.id,'100');m.paraHesabiGuncelle(kasa.id,{...kasa,aktif:false});
    expect(()=>nakit()).toThrow(/Etkin/);expect(()=>m.db.prepare('DELETE FROM para_hesabi WHERE id=?').run(kasa.id)).toThrow(/silinemez/);
  });
  it('satış, para üstü ve iade seçilen hesaplara yazılır',()=>{
    const u=m.urunEkle({ad:'Yüzük',grupId:null,ayar:'22',gram:'1',yontem:'sabit',deger:'100'}).urun;
    const f=m.satis({cariId:null,kalemler:[{urunId:u.id}],hurdalar:[],odemeler:[{hesapId:kasa.id,yontem:'nakit',birim:'TRY',miktar:'120'}],paraUstuHesapId:kasa.id,kalanBirimi:'TRY'});
    expect(m.bakiyeler()[kasa.id].TRY).toBe('100.00');expect(m.bakiyeler().KASA).toBeUndefined();expect(f.ozet.paraUstu).toBe('20.00');
    m.iade({satisFisId:f.id,kalemler:[{urunId:u.id,miktar:'1'}],hesap:'KASA',hesapId:kasa.id,aciklama:'İade'});
    expect(m.bakiyeler()[kasa.id]).toEqual({});
  });
  it('cari ve tedarikçi ödemesi/masrafı farklı hesaplarda mutabık kalır',()=>{
    const c=m.cariEkle({ad:'Cari',tur:'ikisi'});nakit();nakit(banka.id,'200');
    m.cariIslem({cariId:c.id,yon:'ver',tur:'para',birim:'TRY',miktar:'20',yontem:'banka',hesapId:banka.id});
    m.malAlis({cariId:c.id,birim:'TRY',kalemler:[{ad:'Yüzük',grupId:null,ayar:'22',gram:'1',bedel:'100',iscilik:'0'}],odeme:'50',odemeYontemi:'banka',odemeHesapId:banka.id,masrafTL:'10',masrafHesap:'KASA',masrafHesapId:kasa.id,belgeNo:'1',aciklama:'Alış'});
    expect(m.bakiyeler()[banka.id].TRY).toBe('130.00');expect(m.bakiyeler()[kasa.id].TRY).toBe('90.00');expect(m.cariEkstre(c.id).bakiye.TRY).toBe('-30.00');
  });
  it('nakit ve banka seçimi gerçek hesap türüyle uyuşmalı',()=>{
    const c=m.cariEkle({ad:'Cari',tur:'musteri'});const once=m.fisler().length;
    expect(()=>m.cariIslem({cariId:c.id,yon:'al',tur:'para',birim:'TRY',miktar:'10',yontem:'nakit',hesapId:banka.id})).toThrow(/uyumlu/);
    expect(m.fisler()).toHaveLength(once);
  });
  it('yeni hesaplar kapanışta zorunludur ve kapalı tarih transferi engeller',()=>{
    nakit();const tarih=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});const g={baslangic:tarih,bitis:tarih,sayim:[{hesap:'KASA',birim:'TRY' as const,miktar:'0'}],aciklama:'Kapanış',farkAciklama:''};
    expect(()=>m.kapanisKaydet(g)).toThrow(/her kasa\/banka/);
    const k=m.kapanisKaydet({...g,sayim:[...g.sayim,{hesap:kasa.id,birim:'TRY',miktar:'100'}]});expect(k.snapshot.mutabakat[1].hesapAd).toBe('Vitrin kasası');
    expect(()=>aktar()).toThrow(/tarih kapalı/);
  });
  it('API transferi tekrar güvenlidir; hesap politikası sadece yöneticiye aittir',async()=>{
    const kimlik=new Kimlik(m.db),admin=kimlik.ekle({ad:'Admin',giris:'admin',rol:'yonetici',parola:'Test-parola-123456'},null,true);
    kimlik.ekle({ad:'Muhasebe',giris:'muhasebe',rol:'muhasebe',parola:'Test-parola-123456'},admin);kimlik.ekle({ad:'Kasiyer',giris:'kasiyer',rol:'kasiyer',parola:'Test-parola-123456'},admin);
    const h=(ad:string)=>({cookie:'kuyumcu-oturum='+kimlik.giris(ad,'Test-parola-123456','127.0.0.1').token,'idempotency-key':randomUUID()});nakit();const app=uygulamaKur(m,{kimlik:true});
    try{const headers=h('muhasebe'),payload={kaynak:kasa.id,hedef:banka.id,birim:'TRY',miktar:'40',aciklama:'Aktarım'};
      const a=await app.inject({method:'POST',url:'/api/fis/transfer',payload,headers});expect(a.statusCode).toBe(200);
      const b=await app.inject({method:'POST',url:'/api/fis/transfer',payload,headers});expect(b.json()).toEqual(a.json());expect(m.bakiyeler()[banka.id].TRY).toBe('40.00');
      expect((await app.inject({method:'POST',url:'/api/para-hesaplari',payload:{ad:'Yeni',tur:'kasa',birimler:['TRY'],negatifIzin:false},headers})).statusCode).toBe(403);
      const kasiyerHeaders=h('kasiyer');const liste=await app.inject({url:'/api/para-hesaplari',headers:kasiyerHeaders});expect(liste.statusCode).toBe(200);expect(liste.json()[0]).not.toHaveProperty('bakiye');
      expect((await app.inject({method:'POST',url:'/api/fis/transfer',payload,headers:kasiyerHeaders})).statusCode).toBe(403);
    }finally{await app.close();}
  });
});
