"use strict";
/* ---------- distinctions (achievements) ---------- */
const ACH=[
  {id:"premier",  ic:"🎯", t:"Premier sang",          d:"Couler votre premier navire."},
  {id:"brasier",  ic:"🔥", t:"Brasier",               d:"Couler un pétrolier."},
  {id:"tueur",    ic:"⚔",  t:"Tueur d'escortes",      d:"Couler une corvette ou un destroyer."},
  {id:"sniper",   ic:"🎖", t:"Tir au jugé",           d:"Toucher une cible à plus de 2 500 m."},
  {id:"manuel",   ic:"📐", t:"L'œil du commandant",   d:"Toucher une cible en tir manuel."},
  {id:"double",   ic:"✌",  t:"Coup double",           d:"Deux coups au but avec la même salve."},
  {id:"sangfroid",ic:"🧊", t:"Sang-froid",            d:"Toucher une cible alors qu'une escorte vous traque."},
  {id:"uzo",      ic:"🔭", t:"Attaque de surface",    d:"Couler un navire en tirant depuis la passerelle (UZO)."},
  {id:"canon",    ic:"💥", t:"Canonnier",             d:"Achever un navire au canon de 88 mm."},
  {id:"nuit",     ic:"🌑", t:"As de la nuit",         d:"Couler 3 navires de nuit en une patrouille."},
  {id:"tempete",  ic:"🌊", t:"Chasseur de tempête",   d:"Couler un navire par gros temps."},
  {id:"couche",   ic:"🌡", t:"Sous la couche",        d:"Semer une escorte en restant sous la couche thermique."},
  {id:"statue",   ic:"🤫", t:"Statue de sel",         d:"Tenir 30 s en silence total pendant une chasse."},
  {id:"fantome",  ic:"👻", t:"Fantôme",               d:"Rentrer d'une patrouille après avoir essuyé 10 grenadages."},
  {id:"abysse",   ic:"⚓", t:"Plongée dans l'abîme",  d:"Descendre sous 220 m… et remonter."},
  {id:"scapa",    ic:"🏰", t:"Scapa Flow",            d:"Couler le cuirassé au mouillage."},
  {id:"paukenschlag",ic:"🗽",t:"Paukenschlag",       d:"Réussir l'opération Paukenschlag."},
  {id:"survivant",ic:"⏳", t:"Survivant",             d:"Tenir 10 minutes face aux trois escortes."},
  {id:"meute",    ic:"🐺", t:"Rudeltaktik",           d:"Disperser un convoi avec la meute."},
  {id:"vache",    ic:"🥛", t:"Ravitaillé",            d:"Ravitailler à couple de la vache à lait."},
  {id:"mines",    ic:"💣", t:"Poseur de mines",       d:"Mouiller le champ de mines dans le chenal."},
  {id:"raid",     ic:"🏭", t:"Raid nocturne",         d:"Détruire le dépôt et les grues du port."},
  {id:"commando", ic:"🎭", t:"Passeur",               d:"Déposer l'équipe commando sans être vu."},
  {id:"biber",    ic:"🦫", t:"Castor",                d:"Couler le cargo avec le Biber."},
  {id:"duel",     ic:"🤺", t:"Duelliste",             d:"Vaincre le destroyer en duel."},
  {id:"v2",       ic:"🚀", t:"Prüfstand XII",         d:"Lancer la V2 depuis l'Atlantique."},
  {id:"chevalier",ic:"✠",  t:"Croix de fer",          d:"Couler 30 000 t en une seule patrouille."},
  {id:"loup",     ic:"🧭", t:"Loup de mer",           d:"Terminer 10 patrouilles."},
  {id:"ritter",   ic:"🏅", t:"Ritterkreuz",           d:"Atteindre 100 000 t de carrière."},
  {id:"heureux",  ic:"📅", t:"Le Temps heureux",      d:"Passer l'année 1940 en campagne."},
  {id:"guerre",   ic:"🏁", t:"Jusqu'au bout",         d:"Traverser toute la campagne 1940-1945."},
  {id:"excellence",ic:"⭐",t:"Note S",                d:"Obtenir la note S à une patrouille."},
  {id:"defi",     ic:"📆", t:"Défi relevé",           d:"Réussir un défi du jour."},
];
function loadAch(){ try{ return JSON.parse(localStorage.getItem("uboot_ach"))||{}; }catch(e){ return {}; } }
function achieve(id){
  const a=loadAch(); if(a[id]) return;
  const d=ACH.find(x=>x.id===id); if(!d) return;
  a[id]=Date.now(); ecrire("uboot_ach",JSON.stringify(a));
  const el=$("#toast"); if(el){ el.innerHTML=`<i>${d.ic}</i><b>Distinction obtenue</b>${d.t}`;
    el.classList.add("on"); clearTimeout(achieve._t); achieve._t=setTimeout(()=>el.classList.remove("on"),3800); }
  chime(); vibrate([0,40,40,40]);
  if(G && G.eventLog){ const hh=Math.floor(((G.env.clock%24)+24)%24);
    G.eventLog.push({h:String(hh).padStart(2,"0")+":00", txt:"★ Distinction : "+d.t+" — "+d.d, cls:"cmd"}); }
}
const saidOnce={};
function sayOnce(key,txt,cls,qui){ if(saidOnce[key])return; saidOnce[key]=1; say(txt,cls,qui); }

