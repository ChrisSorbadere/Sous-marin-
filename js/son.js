"use strict";
/* ---------- world constants ---------- */
const WORLD=12000;          // meters across the playable sea — room to manoeuvre
const KN=0.514;             // 1 knot in m/s
const SPEEDS=[0,2.5,5,8];   // machine settings, knots (submerged)
const CRUSH=210;            // crush depth (m) — rated limit
const MAXDEPTH=300;         // absolute max the boat can reach
const PERISCOPE_DEPTH=14.49;   // max depth to raise periscope
const SIM=4;                // sim seconds per real second (pacing)
const TORP_SPD=14;          // m/s (~27 kn)
const TORP_RANGE=3200;      // m
const RELOAD=120;           // rechargement d'un tube, secondes simulées (30 s réelles)

/* ---------- player options (persisted) ---------- */
const OPT_DEF={vMaster:1, vAmb:0.9, vFx:1, vVox:1, vib:true, aids:true, redNight:true, tc16:false, bigTxt:false, msgMode:"full", sousTitres:true, tirManuel:false};
let OPT=(()=>{ try{ return Object.assign({},OPT_DEF,JSON.parse(localStorage.getItem("uboot_opt"))||{}); }catch(e){ return Object.assign({},OPT_DEF); } })();
function saveOpt(){ ecrire("uboot_opt",JSON.stringify(OPT)); applyOpt(); }
function applyOpt(){
  if(master) master.gain.value = muted?0:OPT.vMaster;
  if(fxBus) fxBus.gain.value=OPT.vFx;
  if(voxBus) voxBus.gain.value=OPT.vVox;
  if(ambUser) ambUser.gain.value=OPT.vAmb;
  document.body.classList.toggle("bigtxt",!!OPT.bigTxt);
  document.body.classList.toggle("msgshort",OPT.msgMode==="short");
}

/* ---------- audio : fichiers de sons/, volumes égalisés d'après leur mesure, limiteur général ---------- */
let AC=null, master=null, reverb=null, fxBus=null, voxBus=null, ambUser=null, loopBus=null;
let SND={}, sndReady=false, loops=null, sndOK=0;
let muted=(()=>{ try{return localStorage.getItem("uboot_mute")==="1";}catch(e){return false;} })();
// deux enregistrements possibles : « nom » (d'origine) et « nom_b » (nouveau). Chris choisit dans la liste des sons (OPT.sons : o, n ou x = coupé)
const SECOURS={ explosurf:"explosion_surface", grenade:"grenade_eau", coque_2:"coque", helices_escorte:"helices", explosion_moyenne:"explosion", explosion_lointaine:"explosion" };
const NEUF_DEFAUT=["ambiance","diesel","electrique","helices","helices_escorte","mer","tempete"];
const choixSon=k=>(OPT.sons||{})[k]||(NEUF_DEFAUT.includes(k)?"n":"o");
const son=k=>{ if(k==="explosurf"||k==="grenade") k=SECOURS[k]; const c=choixSon(k); if(c==="x") return null;
  if(c==="n"&&SND[k+"_b"]) return k+"_b"; if(SND[k]) return k; const s=SECOURS[k]; return s?(son(s)||null):(SND[k+"_b"]?k+"_b":null); };
