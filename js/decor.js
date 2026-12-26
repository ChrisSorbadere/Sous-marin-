"use strict";
/* ==========================================================================
   Décors du périscope : ciel, mer, navires en volume, pavillons, fumées.
   Tout est dessiné par le code et gardé en mémoire (images réutilisées).
   ========================================================================== */
const hex=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
const fondu=(a,b,t)=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*t);
const rgb=(c,a)=>a==null?`rgb(${c.map(v=>Math.round(v)).join()})`:`rgba(${c.map(v=>Math.round(v)).join()},${a.toFixed(3)})`;
const toile=(w,h)=>{ const c=document.createElement("canvas"); c.width=w; c.height=h; return c; };
const alea=n=>{ const x=Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x); };

/* ---- lumière du moment : couleurs du ciel et de la mer ---- */
const AMB={ nuit:{h:"#04070d",m:"#0c1826",b:"#24384c",s1:"#0f1d2a",s2:"#03080d"}, lune:{h:"#0b1626",m:"#1b2f47",b:"#3b5570",s1:"#223b50",s2:"#060e16"},
  rouge:{h:"#26344f",m:"#8a5b58",b:"#e9a15c",s1:"#7d6657",s2:"#121d26"}, jour:{h:"#5f86a6",m:"#9db9c8",b:"#d8e2df",s1:"#5d8088",s2:"#16343c"}, gris:{h:"#6d7a80",m:"#929c9e",b:"#b9c0be",s1:"#5f6f70",s2:"#1b2b2e"} };
for(const k in AMB) for(const j in AMB[k]) AMB[k][j]=hex(AMB[k][j]);
function ambiance(){
  const e=G.env, h=((e.clock%24)+24)%24, L=todInfo(h).light, mo=G.moon==null?0.5:G.moon, w=e.weather.id;
  const mel=(a,b,t)=>{ const o={}; for(const k in a) o[k]=fondu(a[k],b[k],t); return o; };
  const nuit=mel(AMB.nuit,AMB.lune,mo);
  const rouge=Math.max(0,1-Math.abs(h-6.3)/1.4,1-Math.abs(h-19.2)/1.6);
  let o=mel(nuit,AMB.jour,clamp((L-0.25)/0.7,0,1));
  const couvert=w==="clear"?0:w==="haze"?0.35:w==="fog"?0.85:w==="rain"?0.8:0.9;
  o=mel(o,AMB.rouge,rouge*(1-couvert)*0.9);
  o=mel(o,mel(nuit,AMB.gris,clamp(L,0,1)),couvert);
  o.L=L; o.couvert=couvert; o.nuit=clamp((0.45-L)/0.3,0,1); o.cle=Math.round(L*10)+"|"+Math.round(rouge*4)+"|"+w+"|"+Math.round(mo*3);
  return o;
}
/* ---- bruit périodique, pour les nuages et la mer ---- */
function bruit(w,h,ox,oy,oct,graine){
  const o=new Float32Array(w*h); let amp=1,tot=0;
  for(let k=0;k<oct;k++){ const gx=ox<<k, gy=oy<<k, g=(i,j)=>alea(((i%gx)+gx)%gx+(((j%gy)+gy)%gy)*131+k*997+graine);
    const T=new Float32Array(gx*gy); for(let j=0;j<gy;j++) for(let i=0;i<gx;i++) T[j*gx+i]=g(i,j);
    for(let y=0;y<h;y++){ const fy=y/h*gy, j=fy|0, v=fy-j, sv=v*v*(3-2*v), j1=(j+1)%gy;
      for(let x=0;x<w;x++){ const fx=x/w*gx, i=fx|0, u=fx-i, su=u*u*(3-2*u), i1=(i+1)%gx;
        const a=T[j*gx+i]+(T[j*gx+i1]-T[j*gx+i])*su, b=T[j1*gx+i]+(T[j1*gx+i1]-T[j1*gx+i])*su; o[y*w+x]+=(a+(b-a)*sv)*amp; } }
    tot+=amp; amp*=0.52; }
  for(let i=0;i<o.length;i++) o[i]/=tot; return o;
}
const FOND={nuage:null,nCle:"",mer:null,brut:null};
function nuages(A){
  if(!FOND.brut) FOND.brut=bruit(1024,128,10,3,5,7);
  if(FOND.nCle===A.cle) return FOND.nuage;
  const c=FOND.nuage||toile(1024,128), x=c.getContext("2d"), im=x.createImageData(1024,128), d=im.data, B=FOND.brut, seuil=0.60-A.couvert*0.34;
  const clair=fondu(A.b,[255,250,240],0.35*A.L), sombre=fondu(A.h,A.m,0.35);
  for(let y=0;y<128;y++) for(let i=0;i<1024;i++){ const n=B[y*1024+i], dessous=B[Math.min(127,y+7)*1024+i], a=clamp((n-seuil)*5,0,1), t=clamp(0.55+(n-dessous)*4+(1-y/128)*0.25,0,1), q=(y*1024+i)*4;
    const bord=Math.min(1,y/18); d[q]=sombre[0]+(clair[0]-sombre[0])*t; d[q+1]=sombre[1]+(clair[1]-sombre[1])*t; d[q+2]=sombre[2]+(clair[2]-sombre[2])*t; d[q+3]=a*bord*235; }
  x.putImageData(im,0,0); FOND.nuage=c; FOND.nCle=A.cle; return c;
}
function textureMer(){
  if(FOND.mer) return FOND.mer;
  const W=512,H=256,B=bruit(W,H,7,26,4,31), c=toile(W,H), x=c.getContext("2d"), im=x.createImageData(W,H), d=im.data;
  for(let y=0;y<H;y++) for(let i=0;i<W;i++){ const n=B[y*W+i], p=B[((y+H-3)%H)*W+i], g=(n-p)*9, q=(y*W+i)*4;
    if(g>0){ d[q]=d[q+1]=d[q+2]=255; d[q+3]=clamp(Math.pow(g,1.6)*150,0,210); } else { d[q+3]=clamp(-g*120,0,130); } }
  x.putImageData(im,0,0); return FOND.mer=c;
}
/* ---- mer : bandes en perspective, puis houle au premier plan ---- */
function dessineMer(cx,w,h,hz,A,sea,cap,ppr){
  const g=cx.createLinearGradient(0,hz,0,h); g.addColorStop(0,rgb(fondu(A.s1,A.b,0.35))); g.addColorStop(0.12,rgb(A.s1)); g.addColorStop(1,rgb(A.s2));
  cx.fillStyle=g; cx.fillRect(0,hz-1,w,h-hz+2);
  const T=textureMer(), P=dessineMer.p||(dessineMer.p=cx.createPattern(T,"repeat")), H=h-hz, N=16; let y=hz;
  for(let i=0;i<N;i++){
    const y1=hz+H*Math.pow((i+1)/N,2.1), k=(i+0.6)/N, sx=(0.10+k*k*1.5)*DPR, sy=(0.05+k*k*0.62)*DPR;
    P.setTransform(new DOMMatrix([sx,0,0,sy,-cap*ppr*(0.98+k*0.02)+G.t*(2+k*9)*DPR+i*137, y+Math.sin(G.t*0.7+i)*k*3*DPR]));
    cx.globalAlpha=clamp(0.16+sea*0.42,0,0.6)*(0.45+A.L*0.55)*(0.5+k*0.5); cx.fillStyle=P; cx.fillRect(0,y,w,y1-y+1); y=y1; }
  cx.globalAlpha=1;
}
function houle(cx,w,h,hz,A,sea,cap,ppr,uzo){
  const H=h-hz, n=uzo?3:4;
  for(let i=0;i<n;i++){
    const k=(i+1)/n, base=hz+H*(0.16+0.62*k*k), amp=H*(0.010+sea*0.105)*(0.5+k), lon=(70+k*150)*DPR, ph=-cap*ppr*(1+k*0.05)/lon*6.28+G.t*(0.55+0.2*i)*(1+sea*0.4)+i*2.1;
    const f=x=>base-amp*(Math.sin(x/lon*6.28+ph)*0.6+Math.sin(x/lon*2.7+ph*0.7+1)*0.6+Math.max(0,Math.sin(x/lon*6.28+ph))*0.5*sea);
    const c1=fondu(A.s1,A.s2,0.25+k*0.6), g=cx.createLinearGradient(0,base-amp*1.6,0,base+H*0.3); g.addColorStop(0,rgb(fondu(c1,A.b,0.16),0.94)); g.addColorStop(0.35,rgb(c1,0.9)); g.addColorStop(1,rgb(A.s2,0));
    cx.beginPath(); cx.moveTo(0,h); const pas=9*DPR; for(let x=0;x<=w+pas;x+=pas) cx.lineTo(x,f(x)); cx.lineTo(w,h); cx.closePath(); cx.fillStyle=g; cx.fill();
    if(sea>0.3){ cx.strokeStyle=rgb([232,240,240],clamp(sea*0.75-0.1,0,0.6)*(0.35+A.L*0.65)); cx.lineWidth=(0.8+k*2.2*sea)*DPR; cx.lineCap="round"; cx.beginPath(); let on=false;
      for(let x=0;x<=w;x+=pas){ const cr=Math.sin(x/lon*6.28+ph)+0.55*Math.sin(x/(23*DPR)+i*5+G.t*0.4); if(cr>1.12-sea*0.5){ on?cx.lineTo(x,f(x)):cx.moveTo(x,f(x)); on=true; } else on=false; } cx.stroke(); }
  }
}
/* ---- pavillons d'époque ---- */
const PAVILLONS={
  gb:["Royaume-Uni"], rn:["Royal Navy"], us:["États-Unis"], ca:["Canada"], no:["Norvège"], nl:["Pays-Bas"], gr:["Grèce"], pa:["Panama"], pl:["Pologne"], be:["Belgique"], fr:["France libre"],
  se:["Suède"], ie:["Irlande"], es:["Espagne"], pt:["Portugal"], ch:["Suisse"], de:["U-Boot"] };
