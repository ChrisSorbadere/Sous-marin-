// Rassemble dans www/ ce que contient l'appli (APK et paquet de mise à jour) : node outils/www.mjs
import fs from 'fs';
fs.rmSync('www',{recursive:true,force:true}); fs.mkdirSync('www');
for(const f of ['index.html','guide.html','manifest.json','version.json','icon-192.png','icon-512.png','icon-512-maskable.png','css','js','polices','img','sons']) fs.cpSync(f,'www/'+f,{recursive:true});
console.log('www prêt');
