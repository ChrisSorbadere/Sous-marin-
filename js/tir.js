"use strict";
/* ---------- tir manuel (option) : le calculateur ne connaît que ce qu'on lui donne ----------
   Le but estimé (px, py, cap, vitesse) avance seul ; le périscope ne lui rend que le relèvement, jamais la distance. */
const DMIN=250, DMAX=5000;
const manuel=()=>OPT.tirManuel===true;
const mature=p=>Math.max(...p.mats.map(m=>m[1]),...p.blocs.map(b=>b[3]+b[4]));     // hauteur du sommet, en mètres
function periVoit(c){ const s=G.sub; return c.alive&&(s.depth<4||(s.periUp&&s.peri>0.7&&s.depth<=PERISCOPE_DEPTH))&&dist(s.x,s.y,c.x,c.y)<=currentVisRange(); }
// premier coup d'œil de l'officier torpilleur : plus il est aguerri, plus il est juste
function coupDoeil(c){
  const s=G.sub, n=comp("iwo"), h=()=>Math.random()*2-1, brg=angTo(s.x,s.y,c.x,c.y), d=dist(s.x,s.y,c.x,c.y), v=c.moored?0:(c.vNow!=null?c.vNow:c.spd);
  const r=clamp(Math.round(d*(1+h()*(0.36-0.07*n))/50)*50,DMIN,DMAX);
  return {px:s.x+Math.cos(brg)*r,py:s.y+Math.sin(brg)*r,hdg:norm(c.hdg+h()*(38-8*n)*D2R),v:v<0.3?0:Math.max(0,Math.round((v+h()*(4.4-0.9*n))*2)/2),o:"d"};
}
const manDist=m=>dist(G.sub.x,G.sub.y,m.px,m.py), manBrg=m=>angTo(G.sub.x,G.sub.y,m.px,m.py);
function manAngle(m){ const a=norm(manBrg(m)+Math.PI-m.hdg); return {a:Math.abs(a)*R2D,cote:a>=0?1:-1}; }        // cote 1 : il nous montre son tribord
function manPoseDist(m,r){ const b=manBrg(m); r=clamp(r,DMIN,DMAX); m.px=G.sub.x+Math.cos(b)*r; m.py=G.sub.y+Math.sin(b)*r; }
function manPoseAngle(m,deg,cote){ m.hdg=norm(manBrg(m)+Math.PI-cote*clamp(deg,0,180)*D2R); }
function manSuit(t,dt){
  const s=G.sub, c=t.tgt; let m=t.man;
  if(!m||t.manTgt!==c.id_man||!c.id_man){ c.id_man=c.id_man||(G.idMan=(G.idMan||0)+1); t.manTgt=c.id_man; m=t.man=coupDoeil(c); const q=manAngle(m);
    say(nomCourt("iwo")+" estime à l'œil : "+Math.round(manDist(m)/50)*50+" m, angle "+Math.round(q.a/5)*5+"° "+(q.cote>0?"tribord":"bâbord")+", "+fr1(m.v)+" nœuds. Affinez ou tirez.","cmd"); }
  m.px+=Math.cos(m.hdg)*m.v*KN*dt; m.py+=Math.sin(m.hdg)*m.v*KN*dt;
  if(periVoit(c)){ const r=clamp(manDist(m),50,20000), b=angTo(s.x,s.y,c.x,c.y); m.px=s.x+Math.cos(b)*r; m.py=s.y+Math.sin(b)*r; }
  if(m.ch){ if(!periVoit(c)){ m.ch=null; say("Chrono interrompu : but perdu de vue.","cmd"); } else if(G.t-m.ch.t>=40) manChronoFin(m,c); }
  return m;
}
// le défilement : en 10 secondes, le but dérive du fil ; avec la distance et l'angle, cela donne la vitesse
function manChrono(){ const t=G.sub.tdc, m=t.man, c=t.tgt; if(!m||!c||m.ch) return; const q=manAngle(m); if(q.a<15||q.a>165) return say("Il est trop de face ou de dos : sa dérive ne dit rien. Estimez à l'œil.","cmd");
  if(!periVoit(c)) return say("Il faut voir le but au périscope.","cmd"); m.ch={t:G.t,x:G.sub.x,y:G.sub.y,b:angTo(G.sub.x,G.sub.y,c.x,c.y),r:manDist(m),h:m.hdg,s:G.sub.scope}; tickSfx(true); }
