"use strict";
/* ---------- environment : weather + time of day ---------- */
const VIS_BASE=WORLD*1.15;          // clear-day visual range (m)
const HORIZON_PONT=7800, HORIZON_PERI=5400;
const HYDRO_BASE=5200;              // passive sonar reach (m)
const WEATHERS=[
  {id:"clear", name:"Ciel clair",      vis:1.00, sea:0.15, fog:0.00},
  {id:"haze",  name:"Brume",           vis:0.55, sea:0.25, fog:0.30},
  {id:"fog",   name:"Brouillard",      vis:0.26, sea:0.20, fog:0.75},
  {id:"rain",  name:"Pluie",           vis:0.48, sea:0.45, fog:0.35},
  {id:"storm", name:"Gros temps",      vis:0.40, sea:0.85, fog:0.30},
];
function todInfo(h){
  h=((h%24)+24)%24;
  const mo=(typeof G!=="undefined"&&G)?(G.moon==null?0.5:G.moon):0.5, N=0.06+mo*0.26;
  // light follows the sun smoothly — no sudden drop at 18:00
  const P=[[0,N],[4.5,N],[6,0.5],[7.5,1],[17.5,1],[18.75,0.55],[20,0.30],[21.5,N],[24,N]];
  let light=N;
  for(let i=0;i<P.length-1;i++) if(h>=P[i][0] && h<=P[i+1][0]){ const f=(h-P[i][0])/(P[i+1][0]-P[i][0]); light=P[i][1]+(P[i+1][1]-P[i][1])*f; break; }
  const label = (h<5||h>=21) ? (mo>0.7?"Nuit (pleine lune)":mo<0.25?"Nuit sans lune":"Nuit")
    : h<7?"Aube" : h<18?"Jour" : h<19.5?"Crépuscule" : "Soir";
  return {label, light};
}
function currentVisRange(){
  const w=G.env.weather, t=todInfo(G.env.clock);
  const vis = G.env.visCur!=null ? G.env.visCur : w.vis;
  let l=t.light;
  if(G.scenario && G.scenario.drumbeat && l<0.45) l=0.45;                 // ships silhouetted against the city glow
  if(G.sub && G.sub.scopeType==='obs' && l<0.5) l=Math.min(0.5,l*1.6);   // big observation scope gathers light
  return clamp(VIS_BASE*vis*l, 650, G.sub&&G.sub.depth<4?HORIZON_PONT:HORIZON_PERI);      // la courbure de la mer cache les coques, plus tôt au ras de l'eau
}
function grid(x,y){
  const fx=clamp(x/WORLD,0,0.9999), fy=clamp(y/WORLD,0,0.9999);
  const col="ABCDEFGH"[Math.floor(fx*8)], row=Math.floor(fy*8)+1;
  const sx=Math.floor((fx*8%1)*9)+1, sy=Math.floor((fy*8%1)*9)+1;   // Kriegsmarine-style sub-square
  return "B"+col+" "+row+sx+sy;
}

