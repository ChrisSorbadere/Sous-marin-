"use strict";
/* ---------- imprévus de mission, indices de recherche, fatigue des machines, moments du bord ----------
   Tout est daté avec G.t et rangé dans G (G.imp, G.moments, G.chauffe) : une patrouille reprise continue comme elle était. */
const ROSE=["au nord","au nord-est","à l'est","au sud-est","au sud","au sud-ouest","à l'ouest","au nord-ouest"];
const versOu=b=>ROSE[Math.round(((b*R2D+90+360)%360)/45)%8], cap3=b=>String(Math.round((b*R2D+90+360)%360)%360).padStart(3,"0");

/* ---- A2 : chercher, puis se placer devant ---- */
// le point où couper la route d'un convoi, 1 500 m devant lui, à l'allure de surface
function routeInterception(x,y,course,kn){
  const s=G.sub, v=kn*KN, V=17.6*KN; let t=0,px=x,py=y; for(let i=0;i<12;i++){ px=x+Math.cos(course)*(v*t+1500); py=y+Math.sin(course)*(v*t+1500); t=dist(s.x,s.y,px,py)/V; } return {b:angTo(s.x,s.y,px,py),t,x:px,y:py}; }
function conseilRoute(x,y,course){ const r=routeInterception(clamp(x,0,WORLD),clamp(y,0,WORLD),course,5); say("Pour passer devant lui : cap "+cap3(r.b)+", en surface à Rapide, "+duree(r.t/600)+" à l'horloge du bord.","cmd","stm"); }
// fumées au-delà de la coque visible : de jour, par temps clair, on les voit avant les navires
function fumeesVisibles(){
  const s=G.sub, vis=currentVisRange(), L=todInfo(G.env.clock).light, w=G.env.weather; if(L<0.45||w.fog>0.4||w.sea>0.6||!(s.depth<4||(s.peri>0.7&&s.depth<=PERISCOPE_DEPTH))) return [];
  return G.contacts.filter(c=>c.alive&&c.type==="cargo"&&!c.moored&&!c.loner&&!c.sinking).map(c=>({c,d:dist(s.x,s.y,c.x,c.y),b:angTo(s.x,s.y,c.x,c.y)})).filter(o=>o.d>vis&&o.d<vis+(s.depth<4?4200:2600)*(1-w.fog)); }
function indices(dt){
  if(G.phase!=="attack"||!G.scenario.merchants||chasse()) return; const s=G.sub, n=G.convoyNum||1, m=aliveMerch().filter(c=>!c.loner); if(!m.length) return;
  const c=centroid(m), d=dist(s.x,s.y,c.x,c.y), b=angTo(s.x,s.y,c.x,c.y), vu=m.some(k=>k.seen!==undefined&&G.t-k.seen<60); if(vu){ G.vuConvoi=n; return; } if(G.vuConvoi===n) return;
  G.indT=(G.indT||0)-dt; if(G.indT>0) return; G.indT=4;
  if(fumeesVisibles().length){ if(G.fumDit!==n){ G.fumDit=n; say("Fumée à l'horizon, au "+cap3(b)+" ! Plusieurs panaches, un convoi.","cmd","wache"); conseilRoute(c.x,c.y,G.convoyBase); G.sonDit=G.t+500; } return; }
  if(s.depth>=8&&s.vel<3.4&&d<HYDRO_BASE*1.75&&!G.sound.some(q=>q.type==="cargo")&&!(G.sonDit>G.t)){ G.sonDit=G.t+420; say(["Un grondement, très loin "+versOu(b)+". Beaucoup d'hélices.","Toujours ce grondement "+versOu(b)+"."][G.sonN?1:0],"cmd","horcher"); G.sonN=1; }
}
// H3 : le reste du convoi, des colonnes entières derrière les cargos à portée. Un décor : ni cible, ni bruit, ni calcul à chaque pas ; la place se déduit de G.t.
const FOND_MIN=3600;                                             // jamais plus près à l'œil : hors de portée des torpilles (3 200 m)
function poseFond(sc,x,y,cap){ G.fond=null; if(!(sc.merchants>=4)) return; const n=tailleConvoi(anneeJeu())-sc.merchants, b=cap+Math.PI/2, cote=(G.sub.x-x)*Math.cos(b)+(G.sub.y-y)*Math.sin(b)>0?-1:1; G.fond={x,y,cap,cote,n,t:G.t}; }
function navireFond(F,i){                                        // cinq rangs, colonnes à 600 m ; navires à 1 100 m au lieu de 450, car ils sont dessinés 2,6 fois trop gros : sinon tout se cache derrière les cargos proches
  const col=Math.floor(i/5), rang=i%5, a=5*KN*(G.t-F.t)+(2-rang)*1100+(alea(col+7300)-.5)*900+(alea(i+7000)-.5)*240, l=F.cote*(3000+col*600+(alea(i+7100)-.5)*160);
  return {x:F.x+Math.cos(F.cap)*a-Math.sin(F.cap)*l,y:F.y+Math.sin(F.cap)*a+Math.cos(F.cap)*l}; }
