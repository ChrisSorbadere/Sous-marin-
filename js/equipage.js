"use strict";
/* ---------- l'équipage progresse : expérience, blessures, décorations ----------
   Deux équipages : « libre » pour les patrouilles à l'unité, « camp » pour la campagne, où l'on repart avec un équipage neuf à chaque nouvelle campagne. */
const NIVEAUX=[[0,"Nouveau"],[30,"Aguerri"],[80,"Vétéran"],[160,"As du métier"]];
const APPORT={ iwo:n=>"tubes rechargés "+6*n+" % plus vite", li:n=>"réparations "+10*n+" % plus rapides", horcher:n=>"écoute "+6*n+" % plus loin",
  funker:n=>"convois trouvés "+12*n+" % plus tôt", wache:n=>"avions repérés à temps, "+7*n+" % de risque en moins", stm:n=>"gazole économisé de "+6*n+" %" };
const COURT={iwo:"tubes rechargés plus vite",li:"réparations plus rapides",horcher:"écoute plus lointaine",funker:"convois trouvés plus tôt",wache:"avions repérés à temps",stm:"gazole économisé"};
// ce que l'expérience rapporte, en clair : le prochain galon et son effet
function versGalon(id,xp){ const n=equipage.niveau(xp), s=NIVEAUX[n+1]; if(!s) return ""; const r=s[0]-xp; return "encore "+r+" point"+(r>1?"s":"")+" avant "+(n?"le prochain":"son")+" galon : "+COURT[id]; }
const FAIT={ iwo:["trois coups au but",()=>G.hits>=3], li:["bateau ramené malgré les grenades",()=>(G.chargesTaken||0)>=3], horcher:["escorte semée",()=>(G.semees||0)>0],
  funker:["ordre du B.d.U. accompli",()=>!!G.mission&&G.mission.state==="done"], wache:["attaque de nuit ou en surface",()=>(G._nightSinks||0)>0||!!G._lastHitSurf], stm:["longue route",()=>G.t>=3600] };
const nomCourt=id=>CREW[id].name.split(" ").pop();
const equipage={
  tout(){ let e={}; try{ e=JSON.parse(localStorage.getItem("uboot_equipage"))||{}; }catch(x){}
    const homme=(o,n)=>{ o=o&&typeof o==="object"?o:{xp:Math.min(n,12)*10,p:n}; const v=k=>Number.isFinite(o[k])&&o[k]>0?Math.floor(o[k]):0; return {xp:v("xp"),p:v("p"),b:v("b"),d:v("d"),abs:v("abs")}; };
    const groupe=(g,n)=>Object.fromEntries(ORDRE_POSTES.map(id=>[id,homme(g&&g[id],n)]));
    return {libre:groupe(e.libre,loadCareer().patrols),camp:groupe(e.camp,loadCamp().over?0:loadCamp().p)}; },     // les patrouilles déjà faites comptent
  poser(e){ ecrire("uboot_equipage",JSON.stringify(e)); this._c=null; },
  neuf(k){ const e=this.tout(); e[k]=Object.fromEntries(ORDRE_POSTES.map(id=>[id,{xp:0,p:0,b:0,d:0,abs:0}])); this.poser(e); },
  cle(){ return G&&(G.campYear||G.scenario&&G.scenario.camp)?"camp":"libre"; },
  niveau(xp){ let n=0; NIVEAUX.forEach((q,i)=>{ if(xp>=q[0]) n=i; }); return n; },
  // à l'appareillage, la patrouille emporte les niveaux du moment et la liste des hommes à terre
  embarque(){ const g=this.tout()[this.cle()]; G.niv={}; G.absents={}; for(const id of ORDRE_POSTES){ G.niv[id]=this.niveau(g[id].xp); if(g[id].abs) G.absents[id]=1; } G.blesses={}; },
  indispo(id){ return G&&G.blesses&&G.blesses[id]?"blesse":G&&G.absents&&G.absents[id]?"absent":""; },
  blesse(){ const L=ORDRE_POSTES.filter(id=>!this.indispo(id)); if(!L.length||Math.random()<0.5) return; const id=L[Math.floor(Math.random()*L.length)], grave=Math.random()<0.3;
    (G.blesses||(G.blesses={}))[id]=grave?2:1; say(CREW[id].name+" est "+(grave?"gravement ":"")+"blessé. Son second le remplace.","alarm"); },
  // au retour : ce que chacun a gagné
  bilan(won,note){ const e=this.tout(), k=this.cle(), g=e[k], R={};
    for(const id of ORDRE_POSTES){ const o=g[id], r=R[id]={gain:0,fait:"",etat:this.indispo(id),grave:!!(G.blesses&&G.blesses[id]===2)}, av=this.niveau(o.xp);
      if(!won){ r.niv=av; continue; }
      if(G.reussie&&r.etat!=="absent"){ r.gain=10+(note==="S"?5:note==="A"?3:0); if(FAIT[id][1]()){ r.gain+=5; r.fait=FAIT[id][0]; } o.xp+=r.gain; o.p++; }
      o.abs=0; if(r.etat==="blesse"){ o.b++; if(r.grave) o.abs=1; }
      r.niv=this.niveau(o.xp); r.monte=r.niv>av; r.xp=o.xp; }
    if(won) this.poser(e); return R; },
  prime(k,n){ const e=this.tout(); for(const id of ORDRE_POSTES) e[k][id].xp+=n; this.poser(e); },
  decore(k,id){ const e=this.tout(), o=e[k][id]; o.d++; o.xp+=10; this.poser(e); return CROIX(o.d); },
  medailles(o){ return [o.d>=2?"Croix de fer 1re classe":o.d===1?"Croix de fer 2e classe":"",o.d>2?(o.d-2)+(o.d>3?" citations":" citation"):"",o.p>=2?"insigne des sous-mariniers":"",o.b?"insigne des blessés":""].filter(Boolean); }
};
const CROIX=d=>d===1?"Croix de fer 2e classe":d===2?"Croix de fer 1re classe":"Citation à l'ordre du jour";
// niveau utile à bord : 0 si l'homme est blessé ou resté à terre
function comp(id){ return G&&!seul()&&G.niv&&!equipage.indispo(id)?G.niv[id]||0:0; }
const galons=n=>`<u class="galons" aria-label="${NIVEAUX[n][1]}">${"<s></s>".repeat(n)}</u>`;