const FLAGS={};
function drapeau(id){
  if(FLAGS[id]) return FLAGS[id];
  const W=96,H=56,c=toile(W,H),x=c.getContext("2d"), R=(k,a,b,w,h)=>{ x.fillStyle=k; x.fillRect(a,b,w,h); };
  const croix=(f,a,b,ep,fin)=>{ R(f,0,0,W,H); R(a,W*0.3-ep/2,0,ep,H); R(a,0,H/2-ep/2,W,ep); if(b){ R(b,W*0.3-fin/2,0,fin,H); R(b,0,H/2-fin/2,W,fin); } };
  const union=(w,h)=>{ x.save(); x.beginPath(); x.rect(0,0,w,h); x.clip(); R("#1b2c6b",0,0,w,h); const l=(k,e,p)=>{ x.strokeStyle=k; x.lineWidth=e; x.beginPath(); for(const q of p){ x.moveTo(q[0],q[1]); x.lineTo(q[2],q[3]); } x.stroke(); };
    l("#f2efe6",h*0.2,[[0,0,w,h],[w,0,0,h]]); l("#b3202a",h*0.07,[[0,0,w,h],[w,0,0,h]]); l("#f2efe6",h*0.33,[[w/2,0,w/2,h],[0,h/2,w,h/2]]); l("#b3202a",h*0.2,[[w/2,0,w/2,h],[0,h/2,w,h/2]]); x.restore(); };
  const bandes=(a,vert)=>a.forEach((k,i)=>vert?R(k,W*i/a.length,0,W/a.length+1,H):R(k,0,H*i/a.length,W,H/a.length+1));
  if(id==="gb"){ R("#b3202a",0,0,W,H); union(W/2,H/2); }
  else if(id==="ca"){ R("#b3202a",0,0,W,H); union(W/2,H/2); R("#d8b04a",W*0.68,H*0.36,W*0.13,H*0.3); R("#1b2c6b",W*0.70,H*0.40,W*0.09,H*0.12); }
  else if(id==="rn"){ R("#f2efe6",0,0,W,H); R("#b3202a",W/2-5,0,10,H); R("#b3202a",0,H/2-5,W,10); union(W/2-5,H/2-5); }
  else if(id==="us"){ for(let i=0;i<13;i++) R(i%2?"#f2efe6":"#a8232d",0,H*i/13,W,H/13+1); R("#23305f",0,0,W*0.42,H*7/13); x.fillStyle="#f2efe6"; for(let j=0;j<6;j++) for(let i=0;i<8;i++) x.fillRect(3+i*4.7,2.6+j*4.7,1.9,1.9); }
  else if(id==="no") croix("#b3202a","#f2efe6","#1f2f66",16,8);
  else if(id==="se") croix("#2b5c94","#e9bf3b",null,11,0);
  else if(id==="gr"){ for(let i=0;i<9;i++) R(i%2?"#f2efe6":"#2f64a3",0,H*i/9,W,H/9+1); R("#2f64a3",0,0,H*5/9,H*5/9); R("#f2efe6",H*2/9,0,H/9,H*5/9); R("#f2efe6",0,H*2/9,H*5/9,H/9); }
  else if(id==="nl") bandes(["#a8232d","#f2efe6","#27427f"]); else if(id==="pl") bandes(["#f2efe6","#b3202a"]);
  else if(id==="be") bandes(["#1c1b1a","#e2b93a","#b3202a"],1); else if(id==="ie") bandes(["#2f7d4f","#f2efe6","#d9812e"],1);
  else if(id==="es"){ bandes(["#b3202a","#e7b93a","#e7b93a","#b3202a"]); R("#2a2621",W*0.40,H*0.32,W*0.11,H*0.36); }
  else if(id==="pt"){ R("#a8232d",0,0,W,H); R("#2c6b3f",0,0,W*0.4,H); x.fillStyle="#e2b93a"; x.beginPath(); x.arc(W*0.4,H/2,11,0,7); x.fill(); R("#b3202a",W*0.4-6,H/2-7,12,14); R("#f2efe6",W*0.4-3,H/2-4,6,8); }
  else if(id==="ch"){ R("#b3202a",0,0,W,H); R("#f2efe6",W/2-5,H*0.2,10,H*0.6); R("#f2efe6",W/2-17,H/2-5,34,10); }
  else if(id==="pa"){ R("#f2efe6",0,0,W,H); R("#a8232d",W/2,0,W/2,H/2); R("#27427f",0,H/2,W/2,H/2); x.fillStyle="#27427f"; x.beginPath(); x.arc(W/4,H/4,6,0,7); x.fill(); x.fillStyle="#a8232d"; x.beginPath(); x.arc(W*0.75,H*0.75,6,0,7); x.fill(); }
  else if(id==="fr"){ bandes(["#27427f","#f2efe6","#b3202a"],1); R("#a8232d",W/2-2,H*0.18,4,H*0.64); R("#a8232d",W/2-8,H*0.32,16,4); R("#a8232d",W/2-11,H*0.52,22,4); }
  else R("#8a8f8c",0,0,W,H);
  return FLAGS[id]=c;
}
function flotte(cx,id,x,y,larg,dir,t,ombre){                         // le pavillon ondule au vent
  const f=drapeau(id), n=8, h=larg*0.58; if(larg<2) return;
  for(let i=0;i<n;i++){ const u=i/n, dy=Math.sin(t*5-i*0.9)*h*0.10*u; cx.drawImage(f,(dir>0?i:n-1-i)*12,0,12,56, dir>0?x+larg*u:x-larg*(u+1/n), y+dy, larg/n+0.6, h);
    cx.fillStyle=`rgba(0,0,0,${(0.10+0.16*(0.5+0.5*Math.sin(t*5-i*0.9+1))+(ombre||0)).toFixed(2)})`; cx.fillRect(dir>0?x+larg*u:x-larg*(u+1/n), y+dy, larg/n+0.3, h); }
}
/* ---- plans des navires, en mètres : L longueur, B largeur, F franc-bord ;
   blocs [position, longueur, largeur, base, hauteur, teinte, fenêtres] ---- */