/* ---------- radio intelligence (uncertain, sometimes false) ---------- */
function aliveMerch(){ return G.contacts.filter(c=>c.type==="cargo"&&c.alive&&!c.withdraw); }
function centroid(a){ return {x:a.reduce((s,k)=>s+k.x,0)/a.length, y:a.reduce((s,k)=>s+k.y,0)/a.length}; }
// En plongée, aucune réception : le message attend que le bateau soit en surface (un seul rapport de convoi en attente, le plus récent compte)
const enOndes=()=>G.sub.depth<4;
function radioAttend(m){
  G.radioQ=G.radioQ||[]; if(!(m.rapport&&G.radioQ.some(q=>q.rapport))&&G.radioQ.length<3) G.radioQ.push(m);
  if(!G.sourd){ G.sourd=true; say("Radio coupée en plongée. À l'heure des émissions, il faudra être en surface.","cmd"); }
}
function radioDit(txt){ if(enOndes()) say(txt,"cmd"); else radioAttend({txt}); }
function updateRadio(dt){
  if(!enOndes()){ G.radioQT=14; return; }                       // le temps de brancher l'antenne
  if(!G.radioQ||!G.radioQ.length) return;
  G.radioQT=(G.radioQT==null?14:G.radioQT)-dt; if(G.radioQT>0) return;
  G.radioQT=28; const m=G.radioQ.shift(); G.sourd=false; if(m.rapport) radioReport(); else say(m.txt,"cmd");
}
function radioReport(depart){
  if(!enOndes()&&!depart){ radioAttend({rapport:true}); return; }
  const m=aliveMerch();
  const sur=depart||G.radioSure, bogus = m.length===0 || (!sur&&Math.random()<0.22);      // le premier rapport est toujours vrai
  let x,y,course;
  if(!bogus){
    const c=centroid(m), err=G.radioSure?250:depart?700:900+Math.random()*800;
    x=clamp(c.x+(Math.random()-.5)*err,200,WORLD-200);
    y=clamp(c.y+(Math.random()-.5)*err,200,WORLD-200);
    course=m[0].hdg+(Math.random()-.5)*0.7;
  } else {
    x=Math.random()*WORLD; y=Math.random()*WORLD; course=Math.random()*TAU;
  }
  G.intel.push({x,y,course,time:G.t,r:G.radioSure&&!bogus?450:800+Math.random()*600});
  if(G.intel.length>4) G.intel.shift();
  say(depart&&!enOndes()?"Dernier message reçu avant la plongée : convoi, secteur "+grid(x,y)+".":"Radio B.d.U. : convoi signalé secteur "+grid(x,y)+".","cmd");
  if(depart&&!bogus&&G.scenario.merchants) conseilRoute(x,y,course);
}

