"use strict";
/* ---------- les postes : chaque officier fait son rapport ---------- */
let commsT=0, posteVu=null, posteDom=null;
const ORDRE_POSTES=["iwo","li","horcher","funker","wache","stm"], PORTRAITS=true;      // PORTRAITS : la planche img/equipage.webp est là
const METIER={iwo:"Torpilles",li:"Machines",horcher:"Hydrophone",funker:"Radio",wache:"Quart",stm:"Navigation"};
const postesBord=()=>seul()?["iwo","li","wache","stm"]:ORDRE_POSTES;      // Biber : ni radio, ni oreille, ni officiers
const DIT={};                                                    // dernière parole de chaque officier : {txt, t, cls}
const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const deg=a=>String(Math.round((a*R2D+90+360)%360)).padStart(3,"0")+"°", fr1=v=>v.toFixed(1).replace(".",",");
const heuresBatterie=s=>s.batt/((0.0018+9.3e-6*Math.pow(Math.max(0,s.vel),4.5))*(hasUpg("batt2")?0.65:1))/600;   // heures du bord à l'allure actuelle
const duree=h=>h>=48?"plus de "+Math.floor(h/24)+" jours":h>=2?Math.round(h)+" h":Math.max(1,Math.round(h*60))+" min";
const tubeRt=t=>Math.max(1,Math.ceil(t.rt/SIM));