const T_={gris:[104,112,116],clair:[150,154,150],sombre:[62,68,72],noir:[42,45,47],rouille:[104,70,54],bois:[122,102,76],blanc:[196,196,186],bleu:[98,116,130],rouge:[120,48,40]};
const PLANS={
  tramp:{L:118,B:16,F:7,av:3.5,ar:2,coque:"noir",blocs:[[4,20,13,7,5,"bois",1],[6,11,11,12,3.5,"blanc",2],[-46,13,12,7,3.5,"bois",1],[50,9,10,7,2.5,"noir"],[25,10,8,7,1.2,"sombre"],[-22,10,8,7,1.2,"sombre"]],chem:[[-2,2,11,10,"noir",1]],mats:[[32,24,1],[-28,23,1]],canots:[[0,9,13]]},
  liberty:{L:134,B:17.5,F:8,av:4,ar:1.5,coque:"gris",blocs:[[2,20,15,8,3.2,"gris",1],[2,17,14,11.2,3,"clair",1],[4,12,12,14.2,3,"clair",2],[-58,10,11,8,3.2,"gris",1],[-60,4,4,11.2,2,"sombre"],[36,12,10,8,1.4,"sombre"],[-30,12,10,8,1.4,"sombre"],[58,4,4,11,2,"sombre"]],chem:[[-3,2.1,14,8,"gris",0]],mats:[[46,24,1],[24,24,1],[-26,24,1]],canots:[[-1,11,15],[6,11,15]]},
  tanker:{L:152,B:21,F:5.5,av:5,ar:4,coque:"gris",blocs:[[14,11,17,5.5,3,"clair",1],[14,10,15,8.5,3,"clair",1],[16,8,13,11.5,3,"clair",2],[-58,26,17,5.5,4,"gris",1],[-60,18,14,9.5,3,"clair",1],[-25,70,1.6,8,0.7,"sombre"],[42,44,1.6,8,0.7,"sombre"]],chem:[[-62,2.6,12,9,"noir",1]],mats:[[16,24,0],[52,17,0],[-28,17,0]],canots:[[-58,10,15],[14,9,16]]},
  troop:{L:190,B:23,F:11,av:4,ar:2,coque:"sombre",blocs:[[0,118,21,11,3.2,"gris",1],[2,104,20,14.2,3.2,"gris",1],[6,84,18,17.4,3,"clair",1],[36,14,17,20.4,4,"clair",2],[-72,18,16,11,3,"gris",1]],chem:[[16,3.4,20,13,"noir",1],[-14,3.4,20,13,"noir",1]],mats:[[68,38,0],[-64,36,0]],canots:[[26,18,20],[12,18,20],[-2,18,20],[-16,18,20],[-30,18,20]]},
  cve:{L:151,B:24,F:12,av:1,ar:1,coque:"bleu",blocs:[[0,146,27,14.2,1.4,"sombre"],[0,120,19,12,2.4,"noir"],[24,12,5,15.6,4,"bleu",1],[25,7,4,19.6,3,"bleu",2]],chem:[],mats:[[22,34,0]],avions:1},
  cam:{L:130,B:17,F:8,av:3.5,ar:2,coque:"gris",blocs:[[-2,19,14,8,3.2,"gris",1],[-1,14,13,11.2,3.4,"clair",2],[-54,11,11,8,3,"gris",1],[46,27,3,12.5,1,"sombre"],[36,2,3,8,4.5,"sombre"],[56,2,3,8,4.5,"sombre"]],chem:[[-8,2,14,9,"gris",0]],mats:[[24,22,1],[-28,22,1]],canots:[[-4,11,14]],hurricane:1},
  battleship:{L:187,B:30,F:7,av:2.5,ar:-1.5,coque:"gris",blocs:[[2,86,24,7,3,"gris",1],[52,17,17,8,4.2,"gris"],[36,16,15,11.4,4.2,"gris"],[20,14,14,10,13,"gris",1],[21,9,9,23,8,"clair",2],[21,7,7,31,3,"gris"],[-24,15,14,10,7,"gris",1],[-44,16,15,11,4.2,"gris"],[-61,17,17,7,4.2,"gris"]],chem:[[-3,4.4,12,16,"gris",0]],mats:[[17,46,0],[-24,40,0]],canons:[[60,10,17],[44,13.4,17],[-52,13,-17],[-69,9,-17]]},
  cruiser:{L:190,B:20,F:9,av:3,ar:0,coque:"bleu",blocs:[[0,110,17,9,2.6,"bleu",1],[60,11,11,9,3.6,"gris"],[48,11,11,12,3.6,"gris"],[32,13,12,11.6,10,"clair",2],[-46,11,11,12,3.6,"gris"],[-60,11,11,8.6,3.6,"gris"],[-12,14,14,11.6,6,"gris",1]],chem:[[20,3,12,15,"bleu",0],[5,3,12,15,"bleu",0],[-10,2.6,12,14,"bleu",0]],mats:[[27,40,0],[-26,36,0]],canons:[[66,11,11],[54,14,11],[-52,14,-11],[-66,10.6,-11]]},
  destroyer:{L:98,B:9.6,F:4,av:3,ar:-0.6,coque:"clair",blocs:[[20,13,8,4,5,"clair",1],[21,7,7,9,3.6,"clair",2],[34,4,4,4.6,3.4,"gris"],[-34,9,5,3.6,2.6,"clair"],[-41,4,4,3.6,2,"gris"],[-22,8,2,4,1.4,"sombre"]],chem:[[8,1.7,4,9,"clair",0],[0,1.7,4,8.6,"clair",0],[-8,1.7,4,8.2,"clair",0]],mats:[[17,25,0],[-26,14,0]],canons:[[37,7.6,5],[-44,5,-5]],grenades:-46},
  corvette:{L:63,B:10,F:4.6,av:3.4,ar:0.4,coque:"clair",blocs:[[8,12,7.6,4.6,4,"clair",1],[10,6,6.6,8.6,3,"clair",2],[21,4,3.6,5,4.6,"gris"],[-13,5,4,4.6,2.4,"gris"]],chem:[[-1,1.8,5,10,"clair",0]],mats:[[4,21,0]],canons:[[23,9.2,4.6]],canots:[[-6,6,8]],grenades:-28},
  vedette:{L:35,B:6,F:2.4,av:1.8,ar:0,coque:"clair",blocs:[[4,8,4,2.4,2.6,"clair",2],[13,2,2,3.4,1.4,"gris"],[-10,3,3,2.4,1.4,"gris"]],chem:[[-2,0.7,2.4,3.6,"gris",0]],mats:[[2,11,0]]},
  fisher:{L:26,B:6,F:2.2,av:2.4,ar:1,coque:"rouille",blocs:[[-6,5,3.6,2.2,3,"blanc",2]],chem:[[-8.6,0.6,4,3,"noir",1]],mats:[[5,13,1],[-11,8,0]]},
  uboat:{L:67,B:6.2,F:1.5,av:0.9,ar:-0.4,coque:"sombre",blocs:[[2,8.5,3.6,1.5,3.4,"gris"],[-3.6,4,3.2,1.5,2,"gris"],[13,1.6,1.4,1.5,1.4,"noir"]],chem:[],mats:[[3,8.6,0],[1.6,7.4,0]],canons:[[14,3,4]]}
};
const planDe=c=>{ if(c.plan) return c.plan; if(c.type==="escort") return (c.tons||1300)<900?"vedette":(c.nm&&/Flower/.test(c.cls||""))?"corvette":(c.tons||1300)>=1250?"destroyer":"corvette";
  return ({tanker:"tanker",troop:"troop",cve:"cve",cam:"cam",battleship:"battleship",cruiser:"cruiser",fisher:"fisher",neutral:"tramp",uboat:"uboat"})[c.kind]||(anneeJeu()<1942?"tramp":"liberty"); };
