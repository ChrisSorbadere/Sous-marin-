"use strict";
/* ---------- overlays ---------- */
const ovl=$("#ovl"), card=$("#card");
const QUICK_HINT=`
    <details class="hint"><summary style="cursor:pointer;color:var(--txt)">Aide rapide</summary>
      <p style="margin:6px 0 0"><b>Trouver</b> : renseignements radio (cercles bleus) + hydrophone (carte, ◄ ►), puis périscope.
      <b>Viser</b> : touchez un navire au périscope ; quand la fiche passe au vert, <b>Feu</b>. Le chronomètre compte la course de la torpille.
      <b>Survivre</b> : bouton Profond pour passer sous la couche, Silence deux fois pour arrêter les machines, leurre Bold, puis changement de route quand les grenades explosent.
      Tout le détail dans le <b>Guide du commandant</b>.</p></details>`;
const UPG=[
  {id:"typeIX", an:1940, name:"Type IX (grande autonomie)", cost:30000, desc:"+6 torpilles de réserve, consommation de gazole réduite de 30 %."},
  {id:"schnorchel", an:1944, name:"Schnorchel", cost:45000, desc:"Recharge batterie et ventile l'air à l'immersion périscopique."},
  {id:"metox", an:1942, name:"Détecteur Metox", cost:20000, desc:"Alerte quand un avion arrive (radar ennemi) — sans position."},
  {id:"t5", an:1943, name:"Torpille acoustique T5", cost:60000, desc:"Bouton T5 (onglet Périscope) : une torpille qui poursuit l'escorte la plus proche."},
  {id:"fat", an:1943, name:"Torpilles FaT (zigzag)", cost:25000, desc:"Un tir sans solution serpente dans le convoi après sa course initiale."},
  {id:"batt2", an:1940, name:"Batteries améliorées", cost:20000, desc:"Autonomie électrique +35 %, recharge +30 % — restez plus longtemps sous l'eau."},
  {id:"hydro2", an:1940, name:"Hydrophones perfectionnés", cost:18000, desc:"Portée d'écoute +25 %, relèvements nettement plus précis."},
  {id:"hull2", an:1941, name:"Coque renforcée", cost:35000, desc:"Profondeur d'écrasement +30 m, grenades −15 % de dégâts."},
  {id:"alberich", an:1944, name:"Revêtement Alberich", cost:50000, desc:"Caoutchouc anéchoïque : les échos Asdic ennemis sont fortement amortis."},
];
function loadUpg(){ try{ return JSON.parse(localStorage.getItem("uboot_upg"))||{owned:[],spent:0}; }catch(e){ return {owned:[],spent:0}; } }
let UPG_CACHE=null;
function saveUpg(u){ ecrire("uboot_upg",JSON.stringify(u)); UPG_CACHE=null; }
function hasUpg(id){ if(!UPG_CACHE) UPG_CACHE=loadUpg().owned; if(UPG_CACHE.indexOf(id)<0) return false;
  return !ANNEE_CAMP || UPG.find(u=>u.id===id).an<=ANNEE_CAMP; }          // en campagne, chaque matériel arrive à sa date
let ANNEE_CAMP=0;
function crushDepth(){ return CRUSH + (hasUpg('hull2')?30:0); }
const DIFFS={
  recrue:  {id:"recrue",  name:"Recrue",  turn:0.8, esc:-2, plane:2.1, dc:1.5, det:0.6, dmg:0.65, err:1.6, echo:0.7, montee:1.2, tenace:1.05,
            line:"Escortes à l'oreille dure, grenades moins précises et moins violentes, avions annoncés de loin."},
  officier:{id:"officier",name:"Officier",turn:1.0, esc:0,  plane:1.5, dc:1.0, det:1, dmg:1, err:1, echo:1, montee:1.8, tenace:1.2,
            line:"L'équilibre : une approche bruyante se paie, une chasse se sème."},
  as:      {id:"as",      name:"As",      turn:1.25,  esc:2,  plane:1.0, dc:0.8, det:1.35, dmg:1.2, err:0.8, echo:1.15, montee:2.8, tenace:1.6,
            line:"On vous repère vite, les grenades tombent juste et font mal. Une erreur suffit."}
};
function loadDiff(){ try{ const d=localStorage.getItem("uboot_diff"); return DIFFS[d]?d:"officier"; }catch(e){ return "officier"; } }
function saveDiff(d){ ecrire("uboot_diff",d); }
function dif(){ return (G&&G.diff&&DIFFS[G.diff.id])||DIFFS.officier; }
const CAMP_KEY="uboot_camp";
function loadCamp(){ try{ const c=JSON.parse(localStorage.getItem(CAMP_KEY))||{};
  return {...c,y:c.y||1939,p:c.p||0,over:!!c.over,won:!!c.won}; }catch(e){ return {y:1939,p:0,over:false,won:false}; } }
function saveCamp(c){ ecrire(CAMP_KEY,JSON.stringify(c)); }
function eraFor(y){
  if(y<=1940) return {name:y<=1939?"les premiers mois":"le Temps heureux", asdic:2000, esc:-2, plane:0,   leigh:false, cve:0,    search:60};
  if(y===1941) return {name:"la riposte s'organise", asdic:2200, esc:-1, plane:1.6, leigh:false, cve:0,    search:70};
  if(y===1942) return {name:"Drumbeat — l'Amérique", asdic:2300, esc:0,  plane:1.0, leigh:true, cve:0,    search:80};
  if(y===1943) return {name:"le tournant", asdic:2450, esc:1,  plane:0.7, leigh:true,  cve:0.35, search:95};
  return          {name:"la mer est à eux", asdic:2600, esc:2,  plane:0.5, leigh:true,  cve:0.55, search:120};
}
function eraAsdic(){ return (G&&G.era)?G.era.asdic:2400; }
function loadCareer(){ try{ const c=JSON.parse(localStorage.getItem("uboot_career"))||{};
  return {patrols:c.patrols||0,tonnage:c.tonnage||0,longestHit:c.longestHit||0,charges:c.charges||0,bestPatrol:c.bestPatrol||0}; }
  catch(e){ return {patrols:0,tonnage:0,longestHit:0,charges:0,bestPatrol:0}; } }
