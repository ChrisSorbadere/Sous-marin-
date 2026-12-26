"use strict";
/* ---------- la torpille au but : gerbe, flammes, fumée, gîte, naufrage ----------
   Chaque navire porte ses blessures (c.coups) : u, place sur la coque (-0,5 poupe, 0,5 étrave) ; r, âge en secondes RÉELLES.
   L'image se joue en temps réel, même en accéléré ; seul l'enfoncement suit la simulation. */
const COUP_CALME=5;                                                // secondes sans un mot sur la vue après un impact
let CALME=0; const ATTENTE=[];
function quandCalme(f){ if(CALME>0){ ATTENTE.push(f); if(ATTENTE.length>5) ATTENTE.shift(); } else f(); }
function finCalme(){ CALME=0; document.body.classList.remove("impact"); for(const f of ATTENTE.splice(0)) f(); }
function tubeOuvert(){ const s=G.sub; return s.depth<4||(s.periUp&&s.peri>0.7&&s.depth<=PERISCOPE_DEPTH); }
function dansLaVue(c){ const s=G.sub; return document.body.dataset.vue==="peri"&&tubeOuvert()&&Math.abs(norm(angTo(s.x,s.y,c.x,c.y)-s.scope))<curFOV()&&dist(s.x,s.y,c.x,c.y)<currentVisRange()*1.15; }
function coupAuBut(c,u,petit){
  (c.coups=c.coups||[]).push({u:u==null?(Math.random()-.5)*0.6:clamp(u,-0.42,0.42),r:0,p:petit?1:0}); if(c.coups.length>5) c.coups.splice(1,1);
  if(!petit&&dansLaVue(c)){ CALME=COUP_CALME; document.body.classList.add("impact"); }
}
// où la torpille a frappé, le long de la coque
function placeCoup(t,c){ const L=PLANS[planDe(c)].L; return ((t.x-c.x)*Math.cos(c.hdg)+(t.y-c.y)*Math.sin(c.hdg))/L; }
function animeCoups(dt){
  for(const L of [G.contacts,G.ghosts||[]]) for(const c of L) if(c.coups) for(const q of c.coups) q.r+=dt;
  if(CALME>0){ CALME-=dt; if(CALME<=0||document.body.dataset.vue!=="peri") finCalme(); }
}
// 0 = à flot, 0,76 = près de sombrer, 1,12 = disparu
function enfonce(c,g){
  if(g) return g.v0+(1.12-g.v0)*Math.pow(clamp(g.t/g.T,0,1),1.4);
  if(!c.sinking) return 0; const r=c.coups&&c.coups.length?c.coups[0].r:9; return 0.16*(1-Math.exp(-r/2.2))+0.60*clamp(1-c.sinkT/c.sinkT0,0,1);
}
const coteCoule=c=>c.coups&&c.coups.length?(c.coups[0].u>=0?1:-1):(alea((c.x|0)%997)>0.5?1:-1);       // l'extrémité touchée s'enfonce, l'autre se dresse