/* rendu en volume : facettes projetées, éclairées puis triées de la plus lointaine à la plus proche */
const NAVIRES=new Map();
function navire(plan,asp,A,neutre,res,ton){ return navireVue(plan,asp,A,neutre,res,ton||0)||navireTrace(plan,asp,A,neutre,res); }
/* les vues calculées en 3D (outils/navires-3d.py) : une image par angle, chargée à la demande, puis teintée selon l'heure */
const VUE_IMG=new Map(), TONS={tramp:[[1,1,1],[1,.88,.80],[.90,.98,1.06]],liberty:[[1,1,1],[.80,.85,.92],[1,.96,.88]],tanker:[[1,1,1],[.84,.84,.88],[.96,1,.94]],corvette:[[1,1,1],[.86,.94,1]],destroyer:[[1,1,1],[.84,.90,.98]]};
function vueImage(plan,i,seul){
  const cle=plan+"-"+i; let m=VUE_IMG.get(cle); if(m){ VUE_IMG.delete(cle); VUE_IMG.set(cle,m); } else if(!seul&&typeof Image==="function"){ m=new Image(); m.onload=()=>{ m.pret=true; }; m.onerror=()=>{ m.rate=true; }; m.src="./img/navires/"+cle+".webp"; VUE_IMG.set(cle,m); if(VUE_IMG.size>60) VUE_IMG.delete(VUE_IMG.keys().next().value); }
  return m&&m.pret?m:null; }
