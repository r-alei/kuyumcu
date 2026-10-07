import { expect, it } from 'vitest';
import { etiketOlculeri } from '../src/shared/etiket';
it('barkodu tam yazıcı noktalarında, iki yanda 10 modül boşlukla ölçülü üretir',()=>{
  for(const dpi of [203,300,600]){const o=etiketOlculeri('KY000001',40,12,dpi);expect(o.modul).toBe(101);expect(o.boslukNokta).toBe(o.modulNokta*10);expect(o.genislikMm).toBeCloseTo((101+20)*o.modulNokta*25.4/dpi);expect(o.genislikMm).toBeLessThanOrEqual(38);expect(Number.isInteger(o.modulNokta)).toBe(true);expect(o.yukseklikMm).toBeLessThanOrEqual(5.5);}
});
it('uzun barkodu dar alana sıkıştırmaz; uygun genişlikte kabul eder',()=>{
  const kod='ABCDEFGHIJKLMNOPQRSTUVWXYZ123456';expect(()=>etiketOlculeri(kod,40,12)).toThrow(/en az/);expect(etiketOlculeri(kod,100,12).modul).toBe(365);
  expect(()=>etiketOlculeri('KY000001',10,12)).toThrow(/genişletin/);
  expect(()=>etiketOlculeri('KY000001',40,5)).toThrow(/yükseklik/);expect(()=>etiketOlculeri('KY000001',40,12,200)).toThrow(/dpi/);
});
