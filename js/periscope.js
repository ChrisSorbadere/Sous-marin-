"use strict";
/* ---------- périscope et jumelles de passerelle ---------- */
const POL="'Barlow SC','Barlow Semi Condensed',sans-serif";
function vueScope(w,h){ const haut=44*DPR, r=Math.min(w*0.488,(h-haut-6*DPR)/2); const R=Math.max(40,r), bas=TM_H?h-TM_H*DPR-12*DPR:1e9; return {r:R, cy:Math.max(haut+46*DPR,Math.min(haut+R,bas))}; }      // le pupitre de visée ne cache jamais l'horizon
const pavillonLisible=(c,dM,A,fog)=>dM<(A.L>0.4?2500:c.kind==="neutral"||c.lit?1900:1000)*(G.sub.zoom?1.7:1)*(1-fog*0.5);
function nomVu(c){ return c.ident||c.kind==="battleship"||c.kind==="cruiser"||c.kind==="cve" ? shipName(c) : c.type==="escort"?"Escorte":"Navire inconnu"; }
function etatVu(c){ return c.sinking?"en perdition":!c.ident?"pavillon encore illisible":c.kind==="neutral"?"NEUTRE"+(c.flag?", "+c.flag:"")+" : ne pas tirer":(PAVILLONS[c.pav]||["?"])[0]+", "+(c.tons||0).toLocaleString("fr")+" t"; }
// le bloc oculaire du périscope, tube rentré ; quand il se hisse, on plonge dans l'oculaire et la vue s'ouvre (OEIL : 0 = rentré, 1 = œil au verre)
let OEIL=0, OEIL_T=0;
const OC={x:0.5,y:0.2985,r:0.0475};                                // place du verre dans l'image
function blocOculaire(cx,w,h,V,p){
  const im=IMG.periscope; if(!im) return false;
  const c0=Math.max(w,h), y0=clamp(h*0.31-OC.y*c0,h-c0,0)+OC.y*c0, e=p*p*(3-2*p), c1=V.r*1.02/OC.r, c=c0*Math.pow(c1/c0,e), ox=w/2, oy=y0+(V.cy-y0)*e;
  if(p<=0){ if(!BLOC||BLOC.width!==w||BLOC.height!==h){ BLOC=toile(w,h); const b=BLOC.getContext("2d"); b.imageSmoothingQuality="high"; b.drawImage(im,ox-OC.x*c,oy-OC.y*c,c,c); const g=b.createLinearGradient(0,h*0.5,0,h); g.addColorStop(0,"rgba(5,7,6,0)"); g.addColorStop(1,"rgba(5,7,6,.7)"); b.fillStyle=g; b.fillRect(0,0,w,h); }
    cx.drawImage(BLOC,0,0); return true; }
  cx.save(); cx.beginPath(); cx.rect(0,0,w,h); cx.arc(ox,oy,OC.r*c,0,TAU,true); cx.clip("evenodd"); cx.globalAlpha=1-clamp((p-0.72)/0.28,0,1); cx.drawImage(im,ox-OC.x*c,oy-OC.y*c,c,c); cx.restore(); return true;
}
function etiquette(cx,txt,x,y,taille,col){ cx.font=`600 ${taille*DPR}px ${POL}`; const l=cx.measureText(txt).width||0; cx.fillStyle="rgba(6,9,8,.74)"; rounded(cx,x-l/2-9*DPR,y-taille*1.12*DPR,l+18*DPR,taille*1.55*DPR,5*DPR); cx.fill(); ptext(cx,txt,x,y,col,taille,"center"); }
function drawPeri(){
  const w=cvP.width,h=cvP.height,cx=cxP,s=G.sub; cx.setTransform(1,0,0,1,0,0); cx.globalAlpha=1;
  const uzo=s.depth<4, up=uzo||(s.peri>0.9&&s.depth<=PERISCOPE_DEPTH), V=vueScope(w,h), hint=$("#periHint");
  const mt=performance.now(), dm=Math.min(0.1,(mt-OEIL_T)/1000); OEIL_T=mt; OEIL=uzo||!IMG.periscope?(up?1:0):clamp(OEIL+(up?dm/1.1:-dm/0.6),0,1);
  if(PERI_VU!==up){ PERI_VU=up; document.body.classList.toggle("tuberentre",!up); }
  hint.style.display=up?"none":""; if(!up){ const t=s.periAuto?"En route vers 12 m…":s.periUp?"Le périscope se hisse…":s.depth<=PERISCOPE_DEPTH&&s.tDepth<=14?"Hisser le périscope":"Monter à 12 m et hisser"; if(hint.textContent!==t) hint.textContent=t; }
  cx.fillStyle="#050706"; cx.fillRect(0,0,w,h);
  if(!up){ G.lastDrawn=[]; const bas=s.depth>PERISCOPE_DEPTH, m1=bas?"Trop profond : "+Math.round(s.depth)+" m":"Périscope rentré", m2=bas?"Il se hisse à 14 m ou moins":"Personne ne nous voit, et nous ne voyons rien";
    if(blocOculaire(cx,w,h,V,OEIL)){ if(OEIL<=0){ etiquette(cx,m1,w/2,h*0.70-40*DPR,17,"#f3ead0"); etiquette(cx,m2,w/2,h*0.70+52*DPR,14,"#cfd6c8"); } return; }
    anneau(cx,w,V); cx.save(); cx.beginPath(); cx.arc(w/2,V.cy,V.r,0,TAU); cx.clip(); cx.fillStyle="#070b0a"; cx.fillRect(0,0,w,h); drawReticle(cx,w,h,V.cy,true); cx.restore();
    ptext(cx,m1,w/2,h*0.70-44*DPR,"#e6e0cc",17,"center"); ptext(cx,m2,w/2,h*0.70+52*DPR,"#a9b3a4",14,"center"); return; }
  vuePeri(w,h,cx,s,uzo,V);
  if(OEIL<1) blocOculaire(cx,w,h,V,OEIL);
}
let PERI_VU=null;
function vuePeri(w,h,cx,s,uzo,V){
  const env=G.env, A=ambiance(), visR=currentVisRange(), fog=env.fogCur!=null?env.fogCur:env.weather.fog, sea=env.weather.sea, FOV=curFOV(), half=w*0.5, ppr=half/FOV, cap=s.scope, wx=env.weather.id;
  const bob=(Math.sin(G.t*1.1)*0.55+Math.sin(G.t*1.9+1.3)*0.45)*sea*V.r*(uzo?0.10:0.08), roll=uzo?Math.sin(G.t*0.8+0.4)*sea*0.04:0, hz=V.cy-V.r*0.06+bob;
  const X=b=>half+norm(b-cap)*ppr, eye=uzo?7:3.5, Y=d=>hz+Math.min(V.r*0.7,Math.atan(eye/Math.max(d,8))*ppr*1.3), voit=(b,m)=>Math.abs(norm(b-cap))<FOV+(m||0);
  cx.save(); cx.beginPath(); if(uzo) cx.rect(0,0,w,h); else cx.arc(half,V.cy,V.r,0,TAU); cx.clip();
  if(roll){ cx.translate(half,hz); cx.rotate(roll); cx.translate(-half,-hz); }
  // ciel et nuages
  let g=cx.createLinearGradient(0,hz-V.r*1.05,0,hz); g.addColorStop(0,rgb(A.h)); g.addColorStop(0.62,rgb(A.m)); g.addColorStop(1,rgb(A.b)); cx.fillStyle=g; cx.fillRect(-w*0.1,0,w*1.2,hz+2);
  if(A.L<0.32&&A.couvert<0.6){ cx.fillStyle="#dfe8f2"; for(let i=0;i<90;i++){ const b=alea(i)*TAU; if(!voit(b)) continue; cx.globalAlpha=(0.25+0.6*alea(i+50))*(1-A.L*2.6)*(0.75+0.25*Math.sin(G.t*3+i)); const q=(0.7+alea(i+9)*1.1)*DPR; cx.fillRect(X(b),hz-(0.12+alea(i+20)*0.88)*V.r,q,q); } cx.globalAlpha=1; }
  if(G.moonBrg==null) G.moonBrg=Math.random()*TAU;
  const nuit=A.L<0.45, bA=nuit?G.moonBrg:norm(G.moonBrg+Math.PI), astre=voit(bA,0.35)&&(nuit?G.moon>0.12:true)&&A.couvert<0.75, ax=X(bA), rasant=Math.max(0,1-Math.abs(A.L-0.6)/0.4), ay=hz-V.r*(nuit?0.55:0.62-rasant*0.45), ar=(nuit?8:9)*DPR*(s.zoom?2:1);
  if(astre){ const q=cx.createRadialGradient(ax,ay,ar*0.4,ax,ay,ar*(nuit?9:14)), c=nuit?[238,234,212]:rasant>0.4?[255,190,110]:[255,246,220]; q.addColorStop(0,rgb(c,nuit?0.34*G.moon:0.75)); q.addColorStop(1,rgb(c,0)); cx.fillStyle=q; cx.fillRect(ax-ar*14,ay-ar*14,ar*28,ar*28);
    cx.fillStyle=rgb(c); cx.beginPath(); cx.arc(ax,ay,ar,0,TAU); cx.fill(); if(nuit){ cx.fillStyle="rgba(120,124,120,.35)"; for(const [i,j,r] of [[-.3,-.2,.25],[.25,.1,.3],[-.05,.45,.18]]){ cx.beginPath(); cx.arc(ax+i*ar,ay+j*ar,r*ar,0,TAU); cx.fill(); } if(G.moon<0.85){ cx.fillStyle=rgb(A.m); cx.beginPath(); cx.arc(ax+ar*(0.35+G.moon*0.9),ay-ar*0.1,ar,0,TAU); cx.fill(); } } }
  { const N=nuages(A), W=TAU*ppr*0.5, H=V.r*1.02; let x0=((half-(((cap+G.t*0.0006)%TAU+TAU)%TAU)*ppr)%W+W)%W-W; cx.globalAlpha=0.94; for(;x0<w*1.05;x0+=W) cx.drawImage(N,x0,hz-H,W+1,H*0.96); cx.globalAlpha=1; }
  // côtes et îles : trois plans de relief dans la brume
  for(const b of (G.terrain.blobs||[])){ if(b.reef) continue;
    const dC=dist(s.x,s.y,b.x,b.y), R=(b.rx+b.ry)*0.5, dE=Math.max(0,dC-R); if(dE>visR*1.15) continue;
    const dir=angTo(s.x,s.y,b.x,b.y), ha=Math.min(1.5,Math.atan2(R,Math.max(dC,1))); if(!voit(dir,ha)) continue;
    const pr=clamp(1-dE/(visR*1.15),0,1), x1=X(dir)-ha*ppr, x2=X(dir)+ha*ppr, H=V.r*(0.05+pr*0.16)*(s.zoom?1.6:1);
    for(let k=0;k<3;k++){ const c=fondu(A.b,fondu([38,50,40],A.s2,A.nuit*0.8),clamp(pr*(0.45+k*0.3)*(1-fog*0.6),0,0.95)); cx.fillStyle=rgb(c); cx.beginPath(); cx.moveTo(x1,hz+2);
      for(let i=0;i<=40;i++){ const u=i/40, xx=x1+(x2-x1)*u; if(xx<-w*0.2||xx>w*1.2){ if(i%8) continue; } const q=u*(5+k*4)*(b.rx>3000?6:1.4)+b.x*0.01+k*3, z=Math.pow(Math.sin(u*Math.PI),0.4)*(0.55+0.3*Math.sin(q)+0.2*Math.sin(q*2.3+1)+0.08*Math.sin(q*6.1)); cx.lineTo(xx,hz-Math.max(0.02,z)*H*(1-k*0.28)); } cx.lineTo(x2,hz+2); cx.fill(); }
    cx.fillStyle=rgb([225,232,230],0.35*pr*(0.3+A.L)); cx.fillRect(x1,hz-0.6*DPR,x2-x1,1.4*DPR); }
  if(G.cities&&G.cities.length&&A.L<0.45){ for(const c of G.cities){ const b=angTo(s.x,s.y,c.x,c.y); if(!voit(b,0.9)) continue; cx.save(); cx.beginPath(); cx.rect(-w*0.1,0,w*1.2,hz+1); cx.clip(); cx.translate(X(b),hz); cx.scale(2.6,1); const R=V.r*0.42, q=cx.createRadialGradient(0,0,0,0,0,R); q.addColorStop(0,"rgba(255,190,104,.62)"); q.addColorStop(0.35,"rgba(240,160,80,.30)"); q.addColorStop(1,"rgba(255,170,80,0)"); cx.fillStyle=q; cx.fillRect(-R,-R,R*2,R); cx.restore();
      for(let i=0;i<22;i++){ cx.fillStyle=alea(i)>0.5?"rgba(255,226,160,.95)":"rgba(255,196,112,.85)"; cx.globalAlpha=0.6+0.4*Math.sin(G.t*2+i*2.4); cx.fillRect(X(b)+(alea(i+c.y)-0.5)*V.r*0.5,hz-(1+alea(i+4)*9)*DPR,1.5*DPR,1.5*DPR); } cx.globalAlpha=1; } }
  dessineMer(cx,w,h,hz,A,sea,cap,ppr);
  if(astre){ const c=nuit?[240,236,210]:rasant>0.4?[255,186,110]:[255,250,230], am=(nuit?G.moon*0.8:0.75)*(1-A.couvert); for(let k=0;k<54;k++){ const f=k/54, yy=hz+Math.pow(f,1.6)*(V.cy+V.r-hz), sp=(2+f*46)*DPR*(0.5+sea); cx.fillStyle=rgb(c,(0.62-f*0.45)*am*(0.25+0.75*Math.abs(Math.sin(G.t*2.1+k*1.7)))); cx.fillRect(ax+Math.sin(k*9.7+G.t*1.6)*sp-(3+f*10)*DPR,yy,(6+f*22)*DPR,(0.9+f*1.6)*DPR); } }
  // fumées de navires encore sous l'horizon
  for(const o of fumeesVisibles()){ if(!voit(o.b,0.1)) continue; const k=clamp(1-(o.d-visR)/4600,0.25,1), x=X(o.b), q=(3.2+k*3.4)*DPR*(s.zoom?2:1); panache(cx,x,hz+q*0.2,q,8,G.t*0.35+o.c.x%50,true,Math.sin(G.moonBrg)>0?1:-1,0.34*k*(1-fog)*(1-A.couvert*0.4)); }
  // les autres colonnes du convoi : coques à l'horizon, puis seulement leurs fumées
  const fond=[]; { const pf=fumeesFond(visR); for(const o of convoiFond(visR*1.15+pf)){ if(!voit(o.b,0.05)) continue; if(o.d<=visR*1.15) fond.push(o); else if(o.i%2===0){ const k=clamp(1-(o.d-visR)/4600,0.2,1), q=(3.4+k*3.2)*DPR*(s.zoom?2:1); panache(cx,X(o.b),hz+q*0.2,q,5,G.t*0.35+o.i*7,true,Math.sin(G.moonBrg)>0?1:-1,0.36*k*(1-fog)*(1-A.couvert*0.4)); } } }
  // tout ce qui flotte, du plus loin au plus près
  const objets=fond.map(o=>({t:"n",c:o.c,dM:o.d,b:o.b,edge:clamp((visR*1.15-o.d)/(visR*0.30),0,1)})), drawn=[]; let centre=null,cRel=99;
  for(const c of G.contacts){ if(!c.alive) continue; const b=angTo(s.x,s.y,c.x,c.y), rel=norm(b-cap), dM=dist(s.x,s.y,c.x,c.y); if(Math.abs(rel)>FOV*1.15||dM>visR*1.18) continue;
    const edge=clamp((visR*1.15-dM)/(visR*0.30),0,1); shipInfo(c); if(Math.abs(rel)<FOV){ drawn.push({c,dM,rel,edge}); if(edge>0.4&&Math.abs(rel)<FOV*0.7&&!c.ident&&pavillonLisible(c,dM,A,fog)) c.ident=true; if(dM<=visR&&Math.abs(rel)<Math.abs(cRel)){ cRel=rel; centre={c,dM}; } }
    objets.push({t:"n",c,dM,b,edge}); }
  G.lastDrawn=drawn;
  for(const q of (G.ghosts||[])){ const dM=dist(s.x,s.y,q.x,q.y), b=angTo(s.x,s.y,q.x,q.y); if(voit(b)&&dM<visR*1.15) objets.push({t:"n",c:q,g:q,dM,b,edge:clamp((q.T-q.t)/6,0,1)}); }
  for(const a of (G.allies||[])){ const dM=dist(s.x,s.y,a.x,a.y), b=angTo(s.x,s.y,a.x,a.y); if(voit(b)&&dM<visR*0.6) objets.push({t:"n",c:{kind:"uboat",hdg:a.hdg,pav:null,vNow:4},dM,b,edge:1}); }
  if(G.milk&&!G.milk.done){ const dM=dist(s.x,s.y,G.milk.x,G.milk.y), b=angTo(s.x,s.y,G.milk.x,G.milk.y); if(voit(b)&&dM<visR*0.7) objets.push({t:"n",c:{kind:"uboat",hdg:0.6,pav:null},dM,b,edge:1}); }
  for(const b0 of (G.bergs||[])){ const dM=dist(s.x,s.y,b0.x,b0.y), b=angTo(s.x,s.y,b0.x,b0.y); if(voit(b,0.2)&&dM<visR*1.2&&dM>30) objets.push({t:"b",o:b0,dM,b}); }
  for(const r of (G.rafts||[])){ const dM=dist(s.x,s.y,r.x,r.y), b=angTo(s.x,s.y,r.x,r.y); if(voit(b)&&dM<1500) objets.push({t:"r",o:r,dM,b}); }
  for(const q of (G.wrecks||[])){ const dM=dist(s.x,s.y,q.x,q.y), b=angTo(s.x,s.y,q.x,q.y); if(voit(b,0.1)&&dM<Math.min(visR,2600)&&dM>40) objets.push({t:"w",o:q,dM:dM+5,b}); }
  for(const z of (G.structs||[])){ const dM=dist(s.x,s.y,z.x,z.y), b=angTo(s.x,s.y,z.x,z.y); if(voit(b,0.2)&&dM<visR*1.2) objets.push({t:"s",o:z,dM,b}); }
  for(const o of (G.whales||[])){ const dM=dist(s.x,s.y,o.x,o.y), b=angTo(s.x,s.y,o.x,o.y), f=(G.t+o.x)%26; if(voit(b)&&dM<1600&&f<3) drawGeyser(cx,X(b),Y(dM),clamp(900/dM,0.3,1.4)*0.16*DPR,f/3,true); }
  objets.sort((p,q)=>q.dM-p.dM);
  const zo=s.zoom?2.7:1, ech=d=>echelle(d)*0.47*DPR*zo, vent=Math.sin(G.moonBrg)>0?1:-1;
  for(const o of objets){ const x=X(o.b), y=Y(o.dM), k=ech(o.dM);
    if(o.t==="n"){ const yy=y+Math.sin(G.t*1.5+o.dM*0.01)*sea*k*1.6; dessineNavire(cx,o,x,yy,k,A,visR,fog,sea,vent,V); if(o.c===s.tdc.tgt&&!o.g&&tmOuvert()&&s.tdc.man.o==="d") fantome(cx,o,x,yy,k,ech,A); }
    else if(o.t==="b"){ const l=o.o.r*0.9*k*1.4, H=l*0.55, c=fondu(A.b,[226,240,248],0.75), q=n=>alea(o.o.r+n); cx.globalAlpha=clamp(1.2-o.dM/(visR*1.2),0.1,1)*(1-fog*0.4);
      const P=[[-1,0],[-.72,.42+q(1)*.3],[-.4,.5+q(2)*.5],[-.12,.35+q(3)*.3],[.18,.7+q(4)*.4],[.45,.45+q(5)*.3],[.78,.25+q(6)*.2],[1,0]]; cx.fillStyle=rgb(c.map(v=>v*(0.35+A.L*0.65))); cx.beginPath(); P.forEach((u,i)=>i?cx.lineTo(x+u[0]*l,y-u[1]*H):cx.moveTo(x+u[0]*l,y)); cx.fill();
      cx.fillStyle=rgb([120,164,190].map(v=>v*(0.35+A.L*0.65)),0.7); cx.beginPath(); cx.moveTo(x+P[4][0]*l,y-P[4][1]*H); cx.lineTo(x+P[5][0]*l,y-P[5][1]*H); cx.lineTo(x+P[6][0]*l,y-P[6][1]*H); cx.lineTo(x+l,y); cx.lineTo(x+l*.3,y); cx.fill(); cx.fillStyle="rgba(150,215,225,.5)"; cx.fillRect(x-l,y-0.5*DPR,l*2,2*DPR); cx.globalAlpha=1; }
    else if(o.t==="w") epave(cx,o,x,y,k,A,vent);
    else if(o.t==="r"){ cx.fillStyle=rgb([196,140,60].map(v=>v*(0.3+A.L*0.7))); const l=Math.max(3*DPR,5*k); cx.fillRect(x-l/2,y-l*0.2,l,l*0.26); cx.fillStyle="#1a1a18"; for(let i=0;i<3;i++) cx.fillRect(x-l*0.35+i*l*0.28,y-l*0.45,l*0.1,l*0.28); }
    else if(o.o.alive){ const c=rgb(fondu([58,62,60].map(v=>v*(0.3+A.L)),A.b,clamp(o.dM/visR,0,0.6))), q=k*1.25; cx.fillStyle=c; cx.strokeStyle=c; cx.lineWidth=Math.max(1,q*0.9);
      if(o.o.kind==="fuel") for(let i=0;i<4;i++){ cx.beginPath(); cx.ellipse(x+(i-1.5)*24*q,y-14*q,10*q,3*q,0,0,TAU); cx.fill(); cx.fillRect(x+(i-1.5)*24*q-10*q,y-14*q,20*q,14*q); }
      else if(o.o.kind==="crane") for(let i=0;i<3;i++){ const u=x+(i-1)*30*q; cx.beginPath(); cx.moveTo(u-6*q,y); cx.lineTo(u,y-26*q); cx.lineTo(u+6*q,y); cx.moveTo(u,y-26*q); cx.lineTo(u+22*q,y-44*q); cx.lineTo(u+22*q,y-18*q); cx.stroke(); }
      else { cx.fillRect(x-20*q,y-7*q,40*q,7*q); cx.fillRect(x-8*q,y-12*q,14*q,6*q); cx.beginPath(); cx.moveTo(x,y-10*q); cx.lineTo(x-20*q,y-14*q); cx.stroke(); } } }
  for(const e of G.explosions){ if(e.coup) continue; const b=angTo(s.x,s.y,e.x,e.y), d=dist(s.x,s.y,e.x,e.y); if(!voit(b)||d>Math.max(visR*1.6,2500)) continue; const k=clamp(1600/d,0.3,3)*DPR*(s.zoom?2:1); (e.geyser?drawGeyser:drawBlast)(cx,X(b),Y(d),k,1-e.life/e.max,e.small); }
  for(const t of G.torps){ if(t.ally) continue; for(let k=0;k<30;k++){ const bx=t.x-Math.cos(t.hdg)*k*26, by=t.y-Math.sin(t.hdg)*k*26, d=dist(s.x,s.y,bx,by), b=angTo(s.x,s.y,bx,by); if(d<25||d>visR||!voit(b)) continue; const r=Math.max(1,(2-k*0.04)*DPR*clamp(300/d,0.6,3)); cx.fillStyle=rgb([226,240,242],0.6*(1-k/30)*(0.35+A.L*0.65)); cx.beginPath(); cx.ellipse(X(b),Y(d),r*1.8,r*0.6,0,0,TAU); cx.fill(); } }
  for(const b of G.booms){ const a=angTo(s.x,s.y,b.x,b.y), d=dist(s.x,s.y,b.x,b.y); if(voit(a)&&d<visR) drawGeyser(cx,X(a),Y(d),clamp(1600/d,0.3,3)*0.22*DPR,1-b.life*2,true); }
  for(const p of (G.planes||[])) avion(cx,p,s,X,hz,V,A,visR,voit);
  houle(cx,w,h,hz,A,sea,cap,ppr,uzo);
  if(fog>0.05){ g=cx.createLinearGradient(0,hz-V.r*0.6,0,hz+V.r*0.5); const c=fondu(A.b,A.m,0.3); g.addColorStop(0,rgb(c,fog*0.25)); g.addColorStop(0.55,rgb(c,fog*0.62)); g.addColorStop(1,rgb(c,fog*0.15)); cx.fillStyle=g; cx.fillRect(-w*0.1,0,w*1.2,h); }
  if(wx==="rain"||wx==="storm"){ const n=wx==="storm"?90:55, q=wx==="storm"?0.5:0.2; cx.strokeStyle=rgb([214,226,232],0.10+0.14*A.L); cx.lineWidth=1*DPR; cx.beginPath(); for(let k=0;k<n;k++){ const L=(12+alea(k)*22)*DPR, x=((alea(k+3)*w*1.4-G.t*q*300*DPR)%(w*1.4)+w*1.4)%(w*1.4)-w*0.1, y=(alea(k+7)*h+G.t*(420+alea(k)*200)*DPR*0.6)%h; cx.moveTo(x,y); cx.lineTo(x-L*q,y+L); } cx.stroke();
    if(wx==="storm"&&A.L<0.6&&Math.sin(G.t*0.37)*Math.sin(G.t*1.93)>0.93){ cx.fillStyle="rgba(210,225,255,.20)"; cx.fillRect(-w*0.1,0,w*1.2,h); } }
  if(uzo) plageAvant(cx,w,h,hz,V,X,s,A,sea); 
  // l'optique embarque l'eau par grosse mer
  if(!uzo&&sea>0.3){ const wash=Math.max(0,(Math.sin(G.t*1.35)+0.7*Math.sin(G.t*2.3+0.8))*sea-(1.45-sea*1.1));
    if(wash>0){ const H=clamp(wash,0,1)*V.r*1.8, y=V.cy+V.r-H; g=cx.createLinearGradient(0,y,0,V.cy+V.r); g.addColorStop(0,rgb(A.s1,0.2)); g.addColorStop(0.2,rgb(fondu(A.s1,A.s2,0.5),0.9)); g.addColorStop(1,rgb(A.s2,0.98)); cx.fillStyle=g; cx.beginPath(); cx.moveTo(0,h); for(let x=0;x<=w;x+=14*DPR) cx.lineTo(x,y+Math.sin(x/(30*DPR)+G.t*5)*7*DPR); cx.lineTo(w,h); cx.fill();
      if(wash>0.5&&PDROPS.length<30) for(let i=0;i<3;i++) PDROPS.push({x:half+(Math.random()-.5)*V.r*1.8,y:y+Math.random()*30*DPR,v:(20+Math.random()*50)*DPR,l:2.5+Math.random()*3,r:(1.5+Math.random()*4)*DPR}); if(wash>0.75) sayOnce("wash","L'optique embarque — la mer est trop forte pour bien voir.","cmd"); } else saidOnce.wash=0; }
  for(let i=PDROPS.length-1;i>=0;i--){ const d=PDROPS[i]; d.y+=d.v*0.016; d.l-=0.016; if(d.l<=0||d.y>h){ PDROPS.splice(i,1); continue; } const r=d.r||2.6*DPR; cx.fillStyle="rgba(220,240,240,.16)"; cx.beginPath(); cx.ellipse(d.x,d.y,r,r*1.3,0,0,TAU); cx.fill(); cx.strokeStyle="rgba(240,250,250,.35)"; cx.lineWidth=DPR*0.8; cx.beginPath(); cx.arc(d.x,d.y,r*0.8,3.6,5); cx.stroke(); }
  if(G.dmgScope){ cx.globalAlpha=0.28; cx.drawImage(cvP,(Math.random()-.5)*9*DPR,(Math.random()-.5)*6*DPR); cx.globalAlpha=1; }
  cx.restore();
  // ---- optique : réticule, vignette, anneau
  cx.save(); cx.beginPath(); if(uzo) cx.rect(0,0,w,h); else cx.arc(half,V.cy,V.r,0,TAU); cx.clip();
  drawReticle(cx,w,h,hz-bob*0.6,false,uzo,A);
  let bowT=null,bowRel=99; for(const o of drawn){ const rs=norm(angTo(s.x,s.y,o.c.x,o.c.y)-s.hdg); if(Math.abs(rs)<Math.abs(bowRel)){ bowRel=rs; bowT={...o,rs}; } }
  const aligned=!manuel()&&bowT&&bowT.dM<TORP_RANGE&&(bowT.dM*Math.abs(Math.sin(bowT.rs))<95), solNow=aligned||(s.tdc.on&&s.tdc.valid);
  const tirNow=s.tdc.on&&s.tdc.valid?etatTir(portee(s.tdc)):aligned?etatTir(bowT.dM):null;
  if(tirNow&&tirNow.n===2&&!G.solPrev){ uiClick(.5); vibrate(18); if(s.tdc.on) voix("fertig"); } G.solPrev=!!(tirNow&&tirNow.n===2);
  const rB=norm(s.hdg-cap), cB=aligned&&etatTir(bowT.dM).n===2?"#7dffa5":aligned?"#ffd57a":"#ff7a58";
  if(Math.abs(rB)<FOV){ const x=half+rB*ppr; cx.strokeStyle=cB; cx.lineWidth=2*DPR; cx.setLineDash([6*DPR,5*DPR]); cx.beginPath(); cx.moveTo(x,hz-V.r*0.45); cx.lineTo(x,hz-V.r*0.20); cx.moveTo(x,hz+V.r*0.10); cx.lineTo(x,hz+V.r*0.45); cx.stroke(); cx.setLineDash([]); ptext(cx,"proue",x,hz-V.r*0.48,cB,13,"center"); }
  if(!uzo){ g=cx.createRadialGradient(half,V.cy,V.r*0.62,half,V.cy,V.r); g.addColorStop(0,"rgba(0,0,0,0)"); g.addColorStop(0.8,"rgba(0,0,0,.32)"); g.addColorStop(1,"rgba(0,0,0,.92)"); cx.fillStyle=g; cx.fillRect(0,0,w,h); }
  cx.restore();
  if(uzo) drawUzoMask(cx,w,h,V); else anneau(cx,w,V);
  // ---- bandeau du haut
  const [alT,alC]=etatBord(); cx.fillStyle=alC==="rouge"?"#a62d1b":alC==="ambre"?"#7a5718":alC==="vert"?"#1d6b41":"rgba(6,10,8,.88)"; cx.fillRect(0,0,w,24*DPR); const hh=Math.floor(((env.clock%24)+24)%24);
  ptext(cx,String(Math.round((cap*R2D+90+360)%360)).padStart(3,"0")+"°"+(uzo?" jumelles":""),8*DPR,17*DPR,"#ffd57a",15,"left"); ptext(cx,alT||env.weather.name+", "+(visR>=WORLD?"vue dégagée":(visR/1000).toFixed(1).replace(".",",")+" km"),half,17*DPR,alT?"#fff6df":"#d7dccd",14,"center",w-150*DPR); ptext(cx,hh+" h"+(alT?"":", "+todInfo(env.clock).label.toLowerCase().replace(/ \(.*/,"")),w-8*DPR,17*DPR,"#d7dccd",14,"right");
  drawBearingTape(cx,w,24*DPR,20*DPR,s);
  if(Math.abs(rB)>=FOV) ptext(cx,rB<0?"◄ proue":"proue ►",rB<0?8*DPR:w-8*DPR,V.cy+4*DPR,cB,14,rB<0?"left":"right");
  // ---- fiche : cible verrouillée, ou navire au centre
  const tdc=s.tdc, c=tdc.on&&tdc.tgt&&tdc.tgt.alive?tdc.tgt:centre&&Math.abs(cRel)<8*D2R?centre.c:null, y=V.cy+V.r*0.52, fw=Math.min(w-16*DPR,V.r*1.62);
  let l2="",col="#ffd57a";
  if(tdc.on&&tdc.valid){ l2=(tdc.rng/1000).toFixed(2).replace(".",",")+" km, "+tirNow.t; col=tirNow.col; } else if(tdc.on) l2="hors de portée ou mauvais angle";
  else if(aligned){ l2="à la proue, "+tirNow.t; col=tirNow.col; } else if(bowT&&bowT.dM<TORP_RANGE&&OPT.aids) l2="barre à "+(bowT.rs>0?"droite":"gauche")+", "+Math.round(Math.abs(bowT.rs)*R2D)+"°"; else if(c) l2="vu "+aspectLabel(c,s);
  if((c||l2)&&!tmOuvert()&&!(CALME>0)){ const x0=half-fw/2, H=(c?46:26)*DPR; cx.fillStyle="rgba(10,14,12,.86)"; rounded(cx,x0,y,fw,H,7*DPR); cx.fill(); cx.strokeStyle="#a77c2f"; cx.lineWidth=1.2*DPR; cx.stroke();
    if(c){ let tx=x0+10*DPR; if(c.ident&&(c.pav||c.kind==="neutral")){ cx.drawImage(drapeau(c.pav||"gb"),tx,y+9*DPR,44*DPR,26*DPR); tx+=52*DPR; } const lm=x0+fw-tx-8*DPR, nom=nomVu(c), long=nom+", "+etatVu(c); cx.font=`600 ${15*DPR}px ${POL}`; const tient=!tdc.on&&cx.measureText(long).width<=lm*1.12; const neutre=c.kind==="neutral"&&c.ident; ptext(cx,tient&&!neutre?long:nom+(c.ident&&!c.sinking&&!tdc.on&&!neutre&&c.tons?", "+c.tons.toLocaleString("fr")+" t":""),tx,y+19*DPR,"#ece6d2",15,"left",lm); ptext(cx,neutre?etatVu(c):tdc.on&&!tdc.valid?etatVu(c)+", "+l2:l2||etatVu(c),tx,y+37*DPR,c.kind==="neutral"&&c.ident?"#ff8a6a":col,14,"left",lm); }
    else ptext(cx,l2,half,y+18*DPR,col,14,"center",fw-12*DPR); }
}
// le tir en trois mots : la torpille s'arme à 250 m, et au-delà de 2 200 m elle laisse au navire le temps de virer
function etatTir(d){ return d<300?{n:0,t:"trop près, reculez",col:"#ff8a6a"}:d>2200?{n:1,t:"loin, tir incertain",col:"#ffd57a"}:{n:2,t:"bon tir : feu !",col:"#7dffa5"}; }
const portee=t=>t.tau>0?Math.min(t.rng,t.tau*TORP_SPD):t.rng;
function anneau(cx,w,V){ const g=cx.createLinearGradient(w/2-V.r,V.cy-V.r,w/2+V.r,V.cy+V.r); g.addColorStop(0,"#e9c877"); g.addColorStop(0.45,"#8d6a2a"); g.addColorStop(1,"#3a2a0e"); cx.strokeStyle=g; cx.lineWidth=5*DPR; cx.beginPath(); cx.arc(w/2,V.cy,V.r,0,TAU); cx.stroke(); }
// taille à l'écran : proportionnelle à la distance, puis un peu freinée de près pour que le navire remplisse la vue sans la crever
function echelle(d){ return d>=485?clamp(1600/d,0.2,3.3):Math.min(13,3.3*Math.pow(485/Math.max(d,20),0.85)); }
const tonDe=c=>{ const n=c.nm||""; let h=0; for(let i=0;i<n.length;i++) h=h*7+n.charCodeAt(i)&1023; return h%3; };      // deux cargos du même type n'ont pas la même peinture
function dessineNavire(cx,o,x,y,k,A,visR,fog,sea,vent,V){
  const c=o.c, plan=planDe(c), p=PLANS[plan], s=G.sub, kk=k*(p.L<70?1.35:1), px=p.L*kk, res=px<110?140:px<230?280:px<460?560:px<1000?900:1500;
  const asp=norm(c.hdg-o.b), e=navire(plan,asp,A,c.kind==="neutral"?c.pav:null,res,tonDe(c)), f=px/e.res, loin=clamp(o.dM/visR*0.75+fog*0.35,0,0.94)*(1-A.nuit*0.45*(1-fog)), al=clamp(o.edge*1.2,0,1);
  const coule=enfonce(c,o.g), H=e.cv.height*f, sn=Math.sin(asp), sg=Math.sign(sn)||1, v=(c.vNow!=null?c.vNow:c.spd)||0, feu=c.burning||(o.g&&o.g.burning), coups=c.coups||[];
  cx.save(); cx.globalAlpha=al;
  if(!coule&&!c.moored&&v>1){ const d=sg, L=px*0.5*Math.abs(sn), m=clamp(v/14,0.2,1); cx.fillStyle=rgb([232,240,240],0.5*(0.3+A.L*0.7)*(1-loin)); cx.beginPath(); cx.ellipse(x+d*L*0.95,y,Math.max(1.5*DPR,px*0.035*m+px*0.02*Math.abs(Math.cos(asp))),Math.max(1,px*0.012*(1+m)),0,0,TAU); cx.fill(); cx.fillRect(Math.min(x-d*L,x-d*(L+px*0.5*m*Math.abs(sn))),y,px*0.5*m*Math.abs(sn),Math.max(1,px*0.008)); cx.globalAlpha=al*0.25; cx.fillRect(x-L,y,L*2,Math.max(1,px*0.01)); cx.globalAlpha=al; }
  if(!coule&&p.chem.length&&!c.moored){ const q=e.chem[0]; panache(cx,x+q[0]*f,y+q[1]*f,Math.max(1.2*DPR,q[2]*f*1.5),6,G.t+o.dM,false,-vent,0.30*al*(1-loin)); }
  const feux=(c.kind==="neutral"||c.lit)&&A.L<0.45&&coule<0.12, pavOK=c.pav&&(A.nuit<0.5||c.kind==="neutral");      // la nuit, seuls les neutres éclairent leur pavillon
  const pavillon=()=>{
    if(pavOK){ const l=Math.min(px*0.042,p.L<70?26*DPR:1e9)*(p.L<70?1.4:1), hx=x+e.hampe[0]*f, hy=y+e.hampe[1]*f; cx.strokeStyle="rgba(30,30,28,.8)"; cx.lineWidth=Math.max(0.8,DPR*0.7); cx.beginPath(); cx.moveTo(hx,hy); cx.lineTo(hx,y-e.pied*f); cx.stroke(); cx.globalAlpha=al*(1-loin*0.8); flotte(cx,c.pav,hx,hy,l,-vent,G.t+o.dM*0.1,A.nuit*0.35); cx.globalAlpha=al; } };
  const coque=()=>{ const derriere=Math.cos(asp)<-0.6; if(derriere) pavillon();      // vu de l'avant, le pavillon de poupe passe derrière le château
    const im=coule?e.carene:e.cv; cx.drawImage(im,x-e.X0*f,y-e.Y0*f,im.width*f,im.height*f); if(loin>0.02){ cx.globalAlpha=al*loin; cx.drawImage(e.br,x-e.X0*f,y-e.Y0*f,e.br.width*f,e.br.height*f); cx.globalAlpha=al; }
    for(const q of coups) if(loin<0.7) breche(cx,x+q.u*px*sn,y,px*Math.max(0.35,Math.abs(sn)),p.F*kk,q,A);
    if(!derriere) pavillon();
    if(feux){ cx.globalCompositeOperation="lighter"; const b=bouffee("255,226,150"); for(const [a,z] of [[0.42,0.05],[0,0.075],[-0.4,0.05],[0.2,0.16]]){ const q=px*0.022+2.4*DPR; cx.globalAlpha=al*0.8; cx.drawImage(b,x+a*px*sn-q,y-z*px-q,q*2,q*2); cx.globalAlpha=al; cx.fillStyle="#fff2c4"; cx.fillRect(x+a*px*sn-DPR*0.7,y-z*px-DPR*0.7,DPR*1.4,DPR*1.4); } cx.globalCompositeOperation="source-over"; }
  };
  if(!coule){ coque();
    if(sea<0.5){ cx.save(); cx.beginPath(); cx.rect(x-px,y,px*2,px*0.10); cx.clip(); cx.globalAlpha=al*0.20*(1-loin); cx.translate(0,2*y); cx.scale(1,-1); cx.drawImage(e.cv,x-e.X0*f,y-e.Y0*f,e.cv.width*f,e.cv.height*f); cx.restore(); } }
  else if(coule<1.1){                                              // l'assiette : l'extrémité touchée plonge, l'autre se dresse ; brisé en deux, les deux bouts se relèvent
    const pente=0.13*Math.min(1,coule/0.16)+0.85*Math.pow(clamp((coule-0.32)/0.80,0,1),1.4), prof=p.F*kk*1.1*Math.min(1,coule)+px*0.60*Math.pow(clamp((coule-0.55)/0.57,0,1),1.5), gite=0.22*Math.min(1,coule/0.3), dq=coteCoule(c);
    cx.beginPath(); cx.rect(x-px*1.3,y-px*1.4,px*2.6,px*1.4+Math.max(1,px*0.006)); cx.clip();
    const moitie=(cote,ang)=>{ cx.save(); cx.translate(x,y+prof); cx.rotate(ang*Math.max(0.3,Math.abs(sn))+gite*Math.cos(asp)); cx.transform(1,0,gite*0.35*sn,1-gite*0.35*Math.abs(sn),0,0); if(cote){ cx.beginPath(); cx.rect(cote>0?0:-px,-px*1.2,px,px*2.4); cx.clip(); } cx.translate(-x,-y); coque(); cx.restore(); };
    if(c.broken&&coule>0.2){ moitie(1,-pente*0.9); moitie(-1,pente*0.9); } else moitie(0,sg*dq*pente);
  }
  cx.restore();
  if(coule&&coule<1.12){ const L=px*0.5*Math.max(0.25,Math.abs(sn))*(1-0.45*clamp(coule-0.4,0,0.7)), l=0.35+A.L*0.65, im=bouffee(A.L<0.4?"140,152,162":"226,238,240"); for(let i=0;i<13;i++){ const u=(i/12-0.5)*2, r=px*(0.018+0.022*alea(i+(G.t*0.4|0)))*(1+coule*1.6); cx.globalAlpha=al*0.75*l*clamp(coule*5,0,1); cx.drawImage(im,x+u*L-r*1.7,y-r*0.6,r*3.4,r*1.2); } cx.globalAlpha=1; }
  if(c.type==="escort"&&A.L<0.3&&(c.state==="hunt"||c.state==="search")&&s.depth<4&&o.dM<2600){ cx.save(); cx.globalCompositeOperation="lighter"; const a=Math.sin(G.t*0.5+o.dM)*0.35+(x<cvP.width/2?0.2:-0.2), L=V.r*1.4, g=cx.createLinearGradient(x,y,x+Math.sin(a)*L*2,y); g.addColorStop(0,"rgba(220,235,255,.35)"); g.addColorStop(1,"rgba(220,235,255,0)"); cx.fillStyle=g; cx.beginPath(); cx.moveTo(x,y-px*0.2); cx.lineTo(x+(x<cvP.width/2?1:-1)*L,y-px*0.2-L*0.12*Math.cos(a*3)); cx.lineTo(x+(x<cvP.width/2?1:-1)*L,y+L*0.10); cx.fill(); cx.restore(); }
  const vis=al*(coule>0.95?clamp((1.12-coule)/0.17,0,1):1), haut=p.F*kk*(1-Math.min(1,coule*1.7));
  if(coups.length){ const q=coups[0], X=x+q.u*px*sn;
    if(feu&&q.r>0.35&&vis>0){ const n=clamp((q.r-0.35)/1.5,0,1)*(c.kind==="tanker"?1:vis*(1-clamp((coule-0.7)/0.35,0,0.8))), large=px*(c.kind==="tanker"?0.55:0.26)*Math.max(0.35,Math.abs(sn)), H=(px*(c.kind==="tanker"?0.17:0.11)+3*DPR)*n; if(A.nuit>0.3){ cx.save(); cx.globalCompositeOperation="lighter"; cx.globalAlpha=0.5*n*(0.85+0.15*Math.sin(G.t*9)); cx.drawImage(bouffee("255,130,50"),X-px*0.8,y-px*0.35,px*1.6,px*0.7); cx.restore(); } flammes(cx,X,y-haut*0.8,large,H,G.t); if(c.kind==="tanker") flammes(cx,X+vent*px*0.2,y,large*1.3,H*0.45,G.t+7); }
    if(c.smoke||feu||o.g) fumeeCoup(cx,X,y-haut,px,q,vent,vis);
    for(const q of coups) gerbe(cx,x+q.u*px*sn,y,Math.max(26*DPR,px*0.50),q,A);
  } else { if(c.smoke||feu) panache(cx,x,y-px*0.09,px*0.06+2*DPR,11,G.t,true,vent,0.75*vis); if(feu&&coule<1) flammes(cx,x,y-px*0.05,px*0.35*Math.max(0.3,Math.abs(sn)),px*0.16+3*DPR,G.t); }
  if(coule>0.8){ cx.fillStyle="rgba(222,236,240,.5)"; for(let i=0;i<16;i++){ const u=(alea(i)+G.t*0.5)%1; cx.beginPath(); cx.arc(x+(alea(i+5)-0.5)*px*0.7,y+u*3*DPR,(1+alea(i+9)*2.6)*DPR*(1-u*0.4),0,TAU); cx.fill(); } }
}
// avion de patrouille bimoteur, projeté en volume : on voit le dessous des ailes quand il passe au-dessus
function avion(cx,p,s,X,hz,V,A,visR,voit){
  const d=dist(s.x,s.y,p.x,p.y), b=angTo(s.x,s.y,p.x,p.y); if(!voit(b)||d>Math.min(visR*1.3,7000)) return;
  const k=clamp(1100/d,0.12,3.4)*DPR*(s.zoom?2:1)*1.55, x=X(b), el=clamp(0.08+420/d*0.35,0.08,0.8), y=hz-V.r*el, a=norm(p.hdg-b), sn=Math.sin(a), cs=Math.cos(a), t=Math.sin(0.10+el*0.75), base=fondu([54,60,58].map(v=>v*(0.3+A.L*0.7)),A.b,clamp(d/visR*0.7,0,0.7)), ton=n=>rgb(base.map(v=>v*n));
  const P=(l,e,z)=>[x+(l*sn+e*cs)*k, y-(z*Math.cos(t*0.8)-(l*cs-e*sn)*t*0.55)*k], poly=(L,n)=>{ cx.fillStyle=ton(n); cx.beginPath(); L.forEach((q,i)=>i?cx.lineTo(...P(...q)):cx.moveTo(...P(...q))); cx.closePath(); cx.fill(); };
  cx.save(); cx.lineJoin="round";
  const tube=(l0,l1,e,z,r,n)=>{ cx.strokeStyle=ton(n); cx.lineCap="round"; cx.lineWidth=Math.max(1.1*DPR,r*2*k); cx.beginPath(); cx.moveTo(...P(l0,e,z)); cx.lineTo(...P(l1,e,z)); cx.stroke(); };
  poly([[-6.2,0,0.5],[-7.4,3.4,0.6],[-6.2,3.4,0.6],[-5,0,0.5],[-6.2,-3.4,0.6],[-7.4,-3.4,0.6]],0.8); for(const e of [-3.1,3.1]) poly([[-7.6,e,-0.3],[-6,e,-0.3],[-6.3,e,2.1],[-7.4,e,2.1]],0.9);      // empennage à deux dérives
  tube(-6.4,3.6,0,0.2,0.78,1); tube(3.6,5.2,0,0.1,0.62,1.05);
  poly([[2.3,0.6,-0.2],[1.3,10,0.7],[0.1,10,0.7],[-1.7,0.6,-0.2]],0.72); poly([[2.3,-0.6,-0.2],[1.3,-10,0.7],[0.1,-10,0.7],[-1.7,-0.6,-0.2]],0.84); cx.strokeStyle=ton(0.7); cx.lineWidth=Math.max(0.9*DPR,0.3*k); for(const e of [-1,1]){ cx.beginPath(); cx.moveTo(...P(0.4,e*0.6,-0.1)); cx.lineTo(...P(0.6,e*10,0.7)); cx.stroke(); }
  for(const e of [-3.2,3.2]){ tube(0.4,3.1,e,-0.1,0.52,0.85); const q=P(3.8,e,-0.1); cx.fillStyle="rgba(200,206,204,.22)"; cx.beginPath(); cx.ellipse(q[0],q[1],Math.max(0.6*DPR,1.6*k*Math.abs(cs)),1.6*k,0,0,TAU); cx.fill(); }
  { const q=P(4.4,0,0.7); cx.fillStyle=ton(0.45); cx.beginPath(); cx.ellipse(q[0],q[1],0.7*k,0.32*k,0,0,TAU); cx.fill(); }
  cx.restore();
  if(A.L<0.35&&p.state==="attack"&&d<1500&&(!G.era||G.era.leigh)){ cx.save(); cx.globalCompositeOperation="lighter"; const q=cx.createRadialGradient(x,y,0,x,y,V.r*1.3); q.addColorStop(0,"rgba(240,246,255,.95)"); q.addColorStop(0.12,"rgba(220,235,255,.5)"); q.addColorStop(1,"rgba(220,235,255,0)"); cx.fillStyle=q; cx.fillRect(0,0,cvP.width,cvP.height); cx.restore(); }
}
// notre propre plage avant, vue de la passerelle
function plageAvant(cx,w,h,hz,V,X,s,A,sea){
  const r=norm(s.hdg-s.scope); if(Math.abs(r)>1.25||s.zoom) return; const ppr=w*0.5/curFOV(), x=w/2+r*ppr, L=0.35+A.L*0.65, bas=V.cy+V.r*1.05, y0=hz+V.r*0.30-Math.sin(G.t*1.1)*sea*V.r*0.05, l=V.r*0.62;
  const g=cx.createLinearGradient(0,y0,0,bas); g.addColorStop(0,rgb([66,72,72].map(v=>v*L))); g.addColorStop(1,rgb([34,38,39].map(v=>v*L)));
  cx.fillStyle=rgb([222,234,236],0.45*L); cx.beginPath(); cx.moveTo(x,y0-4*DPR); cx.quadraticCurveTo(x-l*0.9,y0+l*0.4,x-l*1.5,bas); cx.lineTo(x+l*1.5,bas); cx.quadraticCurveTo(x+l*0.9,y0+l*0.4,x,y0-4*DPR); cx.fill();
  cx.fillStyle=g; cx.beginPath(); cx.moveTo(x-3*DPR,y0); cx.quadraticCurveTo(x-l*0.55,y0+l*0.45,x-l*0.95,bas); cx.lineTo(x+l*0.95,bas); cx.quadraticCurveTo(x+l*0.55,y0+l*0.45,x+3*DPR,y0); cx.fill();
  cx.strokeStyle=rgb([16,19,20],0.7); cx.lineWidth=DPR; for(let i=1;i<9;i++){ const u=i/9, y=y0+(bas-y0)*u*u, e=l*0.9*Math.pow(u,1.1); cx.beginPath(); cx.moveTo(x-e,y); cx.lineTo(x+e,y); cx.stroke(); }
  cx.strokeStyle=rgb([24,27,28].map(v=>v*(0.6+L))); cx.lineWidth=2.2*DPR; cx.beginPath(); cx.moveTo(x,y0-V.r*0.05); cx.lineTo(x,bas); cx.stroke();
  cx.fillStyle=rgb([44,49,49].map(v=>v*L)); const yc=y0+(bas-y0)*0.52; cx.beginPath(); cx.ellipse(x,yc+l*0.10,l*0.22,l*0.09,0,0,TAU); cx.fill(); cx.fillRect(x-l*0.12,yc-l*0.12,l*0.24,l*0.22); cx.fillRect(x-l*0.026,yc-l*0.62,l*0.052,l*0.56);
}
function ptext(cx,txt,x,y,col,size,align,maxi){
  cx.font=`600 ${size*DPR}px ${POL}`; if(maxi){ let q=cx.measureText(txt).width; if(q>maxi) cx.font=`600 ${Math.max(12,size*maxi/q)*DPR}px ${POL}`; if(cx.measureText(txt).width>maxi+1&&txt.length>4){ while(txt.length>4&&cx.measureText(txt+"…").width>maxi) txt=txt.slice(0,-1); txt=txt.trimEnd()+"…"; } } cx.textAlign=align||"left"; cx.textBaseline="alphabetic";
  cx.lineJoin="round"; cx.lineWidth=3.5*DPR; cx.strokeStyle="rgba(0,0,0,.9)";
  cx.strokeText(txt,x,y); cx.fillStyle=col; cx.fillText(txt,x,y);
}
function welt(i){ return ((i*73)%50)+30; }
function mix(c1,c2,t){
  const a=parseInt(c1.slice(1),16), b=parseInt(c2.slice(1),16);
  const r=Math.round((a>>16)+(((b>>16)-(a>>16))*t));
  const g=Math.round(((a>>8)&255)+((((b>>8)&255)-((a>>8)&255))*t));
  const bl=Math.round((a&255)+(((b&255)-(a&255))*t));
  return `rgb(${r},${g},${bl})`;
}
function drawReticle(cx,w,h,horizon,dim,uzo,A){
  const cxm=w*0.5, pxr=(w*0.5)/curFOV(), deg=pxr*D2R, clair=A&&A.L<0.4, tr=dim?"rgba(120,140,120,.22)":clair?"rgba(255,214,150,.42)":"rgba(6,10,10,.55)", vide=dim?9*DPR:Math.min(w*0.30,13*deg*(G.sub.zoom?0.6:1));
  cx.strokeStyle=tr; cx.fillStyle=tr; cx.lineWidth=1.1*DPR; cx.beginPath();
  cx.moveTo(0,horizon); cx.lineTo(cxm-vide,horizon); cx.moveTo(cxm+vide,horizon); cx.lineTo(w,horizon); cx.moveTo(cxm,uzo?horizon-60*DPR:0); cx.lineTo(cxm,horizon-9*DPR); cx.moveTo(cxm,horizon+9*DPR); cx.lineTo(cxm,h);
  if(!dim) for(let d=-40;d<=40;d++){ if(!d) continue; const x=cxm+d*deg; if(x<0||x>w) continue; const L=(d%10===0?9:d%5===0?6:3)*DPR; cx.moveTo(x,horizon+6*DPR); cx.lineTo(x,horizon+6*DPR+L); if(Math.abs(d)<=12){ const y=horizon+d*deg; cx.moveTo(cxm-L,y); cx.lineTo(cxm+L,y); } }
  cx.stroke();
}
function drawBearingTape(cx,w,y0,hh,s){
  const pxr=(w*0.5)/curFOV(), deg=pxr*D2R, brg=(s.scope*R2D+90+360)%360;
  cx.fillStyle="rgba(10,14,11,.82)"; cx.fillRect(0,y0,w,hh);
  cx.strokeStyle="rgba(232,226,204,.6)"; cx.fillStyle="rgba(232,226,204,.85)"; cx.lineWidth=1*DPR;
  cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="center";
  const span=Math.ceil(w/deg/2)+2;
  for(let d=Math.floor(brg-span); d<=brg+span; d++){ if(d%5) continue;
    const x=w*0.5+(d-brg)*deg, L=d%10===0?6:3;
    cx.beginPath(); cx.moveTo(x,y0+hh); cx.lineTo(x,y0+hh-L*DPR); cx.stroke();
    if(d%10===0){ const v=((d%360)+360)%360; cx.fillText(String(v).padStart(3,"0"),x,y0+12*DPR); } }
  const mark=(b,col)=>{ let d=((b*R2D+90)-brg+540)%360-180; const x=w*0.5+d*deg; if(x<0||x>w) return;
    cx.fillStyle=col; cx.beginPath(); cx.moveTo(x,y0+hh); cx.lineTo(x-5*DPR,y0+hh+6*DPR); cx.lineTo(x+5*DPR,y0+hh+6*DPR); cx.fill(); };
  mark(s.hdg,"#ff6a4a");
  if(s.tdc.on&&s.tdc.tgt&&s.tdc.tgt.alive) mark(angTo(s.x,s.y,s.tdc.tgt.x,s.tdc.tgt.y),"#5fff8a");
  if(s.depth>=4) mark(s.hydro,"#78ebc8");
  cx.fillStyle="#ffd24a"; cx.fillRect(w*0.5-1*DPR,y0,2*DPR,hh);
}
let UZO_MASK=null;
function drawUzoMask(cx,w,h,V){
  if(!UZO_MASK || UZO_MASK.width!==w || UZO_MASK.height!==h){
    UZO_MASK=document.createElement("canvas"); UZO_MASK.width=w; UZO_MASK.height=h;
    const m=UZO_MASK.getContext("2d"), r=Math.min(w*0.44,V.r), cy=V.cy;
    m.fillStyle="rgba(0,0,0,.9)"; m.fillRect(0,0,w,h);
    m.globalCompositeOperation="destination-out";
    for(const cxp of [w*0.5-r*0.52,w*0.5+r*0.52]){ const g=m.createRadialGradient(cxp,cy,r*0.8,cxp,cy,r);
      g.addColorStop(0,"rgba(0,0,0,1)"); g.addColorStop(1,"rgba(0,0,0,0)"); m.fillStyle=g; m.beginPath(); m.arc(cxp,cy,r,0,TAU); m.fill(); }
    m.globalCompositeOperation="source-over";
  }
  cx.drawImage(UZO_MASK,0,0);
}
function aspectLabel(c,s){
  const a=Math.abs(norm(c.hdg - angTo(s.x,s.y,c.x,c.y) - Math.PI))*R2D; // 0=de face, 180=de poupe
  if(a<25)  return "de face";
  if(a<70)  return "3/4 avant";
  if(a<110) return "de profil";
  if(a<155) return "3/4 arrière";
  return "de poupe";
}
function rounded(cx,x,y,w,h,r){
  cx.beginPath();
  cx.moveTo(x+r,y); cx.arcTo(x+w,y,x+w,y+h,r); cx.arcTo(x+w,y+h,x,y+h,r);
  cx.arcTo(x,y+h,x,y,r); cx.arcTo(x,y,x+w,y,r); cx.closePath();
}

/* ---------- comms / station reports ---------- */