// au plus neuf millions de points gardés, les plus récents
function allege(){ let t=0; for(const [c,q] of [...NAVIRES].reverse()){ t+=q.px||2e5; if(t>9e6) NAVIRES.delete(c); } }
// prépare les vues des navires proches, un peu avant qu'on les regarde
let PRECH=0; function prechargeVues(dt){ PRECH-=dt; if(PRECH>0||typeof VUES==="undefined") return; PRECH=0.8; const s=G.sub; for(const c of G.contacts){ if(!c.alive||dist(c.x,c.y,s.x,s.y)>9000) continue; const pl=planDe(c), v=VUES[pl]; if(!v) continue; const i=Math.abs(norm(c.hdg-angTo(s.x,s.y,c.x,c.y)))*R2D/v.pas; for(const j of [Math.floor(i),Math.ceil(i)]) vueImage(pl,clamp(j,0,v.v.length-1)); } }
function navireVue(plan,asp,A,neutre,res,ton){
  const v=typeof VUES!=="undefined"&&VUES[plan]; if(!v) return null; const p=PLANS[plan], bk=Math.round(norm(asp)/TAU*96), a=bk/96*TAU, cote=a<0?-1:1, n=v.v.length-1; let i=clamp(Math.round(Math.abs(a)*R2D/v.pas),0,n), im=vueImage(plan,i);
  if(!im) for(let d=1;d<=3&&!im;d++) for(const j of [i-d,i+d]) if(!im&&j>=0&&j<=n&&(im=vueImage(plan,j,true))) i=j;      // en attendant, la vue voisine déjà chargée
  if(!im) return null;
  const natif=v.k*p.L; res=Math.min(res,natif); const cle="v|"+plan+"|"+bk+"|"+i+"|"+A.cle+"|"+(neutre||"")+"|"+ton+"|"+(res|0); let e=NAVIRES.get(cle); if(e){ NAVIRES.delete(cle); NAVIRES.set(cle,e); return e; }
  const S=Math.sin(a), C=Math.cos(a), k=res/p.L, q=res/natif, [w,h,vx,vy]=v.v[i], b=i*v.pas*D2R, large=t=>p.L*Math.abs(Math.sin(t))+p.B*Math.abs(Math.cos(t)), sx=q*large(a)/large(b), cw=Math.ceil(w*sx), hc=Math.ceil(h*q), X0=(cote>0?vx:w-vx)*sx, Y0=vy*q, ch=Math.ceil(Y0+k*0.12);
  const eclaire=neutre?1:0, l=(0.42+A.L*0.60)*(1-A.nuit*(eclaire?0.45:0.80)), mx=Math.max(...A.b), fond=A.b.map(z=>z/mx), T=(TONS[plan]||[[1,1,1]])[ton%(TONS[plan]||[1]).length], M=[0,1,2].map(j=>clamp(255*l*(1+(fond[j]-1)*(0.35+0.45*(1-A.L)))*T[j]*(1-A.couvert*0.10),0,255));
  const teinte=(H)=>{ const c=toile(cw,H), x=c.getContext("2d"), d=()=>{ x.save(); if(cote<0){ x.translate(cw,0); x.scale(-1,1); } x.drawImage(im,0,0,cw,h*q); x.restore(); }; x.imageSmoothingQuality="high"; d(); x.globalCompositeOperation="multiply"; x.fillStyle=rgb(M); x.fillRect(0,0,cw,H); x.globalCompositeOperation="destination-in"; d(); x.globalCompositeOperation="source-over"; return c; };
  const P=(l,b,z)=>[X0+(l*S+b*C)*k, Y0-z*k], cs=S>=0?1:-1, fr=u=>p.F+(u<-0.55?p.ar*Math.pow((-u-0.55)/0.45,1.4):0), cv=teinte(ch);
  if(neutre&&Math.abs(S)>0.15){ const x=cv.getContext("2d"), f=drapeau(neutre), H=p.F*0.62; x.globalAlpha=0.55+0.45*Math.max(A.L,A.nuit*0.8); for(const c0 of [-0.25,0.24]){ const g=P(c0*p.L-H*0.85,cs*p.B/2,p.F*0.86), d=P(c0*p.L+H*0.85,cs*p.B/2,p.F*0.86), x0=Math.min(g[0],d[0]); x.drawImage(f,x0,g[1],Math.abs(d[0]-g[0]),H*k); } x.globalAlpha=1; }
  const hampe=P(-p.L*0.475,0,fr(-0.95)+(p.L>60?6.5:3.6)); let brume=null, carene=null;
  e={cv,X0,Y0,k,res,S,vue:true,px:cw*ch,hampe:[hampe[0]-X0,hampe[1]-Y0],pied:Y0-P(0,0,fr(-0.95))[1],chem:p.chem.map(c=>{ const q=P(c[0],0,c[2]+c[3]); return [q[0]-X0,q[1]-Y0,c[1]*k]; }),L:p.L,
    get br(){ if(!brume){ brume=toile(cw,ch); const y=brume.getContext("2d"); y.drawImage(cv,0,0); y.globalCompositeOperation="source-in"; y.fillStyle=rgb(fondu(A.b,A.s1,0.25)); y.fillRect(0,0,cw,ch); } return brume; },
    get carene(){ return carene||(carene=teinte(hc)); } };                     // la coque entière, carène comprise, quand il se dresse
  NAVIRES.set(cle,e); allege();
  return e;
}
function navireTrace(plan,asp,A,neutre,res){
  const bk=Math.round(norm(asp)/TAU*96), cle=plan+"|"+bk+"|"+A.cle+"|"+(neutre||"")+"|"+res; let e=NAVIRES.get(cle);
  if(e){ NAVIRES.delete(cle); NAVIRES.set(cle,e); return e; }
  const p=PLANS[plan], a=bk/96*TAU, S=Math.sin(a), C=Math.cos(a), k=res/p.L, haut=Math.max(20,...p.mats.map(m=>m[1]+3)), cw=Math.ceil(res*(Math.abs(S)+p.B/p.L*Math.abs(C)+0.10)+14), ch=Math.ceil(haut*k+16), cv=toile(cw,ch), x=cv.getContext("2d"), X0=cw/2, Y0=ch-6;
  const P=(l,b,z)=>[X0+(l*S+b*C)*k, Y0-z*k], D=(l,b)=>l*C-b*S, F=[], sol=0.35;
  const jour=(0.34+A.L*0.66)*(1-A.nuit*0.72), teinte=(t,n)=>{ const base=T_[t]||t, ecl=(0.62+0.42*n)*jour, am=fondu(A.m,A.b,0.4); return fondu(base.map(v=>v*ecl),am,0.10+A.couvert*0.12-A.nuit*0.05); };
  const face=(pts,prof,t,n,dec)=>F.push({pts,prof,c:teinte(t,n),dec});
  const cs=S>=0?1:-1, nCote=clamp(0.5+0.5*Math.cos(a-sol)*cs+0.15,0,1), nBout=clamp(0.5-0.5*Math.sin(a-sol)*Math.sign(C||1),0,1), bout=C>0?-1:1;   // bout visible : poupe si le navire s'éloigne
  // coque : stations de la poupe à l'étrave
  const N=14, dem=u=>{ const v=Math.abs(u); return u>0?Math.sqrt(Math.max(0,1-Math.pow(v,3.2))):0.55+0.45*Math.sqrt(Math.max(0,1-Math.pow(v,5))); }, fr=u=>p.F+(u>0.35?p.av*Math.pow((u-0.35)/0.65,1.6):0)+(u<-0.55?p.ar*Math.pow((-u-0.55)/0.45,1.4):0);
  const st=[]; for(let i=0;i<=N;i++){ const u=-1+2*i/N, l=u*p.L/2, bp=p.B/2*dem(u), bf=bp*(u>0.5?1-(u-0.5)*0.9:0.96); st.push([l,bp,bf,fr(u),l*(u>0.8?0.985:1)]); }
  for(let i=0;i<N;i++){ const s=st[i], t=st[i+1], nn=Math.atan2(s[1]-t[1],t[0]-s[0]);
    for(const b of [1,-1]){ const vis=-(b*S*Math.cos(nn))+C*Math.sin(nn); if(vis>0.02) continue;
      const lum=clamp(0.42+0.45*Math.cos(a-sol+(b>0?0:Math.PI)-nn*b)+0.10,0,1), z1=0.9;
      face([P(s[4],b*s[2],0),P(t[4],b*t[2],0),P(t[0],b*(t[2]+(t[1]-t[2])*0.4),z1),P(s[0],b*(s[2]+(s[1]-s[2])*0.4),z1)],D(s[0],b*s[1])+0.02,"rouge",lum*0.7);
      face([P(s[0],b*(s[2]+(s[1]-s[2])*0.4),z1),P(t[0],b*(t[2]+(t[1]-t[2])*0.4),z1),P(t[0],b*t[1],t[3]),P(s[0],b*s[1],s[3])],D(s[0],b*s[1]),p.coque,lum,neutre&&(i===4||i===9)?["pav",s,t,b]:i%2&&k>1.2&&p.F>3?["hub",s,t,b]:null); } }
  if(C>0) face([P(st[0][0],-st[0][1],0.9),P(st[0][0],st[0][1],0.9),P(st[0][0],st[0][1],st[0][3]),P(st[0][0],-st[0][1],st[0][3])],D(st[0][0],0)-0.3,p.coque,nBout*0.8);
  const bloc=(l,lg,b,z,h,t,f)=>{ const m=0.02;
    face([P(l-lg/2,cs*b/2,z),P(l+lg/2,cs*b/2,z),P(l+lg/2,cs*b/2,z+h),P(l-lg/2,cs*b/2,z+h)],D(l,cs*b/2)-z*m,t,nCote,f&&k*h>2?["fen",l,lg,cs*b/2,z,h,f,0]:null);
    face([P(l+bout*lg/2,-b/2,z),P(l+bout*lg/2,b/2,z),P(l+bout*lg/2,b/2,z+h),P(l+bout*lg/2,-b/2,z+h)],D(l+bout*lg/2,0)-z*m,t,nBout,f&&k*h>2?["fen",l+bout*lg/2,b,0,z,h,f,1]:null); };
  for(const b of p.blocs) bloc(...b);
  for(const c of (p.canots||[])) for(const b of [cs]) face([P(c[0]-3.6,b*c[2]/2,c[1]+1.6),P(c[0]+3.6,b*c[2]/2,c[1]+1.6),P(c[0]+3,b*c[2]/2,c[1]),P(c[0]-3,b*c[2]/2,c[1])],D(c[0],b*c[2]/2)-0.8,"blanc",nCote);
  for(const c of p.chem) F.push({prof:D(c[0],0)-0.2,cyl:c}); for(const m of p.mats) F.push({prof:D(m[0],0),mat:m}); for(const c of (p.canons||[])) F.push({prof:D(c[0]+c[2]/2,0),can:c});
  if(p.hurricane) F.push({prof:D(48,0)-1,av:[48,15]}); if(p.avions) for(const l of [-20,-36,-52]) F.push({prof:D(l,0),av:[l,16.6]});
  F.sort((q,r)=>r.prof-q.prof); x.lineJoin="round";
  const trait=(q,r,ep,c)=>{ x.strokeStyle=c; x.lineWidth=ep; x.beginPath(); x.moveTo(...q); x.lineTo(...r); x.stroke(); };
  for(const f of F){
    if(f.pts){ const c=rgb(f.c); x.fillStyle=c; x.strokeStyle=c; x.lineWidth=0.7; x.beginPath(); f.pts.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q)); x.closePath(); x.fill(); x.stroke();
      const d=f.dec; if(d&&d[0]==="fen"){ const feux=A.nuit>0.5&&neutre, col=feux?"rgba(255,222,150,.95)":rgb(fondu(f.c,[12,16,20],0.62)); x.fillStyle=col; const n=Math.max(2,Math.round(d[2]/(d[6]===2?1.7:2.6)));
          for(let i=0;i<n;i++){ const o=(i+0.5)/n*d[2]-d[2]/2, q=d[7]?P(d[1],o,d[4]+d[5]*0.72):P(d[1]+o,d[3],d[4]+d[5]*0.72), wx=Math.max(0.6,k*(d[6]===2?1.15:0.8)*Math.abs(d[7]?C:S)), hy=k*(d[6]===2?1.0:0.75); x.fillRect(q[0]-wx/2,q[1],wx,hy); } 
          x.fillStyle="rgba(255,255,255,.10)"; x.beginPath(); x.moveTo(...f.pts[3]); x.lineTo(...f.pts[2]); x.lineTo(f.pts[2][0],f.pts[2][1]+k*0.4); x.lineTo(f.pts[3][0],f.pts[3][1]+k*0.4); x.fill(); }
      else if(d&&d[0]==="hub"){ const s=d[1],t=d[2],q=P((s[0]+t[0])/2,d[3]*(s[1]+t[1])/2,s[3]*0.62); x.fillStyle="rgba(8,10,12,.55)"; x.beginPath(); x.arc(q[0],q[1],Math.max(0.5,k*0.28),0,7); x.fill(); x.fillStyle="rgba(96,58,38,.28)"; x.fillRect(q[0]-k*0.12,q[1]+k*0.3,Math.max(0.5,k*0.3),k*1.7); }
      else if(d&&d[0]==="pav"){ const s=d[1],t=d[2],b=d[3],m=p.F, q0=P(s[0],b*s[1],m*0.92), q1=P(t[0],b*t[1],m*0.92), q2=P(t[0],b*t[1],m*0.26), im=drapeau(neutre), g=q1[0]<q0[0]?q1:q0; x.globalAlpha=0.55+0.45*Math.max(A.L,A.nuit*0.8); x.drawImage(im,g[0],g[1],Math.abs(q1[0]-q0[0]),q2[1]-q1[1]); x.globalAlpha=1; } }
    else if(f.cyl){ const [l,r,z,h,t,bande]=f.cyl, q=P(l,0,z), R=r*k, g=x.createLinearGradient(q[0]-R,0,q[0]+R,0); g.addColorStop(0,rgb(teinte(t,0.2))); g.addColorStop(0.35,rgb(teinte(t,1))); g.addColorStop(1,rgb(teinte(t,0.05))); x.fillStyle=g; const inc=-h*0.06*S*k;
      x.beginPath(); x.moveTo(q[0]-R,q[1]); x.lineTo(q[0]-R+inc,q[1]-h*k); x.lineTo(q[0]+R+inc,q[1]-h*k); x.lineTo(q[0]+R,q[1]); x.fill(); x.fillStyle="rgba(5,6,7,.75)"; x.fillRect(q[0]-R+inc,q[1]-h*k,R*2,h*k*0.12); if(bande){ x.fillStyle=rgb(teinte([176,60,44],0.7)); x.fillRect(q[0]-R+inc*0.7,q[1]-h*k*0.78,R*2,h*k*0.16); } }
    else if(f.mat){ const [l,z,charge]=f.mat, c=rgb(teinte("bois",0.25)), q=P(l,0,p.F), r=P(l,0,z), e=Math.max(0.8,k*Math.min(0.42,p.L*0.006)); trait(q,r,e,c);
      const og=Math.min(9,p.L*0.13), zg=p.F+Math.min(9,z*0.42); if(charge) for(const o of [-og,og]) trait(P(l,0,p.F+1.5),P(l+o,cs*1.5,zg),e*0.75,c), trait(P(l,0,z*0.92),P(l+o,cs*1.5,zg),0.6,"rgba(20,22,24,.55)"); else { trait(P(l,-2.6,z*0.86),P(l,2.6,z*0.86),e*0.7,c); trait(P(l-1.6,0,z*0.72),P(l+1.6,0,z*0.72),e*0.7,c); }
      const o=l>0?p.L*0.47:-p.L*0.46; trait(r,P(o,0,fr(o/(p.L/2))),0.6,"rgba(20,22,24,.45)"); }
    else if(f.can){ const [l,z,g]=f.can, e=Math.max(1,k*(p.L>150?0.75:0.42)); for(const b of p.L>150?[-1.5,1.5]:[0]) trait(P(l,b,z),P(l+g,b,z+0.7),e,rgb(teinte("sombre",0.5))); }
    else if(f.av){ const [l,z]=f.av, c=rgb(teinte([88,94,80],0.6)); trait(P(l-4.5,0,z+1.5),P(l+4,0,z+1.4),Math.max(1,k*1.3),c); trait(P(l+0.6,-5.5,z+1.2),P(l+0.6,5.5,z+1.2),Math.max(0.8,k*0.5),c); trait(P(l-4.3,0,z+1.5),P(l-4.6,0,z+3.2),Math.max(1,k*0.7),c); } }
  if(p.grenades!=null){ const c=rgb(teinte("noir",0.4)); for(let i=0;i<3;i++){ const q=P(p.grenades+i*2.4,cs*2,p.F+p.ar*0.8+0.8); x.fillStyle=c; x.beginPath(); x.arc(q[0],q[1],k*0.8,0,7); x.fill(); } }
  // voile de brume : la même silhouette, couleur de l'horizon
  const br=toile(cw,ch), y=br.getContext("2d"); y.drawImage(cv,0,0); y.globalCompositeOperation="source-in"; y.fillStyle=rgb(fondu(A.b,A.s1,0.25)); y.fillRect(0,0,cw,ch);
  const hampe=P(-p.L*0.475,0,fr(-0.95)+ (p.L>60?6.5:3.6));
  e={cv,br,px:cw*ch,carene:cv,X0,Y0,k,res,S,hampe:[hampe[0]-X0,hampe[1]-Y0],pied:Y0-P(0,0,fr(-0.95))[1],chem:p.chem.map(c=>{ const q=P(c[0],0,c[2]+c[3]); return [q[0]-X0,q[1]-Y0,c[1]*k]; }),L:p.L};
  NAVIRES.set(cle,e); allege(); if(NAVIRES.size>70) NAVIRES.delete(NAVIRES.keys().next().value);
  if(res>900){ let n=0; for(const q of [...NAVIRES.keys()].reverse()) if(q.endsWith("|1500")&&++n>4) NAVIRES.delete(q); }      // les très grandes images pèsent lourd : quatre au plus
  return e;
}
/* ---- fumées, flammes, gerbes : petites images floues réutilisées ---- */
const BOUFFE={};
function bouffee(c){ if(BOUFFE[c]) return BOUFFE[c]; const t=toile(64,64), x=t.getContext("2d");
  for(let i=0;i<7;i++){ const a=i*0.9, px=32+Math.cos(a)*11*(i?1:0), py=32+Math.sin(a)*9*(i?1:0), g=x.createRadialGradient(px,py,1,px,py,19); g.addColorStop(0,`rgba(${c},.34)`); g.addColorStop(1,`rgba(${c},0)`); x.fillStyle=g; x.fillRect(0,0,64,64); } return BOUFFE[c]=t; }
