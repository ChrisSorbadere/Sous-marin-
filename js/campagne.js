"use strict";
/* ---------- la campagne, 1939-1945 : deux ordres au choix, une nouvelle, une lettre, et des suites ----------
   13 étapes : une en 1939, puis deux par an. L'année avance dans uboot_camp (y, p) comme avant ; une campagne commencée en 1940 reste valable. */
const ETAPES=[
  {q:"Automne 1939",j:[13,13,10],c:["scapa"],s:["minelay"],n:["3 septembre 1939","Le Royaume-Uni et la France déclarent la guerre à l'Allemagne. L'arme sous-marine compte moins de soixante bateaux."],
   l:["Martin Kessler, votre camarade de promotion","On me donne un bateau aussi. À nous deux, nous avons soixante ans et pas une ride. Celui qui rentre le premier paie la bière."]},
  {q:"Été 1940",j:[10,28,7],c:["wolf","coastal","atlantic"],s:["minelay","port"],n:["7 juillet 1940","Un premier sous-marin allemand fait escale à Lorient. Les bateaux n'ont plus à contourner l'Écosse pour gagner l'Atlantique."],
   l:["Votre sœur Anna, Brême","Les journaux ne parlent que de vous autres. Maman découpe les articles, puis elle les range sans les relire."]},
  {q:"Automne 1940",j:[2,28,11],c:["atlantic","coastal","meute"],s:["port","minelay"],n:["Octobre 1940","Convoi SC 7 : vingt navires coulés sur trente-cinq en quelques nuits. Les escortes étaient cinq, et débordées."],
   l:["Martin Kessler","Trois navires en une nuit. J'ai regardé brûler le dernier plus longtemps qu'il n'était prudent. Tu dors bien, toi ?"]},
  {q:"Printemps 1941",j:[2,28,4],c:["atlantic","meute","wolf"],s:["port","duel"],n:["Mars 1941","Trois commandants célèbres perdus le même mois : Prien ne répond plus, Schepke est mort, Kretschmer est prisonnier."],
   l:["Greta Vogel, femme de votre chef mécanicien","Mon mari écrit que vous ramenez toujours votre bateau. Il n'écrit rien d'autre. Dites-moi s'il mange."]},
  {q:"Décembre 1941",j:[13,28,12],c:["coastal","atlantic","wolf"],s:["commando","minelay"],n:["11 décembre 1941","L'Allemagne déclare la guerre aux États-Unis. De l'autre côté de l'océan, une côte entière n'a encore rien éteint."],
   l:["Votre sœur Anna, Brême","Nous dormons à la cave une nuit sur trois. Le petit croit que c'est un jeu. Ne t'inquiète pas pour nous, tu as assez à faire."]},
  {q:"Janvier 1942",j:[16,30,1],c:["drumbeat"],s:["atlantic","meute"],n:["Janvier 1942","Les premiers bateaux opèrent devant New York. Les villes restent éclairées et les cargos passent devant, un par un."],
   l:["Martin Kessler","On dit que c'est facile, là-bas. Méfie-toi de ce qui est facile : on oublie de regarder derrière soi."]},
  {q:"Automne 1942",j:[2,28,10],c:["river","meute"],s:["milchkuh","commando"],n:["12 septembre 1942","Le Laconia coule avec plus de 2 700 personnes. Le sous-marin U-156 recueille des survivants, puis un avion l'attaque. Le B.d.U. interdit désormais les sauvetages."],
   l:["La mère du matelot Schmidt, votre hydrophone","Mon fils entend tout, même petit il entendait la pluie avant nous. Il dit qu'il entend aussi les autres, après. Je ne sais pas ce qu'il veut dire."]},
  {q:"Été 1943",j:[10,28,6],c:["atlantic","meute"],s:["survive","duel"],n:["24 mai 1943","Quarante et un sous-marins perdus en un mois. Le B.d.U. retire ses bateaux de l'Atlantique Nord, provisoirement."],
   l:["Martin Kessler","Je ne connais plus la moitié des visages au mess. Si tu passes à Brême avant moi, dis à Lotte que je pense à elle."]},
  {q:"Automne 1943",j:[12,28,10],c:["atlantic","coastal"],s:["milchkuh","minelay"],n:["8 octobre 1943","Les Britanniques s'installent aux Açores. Leurs avions couvrent maintenant le milieu de l'océan."],
   l:["Lotte Kessler","On m'a écrit que Martin était porté disparu depuis l'été. Vous étiez son ami. Est-ce que « disparu » veut dire quelque chose, chez vous ?"]},
  {q:"Été 1944",j:[10,28,6],c:["coastal"],s:["commando","survive"],n:["6 juin 1944","Les Alliés débarquent en Normandie. Les sous-marins envoyés dans la Manche se heurtent à un mur d'escortes et d'avions."],
   l:["Votre sœur Anna","La maison n'a plus de toit, mais nous avons sauvé le piano. Le petit a neuf ans. Il demande pourquoi tu ne rentres pas."]},
  {q:"Automne 1944",j:[5,28,10],c:["coastal","atlantic"],s:["minelay","v2"],n:["Août et septembre 1944","Les bases françaises sont perdues ou encerclées. Les bateaux qui restent repartent de Norvège."],
   l:["Greta Vogel","Il ne me parle plus de la guerre. Il me parle du moteur du voisin, qu'il réparera en rentrant. J'ai compris."]},
  {q:"Février 1945",j:[5,25,2],c:["coastal"],s:["survive","duel"],n:["30 janvier 1945","Le paquebot Wilhelm Gustloff, chargé de réfugiés, est torpillé dans la Baltique. Environ neuf mille morts, la plupart civils."],
   l:["Le père de votre second, Brandt","Je suis un ancien de l'autre guerre. On m'a dit alors qu'il fallait tenir. Ramenez-les, commandant. Le reste n'a plus d'importance."]},
  {q:"Avril 1945",j:[3,24,4],c:["atlantic"],s:["coastal","duel"],n:["Mars 1945","Les Alliés ont franchi le Rhin. Presque tous les bateaux qui sortent ne reviennent pas."],
   l:["Votre sœur Anna","On n'entend plus les sirènes, parce qu'il n'y a plus de sirènes. Reviens, c'est tout ce que je demande."]}
];
// ce qu'une mission change à la suivante, dite telle quelle au joueur
const SUITES={
  scapa:{si:"l'équipage gagne en expérience",t:"Votre coup de main fait la une. Tout l'équipage a gagné en expérience."},
  minelay:{si:"une escorte de moins au prochain convoi",t:"Vos mines retiennent des escortes près des ports : une de moins devant vous.",esc:-1},
  port:{si:"pas d'avion à la prochaine patrouille",t:"Le dépôt que vous avez brûlé prive leurs avions d'essence : ciel vide cette fois.",air:false},
  commando:{si:"position exacte du prochain convoi",t:"L'équipe que vous avez débarquée a parlé : la position du convoi est sûre.",sur:true},
  milchkuh:{si:"quatre torpilles de plus au prochain départ",t:"Le ravitailleur a pu compléter vos réserves : quatre torpilles de plus.",torp:4},
  survive:{si:"une escorte de moins au prochain convoi",t:"Ils ont vidé leurs grenades sur vous et sont rentrés réparer : une escorte de moins.",esc:-1},
  duel:{si:"une escorte de moins au prochain convoi",t:"Le destroyer que vous avez coulé manque à l'appel : une escorte de moins.",esc:-1},
  river:{si:"pas d'avion à la prochaine patrouille",t:"Leurs avions vous cherchent encore dans le Saint-Laurent : ciel vide cette fois.",air:false},
  drumbeat:{si:"position exacte du prochain convoi",t:"Les cargos américains ne naviguent plus seuls : le B.d.U. sait où se forme le convoi.",sur:true},
  v2:{si:"l'équipage gagne en expérience",t:"Personne ne croira ce que vous avez fait. Votre équipage, lui, a beaucoup appris."}
};
const RISQUE_CAMP={wolf:1,coastal:1,river:2,minelay:1,drumbeat:1,atlantic:2,meute:2,commando:1,milchkuh:2,port:2,scapa:3,survive:2,duel:3,v2:1}, MOT_RISQUE=["","faible","moyen","élevé"];
const etapeDe=c=>c.y<=1939?0:clamp(1+(c.y-1940)*2+c.p%2,1,ETAPES.length-1), numeroDe=c=>c.y<=1939?1:c.p+(c.pro?2:1), totalDe=c=>c.pro||c.y<=1939?13:12;
// les deux ordres sont tirés une fois et gardés : revenir en arrière ne les change pas
function ordresCamp(){
  const c=loadCamp(), i=etapeDe(c), cle=c.y+"|"+c.p; if(c.ordres&&c.ordres.cle===cle&&c.ordres.ids.length===2) return c.ordres.ids;
  const E=ETAPES[i], ok=id=>id!=="v2"||loadCareer().tonnage>=100000, tire=(L,non)=>{ const A=L.filter(id=>ok(id)&&id!==non), B=A.filter(id=>!(c.derniers||[]).includes(id)), P=B.length?B:A; return P[Math.floor(Math.random()*P.length)]; };
  const a=tire(E.c), b=tire(E.s,a)||E.s.find(x=>x!==a&&ok(x)); c.ordres={cle,ids:[a,b]}; saveCamp(c); return c.ordres.ids;
}
// ce que l'année et la mission précédente changent : escortes [au moins, au plus] et avions
function escortesCamp(b,c){ const [mn,mx]=escortesAn(b,c.y), u=SUITES[c.suite]||{}; if(!u.esc||!b.merchants||mx<2) return [mn,mx]; const e=mx+u.esc; return [e,e]; }
const avionsCamp=(b,c)=>!!b.air&&eraFor(c.y).plane>0&&(SUITES[c.suite]||{}).air!==false;
const escMot=n=>n+" escorte"+(n>1?"s":"");
function ligneCamp(b,c){ const [mn,mx]=escortesCamp(b,c), l=ligneDe(b,besoin({...b,campYear:c.y})); return b.merchants?l.replace(/\d escortes?/,mn<mx?mn+" ou "+escMot(mx):escMot(mx)).replace(" · aviation",avionsCamp(b,c)?" · aviation":""):l; }
function scenarioCamp(id){
  const c=loadCamp(), i=etapeDe(c), E=ETAPES[i], b=SCENARIOS.find(s=>s.id===id), u=SUITES[c.suite]||{}, sc={...b,camp:true,campYear:c.y,name:b.name+", "+E.q.toLowerCase(),line:"Patrouille "+numeroDe(c)+" sur "+totalDe(c)+" · "+eraFor(c.y).name};
  sc.jour=[E.j[0]+Math.floor(Math.random()*(E.j[1]-E.j[0]+1)),E.j[2]]; const [mn,mx]=escortesCamp(b,c); sc.escorts=mn+Math.floor(Math.random()*(mx-mn+1)); if(!avionsCamp(b,c)) sc.air=false; if(u.torp) sc.torpPlus=u.torp; if(u.sur) sc.radioSure=true; return sc;
}
function startCampaignPatrol(id){
  const ids=ordresCamp(), sc=scenarioCamp(ids.includes(id)?id:ids[0]); showBriefing(sc); G.era=eraFor(sc.campYear); G.campYear=sc.campYear;
}
function showCampagne(){
  heroOff(); const c=loadCamp(), E=ETAPES[etapeDe(c)], ids=ordresCamp(), u=SUITES[c.suite], g=equipage.tout().camp, abs=ORDRE_POSTES.filter(id=>g[id].abs);
  card.innerHTML=`<h1>${E.q}</h1><div class="sub">Campagne, patrouille ${numeroDe(c)} sur ${totalDe(c)} · U-${numeroBateau(c.y)} · ${eraFor(c.y).name}</div>
    ${c.y>1940&&c.p%2===0&&numeroBateau(c.y)!==numeroBateau(c.y-1)?`<p class="suite">Nouveau bateau : l'U-${numeroBateau(c.y)}. Votre équipage vous suit.</p>`:""}
    ${u?`<p class="suite">${u.t}</p>`:""}${abs.length?`<p class="suite">À l'hôpital, absent cette fois : ${abs.map(id=>CREW[id].name).join(", ")}.</p>`:""}
    <div class="gazette"><b>${E.n[0]}</b><p>${E.n[1]}</p></div>
    <div class="lettre"><p>${E.l[1]}</p><cite>${E.l[0]}</cite></div>
    <div class="ktbT">Le B.d.U. vous laisse le choix</div>
    ${ids.map(id=>{ const s=SCENARIOS.find(x=>x.id===id), w=SUITES[id]; return `<button class="go big ordre" data-ordre="${id}"><span class="bt">${s.name}</span><span class="bl">${ligneCamp(s,c)}</span><span class="bl"><b class="rq${RISQUE_CAMP[id]||1}">Risque ${MOT_RISQUE[RISQUE_CAMP[id]||1]}</b>${w?". Réussi : "+w.si+".":""}</span></button>`; }).join("")}
    <button class="go" id="backBtn">Retour</button>`;
  for(const b of card.querySelectorAll("[data-ordre]")) b.onclick=()=>startCampaignPatrol(b.dataset.ordre); $("#backBtn").onclick=showBrief; ovl.classList.remove("hide"); ovl.scrollTop=0;
}
// au retour : l'année avance, les suites se préparent
function avanceCampagne(won){
  const c=loadCamp(); if(!won){ c.over=true; saveCamp(c); return; } if(!G.reussie) return;
  const id=G.scenario.id; c.suite=G._objDone&&SUITES[id]?id:null; c.derniers=[id,...(c.derniers||[])].slice(0,2); c.ordres=null;
  if(c.y<=1939){ c.y=1940; c.p=0; c.pro=true; }
  else { c.p++; if(c.p%2===0&&c.y<1945){ c.y++; if(c.y===1941) achieve("heureux"); } if(c.y>=1945&&c.p>=12){ c.over=true; c.won=true; achieve("guerre"); } }
  saveCamp(c); if(c.suite==="scapa"||c.suite==="v2") equipage.prime("camp",8);
}
const EPILOGUE="4 mai 1945. Le B.d.U. ordonne de cesser le feu. Sur environ 40 000 sous-mariniers allemands, 30 000 ne sont pas rentrés. En face, la marine marchande britannique a perdu à elle seule environ 30 000 marins. Vous accostez. Personne ne crie. Anna est sur le quai.";

/* ---------- missions qui s'ouvrent par petits groupes ; rien n'est refermé pour une carrière déjà commencée ---------- */
const OUVERTURES=[[0,["wolf"]],[1,["coastal","river","minelay"]],[2,["atlantic","drumbeat","commando"]],[4,["meute","milchkuh","port","scapa"]],[6,["survive","duel","biber"]]];
function toutOuvert(){
  let v=null; try{ v=localStorage.getItem("uboot_ouvert"); }catch(e){}
  if(v==null){ const c=loadCareer(); let snap=false; try{ snap=!!localStorage.getItem("uboot_patrol"); }catch(e){} v=c.patrols||c.tonnage||snap||Object.keys(loadBest()).length||loadCamp().p?"tout":"pas"; ecrire("uboot_ouvert",v); }
  return v==="tout";
}
function groupesOuverts(){ const n=loadCareer().patrols, i=OUVERTURES.filter(o=>o[0]<=n).length; return {ids:new Set(["ecole","v2",...OUVERTURES.slice(0,toutOuvert()?9:i).flatMap(o=>o[1])]),neuf:toutOuvert()?new Set():new Set(OUVERTURES[i-1][1]),suite:toutOuvert()?null:OUVERTURES[i]||null,reste:toutOuvert()?0:OUVERTURES[i]?OUVERTURES[i][0]-n:0}; }

/* ---------- objectif selon la difficulté ---------- */
function besoin(sc){ const d=loadDiff(); return sc.id==="atlantic"?(d==="as"&&!(sc.campYear>=1943)?3:2):sc.id==="meute"&&d==="recrue"?3:sc.need; }
const ligneDe=(sc,n)=>sc.line.replace(/coulez-en \d/,"coulez-en "+(n==null?besoin(sc):n));