const CIBLE=n=>/^vx_/.test(n)?-14:/^(klaxon|sonar)(_b)?$/.test(n)?-15:/^(explosion|torpille_impact)(_b)?$/.test(n)?-12:/^(diesel|electrique|mer|helices|helices_escorte|ambiance|ambiance_silence|ressac|tempete)(_b)?$/.test(n)?-20:-16;
function gainDe(n){ const m=SONS[n]; if(!m) return 1; return Math.min(Math.pow(10,(CIBLE(n)-m[0])/20), Math.pow(10,(3-m[1])/20), 5); }
const SND_TOTAL=Object.keys(SONS).length;
function updateSndStat(){
  const el=document.getElementById("sndStat"); if(!el) return;
  el.textContent = !sndReady ? "Sons : chargement…" : sndOK===SND_TOTAL ? "Écouter et choisir les sons" : "Sons : "+sndOK+" sur "+SND_TOTAL+", toucher pour voir";
  el.onclick=listeSons;
}
// la liste des sons : écouter, garder l'enregistrement d'origine, prendre le nouveau, ou couper
const NOMS_SONS={ambiance:"Ambiance à bord",ambiance_silence:"Ambiance en silence total",avion:"Avion",ballast:"Remplissage des ballasts",canon:"Canon",chasse:"Chasse aux ballasts",cloche:"Cloche",coque:"Coque qui travaille",coque_2:"Coque à la limite",diesel:"Diesels",electrique:"Moteurs électriques",enigma:"Machine Enigma",explosion:"Grenade toute proche",explosion_moyenne:"Grenade à 200 m",explosion_lointaine:"Grenade lointaine",explosion_surface:"Explosion en surface",grenade_clic:"Déclic du détonateur",grenade_eau:"Grenade qui tombe à l'eau",helices:"Hélices d'un cargo",helices_escorte:"Hélices d'une escorte",incendie:"Incendie",klaxon:"Klaxon d'alarme",manometre:"Ordre machine",mer:"Mer en surface",morse:"Morse",naufrage:"Navire qui sombre",navire_passe:"Navire au-dessus de nous",periscope:"Périscope",rechargement:"Rechargement d'un tube",ressac:"Vagues",sonar:"Asdic sur la coque",sonar_lointain:"Asdic lointain",tempete:"Tempête",torpille:"Lancement de torpille",torpille_impact:"Torpille au but",torprun:"Torpille en route",voie_eau:"Voie d'eau"};
function listeSons(){
  const L=$("#klogList"), noms=[...new Set(Object.keys(SONS).map(n=>/^vx_/.test(n)?n.replace(/_\d$/,""):n.replace(/_b$/,"")))].sort((a,b)=>/^vx/.test(a)-/^vx/.test(b)||(NOMS_SONS[a]||a).localeCompare(NOMS_SONS[b]||b));
  $("#klog h2").textContent="Sons du jeu"; L.innerHTML='<p class="aideSons">Touche un choix pour l\'entendre et le garder.</p>';
  for(const k of noms){ const vx=/^vx_/.test(k), d=document.createElement("div"), b=document.createElement("b"), z=document.createElement("div"); d.className="ligneSon";
    b.textContent=vx?"Voix : "+((VOIX[k.slice(3)]||[])[2]||k):NOMS_SONS[k]||k; z.className="choixSon"; d.append(b,z); L.append(d);
    const deux=!vx&&SONS[k+"_b"]&&(SONS[k]||SECOURS[k]);
    for(const [c,t] of deux?[["o","Origine"],["n","Nouveau"],["x","Couper"]]:[["o","Garder"],["x","Couper"]]){
      const e=document.createElement("button"); e.className="chip"; e.dataset.c=c; e.textContent=t; z.append(e);
      const actif=()=>{ const v=choixSon(k); return deux?v===c:(v==="x")===(c==="x"); }; e.classList.toggle("on",actif());
      e.onclick=()=>{ OPT.sons=Object.assign({},OPT.sons,{[k]:c}); ecrire("uboot_opt",JSON.stringify(OPT)); for(const f of z.children) f.classList.toggle("on",f===e); relanceBoucles();
        if(ecoute){ try{ ecoute.stop(); }catch(_){} ecoute=null; } if(c!=="x"){ ecoute=vx?play(k,1,false):play(k,1,false,0,null,/moyenne/.test(k)&&c==="o"?1100:/lointaine/.test(k)&&c==="o"?420:0); if(ecoute) try{ ecoute.stop(AC.currentTime+6); }catch(_){} } }; } }
  $("#klog").classList.remove("hide");
}
let ecoute=null;
function relanceBoucles(){ if(!loops) return; for(const k in loops) if(loops[k].src) try{ loops[k].src.stop(); }catch(e){} loops=null; startLoops(); }
function audio(){
  if(!AC){ try{ AC=new (window.AudioContext||window.webkitAudioContext)();
    const lim=AC.createDynamicsCompressor(); lim.threshold.value=-9; lim.knee.value=6; lim.ratio.value=12; lim.attack.value=0.003; lim.release.value=0.18; lim.connect(AC.destination);
    master=AC.createGain(); master.gain.value=muted?0:OPT.vMaster; master.connect(lim);
    fxBus=AC.createGain(); fxBus.gain.value=OPT.vFx; fxBus.connect(master);
    voxBus=AC.createGain(); voxBus.gain.value=OPT.vVox; voxBus.connect(master);
    ambUser=AC.createGain(); ambUser.gain.value=OPT.vAmb; ambUser.connect(master);
    loopBus=AC.createGain(); loopBus.gain.value=1; loopBus.connect(ambUser);
    const len=Math.floor(AC.sampleRate*1.7), ir=AC.createBuffer(2,len,AC.sampleRate);
    for(let ch=0;ch<2;ch++){ const d=ir.getChannelData(ch); for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6); }
    reverb=AC.createConvolver(); reverb.buffer=ir;
    const wet=AC.createGain(); wet.gain.value=.35; reverb.connect(wet).connect(fxBus);
    loadSounds();
  }catch(e){} }
  if(AC&&AC.state!=="running"&&!document.hidden){ try{ const q=AC.resume(); if(q&&q.catch) q.catch(()=>{}); }catch(e){} }
  return AC;
}
// écran éteint, appel, autre appli : silence complet, reprise au retour
function sonVeille(cache){ if(!AC) return; try{ const q=cache?AC.suspend():AC.resume(); if(q&&q.catch) q.catch(()=>{}); }catch(e){} }
addEventListener("visibilitychange",()=>sonVeille(document.hidden));
function dest(){ return fxBus||master||(AC&&AC.destination); }
async function loadSounds(){
  sndOK=0; const noms=Object.keys(SONS); let i=0;
  const un=async()=>{ while(i<noms.length){ const k=noms[i++];
    try{ const r=await fetch("sons/"+k+".mp3"); if(!r.ok) continue; SND[k]=await AC.decodeAudioData(await r.arrayBuffer()); sndOK++; }catch(e){} } };
  await Promise.all([un(),un(),un(),un()]);
  sndReady=true; startLoops(); updateSndStat();
}
// boucle sans raccord : silences des bords retirés, fin fondue dans le début
function boucleNette(b,fondu){
  const src=b.getChannelData(0), N=src.length, seuil=0.004; let i0=0,i1=N-1;
  while(i0<N*0.2&&Math.abs(src[i0])<seuil) i0++; while(i1>N*0.8&&Math.abs(src[i1])<seuil) i1--;
  const f=Math.floor(Math.min(fondu*b.sampleRate,(i1-i0)*0.3)), n=i1-i0-f, o=AC.createBuffer(b.numberOfChannels,n,b.sampleRate);
  for(let c=0;c<b.numberOfChannels;c++){ const s=b.getChannelData(c), d=o.getChannelData(c);
    for(let k=0;k<n;k++) d[k]=s[i0+k];
    for(let k=0;k<f;k++){ const t=k/f; d[k]=s[i0+k]*Math.sqrt(t)+s[i0+n+k]*Math.sqrt(1-t); } }
  return o;
}
function startLoops(){
  if(!AC||loops) return;
  const mk=(k,fondu)=>{ const nom=son(k); if(!nom) return {gain:{setTargetAtTime(){}, value:0}, rate:null, pan:null};
    const s=AC.createBufferSource(), g=AC.createGain(), n=AC.createGain(), p=AC.createStereoPanner?AC.createStereoPanner():null;
    s.buffer=boucleNette(SND[nom],fondu); s.loop=true; g.gain.value=0; n.gain.value=gainDe(nom);
    s.connect(n).connect(g); if(p){ g.connect(p); p.connect(loopBus); } else g.connect(loopBus); s.start();
    return {src:s, gain:g.gain, rate:s.playbackRate, pan:p?p.pan:null}; };
  loops={ diesel:mk("diesel",.2), electrique:mk("electrique",.4), mer:mk("mer",1), helices:mk("helices",.05), helices_escorte:mk("helices_escorte",.05), ambiance:mk("ambiance",1),
    ambiance_silence:mk("ambiance_silence",1), voie_eau:mk("voie_eau",.5), incendie:mk("incendie",.5), ressac:mk("ressac",.8), tempete:mk("tempete",.8) };
}
addEventListener("pointerdown",()=>audio());
function vibrate(p){ if(muted||!OPT.vib||!navigator.vibrate||document.hidden) return; try{ navigator.vibrate(p); }catch(e){} }
// d'où vient le son, vu du sous-marin : -1 bâbord, +1 tribord
function cote(o){ if(!o||!G||!G.sub) return 0; return clamp(Math.sin(norm(angTo(G.sub.x,G.sub.y,o.x,o.y)-G.sub.hdg)),-1,1)*0.85; }
function play(name,vol,wet,rate,ou,sourd){                       // sourd : fréquence de coupure, un choc lointain ne garde que les graves
  const ac=audio(); let nom=son(name); if(!ac||!nom||document.hidden) return false;
  const s=ac.createBufferSource(), g=ac.createGain(); s.buffer=SND[nom]; if(rate) s.playbackRate.value=rate;
  g.gain.value=(vol==null?1:vol)*gainDe(nom); s.connect(g); let out=g;
  if(sourd){ const f=ac.createBiquadFilter(); f.type="lowpass"; f.frequency.value=sourd; g.connect(f); out=f; }
  if(ou&&ac.createStereoPanner){ const p=ac.createStereoPanner(); p.pan.value=cote(ou); out.connect(p); out=p; }
  out.connect(dest()); if(wet&&reverb) out.connect(reverb);
  s.start(); return s;
}
function tone(freq,vol,dur,type,slide){ const ac=audio(); if(!ac||document.hidden)return; const t=ac.currentTime;
  const o=ac.createOscillator(),g=ac.createGain(); o.type=type||"sine"; o.frequency.setValueAtTime(freq,t);
  if(slide) o.frequency.exponentialRampToValueAtTime(slide,t+dur);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.01); g.gain.exponentialRampToValueAtTime(.0004,t+dur);
  o.connect(g); g.connect(dest()); if(reverb) g.connect(reverb); o.start(t); o.stop(t+dur+.02); }