function panache(cx,x,y,taille,n,t,noir,vent,force){                 // colonne de fumée qui monte et dérive
  const im=bouffee(noir?"24,23,23":"96,98,98");
  for(let i=n-1;i>=0;i--){ const v=((i+t*0.35)%n)/n, r=taille*(0.7+v*3.4), px=x+vent*v*v*taille*(noir?9:6)+Math.sin(i*2.3+t*0.4)*taille*0.4*v, py=y-v*taille*(noir?11:5); cx.globalAlpha=clamp((1-v)*force*Math.min(1,v*8),0,1); cx.drawImage(im,px-r,py-r,r*2,r*2); } cx.globalAlpha=1; }
function langue(){ if(BOUFFE.langue) return BOUFFE.langue; const c=toile(64,128), x=c.getContext("2d"), im=x.createImageData(64,128), d=im.data;      // une flamme : large et claire au pied, effilée et rouge au sommet
  for(let y=0;y<128;y++) for(let i=0;i<64;i++){ const v=1-y/127, l=0.46*Math.pow(Math.max(0,1-v),0.7)*Math.min(1,0.35+v*4)+0.03, u=Math.abs((i-31.5)/63+Math.sin(v*7)*0.035*v), k=clamp(1-u/l,0,1), q=(y*64+i)*4, ch=k*(1-v*0.75); d[q]=255; d[q+1]=clamp(40+ch*230,0,245); d[q+2]=clamp((ch-0.45)*300,0,190); d[q+3]=Math.pow(k,0.8)*(1-Math.pow(v,3))*Math.min(1,v*7+0.05)*235; }
  x.putImageData(im,0,0); return BOUFFE.langue=c; }