function manChronoFin(m,c){ const s=G.sub, k=m.ch, T=G.t-k.t, b=angTo(s.x,s.y,c.x,c.y), X=(ux,uy,vx,vy)=>ux*vy-uy*vx, ux=Math.cos(b), uy=Math.sin(b); m.ch=null;
  const den=T*X(ux,uy,Math.cos(m.hdg),Math.sin(m.hdg)); const v=-X(ux,uy,Math.cos(k.b)*k.r-(s.x-k.x),Math.sin(k.b)*k.r-(s.y-k.y))/den/KN;
  if(!Number.isFinite(v)||v<-1){ say("Défilement incohérent : revoyez l'angle, il va peut-être dans l'autre sens.","cmd"); return; }
  m.v=clamp(Math.round(v*2)/2,0,30); tickSfx(true); say("Défilement mesuré : "+fr1(m.v)+" nœuds.","cmd"); }

/* ---- le pupitre de visée, sous la vue ---- */
let TM_H=0, tmT=0;
const tmOuvert=()=>!!(G&&G.sub&&G.running&&!G.over&&manuel()&&G.sub.tdc.on&&G.sub.tdc.man);
const dist2u=d=>Math.log(d/DMIN)/Math.log(DMAX/DMIN)*1000, u2dist=u=>DMIN*Math.pow(DMAX/DMIN,u/1000);
const AIDE={d:"Réglez la distance : la ligne jaune doit toucher le point le plus haut du navire.",a:"Tournez la maquette jusqu'à ce qu'elle ressemble au navire.",v:"Mesurez d'abord distance et angle, puis chronométrez sa dérive."};
function tirPanneau(){
  const el=$("#tirMan"), on=tmOuvert()&&!document.body.classList.contains("tuberentre"); if(document.body.classList.contains("tirman")!==on){ document.body.classList.toggle("tirman",on); tmT=0; }
  if(!on){ TM_H=0; return; }
  const now=performance.now(); if(now-tmT<90) return; tmT=now;
  const t=G.sub.tdc, m=t.man, q=manAngle(m), d=manDist(m), c=t.tgt, i=$("#tmCurseur");
  el.classList.toggle("plie",!m.o); TM_H=el.offsetHeight||0;
  poser("#tmNom",nomVu(c)+", "+etatVu(c)); $("#tmNom").classList.toggle("neutre",!!(c.ident&&c.kind==="neutral"));
  poser("#tmD",(Math.round(d/10)*10).toLocaleString("fr")+" m"); poser("#tmA",Math.round(q.a)+"° "+(q.cote>0?"tribord":"bâbord")); poser("#tmV",fr1(m.v)+" nœuds");
  for(const b of el.querySelectorAll("[data-o]")) b.classList.toggle("on",b.dataset.o===m.o);
  if(!m.o) return;
  if(el.dataset.reglage!==m.o){ el.dataset.reglage=m.o; i.max=m.o==="d"?1000:m.o==="a"?180:60; i.setAttribute("aria-label",m.o==="d"?"Distance":m.o==="a"?"Angle sur l'avant":"Vitesse"); }
  if(!i.tenu) i.value=m.o==="d"?dist2u(clamp(d,DMIN,DMAX)):m.o==="a"?q.a:m.v*2;
  poser("#tmAide",m.o==="v"&&m.ch?"Chrono en cours, encore "+Math.max(0,Math.ceil((40-(G.t-m.ch.t))/SIM))+" s. Gardez la vue dégagée.":t.valid||m.o!=="d"?AIDE[m.o]:d>TORP_RANGE?"Hors de portée des torpilles.":Math.abs(t.gyro)>100*D2R?"But trop en arrière : tournez le bateau vers lui.":AIDE.d);
  const x=$("#tmX"); x.classList.toggle("hide",m.o==="d"); poser("#tmX",m.o==="a"?"Autre bord":m.ch?"En cours":"Chrono"); x.disabled=!!m.ch;
  const cv=$("#tmVue"); cv.classList.toggle("hide",m.o!=="a"); if(m.o==="a"&&cv.offsetWidth){ const w=cv.offsetWidth*DPR|0,h=cv.offsetHeight*DPR|0; if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; } const g=cv.getContext("2d"), nv=navire(planDe(c),norm(m.hdg-manBrg(m)),ambiance(),null,280), f=Math.min(w*0.86/280,h*0.86/nv.cv.height);
    g.fillStyle="#8fa3a8"; g.fillRect(0,0,w,h); g.fillStyle="#39525a"; g.fillRect(0,h*0.84,w,h); g.drawImage(nv.cv,w/2-nv.X0*f,h*0.88-nv.Y0*f,nv.cv.width*f,nv.cv.height*f); }
}
function tmRegle(val){ const m=G&&G.sub&&G.sub.tdc.man; if(!m) return; if(m.o==="d") manPoseDist(m,u2dist(val)); else if(m.o==="a") manPoseAngle(m,val,manAngle(m).cote); else { m.v=clamp(val/2,0,30); m.ch=null; } tmT=0; updateTDC(0); }
function tmPas(k){ const m=G&&G.sub&&G.sub.tdc.man; if(!m) return; uiClick(.3); if(m.o==="d") manPoseDist(m,manDist(m)*(1+0.02*k)); else if(m.o==="a") manPoseAngle(m,manAngle(m).a+2*k,manAngle(m).cote); else { m.v=clamp(m.v+0.5*k,0,30); m.ch=null; } tmT=0; updateTDC(0); }
{ const i=$("#tmCurseur"); i.oninput=()=>tmRegle(+i.value); i.addEventListener("pointerdown",()=>{ i.tenu=true; }); for(const e of ["pointerup","pointercancel","change","blur"]) i.addEventListener(e,()=>{ i.tenu=false; });
  $("#tmMoins").onclick=()=>tmPas(-1); $("#tmPlus").onclick=()=>tmPas(1);
  $("#tmX").onclick=()=>{ const m=G&&G.sub&&G.sub.tdc.man; if(!m) return; uiClick(.4); if(m.o==="a"){ const q=manAngle(m); manPoseAngle(m,q.a,-q.cote); tmT=0; updateTDC(0); } else manChrono(); };
  for(const b of document.querySelectorAll("#tirMan [data-o]")) b.onclick=()=>{ const m=G&&G.sub&&G.sub.tdc.man; if(!m) return; uiClick(.3); m.o=m.o===b.dataset.o?"":b.dataset.o; tmT=0; }; }