function saveCareer(c){ ecrire("uboot_career",JSON.stringify(c)); }
function loadKtb(){ try{ return JSON.parse(localStorage.getItem("uboot_ktb"))||[]; }catch(e){ return []; } }
function saveKtb(a){ ecrire("uboot_ktb",JSON.stringify(a.slice(-40))); }
function medalOf(t){ if(t>=40000)return "Ritterkreuz"; if(t>=15000)return "Croix de fer 1re cl."; if(t>=5000)return "Croix de fer 2e cl."; return "—"; }
function rankOf(t){
  if(t>=120000) return "Ritterkreuzträger";
  if(t>=60000)  return "Korvettenkapitän";
  if(t>=25000)  return "Kapitänleutnant";
  if(t>=8000)   return "Oberleutnant zur See";
  return "Leutnant zur See";
}
const SCEN_GROUPS=[
  ["Convois", ["wolf","coastal","atlantic","meute","drumbeat","river"]],
  ["Opérations spéciales", ["scapa","commando","milchkuh","minelay","port","biber","v2"]],
  ["Épreuves", ["survive","duel"]],
  ["Pour apprendre", ["ecole"]],
];
const BDU_ORDERS={
  ecole:"Un cargo sans escorte passe dans votre secteur. Mer calme, plein jour. L'équipage vous guide : trouver, viser, tirer, puis disparaître.",
  wolf:"Cargo isolé signalé dans votre secteur, escorté d'une seule corvette. Interceptez et coulez. Économisez vos torpilles.",
  coastal:"Trafic côtier dense. Trois cargos, {esc}. Gare aux hauts-fonds et aux champs de mines. Coulez-en deux.",
  atlantic:"Convoi HX en route vers l'Angleterre, {gros}. Vous abordez une aile : cinq cargos, {esc}, {air}. Restez au contact, attaquez de nuit.",
  meute:"Rudeltaktik. Deux U-Boote de la meute sont sur le convoi, {gros}. De votre côté : six cargos, {esc}. Coordonnez-vous — chaque navire compte.",
  drumbeat:"Opération Paukenschlag. La côte américaine n'applique pas le black-out : les cargos se découpent sur les lumières des villes. Chasse libre.",
  river:"Pénétrez le golfe du Saint-Laurent. Chenal étroit, courant, fonds de 30 à 60 m : plonger profond est impossible. Trafic sans escorte, aviation active.",
  scapa:"Un cuirassé est au mouillage dans une baie gardée. Franchissez la passe de nuit, torpillez, ressortez. Prien l'a fait — à vous.",
  commando:"Déposez une équipe de l'Abwehr sur la plage marquée : surface, machines stoppées, 90 secondes. Personne ne doit vous voir.",
  milchkuh:"Rendez-vous avec le U-tanker. Transbordement en surface — l'aviation alliée semble connaître nos rendez-vous.",
  minelay:"Mouillez 8 mines dans le chenal d'accès du port. En plongée, lentement. Un patrouilleur veille.",
  port:"Raid sur un port ennemi : dépôt de carburant et grues. Au canon, en surface, de nuit. La batterie côtière répliquera.",
  biber:"Mission Biber : sous-marin de poche. Vous êtes seul à bord, avec deux torpilles et 20 m de fond. Un cargo au mouillage. Aucune recharge.",
  v2:"Opération Prüfstand XII. Remorquez le conteneur de lancement jusqu'au point de tir, émergez, lancez. Secret absolu.",
  survive:"Vous êtes repéré. Trois escortes convergent, l'aviation tourne. Tenez dix minutes — puis rentrez.",
  duel:"Un destroyer vous a pris en chasse. Pas de convoi, pas de renfort. Lui ou vous.",
};
function showBrief(){
  G=undefined; document.body.classList.add("menu"); menuDrone(true); resize();
  const car=loadCareer(), best=loadBest(), achN=Object.keys(loadAch()).length;
  let ri=0; for(let i=0;i<RANKS.length;i++) if(car.tonnage>=RANKS[i][0]) ri=i;
  const nxt=RANKS[ri+1], prog = nxt ? clamp((car.tonnage-RANKS[ri][0])/(nxt[0]-RANKS[ri][0]),0,1) : 1;
  const dk=dayKey(), ds=dailySpec(dk), dsc=SCENARIOS.find(x=>x.id===ds.id), dBest=best["daily:"+dk];
  document.body.classList.add("zentrale"); const hero=$("#hero"); hero.className="tall";
  hero.innerHTML=`<div><div class="title">U-BOOT</div>
    <div class="tsub">Chasse en Atlantique · 1939 – 1945</div></div>`;
  card.innerHTML=`
    <div class="career"><span class="rk">${RANKS[ri][1]}</span>
      <span>${car.tonnage.toLocaleString("fr")} t · ${car.patrols} patrouille(s)</span>
      <div class="rankBar" style="max-width:240px;margin:6px auto 0"><i style="width:${Math.round(prog*100)}%"></i></div>
      <span style="font-size:10px">${nxt?"prochain grade : "+nxt[1]+" ("+nxt[0].toLocaleString("fr")+" t)":"grade maximal"}</span></div>
    <div id="scenList"></div>
    <div class="mGrid">
      <button class="go" id="showEq" style="grid-column:1/-1">Équipage</button>
      <button class="go" id="showKtb">Journal</button>
      <button class="go" id="showUpg">Chantier</button>
      <button class="go" id="showAch">Distinctions <small>${achN}/${ACH.length}</small></button>
      <button class="go" id="showOpt">Options</button>
    </div>
    <button class="go" id="sndStat" style="width:100%;margin-top:8px;padding:9px 6px;font-size:11.5px"></button>
    <div style="display:flex;gap:8px;margin-top:8px">
      <a class="go" href="./guide.html" target="_blank" style="text-align:center;text-decoration:none;padding:9px 6px;font-size:11.5px">Guide</a>
      <button class="go" id="majBtn" style="padding:9px 6px">Mise à jour</button>
      <button class="go" id="resetCar" style="padding:9px 6px;font-size:11.5px;color:#d98a76">Tout effacer</button>
    </div>
    ${QUICK_HINT}
    <button id="horsLigne"></button>
    <div style="text-align:center;margin-top:8px;font-size:10px;color:var(--phos)">version ${VERSION}</div>`;
  updateSndStat();
  const list=card.querySelector("#scenList");
  const add=(html,cls,fn)=>{ const b=document.createElement("button"); b.className="go "+(cls||""); b.innerHTML=html; b.onclick=fn; list.appendChild(b); return b; };
  const snap=loadPatrol();
  if(snap && snap.patrolTons!=null)
    add(`<span class="bt">Reprendre la patrouille</span><span class="bl">${snap.scenario?snap.scenario.name:""} · ${(snap.patrolTons||0).toLocaleString("fr")} t · coque ${Math.round(snap.sub.hull)}%</span>`,"big resume",resumePatrol);
  if(!car.patrols&&!car.tonnage) add(`<span class="bt">Première patrouille</span><span class="bl">Un cargo seul, l'équipage vous guide. Le meilleur départ si vous découvrez le jeu.</span>`,"big resume",()=>showBriefing(SCENARIOS.find(x=>x.id==="ecole")));
  {
    const camp=loadCamp(), era=eraFor(camp.y);
    add(camp.over
      ? `<span class="bt">Campagne — Bataille de l'Atlantique</span><span class="bl">${camp.won?"Victoire ! Guerre traversée.":"Carrière terminée en "+camp.y+"."} Toucher : nouvelle campagne, depuis 1939.</span>`
      : `<span class="bt">Campagne — ${camp.y}</span><span class="bl">Patrouille ${numeroDe(camp)} sur ${totalDe(camp)} · ${era.name}. Deux ordres au choix.</span>`,
      "big camp",()=>{ if(loadCamp().over){ saveCamp({y:1939,p:0,over:false}); equipage.neuf("camp"); showBrief(); return; } showCampagne(); });
  }
  add(`<span class="bt">Défi du jour — ${dsc.name}</span><span class="bl">${ds.mods.map(m=>m.t).join(" · ")}${dBest?` · <b>record : ${dBest.g}</b> (${dBest.score.toLocaleString("fr")} pts)`:" · même tirage pour tous aujourd'hui"}</span>`,
    "big daily",startDaily);
  // difficulty
  const row=document.createElement("div"); row.className="diffRow";
  const cur=loadDiff();
  for(const k of ["recrue","officier","as"]){
    const d=DIFFS[k], b=document.createElement("button");
    b.className="chip"+(k===cur?" on":""); b.textContent=d.name;
    b.onclick=()=>{ saveDiff(k); showBrief(); };
    row.appendChild(b);
  }
  list.appendChild(row);
  const dl=document.createElement("div"); dl.className="diffLine"; dl.textContent=DIFFS[cur].line; list.appendChild(dl);
  // missions by family
  const carT=car.tonnage;
  const ouv=groupesOuverts();
  for(const [gname,tous] of SCEN_GROUPS){
    const ids=tous.filter(id=>ouv.ids.has(id)&&(id!=="v2"||toutOuvert()||carT>=30000)); if(!ids.length) continue;
    const hd=document.createElement("div"); hd.className="grpHead"; hd.textContent=gname; list.appendChild(hd);
    for(const id of ids){
      const sc=SCENARIOS.find(x=>x.id===id); if(!sc) continue;
      const locked = sc.lockTons && carT<sc.lockTons, b=best[sc.id];
      const el=add(`<span class="bt">${sc.name}${locked?", verrouillée":""}</span><span class="bl">${
          locked?("Mission finale — requiert "+sc.lockTons.toLocaleString("fr")+" t de carrière."):ligneDe(sc)}</span>`+
          (b?`<span class="gBadge g${b.g}">${b.g}</span>`:(!locked&&ouv.neuf.has(sc.id)?`<span class="gBadge new">Neuf</span>`:"")),
        "scen"+(locked?" locked":""), ()=>{ if(locked) return; showBriefing(sc); });
    }
  }
  if(ouv.suite){ const p=document.createElement("div"); p.className="suivantes"; p.innerHTML=`<p>Encore ${ouv.reste} patrouille${ouv.reste>1?"s":""} réussie${ouv.reste>1?"s":""} et s'ouvrent : ${ouv.suite[1].map(id=>SCENARIOS.find(x=>x.id===id).name.replace(/ \(.*/,"")).join(", ")}.</p><button class="go" id="toutOuvrir">Tout ouvrir maintenant</button>`; list.appendChild(p); p.querySelector("#toutOuvrir").onclick=()=>{ ecrire("uboot_ouvert","tout"); showBrief(); }; }
  card.querySelector("#resetCar").onclick=()=>{
    askConfirm("Réinitialiser la carrière",
      "Tout effacer : tonnage, grades, équipage, statistiques, journal de bord, améliorations, distinctions, records et patrouille sauvegardée. Cette action est définitive.",
      ()=>{ saveCareer({patrols:0,tonnage:0}); saveKtb([]); saveUpg({owned:[],spent:0}); saveCamp({y:1939,p:0,over:false}); ecrire("uboot_ouvert","pas");
            try{ localStorage.removeItem("uboot_ach"); localStorage.removeItem("uboot_best"); localStorage.removeItem("uboot_equipage"); }catch(e){}
            clearPatrol(); showBrief(); });
  };
  $("#majBtn").onclick=()=>Maj.verifier();
  card.querySelector("#showKtb").onclick=showLogbook;
  if(typeof Maj!=="undefined") Maj.auMenu(); if(typeof HorsLigne!=="undefined") HorsLigne.peindre();
  card.querySelector("#showUpg").onclick=showUpgrades;
  card.querySelector("#showAch").onclick=showAchievements;
  card.querySelector("#showOpt").onclick=showOptions; card.querySelector("#showEq").onclick=()=>showEquipage();
  ovl.classList.remove("hide"); ovl.scrollTop=0;
}
function heroOff(){ document.body.classList.remove("zentrale"); const h2=$("#hero"); if(h2){ h2.className=""; h2.innerHTML=""; } }
/* ---------- daily challenge: same draw for every player, all day ---------- */
function dayKey(){ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function hashStr(s){ let x=2166136261; for(let i=0;i<s.length;i++){ x^=s.charCodeAt(i); x=Math.imul(x,16777619); } return x>>>0; }
function seeded(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
// handicaps sans effet ou absurdes selon le scénario : jamais tirés
const DAILY_NON={duel:["escort","short"],survive:["escort","short","faulty"],river:["escort","asdic"],drumbeat:["escort","clear"],scapa:["clear"]};
const DAILY_POOL=["wolf","coastal","atlantic","meute","drumbeat","duel","survive","scapa","river"];
const DAILY_W=[{id:"moonless",t:"Nuit sans lune"},{id:"storm",t:"Tempête"},{id:"fog",t:"Brouillard"},{id:"clear",t:"Grand beau temps"}];
const DAILY_H=[{id:"faulty",t:"Torpilles capricieuses"},{id:"escort",t:"Escorte renforcée"},{id:"short",t:"Réserve réduite"},{id:"asdic",t:"Asdic de 1943"}];
function dailySpec(key){
  const r=seeded(hashStr("uboot"+key));
  const id=DAILY_POOL[Math.floor(r()*DAILY_POOL.length)], non=DAILY_NON[id]||[], W=DAILY_W.filter(m=>!non.includes(m.id)), H=DAILY_H.filter(m=>!non.includes(m.id));
  return {id, mods:[W[Math.floor(r()*W.length)],H[Math.floor(r()*H.length)]], seed:hashStr("seed"+key)};
}
function startDaily(){
  const key=dayKey(), spec=dailySpec(key), base=SCENARIOS.find(x=>x.id===spec.id);
  const sc={...base, name:"Défi du jour — "+base.name};
  if(spec.mods.some(m=>m.id==="escort")) sc.escorts=(sc.escorts||0)+1;
  showBriefing(sc,{daily:key,spec});
}
function applyDailyMods(spec){
  for(const m of spec.mods){
    if(m.id==="moonless"){ G.moon=0; G.env.clock=23; }
    if(m.id==="storm") G.env.weather=WEATHERS[4];
    if(m.id==="fog") G.env.weather=WEATHERS[2];
    if(m.id==="clear"){ G.env.weather=WEATHERS[0]; G.env.clock=11; }
    if(m.id==="faulty") G.mod={faulty:true};
    if(m.id==="short") G.sub.reserve=4;
    if(m.id==="asdic") G.era=eraFor(1943);
  }
}
/* ---------- pre-patrol briefing: the BdU's orders, typed on the teleprinter ---------- */
let briefTyper=null;
// date et type de convoi plausibles pour l'année jouée ; Biber : premières sorties fin août 1944 ; U-995 : au front en juin 1944
function dateBdu(){ if(!G.jour) G.jour=[1+Math.floor(Math.random()*28),anneeJeu()===1939?10:G.scenario.id==="drumbeat"?1:seul()?9+Math.floor(Math.random()*4):anneeJeu()===1944?6+Math.floor(Math.random()*7):1+Math.floor(Math.random()*12)]; return G.jour[0]+" "+["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"][G.jour[1]-1]+" "+anneeJeu(); }
function convoiType(){ const a=anneeJeu(); return a<=1940?"HX":["HX","SC"][G.jour?G.jour[0]%2:0]; }
// l'ordre dit les escortes et les avions réels de cette patrouille
function ordreBdu(sc){
  const e=sc.escorts||0, mot=["aucune","une","deux","trois","quatre","cinq","six"][e]||e, avions=sc.air&&!(sc.camp&&eraFor(sc.campYear).plane===0);
  return (BDU_ORDERS[sc.id]||sc.line).replace("Convoi HX","Convoi "+convoiType()).replace("{esc}",mot+" escorte"+(e>1?"s":"")).replace("{gros}",enGros(tailleConvoi(anneeJeu()))).replace("{air}",avions?"couverture aérienne possible":"aucun avion attendu").replace("d'une seule corvette",e>1?"de "+mot+" corvettes":"d'une seule corvette");
}
function showBriefing(sc,opt){
  opt=opt||{};
  heroOff(); document.body.classList.add("zentrale");
  if(briefTyper){ clearInterval(briefTyper); briefTyper=null; }
  saidOnceReset();
  if(opt.daily){ const rnd=Math.random; Math.random=seeded(opt.spec.seed); try{ newGame(sc); } finally { Math.random=rnd; }
    applyDailyMods(opt.spec); G.daily=opt.daily; }
  else newGame(sc);
  G.running=false;
  const tod=todInfo(G.env.clock), hh=Math.floor(((G.env.clock%24)+24)%24), vr=currentVisRange();
  const base=sc.camp ? SCENARIOS.find(x=>x.id===sc.id) : sc;
  dateBdu();
  const orders=ordreBdu(sc)+(G.mission&&G.missionAnnT>0?" D'autres ordres pourraient suivre par radio.":"")+" — B.d.U.";
  const obj = sc.duel?"Couler le destroyer" : sc.survive?"Tenir 10 minutes" : besoin(sc)?("Couler "+(besoin(sc)>1?besoin(sc)+" navires":"un navire"))
    : missionShort(G.mission);
  card.innerHTML=`
    <h1>${sc.name}</h1>
    <div class="sub">${opt.daily?"Défi du jour · "+opt.daily:sc.camp?("Campagne "+sc.campYear+" · "+eraFor(sc.campYear).name):"Ordre de patrouille"}</div>
    <div class="telex"><div class="telexHd">Funkspruch, geheim. An ${seul()?"Biber":"U "+numeroBateau(anneeJeu())}, ${dateBdu()}</div><div id="telexTxt"></div></div>
    <div class="statGrid cond">
      <div><b>${hh}h</b><span>${tod.label}</span></div>
      <div><b>${G.env.weather.name}</b><span>météo</span></div>
      <div><b>${vr>=WORLD?"max":(vr/1000).toFixed(1)+" km"}</b><span>visibilité</span></div>
      <div><b>${G.moon>0.7?"pleine":G.moon<0.25?"aucune":"demie"}</b><span>lune</span></div>
      <div><b>${Math.round(G.layer)} m</b><span>couche thermique</span></div>
      <div><b>${torpRemaining()}</b><span>torpilles</span></div>
    </div>
    <div class="obj">Objectif : <b>${obj}</b> · Difficulté : <b>${DIFFS[loadDiff()].name}</b>${opt.daily?"<br>Modificateurs : <b>"+opt.spec.mods.map(m=>m.t).join(" · ")+"</b>":""}</div>
    <button class="go big" id="goSea">Appareiller</button>
    <button class="go" id="backBtn" style="margin-top:8px">Retour</button>`;
  ovl.classList.remove("hide"); ovl.scrollTop=0;
  const el=$("#telexTxt"); let i=0;
  const full=orders;
  const finish=()=>{ if(briefTyper){ clearInterval(briefTyper); briefTyper=null; } el.textContent=full; };
  el.textContent=""; el.onclick=finish;
  briefTyper=setInterval(()=>{ i+=2; el.textContent=full.slice(0,i)+(i<full.length?"▌":""); if(i%6===0) teleType(3); if(i>=full.length) finish(); },28);
  $("#goSea").onclick=()=>{ finish(); startMission(sc,true); };
  $("#backBtn").onclick=()=>{ finish(); showBrief(); };
}
function showAchievements(){
  heroOff();
  const a=loadAch(), n=Object.keys(a).length;
  card.innerHTML=`
    <h1>Distinctions</h1>
    <div class="sub">${n} / ${ACH.length} obtenues</div>
    <div class="achGrid">${ACH.map(x=>`<div class="ach${a[x.id]?" on":""}">${insigne(x.id)}<b>${x.t}</b><span>${x.d}</span></div>`).join("")}</div>
    <button class="go" id="backBtn" style="margin-top:12px">Retour</button>`;
  $("#backBtn").onclick=showBrief;
  ovl.scrollTop=0;
}
function showOptions(){
  heroOff();
  const sl=(k,lab)=>`<div class="optRow"><label>${lab}</label><input type="range" min="0" max="100" value="${Math.round(OPT[k]*100)}" data-opt="${k}"><span>${Math.round(OPT[k]*100)}</span></div>`;
  const tg=(k,lab,sub)=>`<div class="optRow"><label>${lab}${sub?`<small>${sub}</small>`:""}</label><button class="tgl${OPT[k]?" on":""}" data-tgl="${k}">${OPT[k]?"OUI":"NON"}</button></div>`;
  card.innerHTML=`
    <h1>Options</h1>
    <div class="sub">Son · confort · aides</div>
    <div class="optGrp">Volumes</div>
    ${sl("vMaster","Général")}${sl("vAmb","Ambiances (mer, moteurs)")}${sl("vFx","Effets (armes, alarmes)")}${sl("vVox","Voix de l'équipage")}
    <div class="optGrp">Messages à l'écran</div>
    <div class="diffRow" style="margin:4px 0 2px">${[["full","Complets"],["short","Courts"],["log","Journal seul"]].map(([k,l])=>
      `<button class="chip${(OPT.msgMode||"full")===k?" on":""}" data-msg="${k}">${l}</button>`).join("")}</div>
    <div class="diffLine" style="text-align:left">Toucher un message l'efface. Tout reste lisible dans le journal de quart (carte). « Journal seul » n'affiche que les alertes critiques.</div>
    <div class="optGrp">Confort</div>
    ${tg("vib","Vibrations","secousses, Asdic, tirs")}
    ${tg("redNight","Éclairage rouge de nuit","le poste passe au rouge la nuit")}
    ${tg("bigTxt","Messages en grand","texte du journal plus lisible")}
    ${tg("tc16","Compression ×16","pour les longs transits")}
    ${tg("sousTitres","Sous-titres des voix","la traduction s'affiche quand l'équipage parle")}
    <div class="optGrp">Ma carrière</div>
    <p style="font-size:14px;margin:4px 0 8px">Tout tient dans un fichier : tonnage, campagne, chantier, distinctions, patrouille en cours et réglages.</p>
    <div style="display:flex;gap:8px"><button class="go" id="expBtn">Exporter</button><button class="go" id="impBtn">Importer</button></div>
    <p id="etatCopie" style="font-size:14px;margin:8px 0 0">${autoCopie.etat()}</p>
    <div class="optGrp">Aides à la visée</div>
    ${tg("aids","Aides tactiques","ligne de tir TDC sur la carte, conseil « barre à… », fiche cible")}
    ${tg("tirManuel","Tir manuel","au périscope, vous mesurez vous-même distance, angle et vitesse du but")}
    <button class="go" id="backBtn" style="margin-top:14px">Retour</button>`;
  card.querySelectorAll("[data-opt]").forEach(r=>{
    r.oninput=()=>{ OPT[r.dataset.opt]=r.value/100; r.nextElementSibling&&(r.nextElementSibling.textContent=r.value); saveOpt(); };
    r.onchange=()=>{ saveOpt(); if(r.dataset.opt==="vVox") voix("los"); else if(r.dataset.opt==="vFx") ping(900,.1); else uiClick(0.3); };
  });
  $("#expBtn").onclick=exporterCarriere; $("#impBtn").onclick=importerCarriere;
  card.querySelectorAll("[data-tgl]").forEach(b=>b.onclick=()=>{ const k=b.dataset.tgl; OPT[k]=!OPT[k]; saveOpt(); showOptions(); });
  card.querySelectorAll("[data-msg]").forEach(b=>b.onclick=()=>{ OPT.msgMode=b.dataset.msg; saveOpt(); showOptions(); });
  $("#backBtn").onclick=showBrief;
}
function showUpgrades(){
  heroOff();
  const car=loadCareer(), u=loadUpg(), avail=car.tonnage-u.spent;
  const rows=UPG.map(x=>{
    const owned=u.owned.indexOf(x.id)>=0;
    const can=!owned && avail>=x.cost;
    const btn = owned ? `<span style="color:var(--phos)">✓ installé</span>`
      : `<button class="go" style="width:auto;padding:6px 12px;font-size:12px;${can?'':'opacity:.4'}" data-buy="${x.id}">${x.cost.toLocaleString("fr")} t</button>`;
    return `<div class="ln" style="align-items:flex-start;padding:7px 0;border-bottom:1px solid rgba(120,150,120,.14)">
      <b style="color:var(--txt);max-width:60%">${x.name}<br><span style="color:var(--txt-dim);font-size:13px">${x.desc}${x.an>1940?" En campagne : à partir de "+x.an+".":""}</span></b>
      <span>${btn}</span></div>`;
  }).join("");
  card.innerHTML=`
    <h1>Chantier naval</h1>
    <div class="sub">Crédit : ${avail.toLocaleString("fr")} t (tonnage de carrière)</div>
    <div style="margin:4px 0 14px">${rows}</div>
    <button class="go" id="backBtn">Retour</button>`;
  card.querySelectorAll("[data-buy]").forEach(b=>b.onclick=()=>{
    const uu=loadUpg(), x=UPG.find(z=>z.id===b.dataset.buy), av=loadCareer().tonnage-uu.spent;
    if(uu.owned.indexOf(x.id)>=0||av<x.cost) return;
    uu.owned.push(x.id); uu.spent+=x.cost; saveUpg(uu); showUpgrades();
  });
  $("#backBtn").onclick=showBrief;
}
function showLogbook(){
  heroOff();
  const arch=loadKtb().slice().reverse();
  const rows = arch.length
    ? arch.map(p=>{ const d=new Date(p.ts);
        const dd=`${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}`;
        return `<tr><td>${dd}</td><td>${p.scen||""}</td><td style="text-align:right">${(p.tons||0).toLocaleString("fr")} t</td><td>${p.lost?"✖ perdu":(p.grade?"note "+p.grade+" · ":"")+(p.medal||"—")}</td></tr>`;
      }).join("")
    : `<tr><td colspan="4" style="color:var(--txt-dim)">Aucune patrouille enregistrée.</td></tr>`;
  const car=loadCareer();
  card.innerHTML=`
    <h1>Journal de bord</h1>
    <div class="sub">Carrière — ${car.tonnage.toLocaleString("fr")} t · grade ${rankOf(car.tonnage)}</div>
    <div class="obj" style="text-align:left">Plus long tir au but : <b>${car.longestHit.toLocaleString("fr")} m</b> ·
      Grenades essuyées : <b>${car.charges}</b> · Meilleure patrouille : <b>${car.bestPatrol.toLocaleString("fr")} t</b></div>
    <div class="ktb"><table><tr style="color:var(--txt-dim)"><td>Date</td><td>Patrouille</td><td style="text-align:right">Tonnage</td><td>Distinction</td></tr>${rows}</table></div>
    <button class="go" id="backBtn">Retour</button>`;
  $("#backBtn").onclick=showBrief;
}
function startMission(sc,prepared){
  document.body.classList.remove("menu"); menuDrone(false);
  audio(); if(!prepared || !G){ saidOnceReset(); newGame(sc); } updateFireBtn(); syncSpeedBtns();
  ovl.classList.add("hide"); G.running=true; resize(); equipage.embarque();
  if(G.campYear) say("Patrouille de campagne, "+G.campYear+" — "+G.era.name+".","cmd");
  say(`${seul()?"Le Biber":"U-"+numeroBateau(anneeJeu())} appareille — « ${sc.name} ». ${torpRemaining()} torpilles à bord.`,"cmd");
  play("cloche",.5,false);
  tutoStart(sc);
}
$("#comms").addEventListener("pointerdown",e=>{
  const b=e.target.closest("[data-rep]"); if(!b||!G) return;
  G.repairTgt = b.dataset.rep==="auto" ? null : b.dataset.rep;
  say("Équipe de réparation : priorité "+({leak:"voie d'eau",fire:"incendie",hull:"coque"}[b.dataset.rep]||"répartie")+".","cmd");
});
/* ---------- patrol grading ---------- */
function gradePatrol(won){
  if(!won) return {pts:0, g:"—"};
  if(!G.reussie) return {pts:0, g:"D"};
  let p=0;
  p += G._objDone ? 40 : 15;                                    // objective
  p += G.fired>0 ? Math.round(20*Math.min(1,G.hits/G.fired)) : 12;  // torpedo economy
  p += Math.max(0, 20-2*(G.chargesTaken||0));                   // stealth
  p += Math.round(10*clamp(G.sub.hull/100,0,1));                // boat brought home
  p += Math.min(10, Math.floor((G.patrolTons||0)/5000));        // bonus tonnage
  const g = p>=90?"S":p>=75?"A":p>=60?"B":p>=40?"C":"D";
  return {pts:p, g};
}
function loadBest(){ try{ return JSON.parse(localStorage.getItem("uboot_best"))||{}; }catch(e){ return {}; } }
function saveBest(b){ ecrire("uboot_best",JSON.stringify(b)); }
const GRADE_ORDER="DCBAS";
const RANKS=[[0,"Leutnant zur See"],[8000,"Oberleutnant zur See"],[25000,"Kapitänleutnant"],[60000,"Korvettenkapitän"],[120000,"Ritterkreuzträger"]];
function showEnd(won){
  clearPatrol();                                           // this patrol is over
  heroOff();
  document.body.classList.add("menu"); resize();
  const achBefore=Object.keys(loadAch()).length;
  if(G.campYear){
    avanceCampagne(won);
  }
  const car=loadCareer();                                  // tonnage & patrols already updated in-mission
  if((G.longestHit||0)>car.longestHit) car.longestHit=G.longestHit;
  car.charges+=(G.chargesTaken||0);
  if(won && G.patrolTons>car.bestPatrol) car.bestPatrol=G.patrolTons;
  saveCareer(car);
  if(won && (G.chargesTaken||0)>=10) achieve("fantome");
  if(car.patrols>=10) achieve("loup");
  const gr=gradePatrol(won);
  if(gr.g==="S") achieve("excellence");
  // best result per scenario (stars on the menu cards) + daily challenge
  const key=G.daily?("daily:"+G.daily):(G.scenario.camp?null:G.scenario.id);
  let newBest=false;
  if(key && won && G.reussie){
    const B=loadBest(), prev=B[key];
    const score=gr.pts*100+Math.round((G.patrolTons||0)/10);
    if(!prev || score>prev.score){ B[key]={g:gr.g,score,tons:G.patrolTons,ts:Date.now()}; saveBest(B); newBest=!!prev||true; }
    if(G.daily && G._objDone) achieve("defi");
  }
  const upg=loadUpg(), credit=car.tonnage-upg.spent;
  const hull=Math.round(G.sub.hull);
  const medal=medalOf(G.patrolTons);
  const ktb=G.ktb||[];
  const arch=loadKtb();
  arch.push({ts:Date.now(), scen:G.scenario.name, tons:G.patrolTons, ships:ktb.length, medal, lost:!won, grade:gr.g});
  saveKtb(arch);
  const eqp=blocEquipage(won,gr.g);
  const newAch=Object.keys(loadAch()).length-achBefore;
  const coules=ktb.filter(e=>e.tons>0&&!/Prime/.test(e.label)).map(e=>e.tons);
  const rows = ktb.length
    ? ktb.map(e=>`<tr><td>J${e.day} ${e.hour}h</td><td>${e.label}</td><td>${e.grid}</td><td style="text-align:right">${e.tons.toLocaleString("fr")} t</td></tr>`).join("")
    : `<tr><td colspan="4" style="color:var(--txt-dim)">Aucun navire coulé.</td></tr>`;
  // career progress toward the next rank
  let ri=0; for(let i=0;i<RANKS.length;i++) if(car.tonnage>=RANKS[i][0]) ri=i;
  const nxt=RANKS[ri+1], prog = nxt ? clamp((car.tonnage-RANKS[ri][0])/(nxt[0]-RANKS[ri][0]),0,1) : 1;
  const acc=G.fired?Math.round(100*G.hits/G.fired):0;
  const verdict = !won ? (G.loseReason||"Bâtiment perdu.")
    : !G.reussie ? "Aucun navire coulé, objectif non rempli : le BdU ne compte pas cette patrouille."
    : gr.g==="S" ? "Le BdU salue une patrouille exemplaire. Dönitz en personne vous attend sur le quai."
    : gr.g==="A" ? (seul()?"Excellente patrouille. Vous descendez à terre la tête haute.":"Excellente patrouille. L'équipage descend à terre la tête haute.")
    : gr.g==="B" ? "Patrouille honorable. Le BdU note votre retour."
    : gr.g==="C" ? "Patrouille médiocre — le BdU attend davantage de mordant."
    : "Retour sans gloire. Le BdU s'interroge sur votre agressivité.";
  card.innerHTML=`
    <div class="endHead ${won?"win":"lose"}">
      <div class="stamp ${won?"":"lost"}">${won?gr.g:"✝"}</div>
      <div><h1>${won?"Patrouille terminée":"Bâtiment perdu"}</h1>
      <div class="sub">${G.scenario.name}${G.daily?" · Défi du "+G.daily:""}</div></div>
    </div>
    ${won&&coules.length?`<canvas class="palmares" id="palmares" width="720" height="400" role="img" aria-label="Retour au port, une flamme par navire coulé"></canvas>`:""}
    <p class="verdict">${verdict}</p>
    ${bilanHumain(ktb)?`<p class="humain">${bilanHumain(ktb)}</p>`:""}
    <div class="statGrid">
      <div><b>${(G.patrolTons||0).toLocaleString("fr")} t</b><span>tonnage</span></div>
      <div><b>${ktb.filter(e=>e.tons>0&&e.label.indexOf("Prime")<0).length}</b><span>navires</span></div>
      <div><b>${G.hits}/${G.fired}</b><span>torpilles (${acc}%)</span></div>
      <div><b>${G.chargesTaken||0}</b><span>grenadages</span></div>
      <div><b>${hull}%</b><span>coque</span></div>
      <div><b>${medal==="—"?"—":insigne("ritter")}</b><span>${medal==="—"?"aucune décoration":medal}</span></div>
    </div>
    ${won&&key?`<div class="obj" style="margin-bottom:8px">${newBest?"Nouveau record pour ce scénario — ":""}note <b>${gr.g}</b> (${gr.pts}/100)</div>`:""}
    ${newAch>0?`<div class="obj" style="color:var(--amber)">${newAch} nouvelle(s) distinction(s) obtenue(s) !</div>`:""}
    ${eqp.html}
    <div class="ktb"><div class="ktbT">Kriegstagebuch — journal de guerre</div>
      <table>${rows}</table></div>
    <div class="obj">Carrière : <b>${car.tonnage.toLocaleString("fr")} t</b> · ${car.patrols} patrouille(s) · <b>${RANKS[ri][1]}</b>
      <div class="rankBar"><i style="width:${Math.round(prog*100)}%"></i></div>
      <span style="font-size:10.5px">${nxt?("Prochain grade : "+nxt[1]+" à "+nxt[0].toLocaleString("fr")+" t"):"Grade maximal atteint"}</span><br>
      Crédit chantier : <b>${credit.toLocaleString("fr")} t</b>${prochainAchat(credit)}${
        G.campYear ? "<br>"+(won
          ? (loadCamp().over ? "<b>Campagne achevée.</b><br>"+EPILOGUE
                             : !G.reussie ? "Campagne : patrouille à refaire, nous sommes toujours en "+loadCamp().y+"." : "Campagne : cap sur "+loadCamp().y+" ("+eraFor(loadCamp().y).name+").")
          : "<b>Fin de carrière, "+G.campYear+".</b> La campagne s'arrête ici.") : ""}</div>
    <button class="go" id="upgBtn" style="margin-bottom:8px">Chantier naval</button>
    ${G.daily||(G.campYear&&loadCamp().over)?"":`<button class="go" id="reBtn" style="margin-bottom:8px">${G.campYear?"Patrouille suivante":"Recommencer"}</button>`}
    <button class="go" id="goBtn">Retour au port</button>`;
  eqp.brancher();
  { const cv=$("#palmares"); if(cv) retourAuPort(cv,coules); }
  ovl.classList.remove("hide"); ovl.scrollTop=0;
  const sc=SCENARIOS.find(x=>x.id===G.scenario.id)||G.scenario;
  $("#upgBtn").onclick=showUpgrades;
  const rb=$("#reBtn"); const campagne=!!G.campYear; if(rb) rb.onclick=()=>campagne?showCampagne():startMission(sc);
  $("#goBtn").onclick=()=>{ saidOnceReset(); showBrief(); };
  if(won) setTimeout(()=>{ play("cloche",.6,false); },300);
}
// le crédit dit à quoi il sert : l'équipement le plus proche
function prochainAchat(c){ const an=G.campYear||9999, L=UPG.filter(u=>!loadUpg().owned.includes(u.id)&&u.an<=an).sort((a,b)=>a.cost-b.cost); if(!L.length) return ""; const p=L.filter(u=>u.cost<=c).pop(); return p?", de quoi monter : "+p.name:", encore "+(L[0].cost-c).toLocaleString("fr")+" t avant : "+L[0].name; }
function saidOnceReset(){ for(const k in saidOnce) delete saidOnce[k]; detLockSaid=false; }

if(/dbg/.test(location.hash+location.search)) window.__dbg={equipage,hud,drawPeri,voix,play,returnToBase,loadCamp,newGame,retour,sauvegarde,Maj,VOIX,get G(){return G;}, step, SCENARIOS, startMission, toggleTDC, fireOne, fireSalvo, showBriefing, showEnd, achieve, showCampagne};
/* ---------- démarrage ---------- */
applyOpt(); resize(); showBrief(); requestAnimationFrame(loop);
try{ audio(); updateSndStat(); }catch(e){}   // start decoding samples immediately (context stays suspended until first tap)