function convoiFond(portee){
  const F=G.fond, s=G.sub, L=[]; if(!F) return L;
  for(let i=0;i<F.n;i++){ const p=navireFond(F,i), d=dist(s.x,s.y,p.x,p.y); if(d>portee||landAt(p.x,p.y)) continue;
    L.push({d:Math.max(d,FOND_MIN),b:angTo(s.x,s.y,p.x,p.y),i,c:{kind:alea(i+7200)<0.25?"tanker":"liberty",hdg:F.cap,nm:"f"+i,vNow:5}}); }
  return L; }
function fumeesFond(vis){ const L=todInfo(G.env.clock).light, w=G.env.weather; return L<0.45||w.fog>0.4||w.sea>0.6?0:(G.sub.depth<4?4200:2600)*(1-w.fog); }
function voirFond(){
  const s=G.sub; if(!G.fond||G.fondDit||chasse()||G.t<(G.fondT||0)||!(s.depth<4||(s.peri>0.9&&s.depth<=PERISCOPE_DEPTH))) return; G.fondT=G.t+8;
  if(convoiFond(currentVisRange()).length<4) return; G.fondDit=true; say("Derrière eux, d'autres colonnes à perte de vue. Trop loin pour nous : tenons-nous-en aux plus proches.","cmd","wache"); }
// de nuit, en surface, au milieu des colonnes : l'Asdic ne voit pas un bateau en surface et les veilleurs regardent dehors
function dansLesColonnes(){ const s=G.sub; if(s.depth>=4||todInfo(G.env.clock).light>0.4) return false; let n=0; for(const c of G.contacts) if(c.alive&&c.type==="cargo"&&!c.loner&&!c.moored&&dist(c.x,c.y,s.x,s.y)<750) n++; return n>=2; }

/* ---- J7 : les machines ne cassent plus au hasard ---- */
function machines(dt){
  const s=G.sub; if(G.engineFail>0) return; const pousse=s.spd===3&&s.vel>5; G.chauffe=clamp((G.chauffe||0)+(pousse?dt:-1.6*dt),0,2400);
  if(!pousse) return; if(G.chauffe>1300&&!(G.chaufDit>G.t)){ G.chaufDit=G.t+500; say("Les machines chauffent. À Rapide, elles ne tiendront plus longtemps.","cmd","li"); }
  if(G.chauffe>1700&&Math.random()<dt/600) avarie("Un coussinet a grillé : trop longtemps à Rapide. Lente seulement, le temps de réparer.");
}
function avarie(txt){ G.engineFail=60+Math.random()*40; G.chauffe=0; G.avaries=(G.avaries||0)+1; say("Avarie machine ! "+txt,"alarm","li"); vibrate(60); }
function chocMachines(dmg){ if(dmg>14&&!(G.engineFail>0)&&Math.random()<clamp((dmg-12)/80,0.05,0.28)) avarie("Le choc a faussé un arbre. Lente seulement, le temps de réparer."); }

