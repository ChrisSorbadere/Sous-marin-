"use strict";
/* ---------- rendering: cockpit ---------- */
const cvC=$("#cvCock"), cxC=cvC.getContext("2d");
const cvM=$("#cvMap"), cxM=cvM.getContext("2d");
const cvP=$("#cvPeri"), cxP=cvP.getContext("2d");
let DPR=Math.min(devicePixelRatio||1,2);
const cvT=$("#cvTitle"), cxT=cvT.getContext("2d");
function resize(){
  for(const cv of [cvC,cvM,cvP,cvT]){
    const r=cv.getBoundingClientRect();
    cv.width=Math.max(1,r.width*DPR); cv.height=Math.max(1,r.height*DPR);
  }
}
addEventListener("resize",()=>{ resize(); if(typeof ajustePlaques==="function") ajustePlaques(); });

/* ---------- the Zentrale: brass instruments, depth profile, warning lamps ---------- */
// décor photographique ; tant qu'une image manque, le décor dessiné prend sa place
const IMG={}; let BLOC=null;                                // BLOC : bloc oculaire mis à l'échelle (periscope.js) ; déclaré ici car une image en cache arrive avant ce script
if(typeof Image==="function") for(const n of ["poste-portrait","poste-paysage","cadran","periscope"]){ const i=new Image(); i.onload=()=>{ IMG[n]=i; CLOISON=null; BLOC=null; FIXES.clear(); }; i.src="./img/"+n+".webp"; }
const FIXES=new Map();                                      // cadrans : la partie immobile n'est dessinée qu'une fois
function fixe(cx,cle,x,y,r,fn){
  const R=Math.ceil(r*1.34), k=cle+"|"+Math.round(r); let c=FIXES.get(k);
  if(!c){ c=toile(R*2,R*2); fn(c.getContext("2d"),R,R); FIXES.set(k,c); if(FIXES.size>30) FIXES.delete(FIXES.keys().next().value); }
  cx.drawImage(c,x-R,y-R);
}
function cloison(w,h){                                       // tôle peinte, rivets, conduites
  const c=toile(w,h), x=c.getContext("2d"), im=IMG[w>h*1.15?"poste-paysage":"poste-portrait"];
  if(im){ const e=Math.max(w/im.width,h/im.height), l=im.width*e, H=im.height*e; x.imageSmoothingQuality="high"; x.drawImage(im,(w-l)/2,Math.min(0,(h-H)*0.12),l,H);
    x.fillStyle="rgba(8,11,10,.30)"; x.fillRect(0,0,w,h); const b=x.createLinearGradient(0,h*0.45,0,h); b.addColorStop(0,"rgba(8,11,10,0)"); b.addColorStop(1,"rgba(8,11,10,.55)"); x.fillStyle=b; x.fillRect(0,0,w,h); return c; }
  const g=x.createLinearGradient(0,0,w*0.3,h); g.addColorStop(0,"#333c36"); g.addColorStop(1,"#1a201c"); x.fillStyle=g; x.fillRect(0,0,w,h);
  for(let i=0;i<260;i++){ x.fillStyle=`rgba(${alea(i)>.5?"255,255,255":"0,0,0"},${(0.012+alea(i+3)*0.022).toFixed(3)})`; x.fillRect(alea(i+5)*w,alea(i+7)*h,(10+alea(i+9)*90)*DPR,(1+alea(i+11)*3)*DPR); }
  for(let i=0;i<9;i++){ const px=alea(i+40)*w, py=alea(i+60)*h; x.strokeStyle="rgba(126,82,48,.20)"; x.lineWidth=(1+alea(i))*DPR; x.beginPath(); x.moveTo(px,py); x.lineTo(px+2*DPR,py+(14+alea(i+2)*34)*DPR); x.stroke(); }
  const riv=(a,b)=>{ const q=x.createRadialGradient(a-DPR,b-DPR,0,a,b,3.4*DPR); q.addColorStop(0,"#7a857b"); q.addColorStop(1,"#141815"); x.fillStyle=q; x.beginPath(); x.arc(a,b,3*DPR,0,TAU); x.fill(); };
  for(let a=12*DPR;a<w;a+=30*DPR){ riv(a,7*DPR); riv(a,h-7*DPR); } for(let b=30*DPR;b<h-20*DPR;b+=34*DPR){ riv(7*DPR,b); riv(w-7*DPR,b); }
  return c;
}
let CLOISON=null;
function drawCockpit(){
  const w=cvC.width,h=cvC.height,cx=cxC,s=G.sub;
  if(!CLOISON||CLOISON.width!==w||CLOISON.height!==h) CLOISON=cloison(w,h);
  cx.drawImage(CLOISON,0,0);
  if(G._needleDepth==null) G._needleDepth=s.depth;
  G._needleDepth += (s.depth-G._needleDepth)*0.10;
  const osc=Math.sin(G.t*8)*Math.abs(s.depth-G._needleDepth)*0.5+needleJitter(s)*180, larg=w>h*1.7, m=14*DPR;
  const petits=[["Batterie",s.batt,20],["Air",s.air==null?100:s.air,25],["Coque",s.hull,40],["Gazole",s.fuel==null?100:s.fuel,20]];
  let R1,R2,bx,by,bw,bh;
  if(larg){ R1=Math.min(h*0.250,w*0.128); R2=Math.min(h*0.098,w*0.050);
    cadranProf(cx,m+R1*1.2,m+R1*1.18,R1,s,osc); drawCompass(cx,m+R1*3.72,m+R1*1.18,R1,s);
    petits.forEach((q,i)=>petit(cx,m+R2*1.2+i*(R1*4.6-R2*1.4)/3.4,h-m*0.6-R2*1.22-20*DPR,R2,q));
    bx=m+R1*5.15; by=m; bw=w-bx-m; bh=h-m*2-30*DPR; }
  else { R1=Math.min(w*0.200,h*0.190); R2=Math.min(w*0.094,h*0.086);
    cadranProf(cx,w*0.258,m+R1*1.2,R1,s,osc); drawCompass(cx,w*0.742,m+R1*1.2,R1,s);
    petits.forEach((q,i)=>petit(cx,m+(w-2*m)*(i+0.5)/4,h-m*0.6-R2*1.22-20*DPR,R2,q));
    bx=m; by=m+R1*2.44+8*DPR; bw=w-2*m; bh=h-by-m*0.6-R2*2.46-20*DPR-42*DPR; }
  if(bh>40*DPR) drawProfile(cx,bx,by,bw,bh,s);
  // voyants
  cx.fillStyle="rgba(8,11,10,.62)"; rounded(cx,bx,by+bh+6*DPR,bw,33*DPR,5*DPR); cx.fill();
  const ly=by+bh+17*DPR, V=[["Feu",s.fire>0,"#ff5a3a"],["Voie d'eau",s.leak>0,"#ff5a3a"],["Asdic",G.contacts.some(c=>c.alive&&c.type==="escort"&&c.state==="hunt"),"#ff9a3a"],["Pression",s.depth>crushDepth()-15,"#ff5a3a"],["Machine",G.engineFail>0,"#ff9a3a"]];
  V.forEach(([lb,on,col],i)=>drawBulb(cx,bx+bw*(i+0.5)/V.length,ly,4.2*DPR,on,col,lb));
  // fire aboard: smoke creeps across the compartment
  if(s.fire>0){ G._haze=Math.min((G._haze||0)+0.004,clamp(s.fire*0.22,0,0.4)); } else G._haze=Math.max((G._haze||0)-0.003,0);
  if(G._haze>0.01){
    const gh=cx.createLinearGradient(0,0,0,h);
    gh.addColorStop(0,"rgba(40,36,30,"+(G._haze*0.9).toFixed(2)+")"); gh.addColorStop(0.5,"rgba(30,28,24,"+(G._haze*0.5).toFixed(2)+")");
    gh.addColorStop(1,"rgba(20,18,16,"+(G._haze*0.8).toFixed(2)+")"); cx.fillStyle=gh; cx.fillRect(0,0,w,h);
    for(let i=0;i<5;i++){ const sx=(i*191+((G.t*14)|0))%w, sy2=h*0.3+Math.sin(G.t*0.7+i)*h*0.2;
      cx.fillStyle="rgba(50,46,40,"+(G._haze*0.4).toFixed(2)+")"; cx.beginPath(); cx.arc(sx,sy2,40*DPR,0,TAU); cx.fill(); }
  }
  // dim emergency lighting when the hull is badly hurt
  if(s.hull<35){ cx.fillStyle=`rgba(80,0,0,${(0.10+0.06*Math.sin(G.t*3))*(1-s.hull/35)})`; cx.fillRect(0,0,w,h); }
  // silence total : on baisse la lumière ; air vicié : buée sur les verres
  G._ombre=(G._ombre||0)+((G.totalSilence?0.42:0)-(G._ombre||0))*0.03; if(G._ombre>0.02){ cx.fillStyle=`rgba(2,6,8,${G._ombre.toFixed(2)})`; cx.fillRect(0,0,w,h); }
  if(s.air<45){ const b=clamp((45-s.air)/45,0,1)*0.30; const q=cx.createRadialGradient(w/2,h*0.4,h*0.15,w/2,h*0.4,h*0.75); q.addColorStop(0,`rgba(190,205,200,${(b*0.15).toFixed(3)})`); q.addColorStop(1,`rgba(190,205,200,${b.toFixed(3)})`); cx.fillStyle=q; cx.fillRect(0,0,w,h); }
  drawCond(cx,w,h,s);
}
function cadranProf(cx,x,y,r,s,osc){
  drawDial(cx,x,y,r,{cle:"prof"+crushDepth(),min:0,max:300,val:G._needleDepth+osc,major:50,minor:10,face:"#efe6cd",ink:"#1d1b14",label:"Tiefe",digits:Math.round(s.depth)+" m",red:[crushDepth(),300],bug:s.tDepth,mark:G.layer}); }
