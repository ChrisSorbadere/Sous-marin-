"use strict";
/* ---------- loop ---------- */
let last=0, TC=1;
// tout l'écran tressaille quand ça explose : un choc sec, puis des oscillations qui s'éteignent en une seconde environ (temps réel, même en accéléré)
const SEC={a:0,t:0,ang:0,on:false};
function secousse(f){ if(!(f>0.04)) return; if(G) G.shakeT=Math.max(G.shakeT||0,Math.min(f,1.3)); if(f>SEC.a){ SEC.a=Math.min(f,1.8); SEC.t=0; SEC.ang=Math.random()*6.28; } }
function tressaille(dt){
  if(SEC.a<0.02){ if(SEC.on){ SEC.on=false; for(const e of document.querySelectorAll(".tabs,#stage,#status,#ctl")) e.style.transform=""; } return; }
  SEC.t+=dt; SEC.a*=Math.exp(-dt*3.2); SEC.on=true;
  const calme=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches?0.2:1, k=SEC.a*15*calme, o=Math.cos(SEC.t*46), j=()=>(Math.random()-.5)*0.5;
  const m=`translate(${((Math.cos(SEC.ang)*o+j())*k).toFixed(1)}px,${((Math.sin(SEC.ang)*o+j())*k).toFixed(1)}px) rotate(${(Math.sin(SEC.t*31)*SEC.a*0.5*calme).toFixed(2)}deg)`;
  for(const e of document.querySelectorAll(".tabs,#stage,#status,#ctl")) e.style.transform=m;
}
// le tube tourne à la main : départ doux, 3 puis 20° par seconde, trois fois moins en 6× ; jamais accéléré par la compression du temps
function tournePeri(dt){
  const s=G.sub, f=s.zoom?3:1;
  G.scopeT=G.scopeRot?(G.scopeT||0)+dt:0; let v=G.scopeRot*Math.min(20,3+Math.max(0,G.scopeT-0.25)*14)/f*D2R*dt;
  if(PERI_G){ const p=PERI_G*Math.min(1,dt*9); PERI_G-=p; if(Math.abs(PERI_G)<1e-5) PERI_G=0; v+=p; }
  tmSuivi(dt); suiviAuto(dt);
  if(v){ s.scopeRel=norm(s.scopeRel+v); s.scope=norm(s.hdg+s.scopeRel); }
}
let PERI_G=0;                                                     // glissement du doigt restant à parcourir
function loop(ts){
  const dt=Math.min(0.05,(ts-last)/1000)||0; last=ts;
  if(document.hidden){ requestAnimationFrame(loop); return; }
  if(document.body.classList.contains("menu")&&!document.body.classList.contains("zentrale")) drawTitle(ts);
  if(!G){ requestAnimationFrame(loop); return; }   // chooser open, no game yet
  if(G.running && !G.over && !G.pause){
    for(let r=dt*SIM*TC;r>1e-6&&!G.over;r-=0.25) step(Math.min(r,0.25));       // petits pas : 8× et 16× restent justes en plein combat
    tournePeri(dt); animeCoups(dt); prechargeVues(dt); if(G.flickT>0) G.flickT-=dt*0.9;
    tressaille(dt);
    const fk=$("#flick");
    fk.style.opacity = (G.flickT>0 && Math.sin(G.flickT*31)>0.3) ? Math.min(0.75,G.flickT*0.6) : 0;
    G.saveAcc=(G.saveAcc||0)+dt; if(G.saveAcc>4){ G.saveAcc=0; savePatrol(); }
  } else { engineStop();
    SEC.a=0; tressaille(0);
    $("#flick").style.opacity=0; }
  // render the active view
  const av=$(".view.on").dataset.v;
  if(av==="cockpit") drawCockpit(); else if(av==="peri") drawPeri();
  else if(av==="map") drawMap(); else updateComms(dt);
  hud(); tirPanneau();
  requestAnimationFrame(loop);
}
const PKEY="uboot_patrol";
function savePatrol(){
  if(!G||!G.running||G.over) return;
  try{
    const ld=G.lastDrawn; G.lastDrawn=null;        // transient render data: don't serialize
    ecrire(PKEY, JSON.stringify(G));
    G.lastDrawn=ld;
  }catch(e){}
}
// une sauvegarde abîmée est mise de côté : elle ne bloque plus le menu
function loadPatrol(){
  let t=null; try{ t=localStorage.getItem(PKEY); }catch(e){} if(!t) return null;
  try{ const p=JSON.parse(t), s=p&&p.sub;
    if(s&&p.scenario&&p.scenario.id&&p.env&&p.env.weather&&p.terrain&&Array.isArray(p.contacts)&&Array.isArray(p.torps)&&Array.isArray(s.tubes)&&[s.x,s.y,s.hull,s.depth,p.t].every(Number.isFinite)) return p; }catch(e){}
  ecrire("uboot_patrol_abimee",t); clearPatrol();
  setTimeout(()=>avis("Patrouille illisible","La sauvegarde était abîmée : je l'ai mise de côté. Ta carrière n'est pas touchée."),50);
  return null;
}
function clearPatrol(){ try{ localStorage.removeItem(PKEY); }catch(e){} }
function resumePatrol(){
  const snap=loadPatrol(); if(!snap) return;
  audio(); menuDrone(false); ANNEE_CAMP=snap.scenario.camp?snap.scenario.campYear:0;
  G=snap; G.running=true; G.over=false; G.saveAcc=0;
  if(G.shells==null) G.shells=60;
  if(G.bolds==null) G.bolds=4;
  if(!G.decoys) G.decoys=[];
  if(G.gunT==null) G.gunT=0;
  if(G.sub.air==null) G.sub.air=100;
  if(G.sub.fuel==null) G.sub.fuel=100;
  if(G.sub.hydro==null) G.sub.hydro=0;
  if(G.layer==null) G.layer=130;
  if(!G.bergs) G.bergs=[];
  for(const k of ["structs","planes","booms","wrecks","pings","mines","decoys","intel","sound","explosions","rafts","whales"]) if(!Array.isArray(G[k])) G[k]=[];
  if((snap.v||0)<77) G.dcs=[];                       // anciennes sauvegardes : grenades datées autrement
  G.v=77;
  if(!G.cities) G.cities=[];
  if(!G.smokes) G.smokes=[];
  if(!G.ghosts) G.ghosts=[]; if(!G.moments) G.moments=[];
  if(G.scenario.camp && !G.era) G.era=eraFor(G.scenario.campYear);
  G.diff=DIFFS[(G.diff&&G.diff.id)||loadDiff()]||DIFFS.officier;
  if(!G.niv) equipage.embarque();
  if(G.scenario.ecole) G.diff={...DIFFS.recrue,dmg:0.35};
  if(!G.allies) G.allies=[];
  if(G.scenario.milk && !G.milk) G.milk={x:WORLD/2,y:WORLD/2,t:60,done:true};
  for(const t of G.torps) t.homing=null;           // homing refs don't survive serialization
  G.sub.tdc={on:false,tgt:null,valid:false,gyro:0,brg:0,rng:0,spd:0,crs:0}; // relink safety
  document.body.classList.remove("menu");
  saidOnceReset(); ovl.classList.add("hide"); resize(); updateFireBtn(); syncSpeedBtns();
  say("Patrouille reprise.","cmd");
  suivre(null); if(CALME>0) finCalme();
  tutoStart(G.scenario);
}
addEventListener("pagehide",savePatrol);
addEventListener("visibilitychange",()=>{ if(document.hidden) savePatrol(); });