/* ---- A3 : un imprévu par mission ---- */
const IMPREVUS={ survive:["renfort","joint"], minelay:["vedette","fusee"], v2:["remorque","vedette"], milchkuh:["deplace"], commando:["plage"], port:["appareille"], biber:["courant"] };
function prepareImprevu(sc){ const L=IMPREVUS[sc.id]; if(L) G.imp={k:L[Math.floor(Math.random()*L.length)],fait:false}; }
function nouvelleEscorte(x,y,o){ const c={type:"escort",x:clamp(x,100,WORLD-100),y:clamp(y,100,WORLD-100),hdg:0,spd:6,alive:true,state:"patrol",fixT:0,dcT:0,asdicT:0,lkx:0,lky:0,px:0,py:0,hp:6,tons:1300,...o}; auLarge(c,14); G.contacts.push(c); return c; }
function imprevu(){
  const I=G.imp, s=G.sub, M=G.mission; if(!I||I.fait||G.over) return; const fait=()=>{ I.fait=true; }, dM=M&&M.x?dist(s.x,s.y,M.x,M.y):1e9;
  if(I.k==="renfort"&&M&&M.t<1800){ if(dif().id==="as") Object.assign(I,{k:"joint"}); else fait(); const a=Math.random()*TAU, c=nouvelleEscorte(s.x+Math.cos(a)*2600,s.y+Math.sin(a)*2600,{state:"search",searchT:700,lkx:s.x,lky:s.y,spd:7}); c.hdg=angTo(c.x,c.y,s.x,s.y); say("Une quatrième escorte. Hélices rapides "+versOu(angTo(s.x,s.y,c.x,c.y))+", elle vient vers nous.","alarm","horcher"); }
  else if(I.k==="joint"&&M&&M.t<1700&&s.depth>40){ fait(); s.leak=clamp(s.leak+0.9,0,3); say("Un presse-étoupe lâche à l'arrière ! L'eau entre et la pompe s'entend. On colmate.","alarm","li"); }
  else if(I.k==="vedette"&&((M.type==="minelay"&&M.laid>=2)||(M.type==="v2"&&dM<2600))){ fait(); const a=angTo(M.x,M.y,WORLD/2,WORLD/2)+(Math.random()-.5), v2=M.type==="v2", r=v2?2900:1900, gx=clamp(M.x+Math.cos(a)*r,300,WORLD-300), gy=clamp(M.y+Math.sin(a)*r,300,WORLD-300), c=nouvelleEscorte(gx,gy,{hp:4,tons:750,state:v2?"patrol":"search",searchT:300,lkx:M.x,lky:M.y,guard:v2?{x:gx,y:gy,r:900}:{x:M.x,y:M.y,r:1200}});      /* au point V2, elle croise à distance : la fenêtre existe */ c.hdg=angTo(c.x,c.y,M.x,M.y); say("Une vedette sort de l'ombre "+versOu(angTo(s.x,s.y,c.x,c.y))+". Elle n'était pas prévue.","alarm",s.depth<4?"wache":"horcher"); }
  else if(I.k==="fusee"&&M.laid>=3){ fait(); G.det=Math.max(G.det,52); const e=G.contacts.find(c=>c.alive&&c.type==="escort"); if(e){ e.state="search"; e.searchT=260; e.lkx=s.x+(Math.random()-.5)*900; e.lky=s.y+(Math.random()-.5)*900; } say("Une fusée éclairante sur le chenal ! Le patrouilleur vient voir. Silence, ou finissons vite.","alarm","horcher"); }
  else if(I.k==="remorque"&&dM<4200){ fait(); G.remorque=120; say("La remorque a cassé ! Surface, machines stoppées, une demi-minute pour la reprendre.","alarm","stm"); }
  else if(I.k==="deplace"&&G.milk&&!G.milk.done&&s.depth<4&&dist(s.x,s.y,G.milk.x,G.milk.y)<1500){ fait(); const a=Math.random()*TAU; for(let i=0;i<24;i++){ const b=a+i*0.7, o={x:clamp(G.milk.x+Math.cos(b)*2300,400,WORLD-400),y:clamp(G.milk.y+Math.sin(b)*2300,400,WORLD-400)}; if(dist(o.x,o.y,s.x,s.y)>1700&&seabedAt(o.x,o.y)>40){ G.milk.x=o.x; G.milk.y=o.y; break; } } say("Personne au rendez-vous. Signal court du ravitailleur : un avion l'a fait bouger. Le nouveau point est sur la carte.","alarm","funker"); }
  else if(I.k==="plage"&&dM<1500){ fait(); const o={x:M.x,y:clamp(M.y+(Math.random()<.5?-1:1)*(1000+Math.random()*400),400,WORLD-400)}; auLarge(o,16); M.x=o.x; M.y=o.y; say("Des lampes sur la plage : une patrouille. On débarquera plus loin, le point est corrigé sur la carte.","alarm","wache"); }
  else if(I.k==="appareille"&&(M.destroyed||0)>=1){ fait(); const c=G.contacts.find(c=>c.alive&&c.moored&&!c.sinking); if(c){ const h=angTo(c.x,c.y,WORLD/2,c.y); c.moored=false; c.loner=true; c.wT=1e9; c.wHdg=h; c.spd=4; say("Un cargo coupe ses amarres et sort de la rade. Il va passer à portée.","cmd","wache"); } }
  else if(I.k==="courant"&&G.t>260){ fait(); const c=G.contacts.find(c=>c.moored); G.current={a:c?angTo(s.x,s.y,c.x,c.y)+(Math.random()<.5?1:-1)*1.4:0,v:0.45}; say("La marée tourne, le courant nous pousse de côté. Corrigeons le cap.","cmd","stm"); }
}
function tientRemorque(dt){ if(!(G.remorque>0)) return; if(G.sub.depth<4&&G.sub.vel<0.8){ G.remorque-=dt; if(G.remorque<=0){ G.remorque=0; say("Remorque reprise. On peut repartir.","cmd","stm"); } } }