function ping(freq,vol,ou){ if(!play("sonar", vol!=null?Math.min(1,vol*7):.8, true, 0, ou)) tone(760,.14,.5,"sine",560); }
function boom(){ duck(1.4); if(!play("explosion",1,true)) tone(150,.6,.5,"sine",42); }
function klaxon(){ duck(1.2); if(!play("klaxon",.8,false)){ tone(430,.10,.32,"sawtooth"); } }
function launchSfx(){ if(!play("torpille",.9,false)) tone(900,.12,.5,"sawtooth",300); play("torprun",.4,false); }
function splashSfx(d){ const m=d?dist(d.x,d.y,G.sub.x,G.sub.y):200; play("grenade",clamp(1.1-m/1600,0.15,1),true,0,d); }
// une grenade s'entend selon sa vraie distance : proche, moyenne ou lointaine
function chargeBoom(d){
  const s=G.sub, m=Math.hypot(dist(d.x,d.y,s.x,s.y), s.depth-d.fuse);
  secousse(clamp(1.35-m/480,0,1.3));
  const loin=/_b$/.test(son("explosion_lointaine")||""), moy=/_b$/.test(son("explosion_moyenne")||"");
  if(m<130){ boom(); if(m<80) play("coque_2",.6,true); }
  else if(m<420){ duck(1); play("explosion_moyenne",clamp(1.05-m/700,0.4,0.9),true, moy?0:0.85, d, moy?0:1100); }
  else play("explosion_lointaine",clamp(0.8-m/3000,0.15,0.6),true, loin?0:0.62, d, loin?0:420);
}
function duck(sec){
  if(!loopBus||!AC) return; const t=AC.currentTime;
  loopBus.gain.cancelScheduledValues(t); loopBus.gain.setTargetAtTime(0.30,t,0.05); loopBus.gain.setTargetAtTime(1,t+(sec||1.2),0.5);
}
/* ---------- les voix de l'équipage ---------- */
// id : [priorité, allemand, français, pause minimale en s avant de le redire]
const VOIX={
  sehrohrtiefe:[1,"Auf Sehrohrtiefe gehen.","Immersion périscopique.",20], sehrohr:[1,"Sehrohr ausfahren.","Hissez le périscope.",25], funkspruch:[1,"Funkspruch vom BdU, Herr Kaleun.","Message du BdU, commandant.",60],
  rauch:[2,"Rauchfahne! Steuerbord voraus!","Fumée à l'horizon !",90], rohr:[1,"Rohr eins ist klar.","Tube paré.",20], heimat:[3,"Gut gemacht, Männer. Kurs Heimat.","Bien joué, les gars. On rentre.",5], luft:[2,"Luk auf... Frische Luft.","Ouvrez le panneau… de l'air frais.",60],
  ruhe:[2,"Schleichfahrt. Kein Wort mehr.","Marche silencieuse. Plus un mot.",25], frachter:[1,"Schraubengeräusche... langsam, schwer. Frachter.","Bruits d'hélices… lents, lourds. Un cargo.",90], zerstoerer:[3,"Schnelle Schrauben! Zerstörer... kommt näher.","Hélices rapides ! Un destroyer… il approche.",45],
  entfernt:[2,"Er wandert aus... er wandert aus.","Il s'éloigne… il s'éloigne.",40], ortung:[3,"Ortung! Er hat uns.","Asdic ! Il nous tient.",40], fertig:[2,"Rohr eins bis vier... fertig.","Tubes un à quatre… parés.",40], tiefe:[2,"Hundertachtzig Meter... zweihundert... zweihundertzehn...","180 mètres… 200… 210…",60],
  haelt:[2,"Sie hält... sie hält.","Elle tient… elle tient.",50], schlechteluft:[2,"Herr Kaleun... die Luft wird schlecht.","Commandant… l'air devient mauvais.",90], batterie:[2,"Batterie ist fast leer, Herr Kaleun.","Batterie presque vide, commandant.",90],
  alarm:[5,"ALARM! Einsteigen! Fluten!","ALARME ! Tous en bas ! Remplissez !",4], los:[4,"Rohr eins... LOS!","Tube un… FEU !",2], salve:[4,"Viererfächer... LOS!","Gerbe de quatre… FEU !",4], auftauchen:[4,"Auftauchen! Anblasen!","Surface ! Chassez partout !",6], flugzeug:[5,"FLUGZEUG! Backbord achteraus!","AVION ! Bâbord arrière !",12],
  vorne:[3,"Alle Mann voraus!","Tout le monde à l'avant !",30], hart:[3,"Hart Backbord! Beide äußerste Kraft!","À gauche toute ! En avant toutes !",30], wabos:[5,"WASSERBOMBEN!","GRENADES !",9], wassereinbruch:[4,"Wasser im Maschinenraum, Pumpen ausgefallen!","De l'eau aux machines, les pompes ont lâché !",45], feuer:[4,"Feuer!","Feu à bord !",20],
  schaden:[2,"Schadensmeldung.","Rapport d'avaries.",40], durchsacken:[4,"Boot sackt durch! Ich kann es nicht halten!","On s'enfonce ! Je ne le tiens plus !",40], panik:[1,"Ruhig bleiben.","Restez calmes.",60], treffer:[4,"Treffer! Wir haben ihn!","Touché ! On l'a eu !",2], sinkt:[2,"Er sinkt.","Il coule.",12], fehlschuss:[2,"Nein... Verfehlt.","Non… Manqué.",6],
  ziel:[1,"Ziel erfasst.","Cible acquise.",15], ziel800:[1,"Ziel erfasst. Entfernung 800 Meter.","Cible acquise. Distance 800 mètres.",15], station:[3,"Alle Mann auf Station! Sofort!","Tout le monde à son poste ! Vite !",60],
  tiefe140:[2,"Tiefe 140 Meter.","Profondeur 140 mètres.",90], druck:[2,"Der Druck steigt weiter.","La pression monte encore.",90], lange:[4,"Wir halten das nicht mehr lange.","On ne tiendra plus longtemps.",50], zeit:[3,"Wir haben keine Zeit mehr.","Nous n'avons plus le temps.",90]
};
// ce qui s'écrit à l'écran déclenche la voix correspondante
const VOIX_SUR=[[/^Tube rechargé/,"rohr"],[/^Radio B/,"funkspruch"],[/^Plongée silencieuse engagée/,"ruhe"],[/avion ennemi en vue|AVION !|plongée d'urgence !$/,["flugzeug","station"]],[/Ils nous ont repérés/,["zerstoerer","station"]],[/s'attarde sur nous/,"ortung"],[/quadrille le secteur/,"entfernt"],
  [/Voie d'eau !|voie d'eau !/,"wassereinbruch"],[/Départ de feu|Court-circuit/,"feuer"],[/L'air se vicie|CO₂ critique/,["schlechteluft","zeit"]],[/Batterie à plat/,["batterie","zeit"]],[/Cote d'écrasement/,["haelt","lange"]],[/nous fait enfoncer/,["durchsacken","lange"]],[/Ventilation/,"luft"],[/sanglots|On va tous/,"panik"],[/Fehlschuss/,"fehlschuss"],[/a sombré|TOUCHÉ !/,"sinkt"],[/Un homme est blessé/,"schaden"]];
