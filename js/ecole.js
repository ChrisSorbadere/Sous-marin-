"use strict";
/* ---------- « Première patrouille » : on apprend en jouant ----------
   Les consignes s'écrivent dans une bande sous la vue, jamais dessus ; le bouton à toucher s'éclaire.
   L'étape en cours est rangée dans G.lecon : une patrouille reprise continue la leçon là où elle en était. */
let tutoStep=-1, tutoCible=null;
const eleveCargo=()=>G.contacts.find(c=>c.eleve&&c.type==="cargo"), eleveEscorte=()=>G.contacts.find(c=>c.eleve&&c.type==="escort");
const dEleve=()=>{ const c=eleveCargo(); return c&&c.alive?dist(c.x,c.y,G.sub.x,G.sub.y):1e9; };
const TUTO=[
  {vue:"peri", sel:"#bPeri", txt:"Le périscope d'abord. Touchez <b>Hisser</b> : le bateau remonte à 12 m et le tube sort.", fait:()=>G.sub.periUp&&G.sub.peri>0.7},
  {vue:"peri", sel:"#scopeR", txt:"Un cargo passe devant nous, sur la droite. Glissez le doigt sur la vue, ou tenez <b>►</b>, jusqu'à l'avoir au milieu.", fait:()=>{ const c=eleveCargo(), s=G.sub; return !!c&&s.peri>0.7&&Math.abs(norm(angTo(s.x,s.y,c.x,c.y)-s.scope))<0.1; }},
  {vue:"map", sel:"", txt:"Allons à sa rencontre. Sur la carte, touchez la mer <b>juste devant le cargo</b> : le bateau prend le cap.", fait:()=>!!G.courseTgt||dEleve()<1500},
  {vue:"", sel:"#bTC", txt:"En route, le périscope se voit de loin : touchez <b>Baisser</b>. Puis accélérez le temps avec <b>1×</b>, en haut.", fait:()=>dEleve()<1500},
  {vue:"peri", sel:"#scopeTDC", txt:"Il est à portée. Revenez à <b>1×</b>, hissez le périscope, mettez le cargo au milieu et touchez <b>Viser</b>.", fait:()=>G.sub.tdc.on&&!!G.sub.tdc.tgt},
  {vue:"peri", sel:"#bFire", txt:"La fiche sous le navire juge le tir. Quand elle passe au vert, touchez <b>Feu 1 tube</b>. Il faut au moins 300 m.", fait:()=>G.fired>0},
  {vue:"peri", sel:"", txt:"La torpille court, le chronomètre donne l'impact. Manqué ? Visez et tirez encore. Touché ? Attendez qu'il sombre.", fait:()=>G.merchSunk>0},
  {vue:"", sel:"#bDeep", txt:"Il coule, mais une escorte accourt. Touchez <b>Profond</b> : sous la couche d'eau froide, son Asdic nous perd.", debut:()=>{ if(!eleveEscorte()) escorteEcole(); }, fait:()=>G.sub.tDepth>(G.layer||130)},
  {vue:"", sel:"#bSilent", txt:"Du calme à bord. Touchez <b>Silence</b> deux fois : machines lentes, puis arrêtées.", fait:()=>G.sub.silent&&G.sub.spd===0},
  {vue:"", sel:"", txt:"Ne bougez plus, elle cherche. Vous pouvez accélérer le temps. Si elle nous accroche : un <b>Leurre</b>, puis un coup de barre.", fait:()=>{ const c=eleveEscorte(); return !c||!c.alive||!!c.withdraw; }},
  {vue:"map", sel:"#mapMenu,#btnBase", txt:"Elle renonce. Bien joué ! Sur la carte, ouvrez <b>Menu</b>, puis touchez <b>Rentrer au port</b>.", fait:()=>false},
];
// la situation de l'exercice : mer calme, plein jour, un cargo seul qui coupe la route
function preparerEcole(){
  const s=G.sub; Object.assign(G,{diff:{...DIFFS.recrue,dmg:0.35},air:false,mission:null,mineZone:null,mines:[],bergs:[],whales:[],current:null,evtT:1e9,planeT:1e9,radioT:1e9,layer:70,moon:0.5,lecon:0,contacts:[]});
  G.terrain={...G.terrain,blobs:[]}; G.env.weather=WEATHERS[0]; G.env.clock=11; s.x=WORLD*0.5; s.y=WORLD*0.62; cargoEcole();
}
function cargoEcole(){
  const s=G.sub, a=s.hdg+0.6; G.contacts=G.contacts.filter(c=>!(c.eleve&&c.type==="cargo")); G.phase="attack"; G.convoyBase=norm(s.hdg-Math.PI/2); G.zig=0; G.zigT=1e9;
  G.contacts.push({type:"cargo",kind:"liberty",eleve:true,x:clamp(s.x+Math.cos(a)*2700,300,WORLD-300),y:clamp(s.y+Math.sin(a)*2700,300,WORLD-300),hdg:G.convoyBase,spd:4,alive:true,fled:false,hp:3,tons:4000});
}
function escorteEcole(){
  const s=G.sub, a=s.hdg+2.4, x=clamp(s.x+Math.cos(a)*2900,200,WORLD-200), y=clamp(s.y+Math.sin(a)*2900,200,WORLD-200);
  G.contacts.push({type:"escort",eleve:true,x,y,hdg:angTo(x,y,s.x,s.y),spd:8,alive:true,state:"search",searchT:1e9,sq:0,fixT:0,dcT:0,asdicT:3,lkx:s.x,lky:s.y,px:s.x,py:s.y,hp:6,tons:900});
  say("Hydrophone : hélices rapides derrière nous. Une escorte arrive.","alarm");
}
// tenue de l'exercice, à chaque pas de simulation
function ecole(dt){
  if(!G.scenario.ecole) return; const c=eleveCargo(), e=eleveEscorte(), s=G.sub; G.nextConvoyT=1e9;
  if(!G.merchSunk&&!G.torps.length&&(!c||!c.alive||c.withdraw||dist(c.x,c.y,s.x,s.y)>5200)){ cargoEcole(); say("Un autre cargo se présente. On recommence.","cmd"); if(tutoStep>1&&tutoStep<7){ s.tdc.on=false; s.tdc.tgt=null; tutoVa(1); } }
  if(e&&e.alive&&!e.withdraw){ G.calme=s.silent&&s.vel<0.6&&s.depth>(G.layer||130)-5?(G.calme||0)+dt:0;
    if(e.state==="patrol"){ e.state="search"; e.searchT=1e9; e.lkx=s.x; e.lky=s.y; }
    if(G.calme>110&&G.det<25){ e.withdraw=true; e.state="patrol"; G.det=0; } }
  if(tutoStep>=0&&TUTO[tutoStep].fait()) tutoVa(tutoStep+1);
}
function tutoVa(n){
  tutoStep=n<TUTO.length?n:-1; if(G) G.lecon=tutoStep; const on=tutoStep>=0; $("#tuto").classList.toggle("on",on);
  if(on){ const t=TUTO[tutoStep]; $("#tutoTxt").innerHTML="<small>"+(tutoStep+1)+"/"+TUTO.length+"</small> "+t.txt; if(t.debut) t.debut(); play("cloche",.25,false); }
  tutoMarque(); resize();
}
function tutoStart(sc){ tutoStep=-1; if(sc.ecole&&G.lecon!==-1) tutoVa(G.lecon||0); else if($("#tuto").classList.contains("on")) tutoVa(99); else $("#tuto").classList.remove("on"); }
// éclaire l'onglet, ou le bouton attendu quand on est sur le bon écran
function tutoMarque(){
  const t=TUTO[tutoStep], b=document.body; let el=null;
  if(t&&!b.classList.contains("menu")){
    if(t.vue&&b.dataset.vue!==t.vue) el=$('.tab[data-v="'+t.vue+'"]');
    else if(t.sel) el=t.sel.split(",").map(q=>$(q)).filter(q=>q&&q.offsetParent).pop()||null; }
  if(el!==tutoCible){ if(tutoCible) tutoCible.classList.remove("cible"); if(el) el.classList.add("cible"); tutoCible=el; }
}
$("#tutoOK").onclick=()=>{ uiClick(.3); tutoVa(99); ecrire("uboot_tuto","1"); };
