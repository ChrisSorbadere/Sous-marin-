"use strict";
/* ---------- messages ---------- */
const logEl=$("#log");
function radioBeep(txt){ if(G&&G.sub&&G.sub.depth>=4) return; if(/BdU|Radio|renseignement|convoi signalé/i.test(txt)) play("morse",.5,false); if(/^Radio B/.test(txt)) play("enigma",.35,false); }
/* ---- the crew: every report comes from someone ---- */
const CREW={
  funker:{tag:"FUNKER", name:"Funkmaat Hofmann", role:"Radio"},
  horcher:{tag:"HORCHER", name:"Matrose Schmidt", role:"Hydrophone"},
  li:{tag:"L.I.", name:"Kptlt. (Ing.) Vogel", role:"Chef mécanicien"},
  iwo:{tag:"I.W.O.", name:"Oblt. z. S. Brandt", role:"Officier en second — torpilles"},
  wache:{tag:"VEILLE", name:"Bootsmaat Lange", role:"Quart de passerelle"},
  stm:{tag:"OB.STM.", name:"Obersteuermann Krüger", role:"Navigation"},
};
const PILOTE={tag:"PILOTE", name:"Vous, seul à bord", role:"Pilote"};
function speaker(t){
  if(/^Radio|^Dernier message|BdU|B\.d\.U|SOS|Renseignement|Metox/i.test(t)) return CREW.funker;
  if(/^Hydrophone|hélices|baleine|^Sonar|Asdic est aveugle/i.test(t)) return CREW.horcher;
  if(/voie d'eau|incendie|feu au|court-circuit|coque|Tube \d|Tube recharg|réparation|batterie|gazole|panne|l'air|CO₂|suffoque|ventilation|Machines|AVARIE|Périscope réaligné|pression|pont est balayé/i.test(t)) return CREW.li;
  if(/^Veille|avion|AVION|LEIGH|Hurricane|naufragés|glace|MINE|mouill|^Bas-fond|pêche nous a vus|CAM-SHIP|PORTE-AVIONS/i.test(t)) return CREW.wache;
  if(/TORPILLE|Torpille|TOUCHÉ|TDC|SALVE|FaT|T5|Canon|Obus|Gerbe|coulé|sombré|BRISE|RATÉ|Treffer|Fehlschuss|chrono/i.test(t)) return CREW.iwo;
  if(/Point de route|En route|Échouement|point désigné|chenal|Au point|secteur/i.test(t)) return CREW.stm;
  return null;
}
function say(txt,cls="",qui){
  radioBeep(txt); voixPour(txt);
  const d=document.createElement("div");
  d.className="msg "+cls;
  const qw=qui?CREW[qui]:speaker(txt), who=qw&&seul()?PILOTE:qw;
  if(who){ const w=document.createElement("span"); w.className="who"; w.textContent=who.tag; d.appendChild(w); }
  d.appendChild(document.createTextNode(txt));
  if(who&&typeof DIT!=="undefined") DIT[who.tag]={txt,t:performance.now(),cls};
  const mode=OPT.msgMode||"full";
  if(mode!=="log" || cls==="alarm") quandCalme(()=>{                  // "journal only" still shows the critical alarms
    const life = mode==="short" ? 4000 : cls==="alarm" ? 6500 : 5000;
    d.style.animationDuration=life+"ms";
    logEl.appendChild(d);
    setTimeout(()=>d.remove(),life);
    const maxN = mode==="short" ? 1 : mode==="log" ? 1 : 3;
    while(logEl.children.length>maxN) logEl.firstChild.remove();
  });
  if(G && G.env){                                   // ship's log: everything said is written down
    if(!G.eventLog) G.eventLog=[];
    const hh=Math.floor(((G.env.clock%24)+24)%24), mm=Math.floor((G.env.clock%1)*60);
    G.eventLog.push({h:String(hh).padStart(2,"0")+":"+String(mm).padStart(2,"0"), txt:(who?who.tag+" — ":"")+txt, cls});
    if(G.eventLog.length>140) G.eventLog.shift();
  }
}