let vxNode=null, vxFin=0, vxPrio=0, vxDer={}, vxPrise={};
function voix(id,vol){
  if(G&&G.running&&seul()) return false;                       // seul à bord du Biber : aucune voix
  const v=VOIX[id], ac=audio(); if(!v||!ac||document.hidden||choixSon("vx_"+id)==="x") return false;
  const base="vx_"+id, dispo=[base,base+"_2"].filter(n=>SND[n]); if(!dispo.length) return false;
  const t=ac.currentTime; if(t-(vxDer[id]==null?-99:vxDer[id])<v[3]) return false;
  if(t<vxFin){ if(v[0]<=vxPrio) return false; try{ vxNode.stop(); }catch(e){} }
  vxPrise[id]=((vxPrise[id]||0)+1)%dispo.length; const nom=dispo[vxPrise[id]], s=ac.createBufferSource(), g=ac.createGain();
  s.buffer=SND[nom]; g.gain.value=(vol||1)*gainDe(nom)*(G&&G.totalSilence?0.45:1); s.connect(g).connect(voxBus||dest()); duck(SND[nom].duration); s.start();
  vxNode=s; vxFin=t+SND[nom].duration; vxPrio=v[0]; vxDer[id]=t;
  if(OPT.sousTitres){ const el=$("#soustitre"); el.textContent=v[2]; el.classList.add("on"); clearTimeout(voix._t); voix._t=setTimeout(()=>el.classList.remove("on"),Math.max(1800,SND[nom].duration*1000+500)); }
  return SND[nom].duration;
}
function voixPour(txt){ for(const [r,ids] of VOIX_SUR) if(r.test(txt)){ for(const id of [].concat(ids)) if(SND["vx_"+id]) return voix(id); return false; } }
/* ---- procedural sounds: UI, stopwatch, chime, teleprinter, menu drone (no files needed) ---- */
function noiseBuf(sec){ const ac=AC, n=Math.max(1,Math.floor(ac.sampleRate*sec)), b=ac.createBuffer(1,n,ac.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<n;i++) d[i]=Math.random()*2-1; return b; }
function uiClick(v){
  const ac=audio(); if(!ac||muted) return; const t=ac.currentTime;
  const src=ac.createBufferSource(); src.buffer=noiseBuf(0.03);
  const bp=ac.createBiquadFilter(); bp.type="bandpass"; bp.frequency.value=2600; bp.Q.value=4;
  const g=ac.createGain(); g.gain.setValueAtTime((v||0.16),t); g.gain.exponentialRampToValueAtTime(0.001,t+0.03);
  src.connect(bp).connect(g).connect(fxBus||dest()); src.start(t);
}
function tickSfx(hi){
  const ac=audio(); if(!ac||muted) return; const t=ac.currentTime;
  const o=ac.createOscillator(), g=ac.createGain(); o.type="square"; o.frequency.value=hi?2400:1650;
  g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(hi?0.09:0.06,t+0.002); g.gain.exponentialRampToValueAtTime(0.0005,t+0.035);
  o.connect(g).connect(fxBus||dest()); o.start(t); o.stop(t+0.05);
}
function chime(){
  const ac=audio(); if(!ac||muted) return; const t0=ac.currentTime;
  [659.25,830.6,987.8,1318.5].forEach((f,i)=>{
    const t=t0+i*0.11, o=ac.createOscillator(), o2=ac.createOscillator(), g=ac.createGain();
    o.type="triangle"; o.frequency.value=f; o2.type="sine"; o2.frequency.value=f*2.01;
    g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(0.13,t+0.01); g.gain.exponentialRampToValueAtTime(0.0008,t+0.9);
    o.connect(g); o2.connect(g); g.connect(fxBus||dest()); if(reverb) g.connect(reverb);
    o.start(t); o2.start(t); o.stop(t+1); o2.stop(t+1);
  });
}
function teleType(n){
  const ac=audio(); if(!ac||muted) return; let t=ac.currentTime;
  for(let i=0;i<(n||8);i++){
    t+=0.028+Math.random()*0.05;
    const src=ac.createBufferSource(); src.buffer=noiseBuf(0.012);
    const hp=ac.createBiquadFilter(); hp.type="highpass"; hp.frequency.value=1800;
    const g=ac.createGain(); g.gain.setValueAtTime(0.10,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.012);
    src.connect(hp).connect(g).connect(fxBus||dest()); src.start(t);
  }
}
let drone=null;
function menuDrone(on){
  const ac=audio(); if(!ac) return;
  if(on && !drone){
    const t=ac.currentTime, out=ac.createGain(); out.gain.value=0.0001; out.connect(ambUser||master);
    const src=ac.createBufferSource(); src.buffer=noiseBuf(4); src.loop=true;
    const lp=ac.createBiquadFilter(); lp.type="lowpass"; lp.frequency.value=320;
    const lfo=ac.createOscillator(), lfoG=ac.createGain(); lfo.frequency.value=0.09; lfoG.gain.value=160;
    lfo.connect(lfoG).connect(lp.frequency);
    const ng=ac.createGain(); ng.gain.value=0.22; src.connect(lp).connect(ng).connect(out);
    const o=ac.createOscillator(); o.type="sine"; o.frequency.value=48; const og=ac.createGain(); og.gain.value=0.10;
    o.connect(og).connect(out);
    src.start(); lfo.start(); o.start();
    out.gain.setTargetAtTime(0.9,t,1.2);
    drone={out,src,lfo,o,pingIv:setInterval(()=>{ if(!muted && document.body.classList.contains("menu")) play("sonar_lointain",.35,true)||tone(640,.05,1.2,"sine",600); },9000)};
  } else if(!on && drone){
    const d=drone; drone=null; clearInterval(d.pingIv);
    d.out.gain.setTargetAtTime(0.0001,ac.currentTime,0.4);
    setTimeout(()=>{ try{ d.src.stop(); d.lfo.stop(); d.o.stop(); }catch(e){} },1800);
  }
}
let planeSnd=null;
function planeSfx(p){ planeSnd=play("avion",1,false,0,p)||null; }
function surfBoom(){ if(!play("explosurf",1,true)) boom(); }
// hull groan — kept synthesized (no sample supplied)
function creak(){
  if(play(G&&G.sub&&G.sub.depth>crushDepth()-10&&Math.random()<.5?'coque_2':'coque',.8,true)) return;
  const ac=audio(); if(!ac)return; const t=ac.currentTime;
  const n=Math.max(1,Math.floor(ac.sampleRate*.6)), buf=ac.createBuffer(1,n,ac.sampleRate), d=buf.getChannelData(0);
  for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n,0.8);
  const src=ac.createBufferSource(); src.buffer=buf;
  const bp=ac.createBiquadFilter(); bp.type="bandpass"; bp.Q.value=9;
  bp.frequency.setValueAtTime(260,t); bp.frequency.exponentialRampToValueAtTime(680,t+.5);
  const g=ac.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.22,t+.05); g.gain.exponentialRampToValueAtTime(.001,t+.6);
  src.connect(bp).connect(g); g.connect(dest()); if(reverb) g.connect(reverb); src.start(t);
  const o=ac.createOscillator(), lp=ac.createBiquadFilter(), og=ac.createGain();
  o.type="sawtooth"; o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(78,t+.5);
  lp.type="lowpass"; lp.frequency.value=380;
  og.gain.setValueAtTime(.07,t); og.gain.exponentialRampToValueAtTime(.001,t+.55);
  o.connect(lp).connect(og).connect(dest()); o.start(t); o.stop(t+.55);
}
function heartbeat(){
  const ac=audio(); if(!ac)return;
  const thump=(start)=>{ const t=ac.currentTime+start, o=ac.createOscillator(), g=ac.createGain();
    o.type="sine"; o.frequency.setValueAtTime(92,t); o.frequency.exponentialRampToValueAtTime(46,t+.12);
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.26,t+.02); g.gain.exponentialRampToValueAtTime(.001,t+.18);
    o.connect(g).connect(dest()); o.start(t); o.stop(t+.2); };
  thump(0); thump(.22);
}
// engine + sea ambience loops — gain/pitch follow speed & surfaced/submerged
function engineStop(){
  if(!AC||!loops) return; const tc=AC.currentTime;
  for(const k in loops) loops[k].gain.setTargetAtTime(0,tc,.45);
}
function engineSet(vel,surf){
  const ac=audio(); if(!ac||!loops) return; const tc=ac.currentTime, sp=clamp(vel/(surf?17.6:8),0,1), moving=vel>0.15;
  const L=(k,v,d)=>loops[k].gain.setTargetAtTime(v,tc,d||.4), sea=(G&&G.env)?G.env.weather.sea:0.2, muet=G&&G.totalSilence;
  L("diesel", surf&&moving&&G.sub.fuel>0 ? 0.35+sp*0.55 : 0, .3);
  L("electrique", !surf&&moving&&!muet ? 0.28+sp*0.6 : 0, .3);
  L("mer", surf ? 0.45+sea*0.6 : 0.05, .5);
  L("ressac", surf ? clamp((sea-0.3)*0.9,0,0.6) : 0, .5); L("tempete", surf ? clamp((sea-0.45)*1.3,0,0.8) : 0, .6);
  L("ambiance", muet&&loops.ambiance_silence.rate ? 0 : surf?0.15:muet?0.14:0.42, .8); L("ambiance_silence", muet?0.6:0, .8);
  if(loops.mer.rate) loops.mer.rate.setTargetAtTime(0.95+sea*0.15, tc, .6);
  if(loops.diesel.rate) loops.diesel.rate.setTargetAtTime(0.85+sp*0.35, tc, .3);
  if(loops.electrique.rate) loops.electrique.rate.setTargetAtTime(0.85+sp*0.4, tc, .3);
}
function setMute(m){
  muted=m; ecrire("uboot_mute", m?"1":"0");
  if(master) master.gain.value = m?0:OPT.vMaster;
  const b=$("#bMute"); if(b) { b.classList.toggle("muet",m); b.setAttribute("aria-label",m?"Remettre le son":"Couper le son"); }
}