function flammes(cx,x,y,l,h,t){
  cx.save(); const L=langue(), n=clamp(Math.round(l/(h*0.13))+4,7,26); cx.globalCompositeOperation="lighter"; cx.globalAlpha=0.34+0.07*Math.sin(t*11); cx.drawImage(bouffee("255,110,30"),x-l*0.9-h,y-h*1.4,l*1.8+h*2,h*2.3); cx.globalCompositeOperation="source-over";
  for(let k=0;k<2;k++) for(let i=0;i<n;i++){ const s=i*7+k*53, b=(i+0.8*alea(s+17))/n-0.5, vie=(t*(0.9+alea(s)*0.9)+alea(s+5))%1, H=h*(0.7+0.9*alea(s+23))*(1-Math.abs(b)*1.1)*(k?0.62:1)*(0.75+0.45*Math.sin(vie*3.14)), w=H*(0.30+0.16*alea(s+31)); cx.globalAlpha=(k?0.85:0.75)*(0.6+0.4*Math.sin(vie*3.14)); cx.save(); cx.translate(x+b*l,y+h*0.06); cx.transform(1,0,Math.sin(t*3+i)*0.14+0.10,1,0,0); cx.drawImage(L,-w/2,-H,w,H); cx.restore(); }
  cx.restore(); cx.globalAlpha=1; }
function drawGeyser(cx,x,base,sc,prog,small){
  const im=bouffee("236,242,244"), H=(small?42:98)*sc, W=(small?10:15)*sc, a=1-prog, m=Math.min(1,prog*3.6);
  for(let i=0;i<26;i++){ const u=alea(i*3+1), z=u*H*m*(1-Math.pow(Math.max(0,prog-0.35),1.4)*1.5*u), e=W*(0.5+(1-u)*0.9)*(1+prog*0.9), px=x+(alea(i*7+2)-0.5)*e*1.5, r=W*(0.42+alea(i+9)*0.5)*(0.8+prog); cx.globalAlpha=clamp(a*1.6,0,1)*0.85; cx.drawImage(im,px-r,base-Math.max(0,z)-r,r*2,r*2.3); }
  cx.globalAlpha=a*0.7; cx.drawImage(im,x-W*2.6,base-W*0.8,W*5.2,W*1.5); cx.globalAlpha=1;
}
function drawBlast(cx,x,base,sc,prog){
  const r=(15+prog*40)*sc, a=1-prog; cx.save(); cx.globalCompositeOperation="lighter";
  for(let i=0;i<8;i++){ const g=i*0.8, d=r*0.5*prog; cx.globalAlpha=clamp(a*1.3,0,1); cx.drawImage(bouffee(i%2?"255,150,50":"255,226,150"),x+Math.cos(g)*d-r*0.7,base-r*0.55-Math.abs(Math.sin(g))*d-r*0.7,r*1.4,r*1.4); } cx.restore();
  if(prog>0.2){ cx.globalAlpha=clamp((prog-0.2)*1.2*a*2,0,0.8); for(let i=0;i<5;i++) cx.drawImage(bouffee("34,31,30"),x+(i-2)*r*0.3-r*0.6,base-r*(0.8+prog)-Math.sin(i)*r*0.2-r*0.6,r*1.3,r*1.3); } cx.globalAlpha=1;
}

