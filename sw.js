const VERSION="1.14.0";
const CACHE="uboot-"+VERSION, SONS_CACHE="uboot-sons-3", NAV_CACHE="uboot-navires-1";       // SONS_CACHE et NAV_CACHE : à augmenter seulement si des sons ou des vues de navires changent
const COEUR=["./","./index.html","./guide.html","./manifest.json","./icon-192.png","./icon-512.png","./icon-512-maskable.png","./css/style.css","./polices/barlow-600.woff2","./polices/barlow-700.woff2","./img/poste-portrait.webp","./img/poste-paysage.webp","./img/cadran.webp","./img/periscope.webp","./img/zentrale.webp","./img/equipage.webp",
  ...["capacitor","sons-liste","base","son","monde","partie","commandes","simulation","navires","poste","pupitre","carte","navires-vues","decor","periscope","impact","insignes","postes","equipage","ecole","imprevus","campagne","tir","boucle","carriere","maj","horsligne","menus"].map(n=>"./js/"+n+".js")];
// chaque version est complète et cohérente : tout vient de son propre cache. Réseau faible : trois essais par fichier, et ce qui est déjà rangé n'est pas repris.
self.addEventListener("install",e=>e.waitUntil((async()=>{ const c=await caches.open(CACHE); let i=0;
  const un=async()=>{ while(i<COEUR.length){ const u=COEUR[i++]; if(await c.match(u)) continue;
    for(let n=1;;n++) try{ const r=await fetch(new Request(u,{cache:"no-cache"})); if(!r.ok) throw Error(u+" "+r.status); await c.put(u,r); break; }catch(x){ if(n>2) throw x; await new Promise(f=>setTimeout(f,n*1000)); } } };
  await Promise.all([un(),un(),un(),un()]); })()));
// ne JAMAIS toucher aux caches des autres applis de chrissorbadere.github.io
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("uboot-")&&n!==CACHE&&n!==SONS_CACHE&&n!==NAV_CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("message",e=>{ if(e.data==="activer") self.skipWaiting(); });       // sons et vues des navires : demandés par js/horsligne.js, rangés ci-dessous
self.addEventListener("fetch",e=>{
  const r=e.request, u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin||/version\.json$/.test(u.pathname)) return;
  if(/\.mp3$/.test(u.pathname)) return e.respondWith(caches.open(SONS_CACHE).then(async c=>{ const h=await c.match(r,{ignoreSearch:true}); if(h) return h; const n=await fetch(r); if(n.ok&&n.status===200) c.put(r,n.clone()); return n; }));
  if(/\/img\/navires\//.test(u.pathname)) return e.respondWith(caches.open(NAV_CACHE).then(async c=>{ const h=await c.match(r,{ignoreSearch:true}); if(h) return h; const n=await fetch(r); if(n.ok&&n.status===200) c.put(r,n.clone()); return n; }));
  e.respondWith(caches.open(CACHE).then(async c=>await c.match(r,{ignoreSearch:true})||(r.mode==="navigate"&&!/guide/.test(u.pathname)&&await c.match("./index.html"))||fetch(r)));
});