/* ---------- passive sonar (hydrophone) — bearings only ---------- */
let hydroT=0;
function updateEvents(dt){
  if(G.over) return;
  if(G.engineFail>0){
    G.engineFail-=dt;
    if(G.engineFail<=0) say("Machines réparées — pleine puissance disponible.","cmd");
  }
  if(G.scenario.duel) return;
  G.evtT-=dt;
  if(G.evtT>0 || G.evtCount>=3) return;
  G.evtT=160+Math.random()*180; 
  const s=G.sub, esc=G.contacts.filter(c=>c.alive&&c.type==="escort").length;
  const pool=[];
  if(G.phase==="attack" && G.merchSunk>0 && esc>0 && esc<3) pool.push("renfort");
  pool.push("meteo");
  if(G.phase==="transit") pool.push("intel");
  if(!pool.length) return;
  const ev=pool[Math.floor(Math.random()*pool.length)];
  G.evtCount++;
  if(ev==="renfort"){
    const m=G.contacts.find(c=>c.alive&&c.type==="cargo")||s;
    const edge=Math.random()<0.5;
    const ex=edge?(Math.random()<0.5?80:WORLD-80):clamp(m.x+(Math.random()-.5)*3000,80,WORLD-80);
    const ey=edge?clamp(m.y+(Math.random()-.5)*3000,80,WORLD-80):(Math.random()<0.5?80:WORLD-80);
    G.contacts.push({type:"escort", x:ex, y:ey, hdg:angTo(ex,ey,m.x,m.y), spd:7,
      alive:true, state:"patrol", fixT:0, dcT:0, lkx:0, lky:0, px:0, py:0, hp:6, tons:1300});
    say("Hydrophone : hélices RAPIDES en approche — une escorte rejoint le convoi !","alarm");
  } else if(ev==="meteo"){
    const cur=G.env.weather.id;
    const next = (cur==="fog"||cur==="storm") ? WEATHERS[0] : WEATHERS[2+Math.floor(Math.random()*2)];
    G.env.weather=next;
    say(next.id==="clear" ? "Le temps se lève — visibilité en hausse… pour tout le monde."
        : "La météo se dégrade : "+next.name.toLowerCase()+". Bonne couverture pour approcher.","cmd");
  } else if(ev==="intel"){
    G.nextConvoyT=Math.min(G.nextConvoyT||30, 12);
    radioReport();
    if(enOndes()) say("Radio BdU : convoi signalé à proximité — route d'interception favorable !","cmd");
  }
}
function updateMission(dt){
  const M=G.mission; if(!M) return;
  const s=G.sub;
  if(G.missionAnnT>0){
    G.missionAnnT-=dt;
    if(G.missionAnnT<=0&&!enOndes()){ G.missionAnnT=14; if(!G.sourd) radioAttend({rapport:true}); }      // l'ordre arrivera en surface
    else if(G.missionAnnT<=0){
      if(M.type==="troop") say("Radio BdU : un TRANSPORT DE TROUPES voyage dans le convoi. Priorité absolue — prime au tonnage.","cmd");
      else if(M.type==="weather") say("Radio BdU : rapport météo exigé au point marqué sur la carte. Émission en SURFACE, 2 minutes.","cmd");
      else if(M.type==="straggler"){
        say("Radio BdU : un cargo isolé, traînard d'un convoi, est signalé dans le secteur. Proie facile… en principe.","cmd");
        if(!M.spawned){ M.spawned=true; M.state="active";
          const a=Math.random()*TAU, d=2600+Math.random()*900;
          const x=clamp(s.x+Math.cos(a)*d,120,WORLD-120), y=clamp(s.y+Math.sin(a)*d,120,WORLD-120);
          G.contacts.push({type:"cargo", kind:M.qship?"qship":"liberty", straggler:true,
            x,y, hdg:Math.random()*TAU, spd:3.5, alive:true, fled:false, hp:4,
            tons:6000+Math.floor(Math.random()*3)*1000, gunT:0});
        }
      }
      if(M.type==="weather") M.state="active";
    }
  }
  // weather report: hold position on the surface at the mark
  if(M.type==="weather" && M.state==="active"){
    const dM=dist(s.x,s.y,M.x,M.y);
    if(dM<250 && s.depth<4){
      if(M.t===120) say("Au point météo — émission en cours, restez en surface !","cmd");
      M.t-=dt;
      if(M.t<=0){ missionDone("Rapport météo transmis au BdU."); }
    } else if(M.t<120 && M.t>0){ sayOnce("wx","Émission interrompue — revenez au point, en surface.","cmd"); }
  }
  // commando landing: hold dead-still on the surface at the beach mark, at night
  if(M.type==="commando" && M.state==="active"){
    const dM=dist(s.x,s.y,M.x,M.y);
    if(dM<380 && s.depth<4 && s.vel<0.8){
      if(M.t===90) say("Au point de débarquement — canot à l'eau, restez immobile !","cmd");
      M.t-=dt;
      if(M.t<=0){ missionDone("Équipe débarquée sans encombre. Repli !"); }
    } else if(M.t<90 && M.t>0){ sayOnce("cmdo","Mise à l'eau interrompue — surface, machines stoppées, au point marqué.","cmd"); }
  }
  // milk cow: refuel & rearm alongside the U-tanker
  if(M.type==="milk" && G.milk && !G.milk.done){
    const dM=dist(s.x,s.y,G.milk.x,G.milk.y);
    if(dM<220 && s.depth<4 && s.vel<0.8){
      if(G.milk.t===60) say("À couple du U-tanker — transbordement en cours, restez en surface !","cmd");
      G.milk.t-=dt;
      if(G.milk.t<=0){
        G.milk.done=true; M.state="done"; G._objDone=true; achieve("vache");
        s.batt=100; s.air=100; s.fuel=100; s.hull=Math.max(s.hull,85); s.reserve=hasUpg('typeIX')?16:10;
        for(const tb of s.tubes){ tb.loaded=true; tb.rt=0; }
        G.shells=60; G.bolds=4;
        say("Ravitaillement terminé : torpilles, obus, air, batterie — tout est plein !","cmd");
        G.scenario={...G.scenario, milk:false, air:true, merchants:4, escorts:escortesAn({merchants:4,escorts:2},anneeJeu())[1], need:2};
        G.phase="transit"; G.nextConvoyT=25;
        say("BdU : un convoi approche du secteur — bonne chasse.","cmd");
      }
    } else if(G.milk.t<60 && G.milk.t>0){ sayOnce("milk","Transbordement interrompu — revenez à couple, en surface.","cmd"); }
  }
  // Survive: the clock is the objective
  if(M.type==="survive" && M.state==="active"){
    M.t-=dt;
    const esc=G.contacts.some(c=>c.alive&&c.type==="escort");
    if(!esc){ missionDone("Toutes les escortes sont au fond — citation exceptionnelle !"); G.phase="transit"; G.nextConvoyT=1e9; }
    else if(M.t<=0){
      missionDone("Dix minutes — ils rentrent bredouilles. Vous leur avez échappé !");
      for(const c of G.contacts){ if(c.alive){ c.withdraw=true; c.state="patrol"; } }
      G.phase="transit"; G.nextConvoyT=1e9; G.det=0;
      say("Rentrez à la base (Carte, Menu, « Rentrer au port ») pour clore la patrouille.","cmd");
    }
    else if(Math.ceil(M.t)%600===0) sayOnce("sv"+Math.ceil(M.t),"Tenez bon — encore "+Math.ceil(M.t/60/4)+" min (temps réel).","cmd");
  }
  // Prüfstand XII: tow the barge to the mark, surface, erect & fire the V2
  if(M.type==="v2" && M.state==="active"){
    const dM=dist(s.x,s.y,M.x,M.y);
    if(dM<300 && s.depth<4 && s.vel<0.8 && !(G.remorque>0)){
      if(M.t===120) say("Au point de tir — ballastage du conteneur, mise à feu en préparation…","cmd");
      M.t-=dt;
      if(M.t<=0){
        boom(); flashScreen(); vibrate([0,200,80,200]);
        G.explosions.push({x:s.x+300,y:s.y,life:4,max:4});
        missionDone("LANCEMENT ! La V2 s'arrache de l'Atlantique, cap à l'ouest. L'Histoire retiendra… peut-être.");
      }
    } else if(M.t<120 && M.t>0){ sayOnce("v2i","Compte à rebours interrompu — surface, stoppé, au point de tir.","cmd"); }
  }
  // minelaying: creep through the marked channel, submerged & slow — a mine drops every few seconds
  if(M.type==="minelay" && M.state==="active"){
    const dM=dist(s.x,s.y,M.x,M.y);
    if(dM<520 && s.depth>=8 && s.depth<=40 && s.vel<3.2){
      M.layT-=dt;
      if(M.layT<=0){
        M.layT=8; M.laid++;
        G.mines.push({x:s.x,y:s.y,live:true,friendly:true});
        say("Mine mouillée ("+M.laid+"/"+M.needM+").","cmd"); vibrate(25);
        if(M.laid>=M.needM){
          missionDone("Champ posé dans le chenal. Repli !");
          M.victimT=50+Math.random()*70;
        }
      }
    } else if(M.laid>0 && M.laid<M.needM){ sayOnce("mlay","Hors du chenal — revenez dans la zone (8–40 m, lent).","cmd"); }
  }
  if(M.type==="minelay" && M.state==="done" && M.victimT>0){
    M.victimT-=dt;
    if(M.victimT<=0){
      const mn=G.mines.find(m2=>m2.friendly&&m2.live);
      if(mn){ mn.live=false; boom(); G.explosions.push({x:mn.x,y:mn.y,life:3,max:3});
        creditTons(5200); logSink("Cargo (sur vos mines)",5200,mn.x,mn.y);
        say("Détonation dans le chenal — un cargo vient de sauter sur vos mines ! (+5 200 t)","alarm"); }
    }
  }
  // port raid: coastal battery returns fire; structures die to the deck gun
  if(M.type==="port" && M.state==="active"){
    const bat=(G.structs||[]).find(z=>z.kind==="battery"&&z.alive);
    if(bat && s.depth<4){
      const dM=dist(s.x,s.y,bat.x,bat.y);
      if(dM<1900){
        bat.gunT-=dt;
        if(bat.gunT<=0){ bat.gunT=3.4; play("explosion",.3,false,1.8);
          sayOnce("batt2","La batterie côtière ouvre le feu !","alarm");
          if(Math.random()<clamp(1-dM/2100,0.2,0.7)){ s.hull-=4+Math.random()*4; flashScreen(); vibrate(90); } }
      }
    }
  }
  // Q-ship: the "easy prey" opens fire when you close in on the surface
  if(M.type==="straggler" && M.state==="active"){
    const q=G.contacts.find(c=>c.straggler&&c.alive);
    if(q && M.qship){
      const dM=dist(s.x,s.y,q.x,q.y);
      if(s.depth<4 && dM<1100){
        if(!q.revealed){ q.revealed=true;
          say("Les panneaux tombent — c'est un NAVIRE-PIÈGE ! Il ouvre le feu !","alarm"); vibrate([0,120,60,120]); }
        q.gunT-=dt;
        if(q.gunT<=0){ q.gunT=2.2; play("explosion",.3,false,1.8);
          const pHit=clamp(1-dM/1300,0.25,0.85);
          if(Math.random()<pHit){ s.hull-=4+Math.random()*5; flashScreen(); vibrate(80);
            say("Coup au but ennemi ! Plongez !","alarm"); } }
      }
    }
  }
}
function missionOrderText(M){
  if(!M) return null;
  return ({troop:"ORDRE : couler le TRANSPORT de troupes du convoi",
    weather:"ORDRE : rapport météo au point marqué (surface, 2 min)",
    commando:"ORDRE : déposer l'équipe au point marqué (surface, stoppé)",
    milk:"ORDRE : rallier le U-tanker (surface, à couple)",
    minelay:"ORDRE : mouiller 8 mines dans le chenal (8–40 m, lent)",
    port:"ORDRE : détruire dépôt et grues au canon (gare à la batterie)",
    v2:"ORDRE : remorquer la V2 au point de tir (surface, stoppé, 2 min)",
    straggler:"ORDRE : couler le cargo isolé signalé"})[M.type]||null;
}
function missionShort(M){
  if(!M) return "—";
  return ({troop:"Couler le transport",weather:"Rapport météo",commando:"Débarquer l'équipe",milk:"Ravitaillement",
    minelay:"Minage du chenal",port:"Raid sur le port",v2:"Tir de la V2",straggler:"Cargo isolé",survive:"Survivre 10 min"})[M.type]||"—";
}
function missionDone(txt){
  const M=G.mission; M.state="done";
  if(["commando","minelay","v2","survive","milk","port"].includes(M.type)) G._objDone=true;
  ({commando:"commando",minelay:"mines",v2:"v2",survive:"survivant",milk:"vache"})[M.type] && achieve(({commando:"commando",minelay:"mines",v2:"v2",survive:"survivant",milk:"vache"})[M.type]);
  say(txt+" Prime : "+M.prime.toLocaleString("fr")+" t.","cmd");
  creditTons(M.prime); logSink("Prime BdU",M.prime,G.sub.x,G.sub.y);
}
function updateAllies(dt){
  for(const a of (G.allies||[])){
    // shadow the nearest live merchant, then loose a torpedo now and then
    let tgt=null,bd=1e9;
    for(const c of G.contacts){ if(c.alive&&c.type==="cargo"&&!c.loner&&!c.sinking){ const d=dist(a.x,a.y,c.x,c.y); if(d<bd){bd=d;tgt=c;} } }
    if(!tgt){ a.hdg=norm(a.hdg+0.02*dt); a.x+=Math.cos(a.hdg)*a.spd*KN*dt; a.y+=Math.sin(a.hdg)*a.spd*KN*dt; continue; }
    const want=angTo(a.x,a.y,tgt.x,tgt.y);
    a.hdg=norm(a.hdg+clamp(norm(want-a.hdg),-0.06*dt,0.06*dt));
    const hold = bd<1500;                            // keep attack distance
    a.x+=Math.cos(a.hdg)*(hold?a.spd*0.4:a.spd)*KN*dt;
    a.y+=Math.sin(a.hdg)*(hold?a.spd*0.4:a.spd)*KN*dt;
    a.torpT-=dt;
    if(a.torpT<=0 && bd<2400 && (G.allySunk||0)<2){            // la meute aide : deux navires au plus, le reste est pour vous
      a.torpT=170+Math.random()*170;
      const rate=Math.random()<0.5;
      G.torps.push({x:a.x,y:a.y,hdg:angTo(a.x,a.y,tgt.x,tgt.y)+(rate?(Math.random()<.5?1:-1)*0.22:0),run:0,dead:false,
        fault:null,premAt:9e9,ally:true});
      say("U-"+a.num+" attaque !","cmd");
    }
  }
}
function updateHydrophone(dt){
  hydroT-=dt; if(hydroT>0) return; hydroT=0.5;
  if(G.sound&&G.sound.some(k=>k.type==='cargo'&&k.strong)&&!G._vF){ G._vF=1; voix('frachter'); }
  G.sound=[];
  const s=G.sub;
  if(s.depth<4){ return; }                       // surfaced: own wash drowns the hydrophone
  const range=clamp((HYDRO_BASE - s.vel*520)*(1-G.env.weather.sea*0.45)*(hasUpg('hydro2')?1.25:1)*(1+0.06*comp('horcher')), 700, HYDRO_BASE*1.3);
  for(const c of G.contacts){
    if(!c.alive) continue;
    const dM=dist(s.x,s.y,c.x,c.y);
    if(dM>range) continue;
    if(c.berr===undefined) c.berr=0;
    c.berr=clamp(c.berr+(Math.random()-.5)*0.03,-0.18,0.18);  // slowly drifting bearing error
    const err=((dM/range)*0.14 + G.env.weather.sea*0.05)*(hasUpg('hydro2')?0.55:1)*(1-0.1*comp('horcher'));
    const tb=angTo(s.x,s.y,c.x,c.y);
    G.sound.push({b:tb+c.berr*err*6, tb, strong:dM<2300, type:c.type});
  }
  for(const wl of (G.whales||[])){
    const dM=dist(s.x,s.y,wl.x,wl.y);
    if(dM>range*0.7) continue;
    if(dM<550){ sayOnce("whale","Hydrophone : « Contact… non. Chant de baleine, Herr Kaleun. »","cmd"); continue; }
    const tb=angTo(s.x,s.y,wl.x,wl.y);
    G.sound.push({b:tb+(Math.random()-.5)*0.2, tb, strong:false, type:"whale"});
  }
}
// audible hydrophone: propeller beats swell as a contact nears the LISTENING bearing
function hydroAudio(){
  if(!loops||!loops.helices.rate) return;
  const s=G.sub, ac=AC;
  const listening = s.depth>=4 && s.vel<3.2;      // must be submerged and fairly quiet to listen
  let bestGain=0, bestRate=0.85, bestC=null;
  if(listening){
    const range=clamp((HYDRO_BASE - s.vel*520)*(1-G.env.weather.sea*0.45)*(hasUpg('hydro2')?1.25:1), 700, HYDRO_BASE*1.3);
    for(const c of G.contacts){ if(!c.alive||c.type==="escort") continue;
      const dM=dist(s.x,s.y,c.x,c.y); if(dM>range) continue;
      const align=Math.abs(norm(angTo(s.x,s.y,c.x,c.y)-s.hydro));   // 0 = dead on the listening bearing
      const dir=clamp(1-align/0.9,0,1);                              // narrow beam
      const prox=clamp(1-dM/range,0,1);
      const g=dir*(0.12+prox*0.5);
      if(g>bestGain){ bestGain=g; bestC=c; bestRate=0.75+prox*0.9; }          // closer → faster beats
    }
  }
  const P=(k,o)=>{ if(loops[k].pan) loops[k].pan.setTargetAtTime(cote(o),ac.currentTime,.3); };
  loops.helices.gain.setTargetAtTime(bestGain*1.5, ac.currentTime, .25);
  loops.helices.rate.setTargetAtTime(bestRate, ac.currentTime, .3); if(bestC) P("helices",bestC);
  // les hélices rapides de l'escorte s'entendent à travers la coque quand elle approche
  let near=1e9, fast=0, ne=null;
  for(const c of (G.contacts||[])){ if(!c.alive||c.type!=="escort") continue;
    const d=dist(s.x,s.y,c.x,c.y); if(d<near){ near=d; ne=c; fast=c.state==="hunt"?1:0.5; } }
  const prox=clamp(1-near/3200,0,1), H=loops.helices_escorte;
  H.gain.setTargetAtTime(s.depth>=4?prox*prox*1.3*(0.6+fast*0.4):0, ac.currentTime,.4);
  if(H.rate) H.rate.setTargetAtTime((SND.helices_escorte?0.85:1.15)+prox*0.35+fast*0.1, ac.currentTime,.5);
  if(ne) P("helices_escorte",ne);
}

