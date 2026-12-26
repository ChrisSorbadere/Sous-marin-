"use strict";
/* ---------- la carte : papier marine, encre et crayon ----------
   Le fond imprimé (papier, côtes, sondes, quadrillage, rose des vents) n'est redessiné que si la vue bouge. Tout le reste est tracé au crayon par-dessus. */
const ENCRE="#2b2620", SEPIA="#6a5433", ROUGE="#a62c18", BLEU="#1c4a68", VERT="#17603d", CRAIE="rgba(236,225,196,.9)";
let PAPIER=null, CARTE_FOND=null, CARTE_CLE="";
function papier(){
  if(PAPIER) return PAPIER; const n=384, c=toile(n,n), x=c.getContext("2d"); x.fillStyle="#dccca3"; x.fillRect(0,0,n,n);
  for(let i=0;i<34;i++){ const r=30+alea(i)*90, a=alea(i+40)*n, b=alea(i+80)*n; for(const dx of [-n,0,n]) for(const dy of [-n,0,n]){ if(a+dx+r<0||a+dx-r>n||b+dy+r<0||b+dy-r>n) continue; const g=x.createRadialGradient(a+dx,b+dy,0,a+dx,b+dy,r), t=alea(i+120)>0.5?"150,116,62":"250,240,212"; g.addColorStop(0,`rgba(${t},.10)`); g.addColorStop(1,`rgba(${t},0)`); x.fillStyle=g; x.fillRect(0,0,n,n); } }
  for(let i=0;i<900;i++){ x.fillStyle=alea(i+300)>0.45?"rgba(96,72,38,.10)":"rgba(255,248,226,.16)"; x.fillRect(alea(i+1300)*n,alea(i+2300)*n,1+alea(i+3300)*2,1); }
  x.lineWidth=0.7; for(let i=0;i<70;i++){ const a=alea(i+4300)*n, b=alea(i+4400)*n, t=alea(i+4500)*TAU, l=5+alea(i+4600)*12; x.strokeStyle="rgba(110,84,46,.13)"; x.beginPath(); x.moveTo(a,b); x.quadraticCurveTo(a+Math.cos(t)*l*0.5+2,b+Math.sin(t)*l*0.5,a+Math.cos(t)*l,b+Math.sin(t)*l); x.stroke(); }
  return PAPIER=c;
}
// un mot sur la carte, cerné de papier pour rester lisible sur les traits
function mot(cx,txt,x,y,col,taille,al,style){ cx.font=`${style||""}600 ${(taille||13)*DPR}px ${POL}`; cx.textAlign=al||"center"; cx.textBaseline="alphabetic"; cx.lineJoin="round"; cx.lineWidth=3.6*DPR; cx.strokeStyle=CRAIE; cx.strokeText(txt,x,y); cx.fillStyle=col; cx.fillText(txt,x,y); }
// un trait de crayon : deux passages légèrement décalés
function crayon(cx,x1,y1,x2,y2,col,l,tirets){ const d=Math.hypot(x2-x1,y2-y1)||1, nx=-(y2-y1)/d*0.55*DPR, ny=(x2-x1)/d*0.55*DPR, a=cx.globalAlpha; cx.strokeStyle=col; cx.lineCap="round"; if(tirets) cx.setLineDash(tirets.map(v=>v*DPR));
  cx.lineWidth=l*DPR; cx.beginPath(); cx.moveTo(x1,y1); cx.lineTo(x2,y2); cx.stroke(); cx.globalAlpha=a*0.45; cx.lineWidth=l*0.7*DPR; cx.beginPath(); cx.moveTo(x1+nx,y1+ny); cx.lineTo(x2-nx*0.6,y2-ny*0.6); cx.stroke(); cx.globalAlpha=a; if(tirets) cx.setLineDash([]); cx.lineCap="butt"; }
function cercle(cx,x,y,r,col,l,tirets){ cx.strokeStyle=col; cx.lineWidth=l*DPR; if(tirets) cx.setLineDash(tirets.map(v=>v*DPR)); cx.beginPath(); cx.arc(x,y,r,0,TAU); cx.stroke(); if(tirets) cx.setLineDash([]); }
function navireCarte(cx,x,y,hdg,l,b,col,plein){ cx.save(); cx.translate(x,y); cx.rotate(hdg); cx.beginPath(); cx.moveTo(l,0); cx.quadraticCurveTo(l*0.45,-b,-l*0.55,-b*0.9); cx.lineTo(-l*0.8,0); cx.lineTo(-l*0.55,b*0.9); cx.quadraticCurveTo(l*0.45,b,l,0); cx.closePath(); cx.lineWidth=4*DPR; cx.strokeStyle=CRAIE; cx.stroke(); cx.fillStyle=plein?col:"rgba(226,212,176,.9)"; cx.fill(); cx.lineWidth=1.6*DPR; cx.strokeStyle=col; cx.stroke(); cx.restore(); }

// des étiquettes qui s'écartent les unes des autres et ne sortent jamais de la feuille
let NOTES=[], NOTES_FOND=[];
function note(cx,txt,x,y,col,taille,style){ taille=taille||13; cx.font=`${style||""}600 ${taille*DPR}px ${POL}`; const l=(cx.measureText(txt).width||0)+6*DPR, H=(taille+2)*DPR, w=cvM.width, h=cvM.height; x=clamp(x,l/2+2*DPR,w-l/2-2*DPR); y=clamp(y,H,h-5*DPR); let by=y;
  for(const k of [0,-1,1,-2,2,-3,3]){ const q=y+k*H; if(q<H||q>h-4*DPR) continue; if(!NOTES.some(n=>Math.abs(n[0]-x)<(n[2]+l)/2&&Math.abs(n[1]-q)<H)){ by=q; break; } } NOTES.push([x,by,l]); mot(cx,txt,x,by,col,taille,"center",style); }