/* ---- A6 : ce que le tonnage ne dit pas ---- */
const hommesA=k=>/transport/i.test(k)?0:/pétrolier/i.test(k)?45:/pêche|vedette/i.test(k)?8:/corvette/i.test(k)?85:/destroyer/i.test(k)?145:/cuirassé|croiseur|porte-avions/i.test(k)?0:40;
function momentNaufrage(c){
  if((G.momN||0)>=2||c.kind==="neutral"||c.kind==="fisher") return; const nm=shipName(c), surf=G.sub.depth<4, gros=c.kind==="troop"; G.momN=(G.momN||0)+1;
  const L=seul()?[[nm+". Une quarantaine d'hommes vivaient à bord.","iwo"]]:gros?[[nm+". Il transportait des soldats, plusieurs centaines peut-être. Le bord se tait.","iwo"]]:G.momN===1?[["Krüger écrit le nom dans le journal : "+nm+". Personne ne parle.","stm"],[nm+". Une quarantaine d'hommes vivaient à bord.","iwo"]]:surf?[["Des canots à la mer. Lange les compte à voix basse, puis s'arrête.","wache"]]:[["On entend craquer la coque qui descend. Schmidt retire ses écouteurs.","horcher"]];
  const t=L[Math.floor(Math.random()*L.length)]; (G.moments=G.moments||[]).push({t:G.t+56,fin:G.t+700,x:t[0],q:t[1]});
}
function moments(){ if(!G.moments||!G.moments.length||chasse()) return; const m=G.moments[0]; if(G.t<m.t) return; G.moments.shift(); if(G.t<m.fin) say(m.x,"cmd",m.q); }
function bateauAmi(){
  if(G.amiDit||G.t<380||seul()) return; G.amiDit=true; const c=G.scenario.camp, i=c?etapeDe(loadCamp()):-1;
  if(c&&i===7) radioDit("Radio : le B.d.U. rappelle le bateau de Kessler. Troisième nuit sans réponse."); else if((c?G.campYear:G.scenario.an)>=1943&&Math.random()<0.4) radioDit("Radio : le B.d.U. appelle deux bateaux. Un seul répond.");
}
// ligne sobre au bilan : combien d'hommes étaient à bord, estimation
function bilanHumain(L){ const N=L.filter(e=>e.tons>0&&!/Prime|dépôt|grue|batterie|mines/i.test(e.label)); if(!N.length) return ""; const h=N.reduce((t,e)=>t+hommesA(e.label),0), tr=N.some(e=>/transport|cuirassé|croiseur|porte-avions/i.test(e.label)); return (N.length>1?"À bord de ces navires":"À bord de ce navire")+(h?", environ "+h+" marins"+(tr?" et plusieurs centaines d'autres hommes":""):", plusieurs centaines d'hommes")+"."; }
function imprevus(dt){ indices(dt); voirFond(); machines(dt); tientRemorque(dt); imprevu(); moments(); bateauAmi(); }
