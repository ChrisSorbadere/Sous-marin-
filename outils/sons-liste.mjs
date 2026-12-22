// Mesure les sons de sons/ (volume, crête) et écrit js/sons-liste.js. À relancer après tout ajout : node outils/sons-liste.mjs
import {execFileSync,spawnSync} from 'child_process'; import fs from 'fs';
const L={};
for(const f of fs.readdirSync('sons').filter(f=>f.endsWith('.mp3')).sort()){
  const o=spawnSync('ffmpeg',['-hide_banner','-i','sons/'+f,'-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8'}).stderr;
  const t=o.slice(o.lastIndexOf('Summary:')); const l=+(/I:\s+(-?[\d.]+)/.exec(t)||[0,-18])[1], p=+(/Peak:\s+(-?[\d.]+)/.exec(t)||[0,-1])[1];
  L[f.slice(0,-4)]=[l,p]; }
fs.writeFileSync('js/sons-liste.js','"use strict";\n// généré par outils/sons-liste.mjs : nom -> [volume LUFS, crête dB]\nconst SONS='+JSON.stringify(L)+';\n');
console.log(Object.keys(L).length+' sons');