// une phrase, et un niveau : 0 rien à signaler, 1 à surveiller, 2 urgent
function rapport(id){
  if(seul()&&id==="wache"&&G.sub.depth>=4) return [G.sub.periUp&&G.sub.peri>0.8?"Vous êtes au périscope.":"En plongée, vous ne voyez rien.",0];
  const s=G.sub, vivants=G.contacts.filter(c=>c.alive), chasse=vivants.some(c=>c.type==="escort"&&c.state==="hunt");
  if(id==="iwo"){ const n=tubesPares(), r=s.tubes.filter(t=>!t.loaded&&t.rt>0&&t.rt<1e6).sort((a,b)=>a.rt-b.rt)[0];
    if(s.tdc.on&&s.tdc.valid) { const e=etatTir(portee(s.tdc)), km=(s.tdc.rng/1000).toFixed(1).replace(".",",")+" km. "; return [e.n===2?"Solution prête, "+km+"À vos ordres.":e.n===1?"C'est loin, "+km+"Rapprochons-nous.":"Trop près pour tirer. Prenons du champ.",e.n===0?1:0]; }
    if(G.dmgTube!=null) return ["Tube "+(G.dmgTube+1)+" déformé. "+(n?n+(n>1?" tubes parés.":" tube paré."):"Aucun autre tube prêt."),1];
    if(!n) return [r?"Aucun tube paré. Le premier dans "+tubeRt(r)+" s.":"Plus une torpille à bord.",r?1:2];
    return [(n===s.tubes.length?(n>1?"Les "+n+" tubes sont parés":"Tube paré"):n+(n>1?" tubes parés":" tube paré")+(r?", le suivant dans "+tubeRt(r)+" s":""))+". "+(s.reserve?s.reserve+" en réserve.":"Plus de réserve."),0]; }
  if(id==="li"){
    if(s.leak>0&&s.fire>0) return ["Voie d'eau et incendie ! On se bat sur les deux.",2];
    if(s.leak>0) return ["Voie d'eau ! On colmate.",2]; if(s.fire>0) return ["Incendie à bord ! On étouffe les flammes.",2];
    if(s.depth>crushDepth()) return ["La coque ne tiendra pas à cette profondeur !",2]; if(s.hull<30) return ["Coque à "+Math.round(s.hull)+" %. Elle ne supportera plus grand-chose.",2];
    if(G.engineFail>0) return ["Avarie machine. Lente au mieux, on répare.",1]; if(s.air<30) return ["L'air est vicié. Il faut ventiler.",s.air<15?2:1]; if(s.depth>=4&&s.batt<20) return ["Batterie à "+Math.round(s.batt)+" %. Il faudra recharger.",1]; if(s.fuel<25) return ["Gazole à "+Math.round(s.fuel)+" %. Pensons au retour.",1];
    return [s.depth<4?(seul()?"Moteur":"Diesels")+(s.batt<99?" en marche, la batterie se recharge.":" en marche, batterie pleine."):s.vel<0.4?"Moteurs stoppés, tout est calme.":"À cette allure, batterie pour "+duree(heuresBatterie(s))+".",s.hull<60?1:0]; }
  if(id==="horcher"){
    if(s.depth<4) return ["En surface, je n'entends que nos diesels.",0]; const S=G.sound.filter(q=>q.type!=="whale"), e=S.filter(q=>q.type==="escort");
    if(chasse) return ["Hélices rapides sur nous"+(e.length?", au "+deg(e[0].b):"")+" !",2]; if(e.length) return ["Escorte au "+deg(e[0].b)+(e[0].strong?", toute proche.":", encore loin."),e[0].strong?1:0];
    if(S.length) return [(S.length>1?S.length+" bruits d'hélices":"Un bruit d'hélice")+", le plus net au "+deg(S[0].b)+".",0]; return [G.sound.length?"Rien que des baleines.":"Rien. La mer est vide.",0]; }
  if(id==="funker"){ const q=(G.radioQ||[]).length;
    if(s.depth>=4) return [q||G.missionAnnT>0?"Sourds en plongée. Des messages doivent nous attendre en surface.":"Antenne coupée, rien ne passe en plongée.",q?1:0];
    if(q) return ["Je prends un message, patience…",0]; return [G.mission&&G.mission.state!=="done"&&G.missionAnnT<=0?"Ordre reçu : "+missionShort(G.mission).toLowerCase()+".":"À l'écoute du B.d.U.",0]; }
  if(id==="wache"){
    if(G.planes.some(p=>p.state==="attack")&&s.depth<20) return ["Avion en attaque !",2]; if(s.depth>=4) return [s.periUp&&s.peri>0.8?"Au chaud. C'est vous qui voyez, au périscope.":"Relevés, trempés, on sèche au poste central.",0];
    if(G.planes.length) return ["Avion en vue !",2]; const n=(G.lastDrawn||[]).length, v=currentVisRange(); return [G.env.weather.name+", on voit à "+(v>=WORLD?"perte de vue":fr1(v/1000)+" km")+". Horizon "+(vivants.some(c=>c.seen!==undefined&&G.t-c.seen<20)?"occupé.":"vide."),0]; }
  const w=G.courseTgt; if(w){ const d=dist(s.x,s.y,w.x,w.y), v=s.vel*KN; return ["Route au "+deg(angTo(s.x,s.y,w.x,w.y))+", "+fr1(d/1000)+" km"+(v>0.2?", encore "+duree(d/v/600):"")+".",0]; }
  return ["Secteur "+grid(s.x,s.y)+", cap au "+deg(s.hdg)+(G.current&&G.current.v>0.3?". Un courant nous dérive.":"."),0];
}
// le détail d'un officier : lignes [intitulé, valeur, couleur]
function detailPoste(id){
  const s=G.sub, pc=v=>Math.round(v==null?100:v)+" %", etat=(v,a,b)=>v<a?"bad":v<b?"amb":"ok";
  if(id==="iwo") return [...s.tubes.map((t,i)=>["Tube "+(i+1),G.dmgTube===i?"déformé, "+Math.ceil(G.dmgTubeT/SIM)+" s":t.loaded?"paré":t.rt>0&&t.rt<1e6?"recharge, "+tubeRt(t)+" s":"vide",G.dmgTube===i?"bad":t.loaded?"ok":"amb"]),
    ["Torpilles en réserve",String(s.reserve),s.reserve?"":"bad"],["Calculateur (TDC)",s.tdc.on?(s.tdc.valid?"solution prête":"hors de portée ou mauvais angle"):"aucune cible",s.tdc.on?(s.tdc.valid?"ok":"amb"):""],["Tirées, au but",G.fired+", "+G.hits],["Obus de 88 mm",String(G.shells),G.shells?"":"bad"],["Leurres Bold",String(G.bolds),G.bolds?"":"bad"],
    ["Coulés",G.scenario.duel?"le destroyer reste à couler":G.merchSunk+" sur "+G.need,G.need&&G.merchSunk>=G.need?"ok":""],["Tonnage de la patrouille",(G.patrolTons||0).toLocaleString("fr")+" t"],["Moral de l'équipage",pc(G.morale),etat(G.morale==null?100:G.morale,40,70)],["Blessés",String(G.wounded||0),G.wounded>0?"amb":"ok"]];
  if(id==="li") return [["Voie d'eau",s.leak>0?"on colmate":"aucune",s.leak>0?"bad":"ok"],["Incendie",s.fire>0?"en cours":"aucun",s.fire>0?"bad":"ok"],["Coque",pc(s.hull),etat(s.hull,30,60)],["Profondeur limite",crushDepth()+" m",s.depth>crushDepth()?"bad":""],["Machines",G.engineFail>0?"avarie, vitesse limitée":"en ordre",G.engineFail>0?"bad":"ok"],["Périscope",G.dmgScope?"faussé, "+Math.ceil(G.dmgScope/SIM)+" s":"en ordre",G.dmgScope?"bad":"ok"],
    ["Propulsion",seul()?(s.depth<4&&s.fuel>0?"moteur de surface":"moteur électrique"):s.depth<4&&s.fuel>0?"diesels":"moteurs électriques"],...(s.depth>=4?[["Batterie à cette allure",duree(heuresBatterie(s)),etat(s.batt,20,50)],["Air",duree(s.air*0.24/(G.scenario.biber?4:1))+" de plongée",etat(s.air,30,60)]]:[["Batterie",pc(s.batt)+(s.batt<99&&s.fuel>0?", en charge":""),etat(s.batt,20,50)]]),["Gazole",pc(s.fuel),etat(s.fuel==null?100:s.fuel,10,25)],["Ballasts",s.ballast>70?"noyés":s.ballast<20?"chassés":"à l'équilibre"]];
  if(id==="horcher"){ const S=s.depth<4?[]:G.sound.slice(0,6); return [...(S.length?S.map(q=>["Au "+deg(q.b),(q.type==="escort"?"hélices rapides, une escorte":q.type==="whale"?"une baleine":"hélices lentes, un cargo")+(q.strong?", proche":", loin"),q.type==="escort"?(q.strong?"bad":"amb"):""]):[["Écoute",s.depth<4?"impossible en surface":"aucun bruit"]]),["Couche thermique",Math.round(G.layer||130)+" m",s.depth>(G.layer||130)?"ok":""],["Notre bruit",G.totalSilence?"silence total":s.silent?"réduit":s.vel>6?"fort":"normal",G.totalSilence?"ok":s.vel>6?"amb":""]]; }
  if(id==="funker"){ const o=G.mission&&G.missionAnnT<=0?missionOrderText(G.mission):null; return [["Antenne",s.depth<4?"en réception":"coupée en plongée",s.depth<4?"ok":"amb"],["Messages en attente",(G.radioQ||[]).length?"oui, en surface":"non",(G.radioQ||[]).length?"amb":""],["Ordre du B.d.U.",!G.mission?"aucun ordre particulier":G.mission.state==="done"?"accompli":G.missionAnnT>0?"rien reçu pour l'instant":(o||missionShort(G.mission)).replace(/^ORDRE : /,""),G.mission&&G.mission.state==="done"?"ok":"amb"],...(G.intel||[]).slice(-3).reverse().map(q=>["Convoi signalé il y a "+duree(Math.max(0,G.t-q.time)/600),"secteur "+grid(q.x,q.y)])]; }
  if(id==="wache") return [["Heure",todInfo(G.env.clock).label.toLowerCase()+", "+Math.floor(((G.env.clock%24)+24)%24)+" h"],["Météo",G.env.weather.name.toLowerCase()],["Visibilité",currentVisRange()>=WORLD?"maximale":fr1(currentVisRange()/1000)+" km"],["Lune",G.moon>0.7?"pleine, nuits claires":G.moon<0.25?"nouvelle, nuits noires":"partielle"],["Avions",!G.air?"aucun attendu ici":s.depth>=6?"on ne voit rien en plongée":G.planes.length?G.planes.length+" en vue":"aucun en vue",G.planes.length&&s.depth<20?"bad":""]];
  return [["Secteur",grid(s.x,s.y)],["Cap",deg(s.hdg)],["Barre",s.rudder<-0.12?"à gauche":s.rudder>0.12?"à droite":"à zéro"],["Assiette",s.pitch>0.05?"en plongée":s.pitch<-0.05?"en remontée":"nulle"],["Point de route",G.courseTgt?"au "+deg(angTo(s.x,s.y,G.courseTgt.x,G.courseTgt.y))+", à "+fr1(dist(s.x,s.y,G.courseTgt.x,G.courseTgt.y)/1000)+" km":"aucun, posez-le sur la carte"],["Courant",G.current&&G.current.v>0.05?"vers le "+deg(G.current.a):"négligeable"],["Situation",G.phase==="transit"?"entre deux convois":"au contact"]];
}
function portrait(id,etat){ const i=ORDRE_POSTES.indexOf(id); return etat==="absent"?`<i class="tete">?</i>`:PORTRAITS?`<i class="tete photo ${etat||""}" style="background-position:${i%3*50}% ${(i/3|0)*100}%"></i>`:`<i class="tete">${CREW[id].tag.replace(/[^A-Z]/g,"").slice(0,2)}</i>`; }
const signeEquipage=()=>JSON.stringify([seul(),G.blesses||0,G.absents||0,G.niv||0]);
function batitPostes(el){
  posteDom={vu:posteVu,sig:signeEquipage()}; const c=CREW[posteVu], nom=id=>{ if(seul()) return ""; const e=equipage.indispo(id); return e?nomCourt(id)+(e==="blesse"?", blessé":", à l'hôpital"):CREW[id].name; }, tete=id=>seul()?"":`<span class="tg">${portrait(id,equipage.indispo(id))}${galons(comp(id))}</span>`;
  if(!posteVu){ el.innerHTML='<div class="postes">'+postesBord().map(id=>`<button class="poste" data-p="${id}">${tete(id)}<span class="pt"><span class="pn">${METIER[id]}<small>${nom(id)}</small></span><span class="pr"></span></span></button>`).join("")+"</div>"; for(const b of el.querySelectorAll(".poste")) b.onclick=()=>{ uiClick(.4); posteVu=b.dataset.p; commsT=0; el.scrollTop=0; }; }
  else { el.innerHTML=`<div class="fichePoste"><div class="pTete">${tete(posteVu)}<span class="pt"><span class="pn">${METIER[posteVu]}<small>${nom(posteVu)}</small></span><span class="pr"></span></span><button class="pRetour" id="pRetour">Retour</button></div><div class="pLignes"></div>`+(posteVu==="li"?'<div class="pRep"><b>Réparer d\'abord</b><div>'+[["auto","Au mieux"],["leak","Voie d'eau"],["fire","Incendie"],["hull","Coque"]].map(([k,t])=>`<button class="rep" data-rep="${k}">${t}</button>`).join("")+"</div></div>":"")+"</div>"; el.querySelector("#pRetour").onclick=()=>{ uiClick(.4); posteVu=null; commsT=0; }; }
}
function updateComms(dt){
  commsT-=dt; if(commsT>0&&posteDom&&posteDom.vu===posteVu) return; commsT=0.25;
  if(posteVu&&!postesBord().includes(posteVu)) posteVu=null;
  const el=$("#comms"); if(!posteDom||posteDom.vu!==posteVu||posteDom.sig!==signeEquipage()||!el.firstElementChild) batitPostes(el);
  const met=(b,id)=>{ if(!b) return; const [r,n]=rapport(id), d=!seul()&&DIT[CREW[id].tag], parle=d&&performance.now()-d.t<7000&&n<2, t=parle?d.txt:r, p=b.querySelector(".pr"); if(p.textContent!==t) p.textContent=t; b.classList.toggle("n1",n===1); b.classList.toggle("n2",n===2); b.classList.toggle("parle",!!parle); };
  if(!posteVu) for(const b of el.querySelectorAll(".poste")) met(b,b.dataset.p);
  else { met(el.querySelector(".pTete"),posteVu); const n=comp(posteVu), i=equipage.indispo(posteVu), h=[...(seul()?[]:[["Expérience",i==="blesse"?"blessé, son second tient le poste":i?"à l'hôpital, un remplaçant tient le poste":NIVEAUX[n][1]+(n?", "+APPORT[posteVu](n):""),i?"amb":n?"ok":""]]),...detailPoste(posteVu).filter(l=>!seul()||!/88 mm|Bold|Moral|Blessés|en réserve/.test(l[0]))].map(([k,v,c])=>`<div class="ln"><b>${esc(k)}</b><span class="${c||""}">${esc(v)}</span></div>`).join(""); if(posteDom.h!==h){ posteDom.h=h; el.querySelector(".pLignes").innerHTML=h; } for(const b of el.querySelectorAll(".rep")) b.classList.toggle("on",(G.repairTgt||"auto")===b.dataset.rep); }
}