/* ---- retour au port : une flamme par navire coulé, avec son tonnage, entre le périscope et la plage avant ---- */
function retourAuPort(cv,coules){
  const w=cv.width,h=cv.height,x=cv.getContext("2d"), S=w/720, q=h*0.80;
  const A={h:[58,82,104],m:[142,150,150],b:[236,196,146],s1:[104,112,108],s2:[24,42,50],L:0.8,couvert:0.35,nuit:0,cle:"port"};
  let g=x.createLinearGradient(0,0,0,q); g.addColorStop(0,rgb(A.h)); g.addColorStop(0.6,rgb(A.m)); g.addColorStop(1,rgb(A.b)); x.fillStyle=g; x.fillRect(0,0,w,q);
  FOND.nCle=""; x.globalAlpha=0.9; x.drawImage(nuages(A),100,0,460,128,0,0,w,q*0.9); x.globalAlpha=1; FOND.nCle="";
  // base bétonnée et grues
  x.fillStyle="#6d6f69"; x.fillRect(w*0.52,q-h*0.23,w*0.48,h*0.23); x.fillStyle="#585a55"; x.fillRect(w*0.52,q-h*0.23,w*0.48,h*0.035); x.fillStyle="#1d211f"; for(let i=0;i<4;i++) x.fillRect(w*(0.55+i*0.115),q-h*0.145,w*0.085,h*0.145);
  x.strokeStyle="#4b4d49"; x.lineWidth=3*S; for(const a of [0.06,0.17]){ x.beginPath(); x.moveTo(w*a,q); x.lineTo(w*(a+0.015),q-h*0.34); x.lineTo(w*(a+0.03),q); x.moveTo(w*(a+0.015),q-h*0.34); x.lineTo(w*(a+0.10),q-h*0.50); x.lineTo(w*(a+0.10),q-h*0.30); x.stroke(); }
  g=x.createLinearGradient(0,q,0,h); g.addColorStop(0,rgb(A.s1)); g.addColorStop(1,rgb(A.s2)); x.fillStyle=g; x.fillRect(0,q,w,h-q);
  // kiosque et pont
  const kx=w*0.27, py=q-h*0.015; x.fillStyle="#3c4345"; x.beginPath(); x.moveTo(-w*0.05,py+h*0.09); x.lineTo(-w*0.05,py); x.lineTo(w*0.86,py-h*0.012); x.quadraticCurveTo(w*0.965,py-h*0.03,w*0.985,py-h*0.03); x.quadraticCurveTo(w*0.955,py+h*0.05,w*0.91,py+h*0.09); x.fill();
  x.fillStyle="#2c3234"; x.fillRect(-w*0.05,py+h*0.052,w*0.97,h*0.05); for(let i=0;i<34;i++){ x.fillStyle="rgba(10,12,12,.5)"; x.fillRect(w*0.02*i+w*0.08,py+h*0.022,w*0.009,h*0.012); }
  g=x.createLinearGradient(kx-w*0.10,0,kx+w*0.10,0); g.addColorStop(0,"#59625f"); g.addColorStop(0.45,"#7a8480"); g.addColorStop(1,"#4a5250"); x.fillStyle=g; x.beginPath(); x.moveTo(kx-w*0.115,py); x.lineTo(kx-w*0.105,py-h*0.235); x.lineTo(kx+w*0.088,py-h*0.25); x.lineTo(kx+w*0.108,py); x.fill(); x.fillStyle="rgba(0,0,0,.25)"; x.fillRect(kx-w*0.108,py-h*0.13,w*0.21,h*0.012);
  x.strokeStyle="#3a4140"; x.lineWidth=2.4*S; x.beginPath(); x.moveTo(kx-w*0.105,py-h*0.235); x.lineTo(kx-w*0.19,py-h*0.235); x.lineTo(kx-w*0.19,py-h*0.09); x.stroke();
  // emblème inventé : un narval
  x.strokeStyle="#e9e2cd"; x.lineWidth=3*S; x.lineCap="round"; x.beginPath(); x.moveTo(kx-w*0.045,py-h*0.075); x.quadraticCurveTo(kx-w*0.01,py-h*0.125,kx+w*0.035,py-h*0.09); x.quadraticCurveTo(kx-w*0.005,py-h*0.055,kx-w*0.045,py-h*0.075); x.lineTo(kx-w*0.06,py-h*0.10); x.moveTo(kx+w*0.035,py-h*0.09); x.lineTo(kx+w*0.078,py-h*0.125); x.stroke();
  // équipage sur la passerelle
  for(let i=0;i<6;i++){ const px=kx-w*0.085+i*w*0.031, hy=py-h*(0.252+alea(i)*0.018); x.fillStyle=i===3?"#eeeae0":"#23282a"; x.beginPath(); x.arc(px,hy-h*0.028,h*0.0165,0,TAU); x.fill(); if(i===3) x.fillRect(px-h*0.022,hy-h*0.041,h*0.044,h*0.012); x.fillStyle="#30383a"; x.beginPath(); x.ellipse(px,hy+h*0.012,h*0.023,h*0.034,0,0,TAU); x.fill(); }
  // périscope, filin et flammes
  const hx=kx+w*0.012, hy=h*0.10, fx=w*0.95, fy=py-h*0.06; x.strokeStyle="#4a5250"; x.lineWidth=7*S; x.beginPath(); x.moveTo(hx,py-h*0.24); x.lineTo(hx,hy); x.stroke(); x.strokeStyle="#22282a"; x.lineWidth=1.6*S; x.beginPath(); x.moveTo(hx,hy+4*S); x.quadraticCurveTo((hx+fx)/2,(hy+fy)/2+h*0.05,fx,fy); x.stroke();
  const L=coules.slice(0,10), n=L.length; L.forEach((t,i)=>{ const u=(i+0.6)/Math.max(n+0.2,4.2), a=(1-u)*(1-u), b=2*u*(1-u), c=u*u, X=a*hx+b*(hx+fx)/2+c*fx, Y=a*(hy+4*S)+b*((hy+fy)/2+h*0.05)+c*fy, lg=Math.min(w*0.088,w*0.56/n), ht=lg*0.62, o=(alea(i)-0.5)*3*S;
    x.fillStyle="#f3efe2"; x.strokeStyle="#b3322a"; x.lineWidth=2*S; x.beginPath(); x.moveTo(X-lg*0.42,Y); x.lineTo(X+lg*0.42,Y+lg*0.10); x.lineTo(X+lg*0.05+o,Y+ht*1.75); x.closePath(); x.fill(); x.stroke();
    x.save(); x.translate(X,Y+ht*0.55); x.fillStyle="#1d1f1d"; x.font=`700 ${Math.round(lg*0.27)}px ${POL}`; x.textAlign="center"; x.fillText(String(t),0,0); x.restore(); });
}