/* ---------- scenarios ---------- */
function anneeJeu(){ return (G&&G.scenario&&(G.scenario.campYear||G.scenario.an))||1942; }
// le bateau de l'année, toujours un type VII réel et en service à cette date : U-46 (nov. 1938), U-552 (4 déc. 1940, à l'instruction dès avril 1944), U-995 (sept. 1943, au front en juin 1944)
const numeroBateau=an=>an<=1940?"46":an<=1943?"552":"995";
const seul=()=>!!(G&&G.scenario&&G.scenario.biber);           // le Biber : un seul homme à bord
// navires CAM : premier convoi le 28 mai 1941 ; retirés des convois d'Amérique du Nord (HX, SC) en août 1942, dernier vol sur la route de Freetown le 28 juillet 1943
function camPossible(){ const a=anneeJeu(); if(a<1941||a>1943) return false; const m=G.scenario.jour?G.scenario.jour[1]:(dateBdu(),G.jour[1]), t=a*12+m; return t>=1941*12+6&&t<=(G.scenario.id==="atlantic"?1942*12+8:1943*12+7); }
// la meute : bateaux réels de type VII, en service à cette date
const numerosMeute=an=>an<=1940?[99,101]:an===1941?[96,101]:an===1942?[96,575]:an===1943?[373,575]:[956,997];
// navires d'un convoi HX, moyenne de l'année (1945 : estimation, chiffre de 1944)
const TAILLE_HX={1939:20,1940:38,1941:44,1942:34,1943:56,1944:74}, tailleConvoi=an=>TAILLE_HX[clamp(an,1939,1944)];
const enGros=n=>n<30?"une vingtaine de navires":n<37?"plus de trente navires":n<40?"près de quarante navires":n<50?"plus de quarante navires":n<70?"plus de cinquante navires":"plus de soixante-dix navires";      // en campagne, G.jour n'est posé qu'à la fin de newGame
// part de torpilles défectueuses : 30 à 35 % relevés en Norvège (avril 1940), nette amélioration fin 1942 ; les autres années sont estimées
const tauxRates=an=>an<=1940?0.32:an===1941?0.22:an===1942?0.14:0.07;
// escortes d'un convoi selon l'année, [au moins, au plus] ; 1941 et 1942 gardent le nombre de la mission
const escortesAn=(b,an)=>!b.merchants?[b.escorts,b.escorts]:an<=1940?[1,b.escorts]:[b.escorts+(an>=1943?1:0),b.escorts+(an>=1943?1:0)];      // une seule de plus : à deux, le pilote ne gagnait plus jamais en As
const SCENARIOS=[
  {id:"ecole", an:1941, name:"Première patrouille", ecole:true,
   line:"Un cargo seul. L'équipage vous guide pas à pas, du périscope à la fuite.",
   merchants:0, escorts:0, air:false, need:1, coast:0},
  {id:"wolf", an:1941, name:"Loup solitaire",
   line:"1 cargo · 1 escorte — coulez le cargo.",
   merchants:1, escorts:1, air:false, need:1, coast:0.4},
  {id:"coastal", an:1941, name:"Convoi côtier",
   line:"3 cargos · 1 escorte · côte — coulez-en 2.",
   merchants:3, escorts:1, air:false, need:2, coast:0.95},
  {id:"atlantic", an:1942, name:"Convoi de l'Atlantique",
   line:"Grand convoi, 5 cargos à portée · 2 escortes · aviation — coulez-en 3.",
   merchants:5, escorts:2, air:true, need:3, coast:0.45},
  {id:"meute", an:1942, name:"Meute (Rudeltaktik)",
   line:"Grand convoi, 6 cargos à portée · 2 escortes · 2 U-Boots alliés — coulez-en 4 ensemble.",
   merchants:6, escorts:2, air:false, need:4, coast:0.3, pack:2},
  {id:"scapa", an:1939, name:"Pénétration de mouillage",
   line:"Nuit. Une baie fermée, une vedette dans la passe, un CUIRASSÉ au mouillage.",
   merchants:0, escorts:2, air:false, need:1, coast:0, anchorage:true, night:true},
  {id:"commando", an:1942, name:"Opération commando",
   line:"Nuit. Déposer une équipe sur la plage marquée — sans se faire voir.",
   merchants:0, escorts:1, air:false, need:0, coast:1, commando:true, night:true},
  {id:"milchkuh", an:1942, name:"Vache à lait (Type XIV)",
   line:"Rallier le U-tanker au point de RDV, ravitailler… sous menace aérienne (Enigma est lu).",
   merchants:0, escorts:0, air:true, need:0, coast:0, milk:true},
  {id:"drumbeat", an:1942, name:"Opération Paukenschlag",
   line:"Janvier 1942, côte américaine : les villes brillent, les cargos passent devant, feux allumés.",
   merchants:0, escorts:0, air:false, need:3, coast:1, night:true, drumbeat:true},
  {id:"survive", an:1943, name:"Survivre",
   line:"Repéré. Trois escortes sur vous, l'aviation en l'air. Tenez 10 minutes.",
   merchants:0, escorts:3, air:true, need:0, survive:true},
  {id:"minelay", an:1940, name:"Mouillage de mines",
   line:"Nuit. Poser 8 mines dans le chenal balisé du port — un patrouilleur rôde.",
   merchants:0, escorts:1, air:false, need:0, coast:1, minelay:true, night:true},
  {id:"port", an:1942, name:"Attaque de port",
   line:"Nuit. Rade ennemie : navires au mouillage, dépôt de carburant, batterie côtière.",
   merchants:0, escorts:1, air:false, need:0, coast:1, port:true, night:true},
  {id:"river", an:1942, name:"Golfe du Saint-Laurent",
   line:"Chenal étroit, fond 30–60 m, courant, trafic sans escorte… mais l'aviation veille.",
   merchants:0, escorts:0, air:true, need:2, coast:0, river:true},
  {id:"v2", an:1944, name:"Opération Prüfstand XII", lockTons:100000,
   line:"Remorquer le conteneur V2 jusqu'au point de tir. Lent, traqué, historique… presque.",
   merchants:0, escorts:1, air:true, need:0, coast:0, v2:true},
  {id:"biber", an:1944, name:"Biber (sous-marin de poche)",
   line:"Seul à bord. Deux torpilles, 20 m de fond max, très peu d'air. Un cargo au mouillage.",
   merchants:0, escorts:1, air:false, need:1, coast:1, biber:true, night:true},
  {id:"duel", an:1942, name:"Duel au mort",
   line:"Vous contre un destroyer tenace. Coulez-le ou disparaissez.",
   merchants:0, escorts:1, air:false, need:0, coast:0.25, duel:true},
];