/* ---------- input ---------- */
// tapping a message clears the messages on screen (the full text stays in the journal)
document.getElementById("log").addEventListener("pointerdown",e=>{
  e.stopPropagation(); e.preventDefault();
  const l=document.getElementById("log");
  while(l.firstChild) l.firstChild.remove();
});
document.querySelectorAll(".tab").forEach(t=>t.onclick=()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on",x===t));
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("on",v.dataset.v===t.dataset.v));
  document.body.dataset.vue=t.dataset.v;
  resize();
});
// rudder (hold)
let rud=0;
function bindHold(sel,on,off){
  const el=$(sel);
  const d=e=>{e.preventDefault();on();}; const u=()=>off();
  el.addEventListener("pointerdown",d);
  el.addEventListener("pointerup",u);
  el.addEventListener("pointerleave",u);
  el.addEventListener("pointercancel",u);
}
document.body.dataset.vue="cockpit";
// the helm panel is only live while a patrol is running (belt and braces with body.menu)
$("#ctl").addEventListener("click",e=>{ if(!G||!G.sub||!G.running){ e.stopImmediatePropagation(); e.preventDefault(); } },true);
$("#ctl").addEventListener("pointerdown",e=>{ if(!G||!G.sub||!G.running){ e.stopImmediatePropagation(); } },true);
// periscope rotation (independent of course)
bindHold("#scopeL",()=>G.scopeRot=-1,()=>G.scopeRot=0);
bindHold("#scopeR",()=>G.scopeRot=1,()=>G.scopeRot=0);
$("#scopeZ").onclick=()=>{ if(!G||!G.sub) return; G.sub.zoom=!G.sub.zoom; $("#scopeZ").textContent=G.sub.zoom?"1,5×":"6×"; };
$("#periHint").onclick=()=>$("#bPeri").click();
$("#scopeC").onclick=()=>{ if(!G||!G.sub) return; G.sub.scopeRel=0; G.scopeRot=0; PERI_G=0; lacher(); };
$("#scopeTDC").onclick=toggleTDC;
$("#scopeT").onclick=()=>{ const s=G&&G.sub; if(!s) return;
  s.scopeType = s.scopeType==='obs'?'atk':'obs';
  say(s.scopeType==='obs'?"Périscope de VEILLE : large champ, bon la nuit — mais voyant."
      :"Périscope d'ATTAQUE : fin et discret, champ étroit.","cmd");
};
/* ---------- touch input : map (pinch-zoom, pan, tap-course) ---------- */
const MAPV={z:1, cx:WORLD/2, cy:WORLD/2, toWorld:null};
{
  const el=$("#cvMap"), pts=new Map(); let moved=0, lastTap=0, pinch0=0, z0=1;
  el.style.touchAction="none";
  el.addEventListener("pointerdown",e=>{ pts.set(e.pointerId,{x:e.offsetX*DPR,y:e.offsetY*DPR}); moved=0;
    if(pts.size===2){ const a=[...pts.values()]; pinch0=dist(a[0].x,a[0].y,a[1].x,a[1].y); z0=MAPV.z; } });
  el.addEventListener("pointermove",e=>{
    if(!pts.has(e.pointerId)) return;
    const p=pts.get(e.pointerId), nx=e.offsetX*DPR, ny=e.offsetY*DPR;
    const dx=nx-p.x, dy=ny-p.y; moved+=Math.abs(dx)+Math.abs(dy);
    if(pts.size===2){
      p.x=nx; p.y=ny; const a=[...pts.values()];
      const d=dist(a[0].x,a[0].y,a[1].x,a[1].y);
      if(pinch0>0) MAPV.z=clamp(z0*d/pinch0,MAPV.min||1,8);
    } else if(pts.size===1 && (moved>12*DPR||MAPV.libre)){
      const sc=MAPV.sc||1;
      MAPV.cx-=dx/sc; MAPV.cy-=dy/sc; MAPV.libre=true; p.x=nx; p.y=ny;
    }
  });
  const up=e=>{
    if(pts.has(e.pointerId) && pts.size===1 && moved<12*DPR && G && MAPV.toWorld){
      const now=performance.now();
      if(now-lastTap<320){ MAPV.z=1; MAPV.libre=false; lastTap=0; if(G)G.courseTgt=null; }  // double-tap reset
      else {
        lastTap=now;
        const wpt=MAPV.toWorld(e.offsetX*DPR,e.offsetY*DPR);
        if(wpt.x>0&&wpt.x<WORLD&&wpt.y>0&&wpt.y<WORLD){
          G.courseTgt={x:wpt.x,y:wpt.y}; MAPV.compas=now; say("En route vers le point désigné.","cmd");
        }
      }
    }
    pts.delete(e.pointerId);
  };
  el.addEventListener("pointerup",up); el.addEventListener("pointercancel",up);
}
/* ---------- touch input : periscope (drag to train, tap ship to lock TDC) ---------- */
{
  const el=$("#cvPeri"); let pid=null, lx=0, moved=0;
  el.style.touchAction="none";
  el.addEventListener("pointerdown",e=>{ pid=e.pointerId; lx=e.offsetX*DPR; moved=0; });
  let lastDragT=0;
  el.addEventListener("pointermove",e=>{
    if(e.pointerId!==pid||!G) return;
    const nx=e.offsetX*DPR, dx=nx-lx; lx=nx; moved+=Math.abs(dx);
    if(Math.abs(dx)>2*DPR) lastDragT=performance.now();            // sweeping, not tapping
    const FOV=curFOV();
    if(moved>10*DPR) lacher(); if(SUIVI.on) return;
    PERI_G+=dx/(el.width*0.5)*FOV*0.5;                             // le tube suit le doigt avec un peu de retard
  });
  const up=e=>{
    if(e.pointerId===pid && moved<10*DPR && performance.now()-lastDragT>180 && G){
      // a tap: lock the ship nearest the touch (from the last rendered frame)
      const s=G.sub, drawn=G.lastDrawn||[], FOV=curFOV(), half=el.width*0.5;
      let best=null,bd=60*DPR;
      for(const o of drawn){ if(o.edge!=null&&o.edge<0.5) continue;
        const px=half+(o.rel/FOV)*half;
        const d=Math.abs(px-e.offsetX*DPR); if(d<bd){ bd=d; best=o.c; } }
      if(best){ s.tdc.on=true; s.tdc.tgt=best; suivre(best); say("Cible verrouillée : "+nomVu(best)+", "+etatVu(best)+".","cmd"); }
    }
    if(e.pointerId===pid) pid=null;
  };
  el.addEventListener("pointerup",up); el.addEventListener("pointercancel",up);
}
(function(){
  const step=d=>{ if(G&&G.sub) G.sub.hydro=norm(G.sub.hydro + d); };
  [["#hydroL",-0.09],["#hydroR",0.09]].forEach(([sel,d])=>{
    const b=$(sel); let iv=null;
    const stop=()=>{ if(iv){clearInterval(iv);iv=null;} };
    b.addEventListener("pointerdown",e=>{ e.preventDefault(); step(d); iv=setInterval(()=>step(d),90); });
    ["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,stop));
  });
})();
function askConfirm(title,txt,onYes,o){
  o=o||{}; $("#askTitle").textContent=title; $("#askTxt").textContent=txt;
  const ferme=()=>{ $("#ask").classList.add("hide"); if(G) G.pause=false; }; if(G) G.pause=true;
  $("#ask").classList.remove("hide"); const m=$("#askMid");
  $("#askYes").textContent=o.oui||"Confirmer"; $("#askNo").textContent=o.non||"Annuler"; $("#askNo").style.display=o.seul?"none":"";
  $("#askYes").onclick=()=>{ ferme(); if(onYes) onYes(); }; $("#askNo").onclick=ferme;
  m.style.display=o.milieu?"":"none"; m.textContent=o.milieu||""; m.onclick=()=>{ ferme(); o.onMilieu(); };
}
function avis(t,x){ askConfirm(t,x,null,{seul:true,oui:"D'accord"}); }
$("#btnKlog").onclick=()=>{
  $("#klog .klogCard h2").textContent="Journal de quart";
  const L=(G&&G.eventLog)||[];
  $("#klogList").innerHTML = L.length
    ? L.slice().reverse().map(e=>`<div class="kl ${e.cls||""}"><b>${e.h}</b>${e.txt}</div>`).join("")
    : '<div class="kl">Rien à signaler pour l\'instant.</div>';
  $("#klog").classList.remove("hide");
};
$("#klogClose").onclick=()=>$("#klog").classList.add("hide");
function versMenu(){ G.running=false; G.over=true; engineStop(); saidOnceReset(); showBrief(); }
function quitter(){
  if(!G||G.over) return;
  const danger=chasse()||G.sub.hull<40, camp=!!G.campYear;
  askConfirm("Quitter la patrouille", "Au menu, tu pourras la reprendre là où tu l'as laissée. "+(camp&&danger?"Abandonner maintenant, sous la menace, compte comme un bâtiment perdu et termine la campagne.":"L'abandonner l'efface ; le tonnage déjà crédité reste acquis."),
    ()=>{ savePatrol(); versMenu(); }, {oui:"Garder et quitter", milieu:"Abandonner", onMilieu:()=>{ clearPatrol(); if(camp&&danger) lose("Bâtiment abandonné sous le feu ennemi."); else versMenu(); }});
}
$("#btnQuit").onclick=quitter;
$("#btnBase").onclick=()=>{
  if(!G||G.over) return;
  if(chasse()){ say("Impossible de rentrer : ils sont sur nous ! Semez-les d'abord.","alarm"); return; }
  if(!G._objDone && !(G.ktb||[]).some(e=>e.tons>0)){
    askConfirm("Rentrer bredouille ?","Aucun navire coulé et objectif non rempli : cette patrouille ne comptera pas.",returnToBase,{oui:"Rentrer au port"}); return; }
  if(G.phase==="attack" && G.contacts.some(c=>c.type==="cargo"&&c.alive)){
    askConfirm("Retour à la base",
      "Un convoi est encore en vue. Rentrer maintenant clôt la patrouille et crédite le tonnage acquis. Confirmer ?",
      returnToBase);
    return;
  }
  askConfirm("Retour à la base","Clore la patrouille et rentrer au port ?",returnToBase);
};
// machine
const MACHINE=["Stop","Lente","Moyenne","Rapide"];
function syncSpeedBtns(){}                                    // le transmetteur suit G.sub.spd tout seul
function machine(d){
  audio(); let s=clamp(G.sub.spd+d,0,3);
  if(G.sub.silent && s>1){ s=1; say("Plongée silencieuse : vitesse limitée.","cmd"); }
  if(G.sub.depth>=4 && G.sub.batt<=1 && s>1){ s=1; say("Batterie à plat — vitesse réduite.","cmd"); }
  if(s===3 && (G.dcs||[]).some(q=>q.tb>G.t)) voix("hart");
  G.sub.spd=s; syncSpeedBtns(); play("manometre",.4,false);
}
// « Profond » : juste sous la couche thermique, sans dépasser la cote de sécurité
$("#bDeep").onclick=()=>{ if(!G||!G.sub) return; const s=G.sub; if(s.depth<6) ballastSfx(); s.periAuto=false; s.tDepth=Math.round(Math.min((G.layer||130)+15,crushDepth()-8)); say("On descend sous la couche, à "+s.tDepth+" m.","cmd"); };
// ballast / depth
// depth: presets (Surface/Périscope) + fine steppers
function ballastSfx(){
  if(!G) return;
  if((G._ballastT||0)>G.t-8) return;
  G._ballastT=G.t; play("ballast",.6,false);
}
document.querySelectorAll("[data-set]").forEach(b=>b.onclick=()=>{
  const nd=clamp(+b.dataset.set,0,MAXDEPTH);
  if(nd>G.sub.depth+4 && G.sub.depth<6) ballastSfx();
  G.sub.tDepth=nd;
  if(nd===12 && G.sub.depth>20) voix('sehrohrtiefe');
  G.sub.periAuto = nd===12 && !G.sub.periUp;               // l'immersion périscopique hisse le périscope en arrivant
});
document.querySelectorAll("[data-step]").forEach(b=>{
  let iv=null; const fire=()=>{
    const st=+b.dataset.step;
    if(st>0 && G.sub.depth<6 && G.sub.tDepth<6) ballastSfx();
    G.sub.tDepth=clamp(G.sub.tDepth + st,0,MAXDEPTH); G.sub.periAuto=false; };
  const stop=()=>{ if(iv){clearInterval(iv);iv=null;} };
  b.addEventListener("pointerdown",e=>{ e.preventDefault(); fire(); iv=setInterval(fire,220); });
  ["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,stop));
});
// periscope
$("#bPeri").onclick=function(){
  if(!G||!G.sub) return;
  const s=G.sub;
  if(s.depth<4){ say("En surface, on observe aux jumelles de la passerelle.","cmd"); return; }
  if(!s.periUp && (s.depth>PERISCOPE_DEPTH || s.tDepth>14)){       // trop profond : on y va, il se hissera tout seul
    if(s.periAuto){ s.periAuto=false; s.tDepth=Math.round(s.depth); say("Remontée annulée.","cmd"); return; }
    s.tDepth=12; s.periAuto=true; say("On remonte à 12 m, le périscope suivra dans "+Math.max(3,Math.round(dureePlongee(s)))+" s.","cmd"); return; }
  s.periUp=!s.periUp; s.periAuto=false;
  play("periscope",.6,false); if(s.periUp) voix("sehrohr");
};
// emergency dive & fast blow
$("#bCrash").onclick=()=>{
  if(!G||!G.sub) return; const s=G.sub;
  s.tDepth=Math.max(s.depth,55); s.crashT=400; s.blowT=0; s.periUp=false; s.periAuto=false; play("ballast",.7,false);
  { const d=voix("alarm"); setTimeout(()=>{ if(G&&G.running) klaxon(); },d?d*1000:0); } vibrate([0,90,50,90]); say("PLONGÉE D'URGENCE !","alarm");
};
$("#bBlow").onclick=()=>{
  if(!G||!G.sub) return; const s=G.sub;
  s.tDepth=0; s.blowT=400; s.crashT=0; s.periAuto=false; s.detSpike=(s.detSpike||0)+14;      // roaring air = noise
  voix("auftauchen"); play("chasse",.7,false); vibrate(60); say("Chasse rapide — on remonte !","alarm");
};
$("#bMute").onclick=()=>{ audio(); setMute(!muted); };
document.addEventListener("pointerdown",e=>{ const b=e.target&&e.target.closest&&e.target.closest("button"); if(b && !b.disabled) uiClick(); },true);
setMute(muted);
// collapsible controls
$("#ctlGrip").onclick=()=>{ $("#ctl").classList.toggle("fold"); resize(); };
// compression du temps : elle reste où le joueur la met, même au contact
$("#bTC").onclick=()=>{ TC = TC===1?4:TC===4?8:(TC===8&&OPT.tc16)?16:1; tcUI(); uiClick(); };
function tcUI(){ const b=$("#bTC"); b.textContent=TC+"×"; b.classList.toggle("on",TC>1); }
// deck gun — surfaced only, nearest ship within range; a few shells sink a merchant
function fireGun(){
  if(!G||!G.sub||G.over) return; const s=G.sub;
  if(s.depth>=4){ say("Canon : impossible en plongée.","cmd"); return; }
  if(G.gunT>0) return;
  if(G.shells<=0){ say("Canon : plus d'obus.","cmd"); return; }
  let tgt=null,best=1e9,isStruct=false;
  for(const c of G.contacts){ if(!c.alive) continue;
    const d=dist(s.x,s.y,c.x,c.y); if(d<best){ best=d; tgt=c; isStruct=false; } }
  for(const z of (G.structs||[])){ if(!z.alive) continue;
    const d=dist(s.x,s.y,z.x,z.y); if(d<best){ best=d; tgt=z; isStruct=true; } }
  if(!tgt || best>1600){ say("Canon : aucune cible à portée (1 600 m).","cmd"); return; }
  G.gunT=1.4; G.shells--;
  s.detSpike=(s.detSpike||0)+8; G.det=clamp(G.det+6,0,100);   // gunfire is VERY loud
  if(!play("canon",.9,false)) play("explosion",.35,false,1.7); vibrate(30);
  const pHit=clamp(1-best/1800,0.2,0.9);
  if(Math.random()<pHit){
    tgt.hp=(tgt.hp||4)-1;
    G.explosions.push({x:tgt.x,y:tgt.y,life:0.7,max:0.7});
    if(tgt.hp<=0){
      if(isStruct){
        tgt.alive=false; boom(); flashScreen();
        const nm=tgt.kind==="fuel"?"Dépôt de carburant":tgt.kind==="crane"?"Grues du port":"Batterie côtière";
        if(tgt.kind==="fuel"){ setTimeout(boom,400); setTimeout(boom,900);
          G.explosions.push({x:tgt.x,y:tgt.y,life:5,max:5}); }
        creditTons(tgt.tons); logSink(nm,tgt.tons,tgt.x,tgt.y);
        say(nm+" détruit"+(tgt.kind==="fuel"?" — explosion en chaîne !":" !"),"alarm");
        const M2=G.mission;
        if(M2&&M2.type==="port"&&tgt.kind!=="battery"){ M2.destroyed++;
          if(M2.destroyed>=M2.needS && M2.state==="active"){ M2.state="done"; G._objDone=true; achieve("raid");
            say("Objectifs du raid détruits — repliez-vous !","cmd"); } }
      } else { G._byGun=true; sinkShip(tgt); G._byGun=false; }
    }
    else say("Obus au but ! ("+(isStruct?(tgt.kind==="fuel"?"dépôt":tgt.kind==="crane"?"grues":"batterie"):shipLabel(tgt))+")","cmd");
  } else {
    G.explosions.push({x:tgt.x+(Math.random()-.5)*120,y:tgt.y+(Math.random()-.5)*120,life:0.5,max:0.5});
    say("Gerbe courte — manqué.","cmd");
  }
}
$("#bGun").onclick=fireGun;
// Bold acoustic decoy — submerged only; draws hunters to a false echo for ~40 s
$("#bDecoy").onclick=()=>{
  if(!G||!G.sub||G.over) return; const s=G.sub;
  if(s.depth<8){ say("Leurre : il faut être en plongée.","cmd"); return; }
  if(G.bolds<=0){ say("Plus de leurres Bold.","cmd"); return; }
  G.bolds--; G.decoys.push({x:s.x,y:s.y,t:40});
  say("Leurre Bold largué — rideau de bulles derrière nous.","cmd");
};
function activeDecoy(){ return (G.decoys&&G.decoys.length) ? G.decoys[G.decoys.length-1] : null; }
// silent
$("#bSilent").onclick=function(){
  if(!G||!G.sub) return;
  const s=G.sub;                                               // trois crans : silence à Lente, silence machines arrêtées, fin
  if(!s.silent){ s.silent=true; if(s.spd>0){ s.spd=1; say("Plongée silencieuse engagée, machines lentes. Encore une fois pour tout arrêter.","cmd"); } else say("Plongée silencieuse engagée, machines arrêtées.","cmd"); }
  else if(s.spd>0){ s.spd=0; G.courseTgt=null; say("Machines stoppées. Plus un bruit.","cmd","li"); }
  else { s.silent=false; s.spd=1; say("Fin du silence, machines en avant lente.","cmd","li"); }
};
// --- torpedo firing : 4 bow tubes, reserve reloads, optional TDC lead ---
function loadedTubes(){ return G.sub.tubes.filter(t=>t.loaded).length; }
function torpRemaining(){ return G.sub.tubes.filter(t=>t.loaded||(t.rt>0&&t.rt<1e6)).length + G.sub.reserve; }
function launchTorp(aim){
  const s=G.sub;
  const r=Math.random();
  const fm=(G.mod&&G.mod.faulty)?2:1;
  const tx=Math.min(0.45,tauxRates(anneeJeu())*fm);
  const fault = G.scenario.ecole ? null : r<tx*0.36 ? "premature" : (r<tx ? "dud" : null);   // jamais de raté pendant la leçon ; sinon selon l'année, un tiers trop tôt, deux tiers sans exploser (×2 « capricieuses »)
  const noSol = !(s.tdc.on&&s.tdc.valid) && !G.solPrev;
  const fat = hasUpg('fat') && noSol;
  const est=estimateRun(aim);
  G.torps.push({x:s.x+Math.cos(aim)*30, y:s.y+Math.sin(aim)*30, ox:s.x, oy:s.y, hdg:aim, hdg0:aim, run:0,
                fault, premAt:500+Math.random()*1600, fat, fatAt:900+Math.random()*700,
                eta:est?est.eta:null, t0:G.t, tgtNm:est?shipName(est.c):null, salvoId:G._salvoId||0, man:!!(s.tdc.on&&s.tdc.valid&&s.tdc.man)});
  if(fat) say("FaT parée : course droite puis recherche en zigzag.","cmd");
  s.detSpike=(s.detSpike||0)+18; G.fired++;
}
// expected torpedo run time: exact from the TDC, else the first hull the bow track will cross
function estimateRun(aim){
  const s=G.sub, t=s.tdc;
  if(t.on && t.valid && t.tgt && t.tgt.alive && t.tau>0 && Math.abs(norm(aim-(s.hdg+t.gyro)))<0.05) return {eta:t.tau, c:t.tgt};
  const ux=Math.cos(aim), uy=Math.sin(aim); let best=null;
  for(const c of G.contacts){ if(!c.alive) continue;
    let rx=c.x-s.x, ry=c.y-s.y, along=rx*ux+ry*uy;
    if(along<=0 || along>TORP_RANGE) continue;
    const tt=along/TORP_SPD, spd=(c.moored||c.sinking)?0:(c.vNow!=null?c.vNow:c.spd)*KN;
    rx+=Math.cos(c.hdg)*spd*tt; ry+=Math.sin(c.hdg)*spd*tt; along=rx*ux+ry*uy;
    const lat=Math.abs(rx*uy-ry*ux);
    if(lat<110 && along>0 && (!best || along<best.along)) best={along,c};
  }
  return best ? {eta:best.along/TORP_SPD, c:best.c} : null;
}
function firingAim(){
  const s=G.sub, t=s.tdc;
  if(t.on && t.valid) return s.hdg + t.gyro;   // TDC computes a gyro angle (lead)
  return s.hdg;                                 // otherwise straight down the bow axis
}
function fireOne(){
  if(!G||!G.sub||G.over) return;
  audio(); const s=G.sub;
  if(s.depth>20){ say("Lancement impossible : remonte sous 20 m.","cmd"); return; }
  const tube=s.tubes.find((t,i2)=>t.loaded && i2!==G.dmgTube);
  if(!tube){ say(G.dmgTube!=null && s.tubes.some(t=>t.loaded) ? "Le seul tube chargé est déformé — impossible de tirer." : "Tous les tubes sont vides.","cmd"); return; }
  launchTorp(firingAim());
  tube.loaded=false; startReload(tube);
  say("Torpille lancée !"+(s.tdc.on&&s.tdc.valid?" (solution TDC)":""),"alarm"); launchSfx(); voix("los"); vibrate(35);
  updateFireBtn();
}
function fireT5(){
  const s=G.sub;
  if(!(s.periUp && s.peri>0.7 && s.depth<=PERISCOPE_DEPTH) && s.depth>=4){ say("T5 : périscope ou surface requis.","cmd"); return; }
  if(loadedTubes()<1){ say("Aucun tube paré.","cmd"); return; }
  let tgt=null,bd=1e9; for(const c of G.contacts){ if(c.alive&&c.type==="escort"){ const d=dist(s.x,s.y,c.x,c.y); if(d<bd){bd=d;tgt=c;} } }
  if(!tgt){ say("T5 : aucune escorte à poursuivre.","cmd"); return; }
  const ti=s.tubes.findIndex((t,i2)=>t.loaded && i2!==G.dmgTube);
  if(ti<0){ say("Le seul tube chargé est déformé — impossible de tirer.","cmd"); return; }
  s.tubes[ti].loaded=false; startReload(s.tubes[ti]);
  G.fired++; s.detSpike=(s.detSpike||0)+6;
  G.torps.push({x:s.x+Math.cos(s.hdg)*30,y:s.y+Math.sin(s.hdg)*30,ox:s.x,oy:s.y,hdg:s.hdg,run:0,dead:false,fault:null,premAt:9e9,homing:tgt});
  say("Torpille acoustique T5 lancée — elle chasse l'escorte !","alarm"); launchSfx();
}
function fireSalvo(){
  if(!G||!G.sub||G.over) return;
  audio(); const s=G.sub;
  if(s.depth>20){ say("Lancement impossible : remonte sous 20 m.","cmd"); return; }
  const ready=s.tubes.filter((t,i2)=>t.loaded && i2!==G.dmgTube);
  if(!ready.length){ say("Tous les tubes sont vides.","cmd"); return; }
  const base=firingAim(), n=ready.length; G._salvoId=(G._salvoId||0)+1;
  ready.forEach((tube,i)=>{
    const spread=(i-(n-1)/2)*0.018;            // small fan
    launchTorp(base+spread); tube.loaded=false; startReload(tube);
  });
  G._salvoId=0;
  say("SALVE de "+n+" torpilles !","alarm"); launchSfx(); voix("salve")||voix("los");
  updateFireBtn();
}
function startReload(tube){
  if(G.sub.reserve>0){ G.sub.reserve--; tube.rt=RELOAD*(1-0.06*comp("iwo")); } else { tube.rt=0; } // no reload if reserve empty
}
function updateTDC(dt){
  const s=G.sub, t=s.tdc;
  if(!t.on || !t.tgt || !t.tgt.alive){ t.valid=false; t.man=null; if(t.on&&t.tgt&&!t.tgt.alive){t.on=false;t.tgt=null;} return; }
  const c=t.tgt, m=manuel()?manSuit(t,dt||0):(t.man=null);                   // tir manuel : le calcul part des mesures, pas du vrai navire
  t.brg=angTo(s.x,s.y,c.x,c.y); t.rng=m?manDist(m):dist(s.x,s.y,c.x,c.y);
  t.crs=m?m.hdg:c.hdg; t.spd=m?m.v:c.moored?0:(c.vNow!=null?c.vNow:c.spd);
  // intercept solution: aim so torpedo (speed St) meets target moving at Vt
  const St=TORP_SPD;
  const Rx=(m?m.px:c.x)-s.x, Ry=(m?m.py:c.y)-s.y;
  const Vx=Math.cos(t.crs)*t.spd*KN, Vy=Math.sin(t.crs)*t.spd*KN;
  const a=Vx*Vx+Vy*Vy-St*St, b=2*(Rx*Vx+Ry*Vy), cc=Rx*Rx+Ry*Ry;
  let tau=-1;
  if(Math.abs(a)<1e-4){ if(Math.abs(b)>1e-4) tau=-cc/b; }
  else { const disc=b*b-4*a*cc; if(disc>=0){ const sq=Math.sqrt(disc);
    const t1=(-b+sq)/(2*a), t2=(-b-sq)/(2*a);
    tau=Math.min(...[t1,t2].filter(x=>x>0)); if(!isFinite(tau)) tau=-1; } }
  if(tau>0){
    const aimX=Rx+Vx*tau, aimY=Ry+Vy*tau;
    const aim=Math.atan2(aimY,aimX);
    t.gyro=norm(aim-s.hdg); t.tau=tau;
    t.valid = t.rng<TORP_RANGE && Math.abs(t.gyro)<=100*D2R;
  } else { t.valid=false; }
}
$("#bFire").onclick=fireOne;
$("#bSalvo").onclick=fireSalvo;
$("#bT5").onclick=()=>{ if(G&&G.sub&&!G.over){ fireT5(); updateFireBtn(); } };
const tubesPares=()=>G.sub.tubes.filter((t,i)=>t.loaded&&i!==G.dmgTube).length;
function updateFireBtn(){
  const n=tubesPares();
  $("#bFire").disabled=n<1; $("#bSalvo").disabled=n<2;
  $("#bT5").disabled=n<1; $("#bT5").classList.toggle("hide",!hasUpg("t5"));
}
// TDC acquire / release (lock the target under the crosshair)
function toggleTDC(){
  if(!G||!G.sub) return;
  const s=G.sub, t=s.tdc;
  if(t.on){ t.on=false; t.tgt=null; t.valid=false; say("TDC désengagé.","cmd"); return; }
  if(!(s.periUp && s.peri>0.7 && s.depth<=PERISCOPE_DEPTH) && s.depth>=4){ say("Périscope (ou passerelle en surface) requis pour acquérir.","cmd"); return; }
  // find a visible target nearest the crosshair (scope bearing)
  const visR=currentVisRange(); let best=null,br=0.2;
  for(const c of G.contacts){ if(!c.alive)continue;
    const rel=Math.abs(norm(angTo(s.x,s.y,c.x,c.y)-s.scope)), dM=dist(s.x,s.y,c.x,c.y);
    if(dM>visR) continue; if(rel<br){ br=rel; best=c; } }
  if(!best){ say("Aucune cible dans le réticule.","cmd"); return; }
  t.on=true; t.tgt=best; suivre(best); say("TDC : cible acquise.","cmd");
  { const m=dist(best.x,best.y,s.x,s.y); voix(m>700&&m<900?"ziel800":"ziel"); }
}
// keyboard
addEventListener("keydown",e=>{
  if(!G||!G.sub||G.over) return;
  const k=e.key.toLowerCase();
  if(k==="arrowleft"||k==="q") rud=-1;
  else if(k==="arrowright"||k==="d") rud=1;
  else if(k==="arrowdown"||k==="s"){ G.sub.tDepth=clamp(G.sub.tDepth+15,0,MAXDEPTH); }
  else if(k==="arrowup"||k==="z"){ G.sub.tDepth=clamp(G.sub.tDepth-15,0,MAXDEPTH); }
  else if(k===" "){ e.preventDefault(); fireOne(); }
  else if(k==="t"){ fireSalvo(); }
  else if(k==="l"){ toggleTDC(); }
  else if(k==="p"){ $("#bPeri").click(); }
  else if(k===","){ G.scopeRot=-1; }
  else if(k==="."){ G.scopeRot=1; }
});
addEventListener("keyup",e=>{
  if(!G||!G.sub) return;
  const k=e.key.toLowerCase();
  if(["arrowleft","arrowright","q","d"].includes(k)) rud=0;
  if([",","."].includes(k)) G.scopeRot=0;
});

