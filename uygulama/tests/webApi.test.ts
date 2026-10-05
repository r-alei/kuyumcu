import {beforeEach,afterEach,it,expect,vi} from 'vitest';
let depo:Map<string,string>;
beforeEach(()=>{vi.resetModules();depo=new Map();vi.stubGlobal('sessionStorage',{getItem:(k:string)=>depo.get(k)??null,setItem:(k:string,v:string)=>depo.set(k,v)});});
afterEach(()=>vi.unstubAllGlobals());
it('belge base64 veya özel gövde tekrar deposuna yazılmaz; ağ hatasında aynı anahtar yeniden kullanılır',async()=>{
 const fetch=vi.fn().mockRejectedValueOnce(new Error('Ağ hatası')).mockResolvedValueOnce(new Response(JSON.stringify({id:'1'}),{status:200}));vi.stubGlobal('fetch',fetch);const {api}=await import('../src/web/api');const govde={ad:'kira.pdf',base64:'Özel-dosya-içeriği',aciklama:'Özel açıklama'};
 await expect(api('/fis/1/belge-ekleri',{govde})).rejects.toThrow('Ağ hatası');const saklanan=depo.get('kuyumcu-bekleyen-islemler')!;expect(saklanan).not.toContain('Özel');expect(saklanan).not.toContain('kira.pdf');expect(Object.keys(JSON.parse(saklanan))[0]).toMatch(/:[a-f0-9]{64}$/);
 await api('/fis/1/belge-ekleri',{govde});expect(fetch.mock.calls[0][1].headers['Idempotency-Key']).toBe(fetch.mock.calls[1][1].headers['Idempotency-Key']);expect(JSON.parse(depo.get('kuyumcu-bekleyen-islemler')!)).toEqual({});
});
it('eski sürümden kalan anahtar korunarak gövde deposu özet anahtarına taşınır',async()=>{
 const govde={miktar:'100'},eski='POST:/fis/kasa:'+JSON.stringify(govde);depo.set('kuyumcu-bekleyen-islemler',JSON.stringify({[eski]:'eski-istek-anahtari'}));const fetch=vi.fn().mockRejectedValue(new Error('Ağ hatası'));vi.stubGlobal('fetch',fetch);const {api}=await import('../src/web/api');await expect(api('/fis/kasa',{govde})).rejects.toThrow();expect(fetch.mock.calls[0][1].headers['Idempotency-Key']).toBe('eski-istek-anahtari');expect(depo.get('kuyumcu-bekleyen-islemler')).not.toContain('miktar');
});
it('okunamayan başarılı yanıt başarı sayılmaz; tekrar anahtarı korunur',async()=>{
 const fetch=vi.fn().mockResolvedValue(new Response('bozuk yanıt',{status:200}));vi.stubGlobal('fetch',fetch);const {api}=await import('../src/web/api');await expect(api('/fis/kasa',{govde:{miktar:'100'}})).rejects.toThrow(/yanıtı okunamadı/);expect(Object.keys(JSON.parse(depo.get('kuyumcu-bekleyen-islemler')!))).toHaveLength(1);
});

it('eski sürümde başka işlemden kalan gövdeler de içeriksiz anahtarlara dönüşür',async()=>{
 const bir={aciklama:'Özel bir'},iki={base64:'Özel iki'},k1='POST:/fis/kasa:'+JSON.stringify(bir),k2='POST:/fis/1/belge-ekleri:'+JSON.stringify(iki);depo.set('kuyumcu-bekleyen-islemler',JSON.stringify({[k1]:'birinci',[k2]:'ikinci'}));const fetch=vi.fn().mockRejectedValue(new Error('Ağ hatası'));vi.stubGlobal('fetch',fetch);const {api}=await import('../src/web/api');await expect(api('/fis/kasa',{govde:bir})).rejects.toThrow();const kayit=depo.get('kuyumcu-bekleyen-islemler')!;expect(kayit).not.toContain('Özel');expect(kayit).not.toContain('base64');expect(Object.keys(JSON.parse(kayit))).toHaveLength(2);await expect(api('/fis/1/belge-ekleri',{govde:iki})).rejects.toThrow();expect(fetch.mock.calls[1][1].headers['Idempotency-Key']).toBe('ikinci');
});