// le périscope garde le but au centre pendant les réglages ; pendant le chrono, il reste braqué sur le même relèvement
function tmSuivi(dt){ const s=G.sub, m=s.tdc.man; if(!tmOuvert()||!m.o||G.scopeRot||PERI_G) return; if(m.ch){ s.scope=m.ch.s; s.scopeRel=norm(s.scope-s.hdg); return; }
  if(!periVoit(s.tdc.tgt)) return; const e=norm(angTo(s.x,s.y,s.tdc.tgt.x,s.tdc.tgt.y)-s.scope), k=clamp(e,-14*D2R*dt,14*D2R*dt); s.scopeRel=norm(s.scopeRel+k); s.scope=norm(s.hdg+s.scopeRel); }
// la seconde image du télémètre : décalée d'une hauteur de mât à la distance affichée
function fantome(cx,o,x,y,k,ech,A){ const p=PLANS[planDe(o.c)], g=p.L<70?1.35:1, px=p.L*k*g, res=px<110?140:px<230?280:px<460?560:900, e=navire(planDe(o.c),norm(o.c.hdg-o.b),A,null,res), f=px/e.res, dy=mature(p)*ech(manDist(G.sub.tdc.man))*g;
  cx.save(); cx.globalAlpha=0.6; cx.drawImage(e.cv,x-e.X0*f,y-dy-e.Y0*f,e.cv.width*f,e.cv.height*f); cx.globalAlpha=1; cx.strokeStyle="#ffd57a"; cx.lineWidth=1.2*DPR; cx.beginPath(); cx.moveTo(x-Math.max(26*DPR,px*0.55),y-dy); cx.lineTo(x+Math.max(26*DPR,px*0.55),y-dy); cx.stroke(); cx.restore(); }