function petit(cx,x,y,r,q){
  drawDial(cx,x,y,r,{cle:q[0],min:0,max:100,val:q[1],major:25,minor:12.5,face:"#15191b",ink:"#ece4cc",red:[0,q[2]],small:true,digits:String(Math.round(q[1]))});
  cx.fillStyle="rgba(8,11,10,.62)"; rounded(cx,x-34*DPR,y+r*1.22+3*DPR,68*DPR,17*DPR,4*DPR); cx.fill();
  ptext(cx,q[0],x,y+r*1.22+16*DPR,q[1]<q[2]?"#ff8a6a":"#e6e0cc",14,"center"); }
function bezel(cx,x,y,r){
  let g=cx.createRadialGradient(x-r*0.3,y-r*0.3,r*0.2,x,y,r*1.12);
  g.addColorStop(0,"#f3d98e"); g.addColorStop(0.55,"#b08a3a"); g.addColorStop(1,"#4a3814");
  cx.fillStyle="rgba(0,0,0,.55)"; cx.beginPath(); cx.arc(x+2*DPR,y+3*DPR,r*1.1,0,TAU); cx.fill();
  cx.fillStyle=g; cx.beginPath(); cx.arc(x,y,r*1.1,0,TAU); cx.fill();
  if(IMG.cadran){ const q=cx.createRadialGradient(x+2*DPR,y+5*DPR,r*1.05,x+2*DPR,y+5*DPR,r*1.32); q.addColorStop(0,"rgba(0,0,0,.75)"); q.addColorStop(1,"rgba(0,0,0,0)"); cx.fillStyle=q; cx.fillRect(x-r*1.4,y-r*1.4,r*2.8,r*2.8);
    cx.imageSmoothingQuality="high"; cx.drawImage(IMG.cadran,x-r*1.24,y-r*1.24,r*2.48,r*2.48); return true; }
  cx.strokeStyle="rgba(0,0,0,.6)"; cx.lineWidth=1*DPR; cx.stroke();
  for(let k=0;k<6;k++){ const a=k/6*TAU+0.3; cx.fillStyle="#3a2c10"; cx.beginPath(); cx.arc(x+Math.cos(a)*r*1.05,y+Math.sin(a)*r*1.05,Math.max(1.2*DPR,r*0.025),0,TAU); cx.fill(); }
}
function glass(cx,x,y,r){
  const g=cx.createLinearGradient(x-r,y-r,x+r*0.2,y+r*0.2);
  g.addColorStop(0,"rgba(255,255,255,.16)"); g.addColorStop(0.45,"rgba(255,255,255,.04)"); g.addColorStop(1,"rgba(255,255,255,0)");
  cx.fillStyle=g; cx.beginPath(); cx.arc(x,y,r,0,TAU); cx.fill();
}
function drawDial(cx,x,y,r,o){
  const a0=Math.PI*0.75, sweep=Math.PI*1.5, A=v=>a0+sweep*clamp((v-o.min)/(o.max-o.min),0,1);
  fixe(cx,o.cle,x,y,r,(c,X,Y)=>{ const photo=bezel(c,X,Y,r); if(!photo||o.small){ const g=c.createRadialGradient(X,Y,r*0.2,X,Y,r); g.addColorStop(0,o.face); g.addColorStop(1,o.small?"#0b0e0f":"#d3c8a8"); c.fillStyle=g; c.globalAlpha=photo?0.93:1; c.beginPath(); c.arc(X,Y,r,0,TAU); c.fill(); c.globalAlpha=1; }
    if(o.red){ c.strokeStyle="rgba(196,50,32,.9)"; c.lineWidth=r*0.10; c.beginPath(); c.arc(X,Y,r*0.83,A(o.red[0]),A(o.red[1])); c.stroke(); }
    c.strokeStyle=o.ink; c.fillStyle=o.ink; for(let v=o.min;v<=o.max+1e-6;v+=o.minor){ const a=A(v), maj=Math.abs(v/o.major-Math.round(v/o.major))<1e-6, r0=r*(maj?0.72:0.8); c.lineWidth=(maj?2:1)*DPR; c.beginPath(); c.moveTo(X+Math.cos(a)*r0,Y+Math.sin(a)*r0); c.lineTo(X+Math.cos(a)*r*0.9,Y+Math.sin(a)*r*0.9); c.stroke();
      if(maj&&!o.small){ c.font=`600 ${Math.max(11*DPR,r*0.17)}px ${POL}`; c.textAlign="center"; c.textBaseline="middle"; c.fillText(String(Math.round(v)),X+Math.cos(a)*r*0.54,Y+Math.sin(a)*r*0.54); } }
    c.textBaseline="alphabetic"; if(o.label){ c.font=`600 ${Math.max(11*DPR,r*0.15)}px ${POL}`; c.textAlign="center"; c.fillText(o.label,X,Y+r*0.36); }
    c.strokeStyle="rgba(0,0,0,.35)"; c.lineWidth=r*0.05; c.beginPath(); c.arc(X,Y,r*0.98,0,TAU); c.stroke(); });
  if(o.mark!=null){ const a=A(o.mark); cx.strokeStyle="#1f7fc0"; cx.lineWidth=3*DPR; cx.beginPath(); cx.moveTo(x+Math.cos(a)*r*0.68,y+Math.sin(a)*r*0.68); cx.lineTo(x+Math.cos(a)*r*0.93,y+Math.sin(a)*r*0.93); cx.stroke(); }
  if(o.bug!=null){ const a=A(o.bug); cx.fillStyle="#1d9e4c"; cx.beginPath(); cx.moveTo(x+Math.cos(a)*r*0.90,y+Math.sin(a)*r*0.90); cx.lineTo(x+Math.cos(a-0.09)*r*1.05,y+Math.sin(a-0.09)*r*1.05); cx.lineTo(x+Math.cos(a+0.09)*r*1.05,y+Math.sin(a+0.09)*r*1.05); cx.fill(); }
  const a=A(o.val);
  cx.save(); cx.translate(x+1.5*DPR,y+2.5*DPR); cx.rotate(a); cx.fillStyle="rgba(0,0,0,.3)"; cx.beginPath(); cx.moveTo(-r*0.18,r*0.03); cx.lineTo(r*0.8,0); cx.lineTo(-r*0.18,-r*0.03); cx.fill(); cx.restore();
  cx.save(); cx.translate(x,y); cx.rotate(a); cx.fillStyle=o.small?"#f0c25a":"#b22418"; cx.beginPath(); cx.moveTo(-r*0.2,r*0.035); cx.lineTo(r*0.82,0.6*DPR); cx.lineTo(r*0.82,-0.6*DPR); cx.lineTo(-r*0.2,-r*0.035); cx.fill(); cx.restore();
  cx.fillStyle="#6d5420"; cx.beginPath(); cx.arc(x,y,r*0.09,0,TAU); cx.fill(); cx.fillStyle="#e2c37a"; cx.beginPath(); cx.arc(x-r*0.02,y-r*0.02,r*0.045,0,TAU); cx.fill();
  if(o.digits!=null){ cx.fillStyle=o.ink; cx.font=`700 ${Math.max(14*DPR,r*(o.small?0.42:0.25))}px ${POL}`; cx.textAlign="center"; cx.fillText(o.digits,x,y+r*(o.small?0.80:0.68)); }
  glass(cx,x,y,r);
}
function drawCompass(cx,x,y,r,s){
  fixe(cx,"compasfond",x,y,r,(c,X,Y)=>{ bezel(c,X,Y,r); const g=c.createRadialGradient(X,Y,r*0.2,X,Y,r); g.addColorStop(0,"#1c2224"); g.addColorStop(1,"#0c0f10"); c.fillStyle=g; c.globalAlpha=IMG.cadran?0.94:1; c.beginPath(); c.arc(X,Y,r,0,TAU); c.fill(); });
  const hd=s.hdg+Math.PI/2;
  cx.save(); cx.translate(x,y); cx.rotate(-hd+needleJitter(s)*2);
  fixe(cx,"rose",0,0,r,(c,X,Y)=>{ for(let d=0;d<360;d+=5){ const a=d*D2R-Math.PI/2, maj=d%30===0, mid=d%10===0; c.strokeStyle=maj?"#f0e6c0":"rgba(240,230,192,.55)"; c.lineWidth=(maj?2:1)*DPR; const q=r*(maj?0.74:mid?0.8:0.85); c.beginPath(); c.moveTo(X+Math.cos(a)*q,Y+Math.sin(a)*q); c.lineTo(X+Math.cos(a)*r*0.92,Y+Math.sin(a)*r*0.92); c.stroke();
      if(maj){ const lab={0:"N",90:"E",180:"S",270:"O"}[d]||String(d); c.save(); c.translate(X+Math.cos(a)*r*0.58,Y+Math.sin(a)*r*0.58); c.rotate(a+Math.PI/2); c.fillStyle=d===0?"#ff7a58":"#f0e6c0"; c.font=`${lab.length===1?700:600} ${Math.max(9*DPR,r*(lab.length===1?0.21:0.125))}px ${POL}`; c.textAlign="center"; c.textBaseline="middle"; c.fillText(lab,0,0); c.restore(); } } });
  // course-to-steer bug (tap-set waypoint)
  if(G.courseTgt){ const b=angTo(s.x,s.y,G.courseTgt.x,G.courseTgt.y)+Math.PI/2; const a=b-Math.PI/2;
    cx.fillStyle="#e8b94a"; cx.beginPath(); cx.moveTo(Math.cos(a)*r*0.95,Math.sin(a)*r*0.95);
    cx.lineTo(Math.cos(a-0.08)*r*0.78,Math.sin(a-0.08)*r*0.78); cx.lineTo(Math.cos(a+0.08)*r*0.78,Math.sin(a+0.08)*r*0.78); cx.fill(); }
  cx.restore(); cx.textBaseline="alphabetic";
  cx.fillStyle="#7dffa5"; cx.beginPath(); cx.moveTo(x,y-r*0.72); cx.lineTo(x-r*0.07,y-r*0.92); cx.lineTo(x+r*0.07,y-r*0.92); cx.fill();
  cx.fillStyle="#f0c25a"; cx.beginPath(); cx.moveTo(x,y-r*0.30); cx.quadraticCurveTo(x+r*0.09,y-r*0.05,x+r*0.05,y+r*0.16); cx.lineTo(x-r*0.05,y+r*0.16); cx.quadraticCurveTo(x-r*0.09,y-r*0.05,x,y-r*0.30); cx.fill();
  const hdg=String(Math.round((s.hdg*R2D+90+360)%360)).padStart(3,"0")+"°"; cx.fillStyle="rgba(6,8,8,.85)"; rounded(cx,x-r*0.30,y+r*0.20,r*0.60,r*0.27,4*DPR); cx.fill(); cx.fillStyle="#f0e6c0"; cx.font=`700 ${Math.max(14*DPR,r*0.23)}px ${POL}`; cx.textAlign="center"; cx.fillText(hdg,x,y+r*0.41);
  const rb=r*0.34; cx.strokeStyle="rgba(240,230,192,.35)"; cx.lineWidth=3*DPR; cx.lineCap="round"; cx.beginPath(); cx.moveTo(x-rb,y+r*0.56); cx.lineTo(x+rb,y+r*0.56); cx.stroke(); cx.lineCap="butt"; cx.fillStyle="#f0c25a"; cx.beginPath(); cx.arc(x+s.rudder*rb,y+r*0.56,4*DPR,0,TAU); cx.fill();
  glass(cx,x,y,r);
}
function drawBulb(cx,x,y,r,on,col,lab){
  cx.fillStyle="#0b0d0c"; cx.beginPath(); cx.arc(x,y,r*1.5,0,TAU); cx.fill();
  const blink = on && (col!=="#5ff08a") ? (Math.sin(G.t*6)>-0.2) : on;
  if(blink){ cx.shadowColor=col; cx.shadowBlur=14*DPR; }
  cx.fillStyle= blink?col:"#2a1c18"; cx.beginPath(); cx.arc(x,y,r,0,TAU); cx.fill(); cx.shadowBlur=0;
  cx.fillStyle=blink?"#ffe":"rgba(255,255,255,.08)"; cx.beginPath(); cx.arc(x-r*0.3,y-r*0.3,r*0.3,0,TAU); cx.fill();
  cx.fillStyle="rgba(232,226,204,.75)"; cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="center"; cx.fillText(lab,x,y+r+12*DPR);
}
function drawProfile(cx,x0,y0,w,h,s){
  // brass-framed window: a slice of ocean along our heading, 3 km ahead and astern
  cx.fillStyle="#4a3814"; rounded(cx,x0-3*DPR,y0-3*DPR,w+6*DPR,h+6*DPR,6*DPR); cx.fill();
  cx.save(); rounded(cx,x0,y0,w,h,4*DPR); cx.clip();
  const skyH=h*0.1, MAXD=300, dy=d=>y0+skyH+(h-skyH)*clamp(d/MAXD,0,1.05);
  const light=todInfo(G.env.clock).light;
  let g=cx.createLinearGradient(0,y0,0,y0+skyH); g.addColorStop(0,mix("#05080c","#46606e",light)); g.addColorStop(1,mix("#0a1218","#7d97a0",light));
  cx.fillStyle=g; cx.fillRect(x0,y0,w,skyH);
  g=cx.createLinearGradient(0,y0+skyH,0,y0+h); g.addColorStop(0,mix("#0b2230","#1c5068",light)); g.addColorStop(1,"#02070b");
  cx.fillStyle=g; cx.fillRect(x0,y0+skyH,w,h-skyH);
  const RANGE=3000, cxm=x0+w*0.5, X=a=>cxm+a/RANGE*w*0.5;
  const ux=Math.cos(s.hdg), uy=Math.sin(s.hdg);
  // light shafts near the surface by day
  if(light>0.5){ cx.fillStyle="rgba(180,220,230,.04)"; for(let k=0;k<5;k++){ const sx=x0+((k*0.23+G.t*0.004)%1)*w;
    cx.beginPath(); cx.moveTo(sx,y0+skyH); cx.lineTo(sx+w*0.06,y0+skyH); cx.lineTo(sx+w*0.02,y0+h*0.6); cx.lineTo(sx-w*0.03,y0+h*0.6); cx.fill(); } }
  // thermal layer, crush depth
  cx.strokeStyle="rgba(90,180,240,.55)"; cx.lineWidth=1.2*DPR; cx.setLineDash([6*DPR,5*DPR]);
  cx.beginPath(); cx.moveTo(x0,dy(G.layer)); cx.lineTo(x0+w,dy(G.layer)); cx.stroke();
  cx.fillStyle="rgba(90,180,240,.08)"; cx.fillRect(x0,dy(G.layer),w,dy(G.layer+14)-dy(G.layer));
  cx.strokeStyle="rgba(224,83,58,.55)"; cx.setLineDash([2*DPR,4*DPR]);
  cx.beginPath(); cx.moveTo(x0,dy(crushDepth())); cx.lineTo(x0+w,dy(crushDepth())); cx.stroke(); cx.setLineDash([]);
  // seabed along the track
  cx.fillStyle="#1b1a12"; cx.strokeStyle="#4b4630"; cx.lineWidth=1.5*DPR; cx.beginPath(); cx.moveTo(x0,y0+h);
  for(let k=0;k<=48;k++){ const a=-RANGE+2*RANGE*k/48, sb=seabedAt(s.x+ux*a,s.y+uy*a); cx.lineTo(X(a),dy(sb)); }
  cx.lineTo(x0+w,y0+h); cx.closePath(); cx.fill(); cx.stroke();
  // surface
  cx.strokeStyle="rgba(200,225,230,.6)"; cx.lineWidth=1.2*DPR; cx.beginPath();
  for(let xx=0;xx<=w;xx+=6*DPR){ const yy=y0+skyH+Math.sin(xx/(14*DPR)+G.t*1.3)*G.env.weather.sea*3*DPR; xx?cx.lineTo(x0+xx,yy):cx.moveTo(x0+xx,yy); } cx.stroke();
  // ships overhead (heard or seen): along-track position, silhouettes on the surface
  const listen = s.depth>=4;
  for(const c of G.contacts){ if(!c.alive) continue;
    const rx=c.x-s.x, ry=c.y-s.y, along=rx*ux+ry*uy, cross=Math.abs(rx*uy-ry*ux);
    const known = listen ? dist(s.x,s.y,c.x,c.y)<HYDRO_BASE : (c.seen!==undefined && G.t-c.seen<20);
    if(!known || Math.abs(along)>RANGE || cross>1600) continue;
    const px=X(along), py=y0+skyH, esc=c.type==="escort", sz=(esc?9:12)*DPR;
    cx.globalAlpha=clamp(1-cross/1600,0.35,1);
    cx.fillStyle=esc?"#1a0d0b":"#101010";
    { const nv=navire(planDe(c),Math.cos(c.hdg-s.hdg)>=0?Math.PI/2:-Math.PI/2,ambiance(),null,140), f=sz*3/nv.res; cx.drawImage(nv.cv,px-nv.X0*f,py+2*DPR-nv.Y0*f,nv.cv.width*f,nv.cv.height*f); }
    if(esc && c.state==="hunt"){ cx.strokeStyle="rgba(255,90,58,.8)"; cx.lineWidth=1*DPR; cx.beginPath(); cx.arc(px,py,sz*1.3,0,TAU); cx.stroke(); }
    if(c.sinking){ cx.fillStyle="rgba(255,150,60,.8)"; cx.beginPath(); cx.arc(px,py-4*DPR,3*DPR,0,TAU); cx.fill(); }
    cx.globalAlpha=1;
  }
  // depth charges sinking toward their fuse depth
  const now=G.t;
  for(const d of (G.dcs||[])){ const rx=d.x-s.x, ry=d.y-s.y, along=rx*ux+ry*uy; if(Math.abs(along)>RANGE) continue;
    const px=X(along);
    if(now<d.t0) continue;
    if(now<d.tb){ const f=(now-d.t0)/(d.tb-d.t0), yy=dy(d.fuse*f);
      cx.fillStyle="#c9c2a0"; cx.fillRect(px-2.5*DPR,yy-3.5*DPR,5*DPR,7*DPR);
      cx.fillStyle="rgba(200,230,240,.35)"; for(let k=1;k<4;k++){ cx.beginPath(); cx.arc(px+Math.sin(now*2.7+k)*2*DPR,yy-k*5*DPR,1.2*DPR,0,TAU); cx.fill(); } }
    else { const f=(now-d.tb)/3.6, rr=(6+f*26)*DPR;
      let gg=cx.createRadialGradient(px,dy(d.fuse),0,px,dy(d.fuse),rr); gg.addColorStop(0,`rgba(255,240,200,${0.9*(1-f)})`); gg.addColorStop(1,"rgba(120,160,180,0)");
      cx.fillStyle=gg; cx.beginPath(); cx.arc(px,dy(d.fuse),rr,0,TAU); cx.fill(); }
  }
  // torpedoes running (our own)
  for(const t of G.torps){ if(t.ally) continue; const rx=t.x-s.x, ry=t.y-s.y, along=rx*ux+ry*uy; if(Math.abs(along)>RANGE) continue;
    cx.fillStyle="#e8b94a"; cx.fillRect(X(along)-3*DPR,dy(6),6*DPR,2*DPR); }
  // our boat
  const sx=cxm, sd=dy(s.depth);
  cx.save(); cx.translate(sx,sd); cx.rotate(clamp(s.pitch,-1,1)*0.18);
  const L=Math.max(26*DPR,w*0.085);
  cx.fillStyle="#5ff08a"; cx.beginPath();
  cx.moveTo(-L*0.5,0); cx.quadraticCurveTo(-L*0.45,-L*0.09,-L*0.2,-L*0.09); cx.lineTo(L*0.35,-L*0.09); cx.quadraticCurveTo(L*0.52,-L*0.07,L*0.52,0);
  cx.quadraticCurveTo(L*0.45,L*0.07,L*0.3,L*0.07); cx.lineTo(-L*0.35,L*0.07); cx.closePath(); cx.fill();
  cx.fillRect(-L*0.06,-L*0.2,L*0.16,L*0.12);
  if(s.peri>0.3) cx.fillRect(L*0.02,-L*0.2-L*0.3*s.peri,L*0.025,L*0.3*s.peri);
  cx.restore();
  if(s.tDepth<s.depth-1 || s.blowT>0){ cx.fillStyle="rgba(200,235,245,.45)";
    for(let k=0;k<6;k++){ const by=sd-((G.t*40+k*17)%40)*DPR; cx.beginPath(); cx.arc(sx+Math.sin(G.t*3+k)*6*DPR,by,1.6*DPR,0,TAU); cx.fill(); } }
  // target depth bug
  cx.strokeStyle="rgba(95,240,138,.6)"; cx.setLineDash([3*DPR,3*DPR]); cx.beginPath(); cx.moveTo(sx-L*0.9,dy(s.tDepth)); cx.lineTo(sx+L*0.9,dy(s.tDepth)); cx.stroke(); cx.setLineDash([]);
  cx.restore();
  // échelle et légendes
  cx.fillStyle="rgba(232,226,204,.85)"; cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="left";
  for(const d of h<150*DPR?[]:[100,200,300]) cx.fillText(d+" m",x0+5*DPR,Math.min(dy(d)+4*DPR,y0+h-4*DPR));
  cx.textAlign="right"; cx.fillStyle="#8fd0ff"; cx.fillText("couche thermique "+Math.round(G.layer)+" m",x0+w-6*DPR,dy(G.layer)-4*DPR);
  cx.fillStyle="#f0c25a"; cx.font=`600 ${14*DPR}px ${POL}`; cx.textAlign="left"; cx.fillText(s.vel.toFixed(1).replace(".",",")+" nœuds, "+(Math.abs(s.tDepth-s.depth)<=1.5?(s.depth<4&&s.fuel>0?"diesels":"moteurs électriques"):"")+(Math.abs(s.tDepth-s.depth)>1.5?(s.tDepth>s.depth?"on descend à ":"on monte à ")+Math.round(s.tDepth)+" m ("+Math.max(1,Math.round(dureePlongee(s)))+" s)":""),x0+7*DPR,y0+h*0.10+17*DPR);
}
function needleJitter(s){
  const eng=(s.vel/17.6)*0.012, shk=(G.shakeT>0?G.shakeT*0.05:0);
  return (Math.random()-.5)*(eng+shk);
}
/* ---------- condensation drops on the glass (deep dives, close hits) ---------- */
const CDROPS=[], PDROPS=[];
function drawCond(cx,w,h,s){
  if((s.depth>110 || G.shakeT>0.4) && CDROPS.length<40 && Math.random()<0.2)
    CDROPS.push({x:Math.random()*w, y:Math.random()*h*0.5, v:(12+Math.random()*30)*DPR, l:5+Math.random()*6, tr:Math.random()*20*DPR});
  for(let i=CDROPS.length-1;i>=0;i--){
    const d=CDROPS[i]; d.y+=d.v*0.016; d.l-=0.016;
    if(d.l<=0||d.y>h){ CDROPS.splice(i,1); continue; }
    cx.strokeStyle="rgba(190,225,215,.13)"; cx.lineWidth=1.4*DPR;
    cx.beginPath(); cx.moveTo(d.x,d.y-d.tr); cx.lineTo(d.x,d.y); cx.stroke();
    cx.fillStyle="rgba(210,240,230,.28)";
    cx.beginPath(); cx.arc(d.x,d.y,1.5*DPR,0,TAU); cx.fill();
  }
}

/* ---------- rendering: tactical map ---------- */