/* l'écran de retour : six visages, et un homme à décorer */
function blocEquipage(won,note){
  if(seul()) return {html:`<div class="obj">${won?"Vous étiez seul à bord. Votre équipage vous attend au port.":"Vous étiez seul à bord. Votre équipage est resté au port."}</div>`,brancher(){}};
  const k=equipage.cle(), R=equipage.bilan(won,note), peut=won&&G.reussie&&"SAB".includes(note);
  if(!won) return {html:`<div class="obj">${k==="camp"?"L'équipage a disparu avec le bateau. La prochaine campagne commencera avec des hommes neufs.":"L'équipage a été recueilli. Il garde son expérience, sans rien gagner cette fois."}</div>`,brancher(){}};
  const carte=id=>{ const r=R[id], t=r.etat==="blesse"?(r.grave?"blessé grave, à terre une patrouille":"blessé, remis au départ"):r.etat==="absent"?"de retour à bord":r.monte?"devient "+NIVEAUX[r.niv][1].toLowerCase()+" : "+COURT[id]:r.fait||(r.gain?"":"rien à signaler");
    return `<button class="homme${r.monte?" monte":""}" data-h="${id}"${peut&&r.etat!=="absent"?"":" disabled"}>${portrait(id,r.etat==="blesse"?"blesse":"")}${galons(r.niv)}<b>${nomCourt(id)}</b><small>${r.gain?"+"+r.gain+" points":""}${r.gain&&t?", ":""}${t}</small></button>`; };
  const proches=ORDRE_POSTES.filter(id=>R[id].gain&&!R[id].monte&&versGalon(id,R[id].xp)).sort((a,b)=>{ const q=id=>NIVEAUX[R[id].niv+1][0]-R[id].xp; return q(a)-q(b); }).slice(0,2);
  return {html:`<div class="equip"><div class="ktbT">L'équipage</div><p id="decoTxt">${peut?"Un homme mérite une décoration. Touchez-le.":G.reussie?"Il faut une note B ou mieux pour décorer un homme.":"Sans résultat, pas d'expérience gagnée."}</p><div class="hommes">${ORDRE_POSTES.map(carte).join("")}</div>${proches.length?`<p class="versGalon">${proches.map(id=>nomCourt(id)+", "+versGalon(id,R[id].xp)+".").join("<br>")}</p>`:""}</div>`,
    brancher(){ for(const b of document.querySelectorAll(".homme")) b.onclick=()=>{ const id=b.dataset.h, m=equipage.decore(k,id); for(const x of document.querySelectorAll(".homme")) x.disabled=true; b.classList.add("decore"); $("#decoTxt").textContent=CREW[id].name+" reçoit : "+m+"."; play("cloche",.5,false); }; }};
}
/* le rôle d'équipage, au menu */
function showEquipage(k){
  heroOff(); k=k==="camp"?"camp":"libre"; const g=equipage.tout()[k];
  card.innerHTML=`<h1>Équipage</h1><div class="diffRow"><button class="chip${k==="libre"?" on":""}" data-e="libre">Patrouilles libres</button><button class="chip${k==="camp"?" on":""}" data-e="camp">Campagne</button></div>
    <p style="margin:8px 0 12px">Chaque patrouille réussie leur donne de l'expérience. Un homme blessé perd son avantage jusqu'au retour.</p>
    <div class="role">${ORDRE_POSTES.map(id=>{ const o=g[id], n=equipage.niveau(o.xp), s=NIVEAUX[n+1], m=equipage.medailles(o), f=s?(o.xp-NIVEAUX[n][0])/(s[0]-NIVEAUX[n][0]):1;
      return `<div class="fiche">${portrait(id,o.abs?"blesse":"")}<div><b>${CREW[id].name}</b> <small>${METIER[id].toLowerCase()}</small><div class="nv">${galons(n)}${NIVEAUX[n][1]}, ${o.p} patrouille${o.p>1?"s":""}</div><div class="rankBar"><i style="width:${Math.round(f*100)}%"></i></div><small>${o.abs?"À l'hôpital, absent de la prochaine patrouille":(n?APPORT[id](n).replace(/^./,q=>q.toUpperCase())+". ":"")+(s?versGalon(id,o.xp).replace(/^e/,"E")+".":"")}</small>${m.length?`<div class="med">${m.join(", ").replace(/^./,q=>q.toUpperCase())}</div>`:""}</div></div>`; }).join("")}</div>
    <button class="go" id="backBtn" style="margin-top:14px">Retour</button>`;
  for(const b of card.querySelectorAll("[data-e]")) b.onclick=()=>showEquipage(b.dataset.e); $("#backBtn").onclick=showBrief; ovl.scrollTop=0;
}
