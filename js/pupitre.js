"use strict";
/* ---------- le pupitre : volant de barre et transmetteur d'ordres, en laiton ---------- */
const cvVol=$("#volant"), cvTel=$("#telegraphe");
const TEL_A=[178,238,302,362].map(d=>d*D2R), TEL_COURT=["Stop","Lente","Moy.","Rap."];       // un secteur par allure
let volPris=null, volAng=0, volCle="", telCle="", telAng=TEL_A[1];
function toileNette(cv){ const c=Math.round((cv.clientWidth||0)*DPR); if(c&&cv.width!==c) cv.width=cv.height=c; return c; }
// volant : on le tient à gauche ou à droite, plus loin du moyeu il tourne plus vite ; lâché, la barre revient à zéro
function volBarre(e){ const l=cvVol.clientWidth||1, x=(e.offsetX-l/2)/(l*0.34); rud=clamp(x,-1,1); if(Math.abs(rud)<0.12) rud=0; else rud=Math.sign(rud)*Math.max(0.45,Math.abs(rud)); }
cvVol.addEventListener("pointerdown",e=>{ e.preventDefault(); volPris=e.pointerId; try{ cvVol.setPointerCapture(e.pointerId); }catch(_){} if(G) G.courseTgt=null; volBarre(e); vibrate(8); });
cvVol.addEventListener("pointermove",e=>{ if(volPris===e.pointerId) volBarre(e); });
for(const t of ["pointerup","pointercancel","lostpointercapture"]) cvVol.addEventListener(t,()=>{ if(volPris!=null){ volPris=null; rud=0; } });
// transmetteur : toucher un secteur, ou glisser la manette ; en bas, la moitié gauche ralentit et la droite accélère
let telPris=false;
function telSecteur(e){ const l=cvTel.clientWidth||1, x=e.offsetX-l/2, y=e.offsetY-l/2; if(y>l*0.13) return null; let a=Math.atan2(y,x); if(a<Math.PI/2) a+=TAU; let b=0; for(let i=1;i<4;i++) if(Math.abs(a-TEL_A[i])<Math.abs(a-TEL_A[b])) b=i; return b; }
function allure(n){ if(G&&G.sub&&n!==G.sub.spd){ vibrate(12); machine(n-G.sub.spd); } }
cvTel.addEventListener("pointerdown",e=>{ e.preventDefault(); if(!G||!G.sub) return; const n=telSecteur(e); if(n==null){ allure(clamp(G.sub.spd+(e.offsetX<(cvTel.clientWidth||1)/2?-1:1),0,3)); return; } telPris=true; try{ cvTel.setPointerCapture(e.pointerId); }catch(_){} allure(n); });
cvTel.addEventListener("pointermove",e=>{ if(telPris&&G&&G.sub){ const n=telSecteur(e); if(n!=null) allure(n); } });
for(const t of ["pointerup","pointercancel","lostpointercapture"]) cvTel.addEventListener(t,()=>telPris=false);
// clavier et lecteur d'écran
cvTel.addEventListener("keydown",e=>{ const d=/Right|Up/.test(e.key)?1:/Left|Down/.test(e.key)?-1:0; if(d&&G&&G.sub){ e.preventDefault(); e.stopPropagation(); allure(clamp(G.sub.spd+d,0,3)); } });