/* la gerbe : eau et fumée sale, projetées à hauteur de mât, qui retombent en pluie */
function gerbe(cx,x,y,H,q,A){
  const r=q.r, k=q.p?0.45:1, D=q.p?1.6:4.2; if(r>D) return; const v=r/D, l=0.35+A.L*0.65, eau=bouffee(A.L<0.4?"150,160,170":"236,242,244"), ombre=bouffee(A.L<0.4?"70,80,92":"122,138,146"), sale=bouffee("62,58,54"), W=H*0.17*k; H*=k;
  const monte=1-Math.pow(1-Math.min(1,r/0.75),3), tombe=Math.pow(clamp((r-1.1)/(D-1.1),0,1),1.5);
  cx.save();
  if(r<0.5){ cx.globalCompositeOperation="lighter"; const f=1-r/0.5, R=H*(0.35+r*1.1); cx.globalAlpha=f; cx.drawImage(bouffee("255,238,190"),x-R,y-R*0.9,R*2,R*1.8); cx.globalAlpha=f*0.8; cx.drawImage(bouffee("255,150,60"),x-R*1.7,y-R*1.4,R*3.4,R*2.4); cx.globalCompositeOperation="source-over"; }
  if(!q.p||r<0.8) for(const [im,dx,g,n,o] of [[ombre,0.30,1.12,16,0.75],[eau,-0.06,0.95,44,1],[sale,0.12,0.8,7,0.6]]) for(let i=0;i<n;i++){ const a=(i+alea(i*3+n))/n, b=alea(i*7+2)-0.5, z=H*monte*Math.pow(a,0.85)*(1-tombe*(0.55+0.45*a)), px=x+(b+dx)*W*(0.95+a*0.9+v*1.9), R=W*(0.42+alea(i+9)*0.42)*(0.75+a*0.35+v*1.2)*g; cx.globalAlpha=clamp((1-v)*1.6,0,1)*o*(im===eau?l:1); cx.drawImage(im,px-R,y-z-R*1.1,R*2,R*2.5); }
  // jets fins au sommet, puis pluie
  cx.strokeStyle=`rgba(238,244,246,${(0.55*l*clamp(1-v*1.2,0,1)).toFixed(2)})`; cx.lineWidth=Math.max(1,H*0.006); cx.beginPath(); for(let i=0;i<11;i++){ const b=(alea(i+31)-0.5)*2, z=H*(1.02+0.35*alea(i+40))*monte*(1-tombe), X=x+b*W*(1.2+r*0.9); cx.moveTo(x+b*W*0.6,y-z*0.72); cx.lineTo(X,y-z); } cx.stroke();
  // base d'écume qui s'étale sur la mer
  cx.globalAlpha=clamp(1-v,0,1)*0.85*l; const B=W*(1.6+r*1.5); cx.drawImage(eau,x-B,y-W*0.55,B*2,W*1.15);
  // débris : tôles, panneaux de cale, bordés
  cx.globalAlpha=1; cx.fillStyle=rgb([26,24,22].map(n=>n*(0.6+A.L*0.6))); for(let i=0;i<(q.p?7:20);i++){ const T=1.3+alea(i+60)*1.9; if(r>T) continue; const w=r/T, z=H*(0.45+alea(i+70)*0.85)*4*w*(1-w), px=x+(alea(i+80)-0.5)*H*1.5*w, e=Math.max(1.2*DPR,H*(0.010+0.018*alea(i+90))); cx.save(); cx.translate(px,y-z); cx.rotate(r*(3+alea(i)*7)); cx.fillRect(-e,-e*0.35,e*2,e*0.7); cx.restore(); }
  cx.restore(); cx.globalAlpha=1;
}
/* fumée noire de l'incendie : elle s'épaissit, monte et reste */
function fumeeCoup(cx,x,y,px,q,vent,al){ const n=clamp((q.r-0.5)/2,0,1); if(n<=0||q.p) return; panache(cx,x,y,px*0.045*(0.7+n*0.5)+1.5*DPR,15,G.t*0.8,true,vent,0.85*al*n); }
/* brèche dans la coque : tôles noircies, lueur la nuit */
function breche(cx,x,y,px,F,q,A){ if(q.p) return; const l=px*0.035, h=F*0.75; cx.fillStyle="rgba(8,8,9,.88)"; cx.beginPath(); for(let i=0;i<10;i++){ const a=i/10*TAU, r=0.75+0.45*alea(i+q.u*90), X=x+Math.cos(a)*l*r, Y=y-h*0.5+Math.sin(a)*h*0.62*r; i?cx.lineTo(X,Y):cx.moveTo(X,Y); } cx.fill(); cx.fillStyle="rgba(18,15,13,.42)"; cx.beginPath(); cx.ellipse(x,y-h*0.7,l*2.1,h*0.95,0,0,TAU); cx.fill(); }
/* ce qui reste : nappe de mazout, planches, fumée qui se défait */
function epave(cx,o,x,y,k,A,vent){ const w=o.o, n=clamp(w.life/90,0,1), l=60*k, c=[58,52,44].map(v=>v*(0.35+A.L*0.65));
  cx.globalAlpha=0.35*n; cx.fillStyle=rgb([10,14,16]); cx.beginPath(); cx.ellipse(x,y+k,l*1.3,Math.max(1.2*DPR,l*0.055),0,0,TAU); cx.fill(); cx.globalAlpha=n; cx.fillStyle=rgb(c);
  for(let i=0;i<13;i++){ const e=Math.max(1.2*DPR,k*(0.9+alea(i+w.x)*1.8)), px=x+(alea(i+3+w.x)-0.5)*l*2, py=y+(alea(i+11)-0.3)*l*0.05+Math.sin(G.t*1.4+i)*k*0.5; cx.fillRect(px-e,py-e*0.3,e*2,Math.max(1,e*0.5)); }
  const f=clamp((w.life-430)/170,0,1); if(f>0) panache(cx,x,y,k*6+2*DPR,10,G.t*0.6,true,vent,0.5*f); cx.globalAlpha=1; }

/* ---- le périscope suit le navire visé, et reste sur lui pendant qu'il sombre ; un geste le libère ---- */
let SUIVI={c:null,on:false};
function suivre(c){ SUIVI={c,on:!!c}; PERI_G=0; }
function lacher(){ SUIVI.on=false; }
function suiviAuto(dt){
  const s=G.sub, t=s.tdc.on?s.tdc.tgt:null; if(t&&t!==SUIVI.c) suivre(t); else if(!t&&SUIVI.c&&SUIVI.c.alive) SUIVI={c:null,on:false};
  const c=SUIVI.c; if(!c||!SUIVI.on) return; if(G.scopeRot) return lacher();
  if(!c.alive&&!(G.ghosts||[]).some(g=>g.x===c.x&&g.y===c.y)){ SUIVI={c:null,on:false}; return; }
  if(!tubeOuvert()||(c.alive&&!periVoit(c))||(tmOuvert()&&s.tdc.man.o)) return;
  const v=16*D2R*dt; s.scopeRel=norm(s.scopeRel+clamp(norm(angTo(s.x,s.y,c.x,c.y)-s.scope),-v,v)); s.scope=norm(s.hdg+s.scopeRel);
}
