// Charge le vrai moteur du jeu hors navigateur, avec une horloge virtuelle.
const fs=require('fs'),vm=require('vm');
module.exports=function(dir){
  const path=require('path'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  const L=[...html.matchAll(/<script src="\.\/js\/([\w-]+)\.js">/g)].map(m=>m[1]).filter(n=>n!=='capacitor'&&n!=='maj');
  const src='const Maj={auMenu(){},verifier(){}};'+L.map(n=>fs.readFileSync(path.join(dir,'js',n+'.js'),'utf8').replace('"use strict";','')).join('\n')+`;window.X={numeroBateau,seul,camPossible,tauxRates,escortesAn,escortesCamp,ligneCamp,ordreBdu,postesBord,rapport,detailPoste,showBriefing,showCampagne,chargeHit,get G(){return G},set G(v){G=v},step,newGame,SCENARIOS,fireOne,fireSalvo,fireT5,fireGun,updateTDC,seabedAt,landAt,dist,angTo,norm,resumePatrol,savePatrol,returnToBase,chasse,startMission,startCampaignPatrol,showBrief,loadCamp,saveCamp,loadCareer,loadPatrol,todInfo,currentVisRange,dailySpec,dayKey,saidOnceReset,loadAch,hud,WORLD,torpRemaining,toggleTDC,DIFFS,eraFor,startDaily,hasUpg,saveUpg,quitter,sauvegarde,shipInfo,CLES,OPT,equipage,comp,manAngle,manDist,manPoseDist,manPoseAngle,manChrono,coupDoeil,showEnd,ORDRE_POSTES,etatTir,etatBord,conseilTraque,VUES,PLANS,mature,planDe,ETAPES,SUITES,ordresCamp,scenarioCamp,etapeDe,numeroDe,avanceCampagne,groupesOuverts,toutOuvert,besoin,routeInterception,fumeesVisibles,dansLesColonnes,machines,chocMachines,imprevu,imprevus,IMPREVUS,moments,momentNaufrage,bilanHumain,versGalon,prochainAchat,centroid,aliveMerch,loadBest,saveBest,coupAuBut,placeCoup,enfonce,startSinking,sinkShip,say,animeCoups,suivre,lacher,suiviAuto,tournePeri,echelle,etiquettesCarte,ACH,GRAVURES,get CALME(){return CALME},get SUIVI(){return SUIVI},TUTO,tutoVa,get tutoStep(){return tutoStep}};`;
  let now=0,tid=1,timers=[];
  const store={};
  const mk=()=>{ const h={}; const el={style:{setProperty(){}} ,dataset:{},children:[],classList:{s:new Set(),add(...a){a.forEach(x=>this.s.add(x))},remove(...a){a.forEach(x=>this.s.delete(x))},toggle(x,f){(f===undefined?!this.s.has(x):f)?this.s.add(x):this.s.delete(x)},contains(x){return this.s.has(x)}},
    addEventListener(t,f){(h[t]=h[t]||[]).push(f)},emit(t,e){(h[t]||[]).forEach(f=>f(e||{preventDefault(){},stopPropagation(){}}))},removeEventListener(){},appendChild(c){this.children.push(c);return c},remove(){},querySelector(s){return q(s)},querySelectorAll(){return[]},closest(){return null},getContext(){return ctx},getBoundingClientRect(){return{width:360,height:300,left:0,top:0}},offsetParent:null,setAttribute(){},click(){this.onclick&&this.onclick()},clientWidth:360,clientHeight:300,textContent:'',innerHTML:'',get firstChild(){const s=this;return s.children[0]?{remove(){s.children.shift()}}:null}};return el;};
  const ctx=new Proxy({createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){}},{get:(t,k)=>k in t?t[k]:()=>({addColorStop(){},width:10}),set:(t,k,v)=>{t[k]=v;return true}});
  const els={}; const q=s=>els[s]||(els[s]=mk());
  const S={spd:[0,1,2,3].map(n=>{const e=mk();e.dataset.spd=''+n;return e})};
  const doc={querySelector:s=>s==='#palmares'?null:q(s),getElementById:i=>q('#'+i),querySelectorAll:s=>s==='[data-spd]'?S.spd:[],createElement:mk,createTextNode:t=>({t}),addEventListener(){},body:mk(),hidden:false};
  const w={document:doc,console,Math:Object.create(Math),JSON,Date,
    localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=''+v},removeItem:k=>{delete store[k]}},
    performance:{now:()=>now},setTimeout:(f,d)=>{timers.push({t:now+(d||0),f,id:tid});return tid++},clearTimeout:i=>{timers=timers.filter(x=>x.id!==i)},
    setInterval:()=>tid++,clearInterval(){},requestAnimationFrame(){},addEventListener(){},navigator:{},location:{href:'x',hash:'',search:''},devicePixelRatio:1,alert(){},fetch:()=>Promise.reject(),history:{replaceState(){},pushState(){},back(){}}};
  Object.getOwnPropertyNames(Math).forEach(k=>w.Math[k]=Math[k]);
  w.window=w; w.innerWidth=360; w.innerHeight=800; vm.createContext(w); vm.runInContext(src,w);
  return {X:w.X,store,q,w,advance(ms){now+=ms;if(timers.length){const due=timers.filter(x=>x.t<=now).sort((a,b)=>a.t-b.t);if(due.length){timers=timers.filter(x=>x.t>now);due.forEach(x=>x.f())}}},clearTimers(){timers=[]},now:()=>now,timers:()=>timers.length};
};
