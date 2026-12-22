"use strict";
/* ---------- loop ---------- */
let last=0, TC=1;
function loop(ts){
  const dt=Math.min(0.05,(ts-last)/1000)||0; last=ts;
  if(document.hidden){ requestAnimationFrame(loop); return; }
  if(document.body.classList.contains("menu")) drawTitle(ts);
  if(!G){ requestAnimationFrame(loop); return; }   // chooser open, no game yet
  if(G.running && !G.over && !G.pause){
    step(dt*SIM*TC); tcSafeCheck();
    const st=$("#stage");
    if(G.shakeT>0){ const a=G.shakeT*5;
      st.style.transform=`translate(${(Math.random()-.5)*a}px,${(Math.random()-.5)*a}px)`; }
    else if(st.style.transform) st.style.transform="";
    const fk=$("#flick");
    fk.style.opacity = (G.flickT>0 && Math.sin(G.flickT*31)>0.3) ? Math.min(0.75,G.flickT*0.6) : 0;
    G.saveAcc=(G.saveAcc||0)+dt; if(G.saveAcc>4){ G.saveAcc=0; savePatrol(); }
  } else { engineStop();
    const st=$("#stage"); if(st.style.transform) st.style.transform="";
    $("#flick").style.opacity=0; }
  // render the active view
  const av=$(".view.on").dataset.v;
  if(av==="cockpit") drawCockpit(); else if(av==="peri") drawPeri();
  else if(av==="map") drawMap(); else updateComms(dt);
  hud();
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
  if(!G.ghosts) G.ghosts=[];
  if(G.scenario.camp && !G.era) G.era=eraFor(G.scenario.campYear);
  G.diff=DIFFS[(G.diff&&G.diff.id)||loadDiff()]||DIFFS.officier;
  if(!G.allies) G.allies=[];
  if(G.scenario.milk && !G.milk) G.milk={x:WORLD/2,y:WORLD/2,t:60,done:true};
  for(const t of G.torps) t.homing=null;           // homing refs don't survive serialization
  G.sub.tdc={on:false,tgt:null,valid:false,gyro:0,brg:0,rng:0,spd:0,crs:0}; // relink safety
  document.body.classList.remove("menu");
  saidOnceReset(); ovl.classList.add("hide"); resize(); updateFireBtn(); syncSpeedBtns();
  say("Patrouille reprise.","cmd");
}
addEventListener("pagehide",savePatrol);
addEventListener("visibilitychange",()=>{ if(document.hidden) savePatrol(); });