/* ---------- HUD ---------- */
const poser=(id,t)=>{ const e=$(id); if(e.textContent!==t) e.textContent=t; };
// l'état d'alerte, en une phrase : bande au-dessus des commandes, en-tête sur la carte, bord haut au périscope
function etatBord(){ const e=k=>G.contacts.some(c=>c.alive&&c.type==="escort"&&c.state===k); return e("hunt")?["Repéré : ils foncent sur nous","rouge"]:e("search")?["Ils nous cherchent","ambre"]:G.totalSilence?["Silence total","vert"]:G.risque?[RISQUES[G.risque.k].b,"ambre"]:["",""]; }
function hud(){
  const s=G.sub, pc=v=>Math.round(v==null?100:v)+" %";
  poser("#sDepth",Math.round(s.depth)+" m"); poser("#sHead",String(Math.round((s.hdg*R2D+90+360)%360)).padStart(3,"0")+"°"); poser("#sSpeed",s.vel.toFixed(1).replace(".",","));
  poser("#sBatt",pc(s.batt)); poser("#sAir",pc(s.air)); poser("#sHull",pc(s.hull)); poser("#sFuel",pc(s.fuel));
  // ce que l'équipage perçoit : pings sur la coque, hélices qui approchent
  const hunted=G.contacts.some(c=>c.alive&&c.type==="escort"&&c.state==="hunt"), searched=G.contacts.some(c=>c.alive&&c.type==="escort"&&c.state==="search");
  if(hunted && !G._wasHunted) play("cloche",.6,false);
  G._wasHunted=hunted;
  const et=$("#etat"), [tx,cl]=etatBord(); poser("#etat",tx); et.className=tx?"on "+cl:"";
  $("#alert").classList.toggle("on", hunted);
  $("#gHull").classList.toggle("cache",s.hull>=70); $("#gFuel").classList.toggle("cache",(s.fuel==null?100:s.fuel)>=30);
  $("#gFuel").classList.toggle("warn",s.fuel<20); $("#gAir").classList.toggle("warn",s.air<30); $("#gBatt").classList.toggle("warn",s.batt<20); $("#gHull").classList.toggle("warn",s.hull<45); $("#gDepth").classList.toggle("warn",s.depth>crushDepth());
  // les boutons montrent l'état réel du bateau
  const surf=s.depth<4;
  document.body.classList.toggle("ensurface",surf);
  $("#bPeri").classList.toggle("on", s.periUp); $("#bPeri").classList.toggle("attend", !!s.periAuto); poser("#bPeri", surf?"Jumelles":s.periUp?"Baisser":s.periAuto?"Annuler":"Hisser"); $("#bPeri").disabled=surf;
  const obs=s.scopeType==="obs"; poser("#scopeT",obs?"Veille":"Attaque"); poser("#scopeTDC",s.tdc.on?"Libérer":"Viser"); $("#scopeTDC").classList.toggle("on",s.tdc.on);
  $('[data-set="0"]').classList.toggle("on", surf); $('[data-set="12"]').classList.toggle("on", !surf && s.depth<=PERISCOPE_DEPTH); $("#bDeep").classList.toggle("on", s.depth>(G.layer||130));
  $("#bSilent").classList.toggle("on", s.silent); poser("#bSilent",!s.silent?"Silence":s.spd>0?"Silence lente":"Silence stop"); tutoMarque();
  drawPupitre();
  // torpedo stopwatch — run time of the nearest-to-impact torpedo, in real seconds
  let swBest=null, swN=0;
  for(const t of G.torps){ if(t.ally||t.eta==null) continue; const rem=t.eta-(G.t-t.t0);
    if(rem>-1){ swN++; if(!swBest||rem<swBest.rem) swBest={rem,t}; } }
  const sw=$("#stopw");
  if(swBest){
    const sec=Math.max(0,Math.ceil(swBest.rem/SIM));
    sw.innerHTML=sec+" s<small>"+(swBest.t.tgtNm||"")+(swN>1?" · "+swN+" torpilles":"")+"</small>";
    sw.classList.add("on"); sw.classList.toggle("hot",sec<=5);
    if(sec!==G._swSec){ G._swSec=sec; if(sec<=10||sec%5===0) tickSfx(sec<=3); }
  } else if(sw.classList.contains("on")){ sw.classList.remove("on","hot"); G._swSec=null; }
  { const n=tubesPares(), rt=Math.min(...s.tubes.filter(t=>!t.loaded&&t.rt>0&&t.rt<1e6).map(t=>t.rt));
    poser("#bFire", n?"Feu 1 tube":isFinite(rt)?"Recharge "+Math.ceil(rt/SIM)+" s":"Tubes vides"); poser("#bSalvo", n>1?"Feu "+n+" tubes":"Salve"); }
  // night red-light mode inside the boat
  document.body.classList.toggle("night", OPT.redNight && todInfo(G.env.clock).light<=0.30);
  // deck gun & Bold decoy availability + stock readouts
  const bg=$("#bGun"), bd=$("#bDecoy");
  poser("#bGun","Canon "+G.shells);
  bg.disabled = s.depth>=4 || G.shells<=0 || G.gunT>0;
  poser("#bDecoy","Leurre "+G.bolds);
  bd.disabled = s.depth<8 || G.bolds<=0;
}