// à ×1 la feuille prend toute la largeur ; la vue suit le bateau tant qu'on ne l'a pas déplacée au doigt
function vueCarte(w,h){
  const base=Math.min(w,h*1.9)*0.965/WORLD; MAPV.min=Math.min(1,h*0.965/WORLD/base); MAPV.z=clamp(MAPV.z,MAPV.min,8);
  const sc=base*MAPV.z, dx=w/2/sc, dy=h/2/sc, s=G.sub, borne=(v,d)=>d*2>=WORLD*1.03?WORLD/2:clamp(v,d-WORLD*0.02,WORLD*1.02-d), net=v=>Math.round(v*sc/2)*2/sc;
  if(!MAPV.libre){ MAPV.cx=clamp(MAPV.cx,s.x-dx*0.2,s.x+dx*0.2); MAPV.cy=clamp(MAPV.cy,s.y-dy*0.2,s.y+dy*0.2); }
  const cx=net(borne(MAPV.cx,dx)), cy=net(borne(MAPV.cy,dy)); if(MAPV.libre){ MAPV.cx=borne(MAPV.cx,dx); MAPV.cy=borne(MAPV.cy,dy); } MAPV.sc=sc;
  const X=v=>w/2+(v-cx)*sc, Y=v=>h/2+(v-cy)*sc; MAPV.toWorld=(px,py)=>({x:(px-w/2)/sc+cx,y:(py-h/2)/sc+cy}); return {sc,X,Y,cx,cy};
}
function contour(cx,b,mult,X,Y,sc){
  const seed=(b.x*7.3+b.y*3.1)%TAU, N=b.rx>WORLD*0.2?140:44; cx.beginPath();
  for(let k=0;k<=N;k++){ const a=k/N*TAU, n=1+Math.sin(a*3+seed)*0.10+Math.sin(a*7+seed*2.2)*0.06+Math.sin(a*11+seed*3.7)*0.035, vx=X(b.x)+Math.cos(a)*b.rx*mult*n*sc, vy=Y(b.y)+Math.sin(a)*b.ry*mult*n*sc; k?cx.lineTo(vx,vy):cx.moveTo(vx,vy); } cx.closePath();
}
function rose(cx,x,y,r){
  cx.save(); cx.translate(x,y); cx.strokeStyle="rgba(140,44,24,.55)"; cx.fillStyle="rgba(140,44,24,.55)"; cx.lineWidth=DPR*0.8; for(const k of [1,0.84]){ cx.beginPath(); cx.arc(0,0,r*k,0,TAU); cx.stroke(); }
  cx.beginPath(); for(let d=0;d<360;d+=10){ const a=d*D2R, q=d%30?0.92:0.84; cx.moveTo(Math.cos(a)*r,Math.sin(a)*r); cx.lineTo(Math.cos(a)*r*q,Math.sin(a)*r*q); } cx.stroke();
  for(let k=0;k<8;k++){ const a=k*TAU/8-Math.PI/2, l=r*(k%2?0.5:0.8), b=r*0.12; for(const s of [1,-1]){ cx.beginPath(); cx.moveTo(Math.cos(a)*l,Math.sin(a)*l); cx.lineTo(Math.cos(a+s*TAU/16)*b*1.6,Math.sin(a+s*TAU/16)*b*1.6); cx.lineTo(0,0); cx.closePath(); s>0?cx.fill():cx.stroke(); } }
  cx.restore(); mot(cx,"N",x,y-r-4*DPR,"#8c2c18",15);
}
function dessineFond(w,h,V){
  const c=CARTE_FOND&&CARTE_FOND.width===w&&CARTE_FOND.height===h?CARTE_FOND:toile(w,h), cx=c.getContext("2d"), {X,Y,sc}=V, z=MAPV.z; CARTE_FOND=c;
  cx.setTransform(1,0,0,1,0,0); cx.globalAlpha=1; { const p=papier(), n=p.width, x0=((X(0)%n)+n)%n-n, y0=((Y(0)%n)+n)%n-n; for(let x=x0;x<w;x+=n) for(let y=y0;y<h;y+=n) cx.drawImage(p,x,y); }
  cx.save(); cx.beginPath(); cx.rect(X(0),Y(0),WORLD*sc,WORLD*sc); cx.clip();
  const terres=G.terrain.blobs.filter(b=>!b.reef), recifs=G.terrain.blobs.filter(b=>b.reef);
  cx.fillStyle="rgba(84,128,140,.13)"; cx.fillRect(X(0),Y(0),WORLD*sc,WORLD*sc);
  // petits fonds en lavis bleu
  for(const b of terres) for(const k of [b.shoal,1+(b.shoal-1)*0.55]){ cx.fillStyle="rgba(62,112,132,.15)"; contour(cx,b,k,X,Y,sc); cx.fill(); }
  // quadrats de la Kriegsmarine
  cx.strokeStyle="rgba(30,66,88,.30)"; cx.lineWidth=DPR*0.8; for(let i=1;i<8;i++){ const g=WORLD*i/8; cx.beginPath(); cx.moveTo(X(g),Y(0)); cx.lineTo(X(g),Y(WORLD)); cx.moveTo(X(0),Y(g)); cx.lineTo(X(WORLD),Y(g)); cx.stroke(); }
  if(z>3){ cx.strokeStyle="rgba(30,66,88,.13)"; for(let i=1;i<72;i++){ if(i%9===0) continue; const g=WORLD*i/72; cx.beginPath(); cx.moveTo(X(g),Y(0)); cx.lineTo(X(g),Y(WORLD)); cx.moveTo(X(0),Y(g)); cx.lineTo(X(WORLD),Y(g)); cx.stroke(); } }
  // rose des vents, dans un coin d'eau libre
  const libre=[[.85,.17],[.15,.17],[.85,.83],[.15,.83],[.5,.15]].find(([a,b])=>seabedAt(WORLD*a,WORLD*b)>160); if(libre) rose(cx,X(WORLD*libre[0]),Y(WORLD*libre[1]),WORLD*0.072*sc);
  // lignes d'eau gravées le long des côtes, terre, relief
  for(const b of terres){ [1.02,1.045,1.075].forEach((k,i)=>{ cx.strokeStyle=`rgba(28,74,104,${0.42-i*0.12})`; cx.lineWidth=DPR*0.8; contour(cx,b,b.rx>WORLD*0.2?1+(k-1)*0.6:1+(k-1)*2.2,X,Y,sc); cx.stroke(); }); }
  for(const b of terres){ contour(cx,b,1,X,Y,sc); cx.fillStyle="#cfb377"; cx.fill(); cx.save(); cx.clip(); cx.strokeStyle="rgba(106,84,51,.26)"; cx.lineWidth=DPR*0.8; for(const k of [0.93,0.85,0.76,0.66,0.55]){ contour(cx,b,k,X,Y,sc); cx.stroke(); } cx.restore(); contour(cx,b,1,X,Y,sc); cx.strokeStyle="#4b3a20"; cx.lineWidth=1.7*DPR; cx.stroke(); }
  for(const b of recifs){ cx.fillStyle="rgba(62,112,132,.16)"; cx.beginPath(); cx.ellipse(X(b.x),Y(b.y),b.rx*b.shoal*sc,b.ry*b.shoal*sc,0,0,TAU); cx.fill(); cx.strokeStyle="rgba(43,38,32,.65)"; cx.lineWidth=1.1*DPR; cx.setLineDash([1.5*DPR,3.5*DPR]); cx.beginPath(); cx.ellipse(X(b.x),Y(b.y),b.rx*sc,b.ry*sc,0,0,TAU); cx.stroke(); cx.setLineDash([]); }
  // plis de la feuille, tasse oubliée
  for(const k of [1/3,2/3]) for(const v of [0,1]){ const q=v?Y(WORLD*k):X(WORLD*k), g=v?cx.createLinearGradient(0,q-5*DPR,0,q+5*DPR):cx.createLinearGradient(q-5*DPR,0,q+5*DPR,0); g.addColorStop(0,"rgba(90,66,34,0)"); g.addColorStop(.48,"rgba(90,66,34,.17)"); g.addColorStop(.52,"rgba(255,248,226,.28)"); g.addColorStop(1,"rgba(255,248,226,0)"); cx.fillStyle=g; v?cx.fillRect(X(0),q-5*DPR,WORLD*sc,10*DPR):cx.fillRect(q-5*DPR,Y(0),10*DPR,WORLD*sc); }
  for(const [r,l,a] of [[.052,.0045,.20],[.0485,.0016,.13]]){ cx.strokeStyle=`rgba(98,58,22,${a})`; cx.lineWidth=l*WORLD*sc; cx.beginPath(); cx.arc(X(WORLD*.69),Y(WORLD*.71),r*WORLD*sc,0.4,5.7); cx.stroke(); }
  // sondes et noms des quadrats
  const dense=z>1.6; for(let j=0;j<8;j++) for(let i=0;i<8;i++){ const x=X(WORLD*i/8), y=Y(WORLD*j/8); if(x>w||y>h||x+WORLD/8*sc<0||y+WORLD/8*sc<0) continue; const pair=(i+j)%2===0;
    cx.textAlign="left"; if(dense||pair){ cx.font=`600 ${13*DPR}px ${POL}`; cx.fillStyle="rgba(28,60,82,.62)"; cx.fillText("B"+"ABCDEFGH"[i]+" "+(j+1),x+4*DPR,y+14*DPR); }
    cx.font=`italic 600 ${13*DPR}px ${POL}`; cx.fillStyle="rgba(43,38,32,.50)"; cx.textAlign="center"; for(const [a,b] of dense?[[.3,.62],[.78,.4],[.7,.86]]:pair?[]:[[.5,.6]]){ const u=(i+a)/8*WORLD, v=(j+b)/8*WORLD, p=seabedAt(u,v); if(p>5&&(p<G.terrain.deep-4||alea(i*8+j+a*9)>0.66)) cx.fillText(String(Math.round(p)),X(u),Y(v)); } }
  for(const b of terres){ const g=b.rx>=WORLD*0.4, u=clamp(b.x,WORLD*0.055,WORLD*0.945); mot(cx,g?"Côte":"Île",clamp(X(u),24*DPR,w-24*DPR),clamp(Y(b.y),20*DPR,h-12*DPR),"#4b3a20",15,"center","italic "); }
  NOTES=[]; for(const b of recifs){ const x=X(b.x), y=Y(b.y); if(x>0&&x<w&&y>0&&y<h) note(cx,"Haut-fond, "+Math.round(b.minD)+" m",x,y+4*DPR,"#3a4a40",13,"italic "); } NOTES_FOND=NOTES;
  cx.restore();
  // cadre gradué
  cx.strokeStyle=ENCRE; cx.lineWidth=1.8*DPR; cx.strokeRect(X(0),Y(0),WORLD*sc,WORLD*sc); cx.lineWidth=DPR*0.7; const e=4.5*DPR; cx.strokeRect(X(0)-e,Y(0)-e,WORLD*sc+2*e,WORLD*sc+2*e); cx.fillStyle="rgba(43,38,32,.75)"; for(let i=0;i<16;i+=2){ const l=WORLD*sc/16; cx.fillRect(X(0)+i*l,Y(0)-e,l,e*0.6); cx.fillRect(X(0)+i*l,Y(WORLD)+e*0.4,l,e*0.6); cx.fillRect(X(0)-e,Y(0)+i*l,e*0.6,l); cx.fillRect(X(WORLD)+e*0.4,Y(0)+i*l,e*0.6,l); }
  const g=cx.createRadialGradient(w/2,h/2,Math.min(w,h)*0.35,w/2,h/2,Math.hypot(w,h)*0.56); g.addColorStop(0,"rgba(40,26,8,0)"); g.addColorStop(1,"rgba(40,26,8,.42)"); cx.fillStyle=g; cx.fillRect(0,0,w,h);
}
// le compas à pointes sèches : il s'ouvre entre le bateau et le point posé, puis s'efface
function pointesSeches(cx,x1,y1,x2,y2,a){
  const d=Math.hypot(x2-x1,y2-y1), H=Math.max(70*DPR,d*0.62), mx=(x1+x2)/2, my=(y1+y2)/2; let nx=-(y2-y1)/(d||1), ny=(x2-x1)/(d||1); if(ny>0||(ny===0&&nx<0)){ nx=-nx; ny=-ny; } const px=mx+nx*H, py=my+ny*H;
  cx.save(); cx.globalAlpha=a; cx.lineCap="round"; for(const [x,y] of [[x1,y1],[x2,y2]]){ const q=t=>[px+(x-px)*t,py+(y-py)*t]; cx.strokeStyle="rgba(30,18,4,.30)"; cx.lineWidth=6*DPR; cx.beginPath(); cx.moveTo(px+3*DPR,py+5*DPR); cx.lineTo(x+1*DPR,y+2*DPR); cx.stroke();
    cx.strokeStyle="#8a6420"; cx.lineWidth=6*DPR; cx.beginPath(); cx.moveTo(px,py); cx.lineTo(...q(0.6)); cx.stroke(); cx.strokeStyle="#e6c274"; cx.lineWidth=2.4*DPR; cx.beginPath(); cx.moveTo(px-1*DPR,py); cx.lineTo(...q(0.59)); cx.stroke(); cx.strokeStyle="#5c6266"; cx.lineWidth=2.6*DPR; cx.beginPath(); cx.moveTo(...q(0.6)); cx.lineTo(x,y); cx.stroke(); }
  const g=cx.createRadialGradient(px-2*DPR,py-3*DPR,1,px,py,9*DPR); g.addColorStop(0,"#ffe9ae"); g.addColorStop(1,"#7d5a1c"); cx.fillStyle=g; cx.beginPath(); cx.arc(px,py,8.5*DPR,0,TAU); cx.fill(); cx.strokeStyle="#4e370f"; cx.lineWidth=DPR; cx.stroke(); cx.beginPath(); cx.moveTo(px-4*DPR,py+2*DPR); cx.lineTo(px+4*DPR,py-2*DPR); cx.stroke(); cx.restore();
}
function drawMap(){
  const w=cvM.width,h=cvM.height,cx=cxM,s=G.sub, V=vueCarte(w,h), {X,Y,sc}=V, sx=X(s.x), sy=Y(s.y);
  const T=G.terrain.blobs, cle=[w,h,MAPV.z.toFixed(4),V.cx.toFixed(1),V.cy.toFixed(1),T.length,T[0]?T[0].x|0:0,T[0]?T[0].y|0:0].join(); if(cle!==CARTE_CLE){ CARTE_CLE=cle; dessineFond(w,h,V); }
  cx.setTransform(1,0,0,1,0,0); cx.globalAlpha=1; cx.drawImage(CARTE_FOND,0,0); NOTES=NOTES_FOND.slice();
  cx.save(); cx.beginPath(); cx.rect(X(0),Y(0),WORLD*sc,WORLD*sc); cx.clip();

  // champ de mines : hachures au crayon rouge
  if(G.mineZone){ const z=G.mineZone, r=z.r*sc, px=X(z.x), py=Y(z.y); cx.save(); cx.beginPath(); cx.arc(px,py,r,0,TAU); cx.clip(); cx.strokeStyle="rgba(166,44,24,.30)"; cx.lineWidth=1.2*DPR; cx.beginPath(); for(let q=-r*2;q<r*2;q+=9*DPR){ cx.moveTo(px+q,py-r); cx.lineTo(px+q+r*2,py+r); } cx.stroke(); cx.restore(); cercle(cx,px,py,r,"rgba(166,44,24,.8)",1.6,[6,4]); note(cx,"Mines",px,py+5*DPR,ROUGE,14); }
  // portée de la vue, portée de l'écoute
  const visR=currentVisRange(); cercle(cx,sx,sy,visR*sc,"rgba(43,38,32,.30)",1); if(s.depth>=4) cercle(cx,sx,sy,HYDRO_BASE*sc,"rgba(28,74,104,.28)",1,[3,5]);
  if(s.peri>0.6&&s.depth<=PERISCOPE_DEPTH){ cx.fillStyle="rgba(190,140,40,.14)"; cx.beginPath(); cx.moveTo(sx,sy); cx.arc(sx,sy,visR*sc,s.scope-curFOV(),s.scope+curFOV()); cx.closePath(); cx.fill(); }

  // notre route depuis l'appareillage
  const R=G.route||[]; if(R.length){ cx.strokeStyle="rgba(43,38,32,.62)"; cx.lineWidth=1.4*DPR; cx.lineJoin="round"; cx.beginPath(); R.forEach((p,i)=>i?cx.lineTo(X(p[0]),Y(p[1])):cx.moveTo(X(p[0]),Y(p[1]))); cx.lineTo(sx,sy); cx.stroke();
    for(let i=1;i<R.length;i++) if(((R[i][2]/600)|0)!==((R[i-1][2]/600)|0)){ const a=Math.atan2(R[i][1]-R[i-1][1],R[i][0]-R[i-1][0])+Math.PI/2, c=Math.cos(a)*4*DPR, d=Math.sin(a)*4*DPR; cx.beginPath(); cx.moveTo(X(R[i][0])-c,Y(R[i][1])-d); cx.lineTo(X(R[i][0])+c,Y(R[i][1])+d); cx.stroke(); } }      // un tiret par heure du bord
  // point de route : trait, relèvement, distance
  if(G.courseTgt){ const px=X(G.courseTgt.x), py=Y(G.courseTgt.y), d=dist(s.x,s.y,G.courseTgt.x,G.courseTgt.y), v=s.vel*KN; crayon(cx,sx,sy,px,py,"rgba(43,38,32,.85)",1.5,[8,5]); cercle(cx,px,py,6.5*DPR,ENCRE,1.5); crayon(cx,px-10*DPR,py,px+10*DPR,py,ENCRE,1.2); crayon(cx,px,py-10*DPR,px,py+10*DPR,ENCRE,1.2);
    const bas=py<sy?-1:1, ty=py+bas*20*DPR+(bas>0?6*DPR:0); note(cx,deg(angTo(s.x,s.y,G.courseTgt.x,G.courseTgt.y))+", "+fr1(d/1000)+" km"+(v>0.2?", "+duree(d/v/600):""),clamp(px,78*DPR,w-78*DPR),clamp(ty,16*DPR,h-10*DPR),ENCRE,14); }

  for(const p of (G.smokes||[])){ cx.fillStyle=`rgba(50,46,42,${(clamp(p.t/8,0,0.5)*0.35).toFixed(2)})`; cx.beginPath(); cx.arc(X(p.x),Y(p.y),p.r*sc*(1.2-p.t/12),0,TAU); cx.fill(); }
  for(const q of G.wrecks){ const a=clamp(q.life/60,0,1), px=X(q.x), py=Y(q.y), r=4.5*DPR; cx.globalAlpha=0.8*a; crayon(cx,px-r,py-r,px+r,py+r,ENCRE,1.6); crayon(cx,px+r,py-r,px-r,py+r,ENCRE,1.6); cx.globalAlpha=1; }
  for(const r of (G.rafts||[])){ const px=X(r.x), py=Y(r.y); cx.fillStyle="#8a5a1c"; cx.fillRect(px-2*DPR,py-2*DPR,4*DPR,4*DPR); if(dist(s.x,s.y,r.x,r.y)<1500) note(cx,"naufragés",px,py-7*DPR,"#6b4414",13); }
  for(const b of (G.bergs||[])){ const px=X(b.x), py=Y(b.y), r=Math.max(3*DPR,b.r*sc); cx.fillStyle="rgba(250,252,250,.8)"; cx.strokeStyle="rgba(28,74,104,.75)"; cx.lineWidth=DPR; cx.beginPath(); for(let k=0;k<6;k++){ const a=k/6*TAU, q=r*(0.7+((k*37+((b.x|0)%7))%10)/22); k?cx.lineTo(px+Math.cos(a)*q,py+Math.sin(a)*q):cx.moveTo(px+Math.cos(a)*q,py+Math.sin(a)*q); } cx.closePath(); cx.fill(); cx.stroke(); }
  if((G.bergs||[]).length) note(cx,"glaces dérivantes",X(G.bergs[0].x),Y(G.bergs[0].y-200),BLEU,13);

  // convois signalés par radio
  G.intel.forEach((it,i)=>{ const age=G.t-it.time, px=X(it.x), py=Y(it.y), r=it.r*sc; cx.globalAlpha=clamp(1-age/240,0.35,1); cercle(cx,px,py,r,BLEU,1.6,[6,4]); const l=24*DPR, ex=px+Math.cos(it.course)*l, ey=py+Math.sin(it.course)*l; crayon(cx,px,py,ex,ey,BLEU,1.6); for(const q of [2.6,-2.6]) crayon(cx,ex,ey,ex+Math.cos(it.course+q)*7*DPR,ey+Math.sin(it.course+q)*7*DPR,BLEU,1.6); note(cx,"convoi, il y a "+duree(Math.max(0,age)/600),clamp(px,70*DPR,w-70*DPR),py-r-5*DPR-(i%3)*15*DPR,BLEU,13); cx.globalAlpha=1; });

  // écoute : traits de relèvement au crayon, l'aiguille à l'encre bleue
  for(const tr of (G.trails||[])){ const a=clamp(1-(G.t-tr.t)/22,0,1)*0.22; if(a<=0.015) continue; cx.strokeStyle=`rgba(23,96,61,${a.toFixed(3)})`; cx.lineWidth=DPR; for(const b of tr.bs){ cx.beginPath(); cx.moveTo(sx,sy); cx.lineTo(X(s.x+Math.cos(b)*4200),Y(s.y+Math.sin(b)*4200)); cx.stroke(); } }
  let nomme=""; for(const q of G.sound){ const juste=Math.abs(norm(q.b-s.hydro))<0.28, b=juste?q.tb:q.b, l=(q.strong?visR*1.4:visR)*sc, k=q.type==="escort"&&juste?ROUGE:VERT; cx.globalAlpha=juste?1:q.strong?0.75:0.5; crayon(cx,sx,sy,sx+Math.cos(b)*l,sy+Math.sin(b)*l,k,juste?2.4:q.strong?1.8:1.3,q.strong||juste?null:[5,5]); cx.globalAlpha=1;
    if(juste&&!nomme) nomme=(q.type==="escort"?", escorte":q.type==="whale"?", baleine ?":", cargo")+(q.strong?" proche":" loin"); }
  if(s.depth>=4){ const l=Math.min(w,h)*0.36, ex=sx+Math.cos(s.hydro)*l, ey=sy+Math.sin(s.hydro)*l; cx.globalAlpha=0.85; crayon(cx,sx,sy,ex,ey,BLEU,1.8); cx.globalAlpha=1; cx.fillStyle=BLEU; cx.beginPath(); cx.arc(ex,ey,3.4*DPR,0,TAU); cx.fill(); note(cx,(nomme?"":"écoute ")+deg(s.hydro)+nomme,clamp(ex,46*DPR,w-46*DPR),clamp(ey+(Math.sin(s.hydro)>0?17:-9)*DPR,16*DPR,h-10*DPR),BLEU,14); }

  // Asdic, grenades, explosions
  for(const p of G.pings){ const a=p.life/p.max; cercle(cx,X(p.x),Y(p.y),(1-a)*2400*sc+6*DPR,`rgba(166,44,24,${(a*0.6).toFixed(2)})`,1.8); }
  for(const b of G.booms) cercle(cx,X(b.x),Y(b.y),(1-b.life)*40*DPR+6*DPR,`rgba(166,44,24,${clamp(b.life,0,1)})`,2.2);
  for(const e of G.explosions){ const p=1-e.life/e.max, a=clamp(e.life/e.max,0,1), px=X(e.x), py=Y(e.y), r=(5+p*(e.geyser?10:16))*DPR; cx.strokeStyle=`rgba(${e.geyser?"28,74,104":"166,44,24"},${a.toFixed(2)})`; cx.lineWidth=2*DPR; cx.beginPath(); for(let k=0;k<8;k++){ const q=k*TAU/8+0.2; cx.moveTo(px+Math.cos(q)*r*0.45,py+Math.sin(q)*r*0.45); cx.lineTo(px+Math.cos(q)*r,py+Math.sin(q)*r); } cx.stroke(); }
  for(const d of (G.decoys||[])){ const px=X(d.x), py=Y(d.y); cx.globalAlpha=0.35+0.65*clamp(d.t/40,0,1); for(let r=4;r<=10;r+=3) cercle(cx,px,py,r*DPR,BLEU,1.2); note(cx,"leurre",px,py-14*DPR,BLEU,13); cx.globalAlpha=1; }

  // tir : route de la torpille, position future du but
  if(s.tdc.on&&s.tdc.valid&&s.tdc.tgt&&s.tdc.tgt.alive){ const t=s.tdc, aim=s.hdg+t.gyro, tt=t.tau>0?t.tau:t.rng/TORP_SPD, l=Math.min(tt*TORP_SPD,TORP_RANGE), c=t.tgt, m=t.man, ax=m?m.px:c.x, ay=m?m.py:c.y, fx=ax+Math.cos(t.crs)*t.spd*KN*tt, fy=ay+Math.sin(t.crs)*t.spd*KN*tt; crayon(cx,sx,sy,X(s.x+Math.cos(aim)*l),Y(s.y+Math.sin(aim)*l),VERT,1.7,[7,4]); crayon(cx,X(ax),Y(ay),X(fx),Y(fy),ENCRE,1.3,[3,4]); cercle(cx,X(fx),Y(fy),4.5*DPR,VERT,1.8); }
  for(const t of G.torps){ const px=X(t.x), py=Y(t.y); crayon(cx,X(t.x-Math.cos(t.hdg)*160),Y(t.y-Math.sin(t.hdg)*160),px,py,t.ally?"#5b6d74":VERT,1.6); cx.fillStyle=t.ally?"#5b6d74":VERT; cx.beginPath(); cx.arc(px,py,2.8*DPR,0,TAU); cx.fill(); }

  // ce que l'équipage a vu, qui s'efface avec le temps ; trois navires serrés ou plus ne portent qu'une étiquette
  const etiq=etiquettesCarte(G.contacts.filter(c=>c.alive&&c.seen!==undefined&&G.t-c.seen<=30),c=>[X(c.x),Y(c.y)],DPR);
  for(const c of G.contacts){ if(!c.alive||c.seen===undefined) continue; const age=G.t-c.seen; if(age>30) continue; const px=X(c.x), py=Y(c.y), e=c.type==="escort", k=e?ROUGE:c.ident&&c.kind==="neutral"?BLEU:ENCRE;
    cx.globalAlpha=clamp((30-age)/7,0,1)*(0.55+0.45*clamp(1-age/25,0,1)); navireCarte(cx,px,py,c.hdg,e?9*DPR:11*DPR,e?3*DPR:4*DPR,k,true); if(c.burning){ cx.fillStyle=`rgba(214,92,20,${(0.6+0.3*Math.sin(G.t*8)).toFixed(2)})`; cx.beginPath(); cx.arc(px,py,4*DPR,0,TAU); cx.fill(); }
    if(!etiq.groupe.has(c)) note(cx,nomCarte(c),px,py-11*DPR,k,13); cx.globalAlpha=1; }
  for(const g of etiq.notes) note(cx,g.txt,clamp(g.x,76*DPR,w-76*DPR),Math.max(16*DPR,g.y),g.rouge?ROUGE:ENCRE,14);
  if(s.tdc.on&&s.tdc.tgt&&s.tdc.tgt.alive&&!s.tdc.man){ const px=X(s.tdc.tgt.x), py=Y(s.tdc.tgt.y); cercle(cx,px,py,15*DPR,VERT,1.8); }
  if(s.tdc.on&&s.tdc.man){ const px=X(s.tdc.man.px), py=Y(s.tdc.man.py); cercle(cx,px,py,9*DPR,VERT,1.8,[4,3]); note(cx,"but estimé",px,py+24*DPR,VERT,13); }
  if(s.depth<6) for(const p of G.planes){ const px=X(p.x), py=Y(p.y), k=p.state==="attack"?ROUGE:ENCRE; cx.save(); cx.translate(px,py); cx.rotate(p.hdg); cx.strokeStyle=k; cx.lineCap="round"; cx.lineWidth=3*DPR; cx.beginPath(); cx.moveTo(8*DPR,0); cx.lineTo(-8*DPR,0); cx.moveTo(2*DPR,-10*DPR); cx.lineTo(2*DPR,10*DPR); cx.moveTo(-7*DPR,-4*DPR); cx.lineTo(-7*DPR,4*DPR); cx.stroke(); cx.restore(); note(cx,"avion",px,py-14*DPR,k,13); }
  for(const a of (G.allies||[])){ navireCarte(cx,X(a.x),Y(a.y),a.hdg,10*DPR,3*DPR,BLEU,false); note(cx,"U-"+a.num,X(a.x),Y(a.y)-10*DPR,BLEU,13); }

  // terre et objectifs
  for(const c of (G.cities||[])){ cx.fillStyle="#b5651a"; for(const [a,b,r] of [[0,0,2.8],[5,4,2],[-4,6,1.8]]){ cx.beginPath(); cx.arc(X(c.x)+a*DPR,Y(c.y)+b*DPR,r*DPR,0,TAU); cx.fill(); } } if((G.cities||[]).length) note(cx,"côte éclairée",clamp(X(G.cities[0].x),52*DPR,w-52*DPR),Y(G.cities[0].y)-9*DPR,"#7a4210",13);
  for(const z of (G.structs||[])){ if(!z.alive) continue; const px=X(z.x), py=Y(z.y), k=z.kind==="battery"?ROUGE:ENCRE; cx.fillStyle=k; cx.fillRect(px-4*DPR,py-4*DPR,8*DPR,8*DPR); note(cx,z.kind==="fuel"?"dépôt":z.kind==="crane"?"grues":"batterie",px,py-9*DPR,k,13); }
  const objectif=(x,y,r,txt)=>{ const px=X(x), py=Y(y); cercle(cx,px,py,r,ROUGE,1.8,[6,4]); note(cx,txt,clamp(px,64*DPR,w-64*DPR),Math.max(16*DPR,py-r-6*DPR),ROUGE,14); }, M=G.mission, reste=(t,p)=>t<p?", "+Math.ceil(t/SIM)+" s":"";
  if(M&&M.type==="minelay"&&M.state==="active") objectif(M.x,M.y,520*sc,"chenal, "+M.laid+" mines sur "+M.needM);
  if(M&&M.type==="v2"&&M.state!=="done") objectif(M.x,M.y,11*DPR,"point de tir V2"+reste(M.t,120));
  if(M&&M.type==="commando"&&M.state!=="done") objectif(M.x,M.y,11*DPR,"débarquement"+reste(M.t,90));
  if(M&&M.type==="weather"&&M.state!=="done") objectif(M.x,M.y,11*DPR,"relevé météo"+(M.state==="active"?reste(M.t,120):""));
  if(G.milk&&!G.milk.done){ navireCarte(cx,X(G.milk.x),Y(G.milk.y),0,13*DPR,4*DPR,BLEU,false); note(cx,"ravitailleur"+reste(G.milk.t,60),X(G.milk.x),Y(G.milk.y)-13*DPR,BLEU,14); }

  // nous
  crayon(cx,sx,sy,sx+Math.cos(s.hdg)*46*DPR,sy+Math.sin(s.hdg)*46*DPR,"rgba(43,38,32,.6)",1.2,[4,4]); navireCarte(cx,sx,sy,s.hdg,13*DPR,3.6*DPR,"#12324a",true);
  if(G.courseTgt&&MAPV.compas){ const q=(performance.now()-MAPV.compas)/1000, a=q<2.2?Math.min(1,q/0.15):1-(q-2.2)/0.7; if(a>0) pointesSeches(cx,sx,sy,X(G.courseTgt.x),Y(G.courseTgt.y),a); else MAPV.compas=0; }
  cx.restore();

  // échelle et courant
  { const pas=[200,500,1000,2000,5000].find(v=>v*sc>52*DPR)||5000, l=pas*sc, x0=w/2-l/2, y0=h-9*DPR; cx.fillStyle="rgba(228,214,178,.82)"; rounded(cx,x0-9*DPR,y0-19*DPR,l+18*DPR,25*DPR,4*DPR); cx.fill(); cx.strokeStyle=ENCRE; cx.lineWidth=1.5*DPR; cx.strokeRect(x0,y0-3*DPR,l,4*DPR); cx.fillStyle=ENCRE; cx.fillRect(x0,y0-3*DPR,l/2,4*DPR); mot(cx,pas<1000?pas+" m":pas/1000+" km",w/2,y0-6*DPR,ENCRE,13); }
  if(G.current&&G.current.v>0.05){ const px=26*DPR, py=26*DPR, a=G.current.a, c=Math.cos(a)*13*DPR, d=Math.sin(a)*13*DPR; cx.fillStyle="rgba(228,214,178,.82)"; cx.beginPath(); cx.arc(px,py,18*DPR,0,TAU); cx.fill(); crayon(cx,px-c,py-d,px+c,py+d,BLEU,2.2); for(const q of [2.6,-2.6]) crayon(cx,px+c,py+d,px+c+Math.cos(a+q)*8*DPR,py+d+Math.sin(a+q)*8*DPR,BLEU,2.2); mot(cx,"courant "+fr1(G.current.v)+" m/s",48*DPR,31*DPR,BLEU,13,"left"); }
  mapInfoUpdate();
}
const nomCarte=c=>c.sinking?"en perdition":c.type==="escort"?"escorte":!c.ident?"navire ?":shipLabel(c);
// regroupe les navires dont les étiquettes se toucheraient
function etiquettesCarte(L,pos,d){
  const P=L.map(c=>({c,p:pos(c),g:null})), G_=[]; for(const a of P){ if(a.g) continue; a.g=[a]; G_.push(a.g); for(const q of a.g) for(const b of P) if(!b.g&&Math.abs(b.p[0]-q.p[0])<66*d&&Math.abs(b.p[1]-q.p[1])<17*d+(Math.abs(b.p[0]-q.p[0])<40*d?17*d:0)){ b.g=a.g; a.g.push(b); } }
  const groupe=new Set(), notes=[]; for(const g of G_){ if(g.length<2) continue; const n=g.length, e=g.filter(q=>q.c.type==="escort").length, perdu=g.filter(q=>q.c.sinking).length; g.forEach(q=>groupe.add(q.c));
    const txt=(n>=3&&e<n?"convoi, ":"")+(e===n?n+" escortes":n+" navires"+(e?" dont "+e+(e>1?" escortes":" escorte"):""))+(perdu?", "+perdu+" en perdition":""); notes.push({txt,n,rouge:e===n,x:g.reduce((t,q)=>t+q.p[0],0)/n,y:Math.min(...g.map(q=>q.p[1]))-13*d}); }
  return {groupe,notes};
}
let mapInfoPrev="", mapZoomPrev="";
function mapInfoUpdate(){
  const M=G.mission, compte=t=>`${t}, coulés ${G.merchSunk} sur ${G.need}`, obj = G.scenario.survive ? (M&&M.state==="done" ? "Échappés : rentrez à la base"
      : "Survivre encore "+(M?Math.floor(M.t/240)+" min "+String(Math.floor((M.t/4)%60)).padStart(2,"0")+" s":""))
    : G.scenario.drumbeat ? compte("Paukenschlag") : G.scenario.minelay ? "Miner le chenal du port" : G.scenario.port ? "Raid sur le port ennemi" : G.scenario.river ? compte("Estuaire")
    : G.scenario.anchorage ? (G.phase==="transit"?"Objectif détruit : sortez de la baie":"Couler le cuirassé au mouillage")
    : G.scenario.milk ? (G.milk&&G.milk.done?"Ravitaillés, en chasse":"Rallier le ravitailleur") : G.scenario.commando ? "Débarquer le commando"
    : G.phase==="transit" ? "En patrouille, on cherche un convoi" : G.scenario.duel ? "Couler le destroyer" : compte("Convoi "+(G.convoyNum||1));
  const ord=(M&&M.state!=="done"&&G.missionAnnT<=0)?missionOrderText(M):null, tod=todInfo(G.env.clock), hh=Math.floor(((G.env.clock%24)+24)%24), al=etatBord();
  const l2=al[0]?al[0]:ord&&!/^SURVIVRE/i.test(ord)?ord:grid(G.sub.x,G.sub.y)+", "+G.env.weather.name.toLowerCase()+", "+tod.label.toLowerCase().replace(/ \(.*/,"")+", "+hh+" h";
  const cle=obj+"|"+l2+"|"+al[1]; if(cle!==mapInfoPrev){ mapInfoPrev=cle; poser("#mapObj",obj); poser("#mapSit",l2); $("#mapInfo").className=al[1]; }
  const zt=MAPV.libre||Math.abs(MAPV.z-1)>0.02?"Centrer":""; if(zt!==mapZoomPrev){ mapZoomPrev=zt; poser("#mapZoom",zt); $("#mapZoom").classList.toggle("cache",!zt); }
  $("#hydroCtl").classList.toggle("cache",G.sub.depth<4);
}
function menuCarte(oui){ $("#mapCtl").classList.toggle("ouvert",oui); $("#mapMenu").setAttribute("aria-expanded",String(!!oui)); }
$("#mapMenu").onclick=()=>{ uiClick(.3); menuCarte(!$("#mapCtl").classList.contains("ouvert")); };
$("#mapCtl").addEventListener("click",()=>menuCarte(false)); $("#cvMap").addEventListener("pointerdown",()=>menuCarte(false));
$("#mapZoom").onclick=()=>{ MAPV.z=1; MAPV.libre=false; };
