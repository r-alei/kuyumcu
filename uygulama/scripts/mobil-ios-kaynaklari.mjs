import xcode from 'xcode';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const yol=new URL('../ios/App/App.xcodeproj/project.pbxproj',import.meta.url);
const kaynak=readFileSync(yol,'utf8');
const project=xcode.project(fileURLToPath(yol));project.parseSync();
const group=project.findPBXGroupKey({name:'App'}) ?? project.findPBXGroupKey({path:'App'});
if(!group)throw new Error('Xcode App grubu bulunamadı.');
for(const ad of ['YerelOkuyucuPlugin.swift','MobilBridgeViewController.swift']){
  if(!kaynak.includes(ad))project.addSourceFile(ad,{target:project.getFirstTarget().uuid},group);
}
for(const ref of Object.values(project.pbxFileReferenceSection())) {
  if(typeof ref==='object'&&ref&&('explicitFileType' in ref)&&(!ref.explicitFileType||ref.explicitFileType==='undefined'))delete ref.explicitFileType;
}
writeFileSync(yol,project.writeSync());
console.log('Yerel bağlantı Swift kaynakları Xcode projesine bağlı.');
