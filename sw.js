const VERSION="1.13.0";
const CACHE="uboot-"+VERSION, SONS_CACHE="uboot-sons-3", NAV_CACHE="uboot-navires-1";       // SONS_CACHE et NAV_CACHE : à augmenter seulement si des sons ou des vues de navires changent
const COEUR=["./","./index.html","./guide.html","./manifest.json","./icon-192.png","./icon-512.png","./icon-512-maskable.png","./css/style.css","./polices/barlow-600.woff2","./polices/barlow-700.woff2","./img/poste-portrait.webp","./img/poste-paysage.webp","./img/cadran.webp","./img/periscope.webp","./img/zentrale.webp","./img/equipage.webp",
  ...["capacitor","sons-liste","base","son","monde","partie","commandes","simulation","navires","poste","pupitre","carte","navires-vues","decor","periscope","impact","insignes","postes","equipage","ecole","imprevus","campagne","tir","boucle","carriere","maj","menus"].map(n=>"./js/"+n+".js")];
// chaque version est complète et cohérente : tout vient de son propre cache
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(COEUR.map(u=>new Request(u,{cache:"reload"}))))));
// ne JAMAIS toucher aux caches des autres applis de chrissorbadere.github.io
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("uboot-")&&n!==CACHE&&n!==SONS_CACHE&&n!==NAV_CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("message",e=>{
  if(e.data==="activer") self.skipWaiting();
  if(e.data==="sons") e.waitUntil((async()=>{ const c=await caches.open(NAV_CACHE), t=await (await caches.match("./js/navires-vues.js")||await fetch("./js/navires-vues.js")).text(), V=JSON.parse(t.slice(t.indexOf("={")+1,t.lastIndexOf("}")+1));
    for(const n in V) for(let i=0;i<V[n].v.length;i++){ const u="./img/navires/"+n+"-"+i+".webp"; if(!(await c.match(u))) try{ await c.add(u); }catch(x){} } })());
  if(e.data==="sons") e.waitUntil((async()=>{ const c=await caches.open(SONS_CACHE), t=await (await caches.match("./js/sons-liste.js")||await fetch("./js/sons-liste.js")).text();
    for(const n of Object.keys(JSON.parse(t.slice(t.indexOf("{"),t.lastIndexOf("}")+1)))){ const u="./sons/"+n+".mp3"; if(!(await c.match(u))) try{ await c.add(u); }catch(x){} } })());
});
self.addEventListener("fetch",e=>{
  const r=e.request, u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin||/version\.json$/.test(u.pathname)) return;
  if(/\.mp3$/.test(u.pathname)) return e.respondWith(caches.open(SONS_CACHE).then(async c=>{ const h=await c.match(r,{ignoreSearch:true}); if(h) return h; const n=await fetch(r); if(n.ok&&n.status===200) c.put(r,n.clone()); return n; }));
  if(/\/img\/navires\//.test(u.pathname)) return e.respondWith(caches.open(NAV_CACHE).then(async c=>{ const h=await c.match(r,{ignoreSearch:true}); if(h) return h; const n=await fetch(r); if(n.ok&&n.status===200) c.put(r,n.clone()); return n; }));
  e.respondWith(caches.open(CACHE).then(async c=>await c.match(r,{ignoreSearch:true})||(r.mode==="navigate"&&!/guide/.test(u.pathname)&&await c.match("./index.html"))||fetch(r)));
});