/* ---------- title screen: a night at sea, drawn live ---------- */
const TSTARS=[...Array(110)].map((_,i)=>({x:((i*7919)%997)/997, y:((i*104729)%991)/991, s:0.6+((i*31)%10)/10, p:i*1.7}));
function drawTitle(ms){
  const w=cvT.width,h=cvT.height,cx=cxT; if(w<4||h<4) return;
  const t=ms/1000, H=h*0.215, u=Math.min(w,h)/100;
  // sky
  let g=cx.createLinearGradient(0,0,0,H); g.addColorStop(0,"#02050a"); g.addColorStop(1,"#10222c");
  cx.fillStyle=g; cx.fillRect(0,0,w,H+1);
  for(const st of TSTARS){ if(st.y*H>H-6*DPR) continue;
    cx.fillStyle=`rgba(225,235,245,${(0.25+0.55*Math.abs(Math.sin(t*0.7+st.p)))*st.s*0.8})`;
    cx.fillRect(st.x*w, st.y*(H-8*DPR), 1.3*DPR*st.s, 1.3*DPR*st.s); }
  // moon + halo
  const mx=w*0.84, my=H*0.72, mr=4.2*u;
  let mg=cx.createRadialGradient(mx,my,mr*0.6,mx,my,mr*6); mg.addColorStop(0,"rgba(240,236,210,.28)"); mg.addColorStop(1,"rgba(240,236,210,0)");
  cx.fillStyle=mg; cx.fillRect(mx-mr*6,my-mr*6,mr*12,mr*12);
  cx.fillStyle="#efe9cf"; cx.beginPath(); cx.arc(mx,my,mr,0,TAU); cx.fill();
  cx.fillStyle="rgba(180,176,150,.35)"; cx.beginPath(); cx.arc(mx-mr*0.3,my-mr*0.2,mr*0.25,0,TAU); cx.arc(mx+mr*0.35,my+mr*0.3,mr*0.18,0,TAU); cx.fill();
  // drifting clouds across the moon
  for(let k=0;k<4;k++){ const cxp=((t*6*DPR*(1+k*0.3)+k*w*0.37)%(w*1.6))-w*0.3, cyp=H*(0.18+k*0.14);
    cx.fillStyle=`rgba(8,14,20,${0.55-k*0.08})`; cx.beginPath(); cx.ellipse(cxp,cyp,w*0.16,H*0.045,0,0,TAU); cx.fill(); }
  // far convoy on the horizon + a burning ship + an escort's searchlight
  const hz=H;
  for(let k=0;k<5;k++){ const sx=w*(0.08+k*0.075)+((t*1.2*DPR)%(w*0.05)), sw=(7+k%2*3)*DPR;
    cx.fillStyle="#050a0e"; cx.fillRect(sx,hz-3.2*DPR,sw,3.2*DPR); cx.fillRect(sx+sw*0.4,hz-5.5*DPR,sw*0.2,2.4*DPR); }
  const fx=w*0.47, fl=0.6+0.4*Math.sin(t*9)*Math.sin(t*5.3);
  let fg=cx.createRadialGradient(fx,hz-2*DPR,0,fx,hz-2*DPR,26*DPR); fg.addColorStop(0,`rgba(255,160,60,${0.55*fl})`); fg.addColorStop(1,"rgba(255,120,40,0)");
  cx.fillStyle=fg; cx.fillRect(fx-26*DPR,hz-28*DPR,52*DPR,40*DPR);
  cx.fillStyle="rgba(20,20,22,.55)"; for(let k=0;k<5;k++){ cx.beginPath(); cx.arc(fx+k*3*DPR+Math.sin(t+k)*2*DPR,hz-8*DPR-k*7*DPR,(3+k*1.6)*DPR,0,TAU); cx.fill(); }
  const ex=w*0.30, ang=-Math.PI/2+Math.sin(t*0.23)*1.1;
  if(Math.sin(t*0.23)>-0.6){ cx.save(); cx.translate(ex,hz-4*DPR); cx.rotate(ang);
    let lg=cx.createLinearGradient(0,0,0,-h*0.5); lg.addColorStop(0,"rgba(230,235,210,.20)"); lg.addColorStop(1,"rgba(230,235,210,0)");
    cx.fillStyle=lg; cx.beginPath(); cx.moveTo(-1.5*DPR,0); cx.lineTo(-18*DPR,-h*0.5); cx.lineTo(18*DPR,-h*0.5); cx.lineTo(1.5*DPR,0); cx.fill(); cx.restore(); }
  // sea
  g=cx.createLinearGradient(0,hz,0,h); g.addColorStop(0,"#0c1c24"); g.addColorStop(0.35,"#061018"); g.addColorStop(1,"#010305");
  cx.fillStyle=g; cx.fillRect(0,hz,w,h-hz);
  // moonlight glitter path
  for(let k=0;k<70;k++){ const f=k/70, yy=hz+Math.pow(f,1.6)*(h-hz), spread=(4+f*60)*DPR;
    const xx=mx+Math.sin(k*12.9+t*1.3)*spread, a=(0.55-f*0.4)*(0.4+0.6*Math.abs(Math.sin(t*2.3+k)));
    cx.fillStyle=`rgba(236,232,200,${a.toFixed(3)})`; cx.fillRect(xx,yy,(3+f*16)*DPR,1.2*DPR*(1+f)); }
  // swell lines (perspective)
  for(let r=0;r<14;r++){ const f=r/14, yy=hz+Math.pow(f,1.7)*(h-hz)+2*DPR;
    cx.strokeStyle=`rgba(150,190,200,${0.05+f*0.07})`; cx.lineWidth=(0.6+f*1.4)*DPR; cx.beginPath();
    for(let x=0;x<=w;x+=12*DPR){ const y2=yy+Math.sin(x/(40*DPR*(1+f*3))+t*(0.6+f)+r)*(1+f*5)*DPR; x?cx.lineTo(x,y2):cx.moveTo(x,y2); }
    cx.stroke(); }
  // our U-boat running on the surface, left to right, riding the swell
  const L=Math.min(w*0.62,70*u), period=80, ph=(((t+36)%period)/period);
  const bx=-L*0.6+ph*(w+L*1.2), by=hz+(h-hz)*0.06+Math.sin(t*0.9)*1.6*DPR, roll=Math.sin(t*0.9+0.6)*0.012;
  cx.save(); cx.translate(bx,by); cx.rotate(roll);
  // wake
  for(let k=0;k<26;k++){ const wx=-L*0.5-k*L*0.07, a=0.24*(1-k/26);
    cx.strokeStyle=`rgba(210,230,235,${a})`; cx.lineWidth=1.2*DPR; cx.beginPath();
    cx.moveTo(wx,-0.5*DPR); cx.lineTo(wx-L*0.05,(1.2+k*0.35)*DPR); cx.moveTo(wx,0.5*DPR); cx.lineTo(wx-L*0.05,-(0.4+k*0.18)*DPR); cx.stroke(); }
  cx.fillStyle="#04080b"; cx.strokeStyle="rgba(120,140,150,.25)"; cx.lineWidth=1*DPR;
  cx.beginPath(); cx.moveTo(-L*0.5,0); cx.lineTo(L*0.46,0); cx.lineTo(L*0.52,-L*0.028); cx.lineTo(L*0.36,-L*0.035);
  cx.lineTo(-L*0.42,-L*0.035); cx.lineTo(-L*0.5,-L*0.012); cx.closePath(); cx.fill(); cx.stroke();
  cx.beginPath(); cx.moveTo(-L*0.09,-L*0.035); cx.lineTo(-L*0.085,-L*0.105); cx.lineTo(L*0.02,-L*0.115); cx.lineTo(L*0.075,-L*0.1); cx.lineTo(L*0.085,-L*0.035); cx.closePath(); cx.fill(); cx.stroke();
  cx.fillRect(-L*0.02,-L*0.16,L*0.008,L*0.05); cx.fillRect(L*0.012,-L*0.145,L*0.006,L*0.035);
  cx.fillRect(L*0.19,-L*0.058,L*0.006,L*0.024); cx.fillRect(L*0.17,-L*0.062,L*0.05,L*0.006);   // 88 mm gun
  cx.strokeStyle="rgba(20,28,32,.9)"; cx.beginPath(); cx.moveTo(-L*0.44,-L*0.035); cx.lineTo(-L*0.05,-L*0.13); cx.lineTo(L*0.46,-L*0.02); cx.stroke();  // jumping wire
  // bow wave
  cx.fillStyle="rgba(225,240,242,.35)"; cx.beginPath(); cx.ellipse(L*0.49,0,L*0.05,1.6*DPR,0,0,TAU); cx.fill();
  cx.restore();
  // mist over the water + vignette
  const mist=cx.createLinearGradient(0,hz-10*DPR,0,hz+h*0.12); mist.addColorStop(0,"rgba(90,110,120,0)"); mist.addColorStop(0.5,"rgba(90,110,120,.08)"); mist.addColorStop(1,"rgba(90,110,120,0)");
  cx.fillStyle=mist; cx.fillRect(0,hz-10*DPR,w,h*0.14);
  const vg=cx.createRadialGradient(w/2,h*0.3,Math.min(w,h)*0.2,w/2,h*0.4,Math.max(w,h)*0.75); vg.addColorStop(0,"rgba(0,0,0,0)"); vg.addColorStop(1,"rgba(0,0,0,.75)");
  cx.fillStyle=vg; cx.fillRect(0,0,w,h);
}