// texte agrandi dans les réglages du téléphone : les quatre plaques du milieu gardent leurs mots entiers
function ajustePlaques(){
  const B=[...document.querySelectorAll(".plaques .b")]; for(const b of B) b.style.fontSize="";
  const f=Math.min(1,...B.map(b=>b.clientWidth?b.clientWidth/Math.max(1,b.scrollWidth):1)); if(f<1) for(const b of B) b.style.fontSize=(parseFloat(getComputedStyle(b).fontSize)*f*0.95)+"px";
}
let plaquesVues="";
function drawPupitre(){
  if(plaquesVues!==document.body.dataset.vue){ plaquesVues=document.body.dataset.vue; ajustePlaques(); }
  const s=G.sub, L=toileNette(cvVol), T=toileNette(cvTel); if(!L||!T) return;
  volAng+=(s.rudder*2.3-volAng)*0.3; const k1=L+"|"+volAng.toFixed(2)+"|"+rud.toFixed(1);
  if(k1!==volCle){ volCle=k1; dessineVolant(cvVol.getContext("2d"),L,volAng,rud); }
  telAng+=(TEL_A[s.spd]-telAng)*0.28; if(Math.abs(TEL_A[s.spd]-telAng)<0.004) telAng=TEL_A[s.spd];
  const k2=T+"|"+telAng.toFixed(2)+"|"+s.spd+"|"+(G.engineFail>0)+"|"+(IMG.cadran?1:0); if(k2!==telCle){ telCle=k2; dessineTelegraphe(cvTel.getContext("2d"),T,s.spd,telAng,G.engineFail>0); cvTel.setAttribute("aria-valuenow",s.spd); cvTel.setAttribute("aria-valuetext",MACHINE[s.spd]); }
}
function dessineVolant(x,L,ang,r){
  const c=L/2, R=L*0.40, e=L*0.062; x.clearRect(0,0,L,L);
  x.fillStyle="rgba(0,0,0,.42)"; x.beginPath(); x.arc(c+e*0.4,c+e*0.9,R+e,0,TAU); x.arc(c+e*0.4,c+e*0.9,R-e,0,TAU,true); x.fill();
  x.save(); x.translate(c,c); x.rotate(ang);
  for(let i=0;i<6;i++){ x.save(); x.rotate(i*TAU/6-Math.PI/2); const g=x.createLinearGradient(0,-e*0.45,0,e*0.45); g.addColorStop(0,"#8e3528"); g.addColorStop(0.5,"#5f1c13"); g.addColorStop(1,"#2c0b07"); x.fillStyle=g; x.beginPath(); x.moveTo(L*0.07,-e*0.6); x.lineTo(R-e*0.5,-e*0.38); x.lineTo(R-e*0.5,e*0.38); x.lineTo(L*0.07,e*0.6); x.fill(); x.restore(); }
  x.restore();
  let g=x.createLinearGradient(c-R,c-R,c+R,c+R); g.addColorStop(0,"#a8483a"); g.addColorStop(0.4,"#6e2218"); g.addColorStop(1,"#270906"); x.strokeStyle=g; x.lineWidth=e*1.7; x.beginPath(); x.arc(c,c,R,0,TAU); x.stroke();
  x.strokeStyle="rgba(255,215,195,.22)"; x.lineWidth=e*0.28; x.beginPath(); x.arc(c,c,R+e*0.35,Math.PI*1.05,Math.PI*1.75); x.stroke();
  // repère de laiton en haut du volant : on voit d'un coup d'œil de combien la barre est mise
  x.save(); x.translate(c,c); x.rotate(ang); x.fillStyle="#ffd57a"; x.fillRect(-e*0.55,-R-e*0.85,e*1.1,e*1.7); for(const [a,b] of [[2.1,.5],[4.3,.4],[5.4,.6]]){ x.rotate(a); x.fillStyle="rgba(205,190,170,.5)"; x.fillRect(-e*b,-R-e*0.6,e*2*b,e*0.3); } x.restore();
  g=x.createRadialGradient(c-e*0.5,c-e*0.5,0,c,c,L*0.09); g.addColorStop(0,"#ffe9a8"); g.addColorStop(0.6,"#b08a3a"); g.addColorStop(1,"#4a3814"); x.fillStyle=g; x.beginPath(); x.arc(c,c,L*0.085,0,TAU); x.fill(); x.strokeStyle="#2a1f08"; x.lineWidth=Math.max(1,L*0.012); x.beginPath(); x.moveTo(c-L*0.04,c-L*0.02); x.lineTo(c+L*0.04,c+L*0.02); x.stroke();
  for(const d of [-1,1]){ const p=c+d*L*0.225, on=Math.sign(r)===d; x.fillStyle=on?"#ffe08a":"#f3ead0"; x.strokeStyle="rgba(0,0,0,.85)"; x.lineWidth=L*0.035; x.lineJoin="round"; x.beginPath(); x.moveTo(p+d*L*0.055,c); x.lineTo(p-d*L*0.045,c-L*0.06); x.lineTo(p-d*L*0.045,c+L*0.06); x.closePath(); x.stroke(); x.fill(); }
}
function dessineTelegraphe(x,L,n,ang,panne){
  const c=L/2, r=L*0.395; x.clearRect(0,0,L,L); const photo=bezel(x,c,c,r);
  const g=x.createRadialGradient(c,c,r*0.1,c,c,r); g.addColorStop(0,"#20282a"); g.addColorStop(1,"#0b0e0f"); x.fillStyle=g; x.beginPath(); x.arc(c,c,photo?r*0.995:r,0,TAU); x.fill();
  const bord=[150,206,270,334,390].map(d=>d*D2R);
  for(let i=0;i<4;i++){ const on=i===n; x.fillStyle=on?(panne?"#8a3320":"#8a6420"):"rgba(236,230,210,.07)"; x.beginPath(); x.arc(c,c,r*0.97,bord[i]+0.02,bord[i+1]-0.02); x.arc(c,c,r*0.36,bord[i+1]-0.05,bord[i]+0.05,true); x.fill(); }
  x.fillStyle="#0b0e0f"; x.fillRect(c-r*0.80,c+r*0.34,r*1.60,r*0.44); x.strokeStyle="#8a6e2e"; x.lineWidth=Math.max(1,L*0.01); x.strokeRect(c-r*0.80,c+r*0.34,r*1.60,r*0.44);
  x.textAlign="center"; x.textBaseline="middle"; x.font=`700 ${L*0.145}px ${POL}`; x.fillStyle=panne?"#ff9a7a":"#ffd57a"; x.fillText(MACHINE[n],c,c+r*0.575);
  // manette
  x.save(); x.translate(c,c); x.rotate(ang); x.fillStyle="rgba(0,0,0,.4)"; x.fillRect(0,L*0.012,r*0.98,L*0.03); const q=x.createLinearGradient(0,-L*0.02,0,L*0.02); q.addColorStop(0,"#ffe9a8"); q.addColorStop(1,"#7a5a1c"); x.fillStyle=q; x.beginPath(); x.moveTo(0,-L*0.026); x.lineTo(r*0.42,-L*0.016); x.lineTo(r*0.42,L*0.016); x.lineTo(0,L*0.026); x.fill(); x.fillRect(r*0.88,-L*0.03,r*0.17,L*0.06); x.restore();
  for(let i=0;i<4;i++){ const on=i===n; x.font=`${on?700:600} ${L*0.118}px ${POL}`; x.fillStyle=on?"#fff6df":"#d9d2ba"; x.fillText(TEL_COURT[i],c+Math.cos(TEL_A[i])*r*0.645,c+Math.sin(TEL_A[i])*r*0.645); }
  const h=x.createRadialGradient(c-L*0.015,c-L*0.015,0,c,c,L*0.05); h.addColorStop(0,"#ffe9a8"); h.addColorStop(1,"#5c4314"); x.fillStyle=h; x.beginPath(); x.arc(c,c,L*0.045,0,TAU); x.fill(); x.textBaseline="alphabetic";
}