function logSink(label,tons,x,y){
  if(!G.ktb) G.ktb=[];
  const c=G.env.clock;
  G.ktb.push({day:Math.floor(c/24)+1, hour:Math.round(((c%24)+24)%24), grid:grid(x,y), label, tons});
}
function creditTons(tons){
  G.patrolTons += tons;
  const car=loadCareer(); car.tonnage += tons; saveCareer(car);
  if(G.patrolTons>=30000) achieve("chevalier");
  if(car.tonnage>=100000) achieve("ritter");
}
/* WWII convoy defence: emergency turn, comb the torpedo tracks, escort runs down the track */
function torpedoSpotted(t){
  say("Sillage de torpille repéré — le convoi manœuvre en urgence !","cmd");
  G.convoyBase=norm(G.convoyBase+(Math.random()<.5?1:-1)*(38+Math.random()*20)*D2R);
  G.zigT=5;
  for(const c of G.contacts){
    if(!c.alive) continue;
    if(c.type==="cargo" && !c.loner && dist(t.x,t.y,c.x,c.y)<1700){
      // turn parallel to the track to comb it (smallest turn)
      c.evadeT=45;
      c.evHdg = Math.abs(norm(t.hdg-c.hdg))<Math.PI/2 ? t.hdg : norm(t.hdg+Math.PI);
    }
  }
  for(const c of G.contacts) if(c.alive&&c.type==="escort"&&dist(t.x,t.y,c.x,c.y)<1100){
    c.evadeT=9; c.evHdg=Math.abs(norm(t.hdg-c.hdg))<Math.PI/2 ? t.hdg : norm(t.hdg+Math.PI); }
  // nearest escort charges down the track toward the launch point
  let best=null,bd=1e9;
  for(const c of G.contacts){ if(c.alive&&c.type==="escort"){ const d=dist(t.ox,t.oy,c.x,c.y); if(d<bd){bd=d;best=c;} } }
  if(best){ best.state="hunt"; best.lkx=t.ox; best.lky=t.oy; best.fixT=5; best.asdicT=0;
    G.det=clamp(Math.max(G.det,50),0,100); }
}
function convoyScatter(){
  const camS=G.contacts.find(c=>c.alive&&c.kind==="cam"&&!c.camUsed);
  if(camS && G.sub.depth<14){
    camS.camUsed=true; spawnPlane(); 
    say("Le CAM-SHIP catapulte son chasseur — un Hurricane décolle du convoi !","alarm");
  }
  G.convoyBase=norm(G.convoyBase+(Math.random()<.5?1:-1)*(40+Math.random()*25)*D2R);
  G.zigT=5;
  for(const c of G.contacts){ if(c.alive&&c.type==="cargo"&&!c.loner){ c.evadeT=40; c.evHdg=G.convoyBase; } }
}
function startSinking(c){
  c.sinking=true; c.sinkT0=c.sinkT=45+Math.random()*95;   // 45–140 s to founder
  convoyScatter();
  c.spd=0.6;
  c.burning = c.kind==="tanker" || Math.random()<0.5;      // more fires
  c.smoke=true; c.sosT=2+Math.random()*3;                  // she radios for help
  c.ammo = c.kind==="troop" || Math.random()<0.3;          // munitions aboard → secondary blasts
  c.breakT = Math.random()<0.35 ? c.sinkT*0.5 : 0;         // some ships break in two
  surfBoom(); flashScreen(); vibrate([0,120,40,80]);
  G.explosions.push({x:c.x,y:c.y,life:2.2,max:2.2});
  if(c.kind==="tanker"){ setTimeout(()=>{ if(G&&!G.over&&c.alive){ surfBoom(); G.explosions.push({x:c.x,y:c.y,life:3.5,max:3.5}); } },600); }
  say("TORPILLE AU BUT ! Le "+shipName(c)+" stoppe et prend de la bande"+(c.burning?" — il brûle !":"…"),"alarm");
}
function sinkAllied(c){
  sinkGhost(c);
  c.alive=false; surfBoom(); 
  G.explosions.push({x:c.x,y:c.y,life:2.6,max:2.6}); G.wrecks.push({x:c.x,y:c.y,life:600});
  if(c.type==="cargo"){ G.merchSunk++; G.allySunk=(G.allySunk||0)+1; G.det=clamp(G.det-8,0,100);   // escorts turn away
    say((enOndes()?"La meute frappe ! ":"Hydrophone : explosion lointaine, la meute frappe ! ")+shipLabel(c)+" torpillé par un U-Boot allié ("+G.merchSunk+"/"+G.need+").","cmd");
    if(G.merchSunk>=G.need && G.ownSunk) disperseConvoy(true);
  } else say(enOndes()?"Un U-Boot allié a coulé une escorte !":"Hydrophone : une escorte coule au loin, touchée par un U-Boot allié !","cmd");
}
const SHIPDB={
  liberty:{cls:"Cargo type Liberty (EC2)", kn:11, names:["SS Empire Kestrel","SS Clan Mackinnon","SS Harbledown","SS Ocean Pilgrim","SS Baron Ardrossan","SS Tregarthen","SS Cape Wrath","SS Norfolk Star","SS Stonepool","SS Fort Chimo","SS Pacific Ranger","SS Silverlaurel","SS Westland Trader","SS Coultarn","SS Glenroy Bay","SS Hallfried","SS Loch Maddy","SS Anselm Park"]},
  tramp:{cls:"Cargo mixte à vapeur", kn:10, names:["SS Baron Lochty","SS Clan Mackinnon","SS Harbledown","SS Tregarthen","SS Cape Wrath","SS Stonepool","SS Coultarn","SS Glenroy Bay","SS Loch Maddy","SS Anselm Park","SS Empire Kestrel","SS Baron Ardrossan","SS Westland Trader"]},
  vedette:{cls:"Vedette de port", kn:18, names:["ML 118","ML 164","HDML 1041"]},
  tanker:{cls:"Pétrolier", kn:14, names:["MV San Aurelio","MV Athelcrest","MV British Harmony","MV Esso Lagrange","MV Gulfpride","MV Svenør","MV Oltenia Star","MV Scottish Maiden","MV Caltex Dawn","MV Anglo Meridian"]},
  troop:{cls:"Paquebot réquisitionné (transport)", kn:17, names:["RMS Orcades Bay","HMT Duchess of Lorne","RMS Strathallan Rise","HMT Laconia Star","RMS Ormonde Hill"]},
  cve:{cls:"Porte-avions d'escorte classe Bogue", kn:18, names:["USS Santee Bay","HMS Biter Sound","USS Card Island"]},
  cam:{cls:"CAM-ship (chasseur catapultable)", kn:11, names:["SS Empire Sparrow","SS Empire Morn","SS Michael Ewart"]},
  battleship:{cls:"Cuirassé classe Royal Sovereign", kn:21, names:["HMS Resolute","HMS Royal Oakley"]},
  cruiser:{cls:"Croiseur lourd classe County", kn:31, names:["HMS Dunmore","HMS Cumbria"]},
  neutral:{cls:"Cargo neutre (feux allumés)", kn:10, names:["SS Kungsholm","SS Irish Willow","SS Monte Aralar","SS Serpa Pinto","SS Gotland","SS Innisfallen"]},
  fisher:{cls:"Chalutier", kn:8, names:["Marie-Jeanne","Stella Maris","Brothers Grimsby","Kittiwake","Morning Star"]},
  qship:{cls:"Cargo type Liberty (EC2)", kn:11, names:["SS Cheriton","SS Lady Patricia","SS Willamette Valley"]},
  escort:{cls:"Corvette classe Flower", kn:16, names:["HMS Gentianella","HMS Snowberry","HMS Harebell","HMS Marjoram","HMS Coreopsis","HMS Nasturtium","HMS Periwinkle"]},
  destroyer:{cls:"Destroyer classe Town", kn:30, names:["HMS Broadwater","HMS Leamington","HMS Chelsham","HMS Wolverstone","HMS Vanessa","HMS Whitehall"]},
};
function shipInfo(c){
  if(c.nm) return c;
  let key = !c.kind&&c.type==="escort"&&(c.tons||1300)<900 ? "vedette" : c.type==="escort" ? ((c.tons||1300)>=1250 || G.scenario&&G.scenario.duel ? "destroyer" : "escort") : (c.kind==="liberty"||c.kind==="qship"||!c.kind)&&anneeJeu()<1942 ? "tramp" : (c.kind||"liberty");
  const db=SHIPDB[key]||SHIPDB.liberty;
  G._used=G._used||{};
  const pool=db.names.filter(n=>!G._used[n]);
  const nm=(pool.length?pool:db.names)[Math.floor(Math.random()*(pool.length||db.names.length))];
  G._used[nm]=1;
  c.nm = key==="neutral" && c.flag ? nm+" ("+c.flag+")" : nm;
  c.cls=db.cls; c.kn=db.kn;
  // pavillon, selon le type et l'année
  const an=anneeJeu(), tire=t=>{ let q=Math.random(); for(const [p,v] of t){ q-=v; if(q<=0) return p; } return t[0][0]; };
  if(c.type==="escort") c.pav = G.scenario.drumbeat ? "us" : an>=1942&&Math.random()<0.15 ? "us" : "rn";
  else if(c.kind==="neutral") c.pav=({"Suède":"se","Irlande":"ie","Espagne":"es","Portugal":"pt","États-Unis":"us"})[c.flag]||"ch";
  else if(c.kind==="battleship"||c.kind==="cruiser") c.pav="rn"; else if(c.kind==="cve") c.pav=/^USS/.test(nm)?"us":"rn";
  else if(c.kind==="fisher") c.pav="gb"; else if(c.kind==="troop"||c.kind==="cam") c.pav="gb";
  else if(G.scenario.drumbeat||G.scenario.river) c.pav=tire(G.scenario.river?[["ca",.5],["gb",.3],["gr",.1],["no",.1]]:[["us",.6],["gb",.2],["no",.1],["pa",.1]]);
  else if(/^MV Sven/.test(nm)) c.pav="no"; else if(/^SS (Hallfried)/.test(nm)) c.pav="no";
  else c.pav=tire(an>=1942?[["gb",.42],["us",.24],["no",.12],["nl",.07],["gr",.06],["pa",.04],["ca",.05]]:[["gb",.58],["no",.15],["nl",.09],["gr",.09],["pl",.03],["be",.03],["fr",.03]]);
  return c;
}
function shipName(c){ return (c.kind==="qship"&&!c.revealed) ? shipInfo(c).nm : shipInfo(c).nm; }
function shipLabel(c){ return c.type==="escort" ? "Escorte" : c.kind==="battleship" ? "Cuirassé" : c.kind==="cruiser" ? "Croiseur" : c.kind==="cve" ? "Porte-avions" : c.kind==="cam" ? "CAM-ship" : c.kind==="neutral" ? "Neutre — "+(c.flag||"?") : c.kind==="fisher" ? "Bateau de pêche" : c.kind==="troop" ? "Transport de troupes" : (c.kind==="qship"&&c.revealed) ? "Q-ship" : c.kind==="tanker" ? "Pétrolier" : "Cargo"; }
function sinkGhost(c){
  // the hull keeps settling on screen after the kill: bow up, masts last, bubbles and smoke
  const s0 = c.sinking && c.sinkT0 ? clamp(1-c.sinkT/c.sinkT0,0,1) : 0;
  G.ghosts=G.ghosts||[];
  G.ghosts.push({pav:c.pav,x:c.x,y:c.y,hdg:c.hdg,type:c.type,kind:c.kind,tons:c.tons,broken:c.broken||Math.random()<0.3,
    burning:c.burning, v0:Math.max(s0,0.15), t:0, T:s0>0.8?30:70});
}
function sinkShip(c,slow){
  duck(2); play("naufrage",.8,false);
  sinkGhost(c);
  c.alive=false;
  if(!G.over){
    achieve("premier");
    if(c.kind==="tanker") achieve("brasier");
    if(c.type==="escort"){ achieve("tueur"); if(G.scenario.duel) achieve("duel"); }
    if(c.kind==="battleship") achieve("scapa");
    if(G._byGun) achieve("canon");
    if(G.scenario.biber && c.type==="cargo") achieve("biber");
    if(G.env.weather.id==="storm") achieve("tempete");
    if(c.type==="cargo" && c.kind!=="neutral" && c.kind!=="fisher" && todInfo(G.env.clock).light<0.35){
      G._nightSinks=(G._nightSinks||0)+1; if(G._nightSinks>=3) achieve("nuit"); }
    if(G._lastHitSurf && G.t-G._lastHitSurf<400 && !G._byGun) achieve("uzo");
  }
  if(c.type==="cargo" && !slow) convoyScatter();
  if(!slow){ surfBoom(); flashScreen(); vibrate([0,140,40,90]); } else { boom(); }
  const big = c.kind==="tanker";
  if(big){ setTimeout(boom,350); }                          // fuel goes up in a second blast
  G.explosions.push({x:c.x,y:c.y,life:big?4:2.6,max:big?4:2.6});
  G.wrecks.push({x:c.x,y:c.y,life:600});
  if(c.type==="cargo" && c.kind!=="fisher" && Math.random()<0.7)
    G.rafts.push({x:c.x+(Math.random()-.5)*120, y:c.y+(Math.random()-.5)*120, t:900});
  if(c.type==="cargo"){
    if(c.kind==="neutral"){
      G.morale=clamp((G.morale==null?100:G.morale)-15,0,100);
      say("C'était un NEUTRE ("+(c.flag||"pavillon neutre")+") ! Le BdU exige un rapport — aucun tonnage crédité.","alarm");
      logSink("Neutre coulé ("+(c.flag||"?")+")",0,c.x,c.y);
    } else if(c.kind==="fisher"){
      creditTons(150); logSink("Bateau de pêche",150,c.x,c.y);
      say("Le bateau de pêche sombre. 150 t… une torpille de gâchée ?","cmd");
    } else onMerchantSunk(c,slow);
  }
  else { creditTons(c.tons||1300); logSink(shipName(c)+" ("+shipInfo(c).cls.split(" classe")[0].toLowerCase()+")",c.tons||1300,c.x,c.y); say("Escorte coulée — "+shipName(c)+" !","alarm"); }
}
function onMerchantSunk(c,slow){
  if(G.over) return;
  const M=G.mission;
  if(M&&M.state!=="done"){
    if(M.type==="troop" && c.kind==="troop") missionDone("Le transport de troupes est au fond !");
    if(M.type==="straggler" && c.straggler) missionDone(c.kind==="qship"?"Le navire-piège est coulé !":"Le traînard est coulé.");
  }
  const tank = c&&c.kind==="tanker";
  G.merchSunk++; G.ownSunk=(G.ownSunk||0)+1; creditTons((c&&c.tons)||7000); logSink(shipName(c)+" ("+shipLabel(c).toLowerCase()+")",(c&&c.tons)||7000,c.x,c.y);
  if(G.scenario.drumbeat && !G._usnavy){
    G._usnavy=true;
    (G.todo=G.todo||[]).push({t:G.t+48/(dif().det||1), k:"usnavy"});
  }
  say(slow ? `Le ${shipName(c)} a sombré — ${(c.tons||7000).toLocaleString("fr")} t (${G.merchSunk}/${G.need}).`
      : tank ? `TOUCHÉ ! Le ${shipName(c)} explose en flammes — ${(c.tons||9000).toLocaleString("fr")} t (${G.merchSunk}/${G.need}) !`
      : `TOUCHÉ ! ${shipName(c)} coulé — ${(c.tons||7000).toLocaleString("fr")} t (${G.merchSunk}/${G.need}).`,"alarm");
  if(G.merchSunk>=G.need) disperseConvoy(true);
}
function disperseConvoy(success){
  if(G.phase!=="attack") return;
  G.phase="transit";
  if(success){ G._objDone=true;
    if(G.scenario.drumbeat) achieve("paukenschlag");
    if(G.scenario.pack) achieve("meute"); }
  const oneShot = G.scenario.anchorage||G.scenario.biber||G.scenario.commando||
                  G.scenario.minelay||G.scenario.port||G.scenario.v2||G.scenario.ecole;
  G.nextConvoyT = oneShot ? 1e9 : 45+Math.random()*40;
  if(oneShot && success){
    say(G.scenario.anchorage ? "Le mouillage est en flammes ! Sortez de la baie et rentrez à la base !"
        : "Objectif atteint — rentrez à la base (Carte, Menu, « Rentrer au port »).","alarm");
  }
  for(const c of G.contacts){                       // survivors run for the horizon, visibly
    if(!c.alive||c.sinking) continue;
    c.withdraw=true;
    const ex = c.x<WORLD/2?40:WORLD-40, ey = c.y<WORLD/2?40:WORLD-40;
    const toX = Math.min(c.x,WORLD-c.x)<Math.min(c.y,WORLD-c.y);
    if(c.type==="cargo"){ c.evadeT=9999; c.evHdg = toX?angTo(c.x,c.y,ex,c.y):angTo(c.x,c.y,c.x,ey); }
  }
  say(success ? "Convoi dispersé ! Reprise de patrouille — réparations en cours."
              : "Le convoi s'est échappé. On poursuit la patrouille.","cmd");
}
function nextConvoy(){
  G.contacts=G.contacts.filter(c=>c.alive);            // survivors of the last fight keep sailing away, visibly
  for(const c of G.contacts) if(!c.loner){ c.withdraw=true;
    if(c.type==='cargo' && !c.leaving){ c.leaving=true; c.leaveHdg=c.hdg; } }
  G.sound=[]; G.intel=[]; G.det=Math.min(G.det,12);
  G.merchSunk=0; G.convoyNum=(G.convoyNum||1)+1; G.phase="attack";
  spawnConvoy(G.scenario);
  for(const c of G.contacts) if(!c.withdraw) auLarge(c, c.moored?9:16);
  if(G.scenario.duel){ G.det=Math.max(G.det,42); say("Un nouveau destroyer fait route sur vous.","alarm"); }
  else { radioReport(); if(enOndes()) say("Veille renforcée : un nouveau convoi serait dans le secteur.","cmd"); }
}
function flashScreen(){
  const f=$("#flash"); if(!f) return;
  f.style.transition="none"; f.style.opacity="0.9";
  requestAnimationFrame(()=>{ f.style.transition="opacity .7s ease-out"; f.style.opacity="0"; });
}
function win(){ if(G.over)return; G.over=true; G.won=true; G.running=false; showEnd(true); }
function lose(reason){ if(G.over)return; G.over=true; G.won=false; G.running=false; G.loseReason=reason; showEnd(false); }
function chasse(){ return G.contacts.some(c=>c.alive&&c.type==="escort"&&(c.state==="hunt"||c.state==="search")&&dist(c.x,c.y,G.sub.x,G.sub.y)<3600); }
function returnToBase(){
  if(!G || G.over) return;
  if(chasse()){ say("Impossible de rentrer : ils sont sur nous ! Semez-les d'abord.","alarm"); return; }
  G.reussie = !!G._objDone || (G.ktb||[]).some(e=>e.tons>0);
  if(G.reussie) voix("heimat");
  const car=loadCareer(); if(G.reussie) car.patrols++; saveCareer(car);   // tonnage already credited per sinking
  win();
}


function usNavy(){
  G.contacts.push({type:"escort", x:WORLD*0.5, y:WORLD-80, hdg:-Math.PI/2, spd:7,
    alive:true, state:"patrol", fixT:0, dcT:0, lkx:0, lky:0, px:0, py:0, hp:6, tons:1200});
  auLarge(G.contacts[G.contacts.length-1],14);
  say("Les Américains réagissent — un patrouilleur appareille du sud !","alarm");
}
