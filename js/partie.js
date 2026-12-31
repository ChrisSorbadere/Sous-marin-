"use strict";
/* ---------- game state ---------- */
let G;
function curFOV(){ return ((G&&G.sub&&G.sub.scopeType==='obs')?52:36)*D2R/((G&&G.sub&&G.sub.zoom)?3:1); }
function newGame(scen){
  ANNEE_CAMP=scen.camp?scen.campYear:0;
  const weather=WEATHERS[Math.floor(Math.random()*WEATHERS.length)];
  const clock=scen.night ? 22+Math.random()*2 : (scen.id==="atlantic"||scen.id==="meute")&&Math.random()<0.4 ? 20.5+Math.random()*4 : 4+Math.random()*16;
  G={
    v:77, smokes:[], ghosts:[], dcs:[], t:0, over:false, won:false, running:false,
    sub:{ x:WORLD*0.5, y:WORLD*0.5, hdg:-Math.PI/2, rudder:0,
          spd:1, vel:0, depth:18, tDepth:18, pitch:0,
          peri:0, periUp:false, silent:false, hull:100, air:100, fuel:100, hydro:0, scopeType:'atk',
          ballast:50, leak:0, fire:0, fireT:0,
          tubes:[{loaded:true,rt:0},{loaded:true,rt:0},{loaded:true,rt:0},{loaded:true,rt:0}],
          reserve:(hasUpg('typeIX')?16:10)+(scen.torpPlus||0), tdc:{on:false,tgt:null,valid:false,gyro:0,brg:0,rng:0,spd:0,crs:0},
          batt:100, scopeRel:0, scope:-Math.PI/2 },
    contacts:[], torps:[], booms:[], planes:[], wrecks:[], pings:[], mines:[], decoys:[],
    shells:60, bolds:4, gunT:0, evtT:90+Math.random()*120, evtCount:0, engineFail:0,
    layer:90+Math.random()*80, moon:Math.random(), wounded:0, morale:100, shakeT:0, flickT:0,
    intel:[], sound:[], scopeRot:0, mineZone:null,
    pingT:0, det:0, merchSunk:0, escaped:0, patrolTons:0,
    convoyBase:0, zig:0, zigDir:1, zigT:18,
    phase:"attack", explosions:[], fired:0, hits:0, shake:0,
    scenario:scen, need:besoin(scen), air:scen.air,
    planeT: scen.air?(scen.milk?50:150):1e9,                      // air patrols are now rare
    radioT: scen.duel?1e9:5,
    env:{ weather, clock },
  };
  // ---- BdU special orders (one per patrol, convoy scenarios only) ----
  G.mission=null; G.missionAnnT=0;
  if(scen.commando){
    G.mission={type:"commando", state:"active", prime:4000, t:90, x:0, y:0};
  } else if(scen.survive){
    G.mission={type:"survive", state:"active", prime:6000, t:2400};
    G.det=85;
  } else if(scen.v2){
    G.mission={type:"v2", state:"active", prime:15000, t:120,
      x:WORLD*(0.38+Math.random()*0.12), y:WORLD*(0.38+Math.random()*0.12)};
  } else if(scen.minelay){
    G.mission={type:"minelay", state:"active", prime:3500, laid:0, needM:8, layT:0, x:0, y:0};
  } else if(!scen.duel && !scen.milk && !scen.anchorage && !scen.port && !scen.river && !scen.drumbeat && !scen.survive && !scen.biber){
    const mt=Math.random();
    if(mt<0.30) G.mission={type:"troop", state:"pending", prime:3000};
    else if(mt<0.58) G.mission={type:"weather", state:"pending", prime:2500,
      x:WORLD*(0.15+Math.random()*0.7), y:WORLD*(0.15+Math.random()*0.7), t:120};
    else if(mt<0.82) G.mission={type:"straggler", state:"pending", prime:2000,
      qship:Math.random()<0.3, spawned:false};
    G.missionAnnT=20+Math.random()*25;
  }
  const cveP = scen.camp ? (eraFor(scen.campYear).cve||0) : (loadCareer().patrols>=5?0.35:0);
  G.wantCVE = (scen.id==="atlantic"||scen.id==="meute") && Math.random()<cveP;
  if(G.wantCVE) G.air=true;
  G.era = scen.camp ? eraFor(scen.campYear) : null;
  G.diff = DIFFS[loadDiff()];
  G.terrain = scen.anchorage ? genAnchorage() : scen.river ? genRiver() : genTerrain(scen.coast);
  G.whales=[]; G.rafts=[];
  if(!scen.anchorage && !scen.port && !scen.biber && !scen.duel && !scen.survive){
    if(Math.random()<0.5){                                   // whales: false hydrophone contacts
      for(let i=0;i<1+Math.floor(Math.random()*2);i++)
        G.whales.push({x:WORLD*Math.random(), y:WORLD*Math.random(),
          hdg:Math.random()*TAU, spd:1.6});
    }
  }
  G.bergs=[];
  if(!scen.anchorage && !scen.river && !scen.port && Math.random()<0.3){   // northern waters: drift ice
    const drift=Math.random()*TAU;
    for(let i=0;i<6+Math.floor(Math.random()*4);i++)
      G.bergs.push({x:WORLD*(0.1+Math.random()*0.8), y:WORLD*(0.1+Math.random()*0.8),
        r:60+Math.random()*90, a:drift+(Math.random()-.5)*.4, v:0.08+Math.random()*0.1});
  }
  if(scen.anchorage) G.current={a:Math.PI/2*(Math.random()<.5?1:-1)+(Math.random()-.5)*.4, v:0.5+Math.random()*0.5};
  else if(scen.river) G.current={a:Math.PI/2, v:0.8+Math.random()*0.5};   // downstream (south)
  else G.current=null;
  if(scen.anchorage){ G.sub.x=WORLD*0.5; G.sub.y=WORLD*0.90; G.sub.hdg=-Math.PI/2; }
  else if(scen.v2){ G.sub.x=WORLD*0.72; G.sub.y=WORLD*0.72; G.sub.hdg=-Math.PI*0.75; }
  else placeSub();
  if(scen.biber){
    G.sub.reserve=0; G.shells=0; G.bolds=0; G.radioT=1e9;
    G.sub.tubes.length=2;                                      // deux torpilles, une de chaque côté, aucune recharge
    const coast=G.terrain.blobs.find(b=>!b.reef && b.rx>=WORLD*0.4);
    const side = coast && coast.x>WORLD*0.5 ? 1 : -1;
    const bx = coast ? coast.x - side*coast.rx*1.15 : WORLD*0.85;
    G.contacts.push({type:"cargo", kind:"liberty", moored:true, x:clamp(bx,150,WORLD-150),
      y:WORLD*(0.35+Math.random()*0.3), hdg:Math.PI/2, spd:0, alive:true, fled:false, hp:4, tons:7000});
  }
  if(scen.commando || scen.minelay){
    const coast=G.terrain.blobs.find(b=>!b.reef && b.rx>=WORLD*0.4);
    const side = coast && coast.x>WORLD*0.5 ? 1 : -1;
    const bx = coast ? coast.x - side*coast.rx*(scen.minelay?1.12:1.06) : WORLD*0.9;
    G.mission.x=clamp(bx,150,WORLD-150); G.mission.y=WORLD*(0.3+Math.random()*0.4);
  }
  G.structs=[];
  if(scen.port){
    const coast=G.terrain.blobs.find(b=>!b.reef && b.rx>=WORLD*0.4);
    const side = coast && coast.x>WORLD*0.5 ? 1 : -1;
    const bx = coast ? coast.x - side*coast.rx*0.98 : WORLD*0.92;
    const y0=WORLD*(0.3+Math.random()*0.3);
    G.structs.push({kind:"fuel",    x:clamp(bx,120,WORLD-120), y:y0,           hp:3, alive:true, tons:4000});
    G.structs.push({kind:"crane",   x:clamp(bx,120,WORLD-120), y:y0+520,      hp:2, alive:true, tons:2000});
    G.structs.push({kind:"battery", x:clamp(bx,120,WORLD-120), y:y0-620,      hp:3, alive:true, tons:1500, gunT:0});
    // ships moored in the roadstead
    for(let i=0;i<2;i++)
      G.contacts.push({type:"cargo", kind:i?"tanker":"liberty", moored:true,
        x:clamp(bx - side*(700+i*400),120,WORLD-120), y:y0+i*360-150, hdg:Math.PI/2,
        spd:0, alive:true, fled:false, hp:4+i, tons:i?9000:6000});
    G.mission={type:"port", state:"active", prime:0, destroyed:0, needS:2};
  }
  spawnConvoy(scen);
  if(!scen.anchorage && !scen.port && !scen.biber && !scen.duel && !scen.milk && !scen.v2 && !scen.survive){
    if(Math.random()<0.45){                                  // a neutral, lit up and painted
      const fl=["Suède","Irlande","Espagne","Portugal","Suisse"]; if(anneeJeu()<1942) fl.push("États-Unis","États-Unis"); const flag=fl[Math.floor(Math.random()*fl.length)];   // neutres jusqu'en décembre 1941
      G.contacts.push({type:"cargo", kind:"neutral", flag, loner:true,
        x:WORLD*(0.15+Math.random()*0.7), y:WORLD*(0.15+Math.random()*0.7),
        hdg:Math.random()*TAU, spd:4.5, alive:true, fled:false, hp:4, tons:5000});
    }
    if((scen.coast>0.5||scen.river) ){                       // fishing boats inshore
      for(let i=0;i<2;i++)
        G.contacts.push({type:"cargo", kind:"fisher", loner:true,
          x:WORLD*(0.2+Math.random()*0.6), y:WORLD*(0.2+Math.random()*0.6),
          hdg:Math.random()*TAU, spd:1.4, alive:true, fled:false, hp:1, tons:150});
    }
  }
  for(const c of G.contacts) auLarge(c, c.moored?9:(c.kind==="fisher"?10:16));
  if(G.mission && G.mission.x) auLarge(G.mission, scen.minelay?14:18);
  for(const b of G.bergs) if(dist(b.x,b.y,G.sub.x,G.sub.y)<900){ b.x=clamp(G.sub.x+(b.x<G.sub.x?-1400:1400),200,WORLD-200); }
  spawnHazards(scen);
  G.convoyNum=1;
  G.ktb=[];
  if(scen.port) for(const c of G.contacts) if(c.type==="escort" && dist(c.x,c.y,G.sub.x,G.sub.y)<6300){
    const a=angTo(G.sub.x,G.sub.y,c.x,c.y); c.x=clamp(G.sub.x+Math.cos(a)*6500,100,WORLD-100); c.y=clamp(G.sub.y+Math.sin(a)*6500,100,WORLD-100); auLarge(c,16); }
  if(scen.radioSure) G.radioSure=true; if(scen.jour) G.jour=scen.jour.slice(); prepareImprevu(scen);
  if(scen.ecole) preparerEcole();
  if(scen.duel) G.det=45;                          // the destroyer is already onto you
}
function placeSub(){
  let tries=0;
  do { G.sub.x=WORLD*(0.3+Math.random()*0.4); G.sub.y=WORLD*(0.55+Math.random()*0.25); tries++; }
  while(seabedAt(G.sub.x,G.sub.y)<60 && tries<40);            // start in deep water
}
function spawnConvoy(scen){
  if(scen.ecole) return;
  if(scen.drumbeat){
    // coastal shipping lane: freighters steaming with their lights on, silhouetted against the shore glow
    const coast=G.terrain.blobs.find(b=>!b.reef && b.rx>=WORLD*0.4);
    const side = coast && coast.x>WORLD*0.5 ? 1 : -1;
    const laneX = coast ? clamp(coast.x - side*coast.rx*1.22, WORLD*0.15, WORLD*0.85) : WORLD*0.7;
    for(let i=0;i<4;i++){
      const south=i%2===0;
      G.contacts.push({type:"cargo", kind:Math.random()<0.3?"tanker":"liberty", lit:true,
        riverLane:true, laneX,
        x:laneX+(Math.random()-.5)*260, y:WORLD*(0.12+i*0.24),
        hdg:south?Math.PI/2:-Math.PI/2, spd:5, alive:true, fled:false,
        hp:4, tons:6000+Math.floor(Math.random()*4)*1000});
    }
    // shore lights
    G.cities=[];
    if(coast){ for(let i=0;i<6;i++)
      G.cities.push({x:clamp(coast.x - side*coast.rx*0.92, 60, WORLD-60),
                     y:WORLD*(0.1+i*0.16)}); }
    return;
  }
  if(scen.survive){
    for(let e=0;e<3;e++){
      const a=e/3*TAU, d=1700+Math.random()*500;
      G.contacts.push({type:"escort", x:clamp(G.sub.x+Math.cos(a)*d,80,WORLD-80),
        y:clamp(G.sub.y+Math.sin(a)*d,80,WORLD-80), hdg:a+Math.PI, spd:7,
        alive:true, state:"hunt", fixT:0, dcT:0, asdicT:0,
        lkx:G.sub.x, lky:G.sub.y, px:0, py:0, hp:6, tons:1300});
    }
    return;
  }
  if(scen.river){
    // river traffic: unescorted freighters plying the channel, north- and south-bound
    for(let i=0;i<3;i++){
      const south=i%2===0;
      G.contacts.push({type:"cargo", kind:"liberty", riverLane:true,
        x:WORLD*0.5+(Math.random()-.5)*300, y:WORLD*(0.15+i*0.3),
        hdg:south?Math.PI/2:-Math.PI/2, spd:5, alive:true, fled:false, hp:4,
        tons:5000+Math.floor(Math.random()*3)*1000});
    }
    return;
  }
  if(scen.anchorage){
    // capital ships moored deep in the bay, escorts on slow patrol
    G.contacts.push({type:"cargo", kind:"battleship", x:WORLD*0.44, y:WORLD*0.22, hdg:0,
      spd:0, alive:true, fled:false, moored:true, hp:8, tons:28000});
    G.contacts.push({type:"cargo", kind:"cruiser", x:WORLD*0.60, y:WORLD*0.30, hdg:0.4,
      spd:0, alive:true, fled:false, moored:true, hp:6, tons:12000});
    for(let e=0;e<scen.escorts;e++){
      G.contacts.push({type:"escort", x:WORLD*(0.35+e*0.3), y:WORLD*(0.5+e*0.12), hdg:Math.random()*TAU,
        spd:4, alive:true, state:"patrol", fixT:0, dcT:0, lkx:0, lky:0, px:0, py:0, hp:6, tons:1300});
    }
    G.contacts.push({type:"escort", x:WORLD*0.5, y:WORLD*0.74, hdg:0, spd:4, alive:true, state:"patrol", fixT:0, dcT:0,
      lkx:0, lky:0, px:0, py:0, hp:4, tons:750, guard:{x:WORLD*0.5,y:WORLD*0.74,r:1500}});      // la vedette de la passe
    return;
  }
  if(scen.milk){
    G.milk={x:WORLD*(0.2+Math.random()*0.6), y:WORLD*(0.12+Math.random()*0.3), t:60, done:false};
    G.mission={type:"milk", state:"active", prime:0};
    return;
  }
  if(scen.duel){                                   // lone destroyer hunting the boat
    const a=Math.random()*TAU, d=1800+Math.random()*900;
    const ex=clamp(G.sub.x+Math.cos(a)*d,80,WORLD-80), ey=clamp(G.sub.y+Math.sin(a)*d,80,WORLD-80);
    G.contacts.push({type:"escort", x:ex, y:ey, hdg:angTo(ex,ey,G.sub.x,G.sub.y), spd:6,
      alive:true, state:"hunt", fixT:0, dcT:0, asdicT:0, lkx:G.sub.x, lky:G.sub.y, px:0, py:0, hp:6, tons:1600});
    G.convoyBase=Math.random()*TAU; G.zig=0; G.zigDir=1; G.zigT=18;
    return;
  }
  // convoy placed away from the sub on a transit course — you must FIND it
  let cxc,cyc,dd,tries=0;
  do { cxc=WORLD*(0.15+Math.random()*0.7); cyc=WORLD*(0.1+Math.random()*0.45);
       dd=dist(cxc,cyc,G.sub.x,G.sub.y); tries++; }
  while((dd<(tries<60?5900:4600) || dd>8200 || seabedAt(cxc,cyc)<60) && tries<120);   // hors de vue et d'écoute : il faut le chercher
  const ecart=(Math.random()<0.5?-1:1)*(900+Math.random()*1500), rl=angTo(cxc,cyc,G.sub.x,G.sub.y), course=angTo(cxc,cyc,clamp(G.sub.x-Math.sin(rl)*ecart,900,WORLD-900),clamp(G.sub.y+Math.cos(rl)*ecart,900,WORLD-900));      // sa route passe à portée, sans venir droit sur nous
  G.convoyBase=course; G.zig=0; G.zigDir=1; G.zigT=18;
  const along=course, beam=course+Math.PI/2, cols=scen.merchants>=5?3:2;
  for(let i=0;i<scen.merchants;i++){
    const col=i%cols, row=Math.floor(i/cols);
    const ox=Math.cos(beam)*(col-(cols-1)/2)*430 + Math.cos(along)*-row*300;
    const oy=Math.sin(beam)*(col-(cols-1)/2)*430 + Math.sin(along)*-row*300;
    const cve = G.wantCVE && i===1;
    if(cve){ G.wantCVE=false;
      G.contacts.push({type:"cargo", kind:"cve", x:clamp(cxc,100,WORLD-100), y:clamp(cyc,100,WORLD-100),
        hdg:course, spd:5, alive:true, fled:false, hp:6, tons:14000});
      continue; }
    const troop = G.mission && G.mission.type==="troop" && G.mission.state==="pending" && i===0;
    const cam = !G._camPlaced && !G.wantCVE && Math.random()<0.25 && i===scen.merchants-1 && camPossible();
    if(cam) G._camPlaced=true;
    const tank=!troop && !cam && Math.random()<0.33;            // about one in three is a fat tanker
    if(troop) G.mission.state="active";
    G.contacts.push({type:"cargo", kind:troop?"troop":cam?"cam":(tank?"tanker":"liberty"),
      x:clamp(cxc+ox,100,WORLD-100), y:clamp(cyc+oy,100,WORLD-100),
      hdg:course, spd:5, alive:true, fled:false, hp:troop?6:(tank?5:4),
      tons: troop ? 11000+Math.floor(Math.random()*4)*1000
           : tank ? 9000+Math.floor(Math.random()*4)*1000 : 6000+Math.floor(Math.random()*4)*1000});
  }
  for(let e=0;e<scen.escorts;e++){
    const side=(e%2?1:-1), lead=(e===0), av=lead?700:e<3?200:-900;      // à partir de la quatrième, à l'arrière du convoi
    const ox=Math.cos(along)*av+Math.cos(beam)*side*760;
    const oy=Math.sin(along)*av+Math.sin(beam)*side*760;
    G.contacts.push({type:"escort", x:clamp(cxc+ox,60,WORLD-60), y:clamp(cyc+oy,60,WORLD-60),
      hdg:course, spd:6, alive:true, state:"patrol", fixT:0, dcT:0, lkx:0, lky:0, px:0, py:0, hp:6, tons:1300});
  }
  poseFond(scen,cxc,cyc,course);
  G.allies=[];
  for(let a=0;a<(scen.pack||0);a++){
    const side=(a%2?1:-1);
    G.allies.push({x:clamp(cxc+Math.cos(beam)*side*2200,80,WORLD-80),
                   y:clamp(cyc+Math.sin(beam)*side*2200,80,WORLD-80),
                   hdg:course, spd:5.5, torpT:200+a*140+Math.random()*120, num:numerosMeute(anneeJeu())[a%2]});
  }
}
/* ---------- hazards : minefields near coasts ---------- */
function spawnHazards(scen){
  const coast=G.terrain.blobs.find(b=>!b.reef && b.rx>=WORLD*0.4);
  if(coast && (scen.id==="coastal" || Math.random()<0.4)){
    // lay a minefield just seaward of the coast
    const towardCenter = coast.x>WORLD*0.5 ? -1 : 1;
    const zx=clamp(coast.x + towardCenter*coast.rx*1.25, WORLD*0.12, WORLD*0.88);
    let zy=WORLD*(0.3+Math.random()*0.4); const zr=WORLD*0.13;
    let tries=0;
    while(dist(zx,zy,G.sub.x,G.sub.y) < zr+900 && tries<30){ zy=WORLD*(0.15+Math.random()*0.7); tries++; }
    if(dist(zx,zy,G.sub.x,G.sub.y) < zr+900) return;          // no safe spot → skip the minefield
    G.mineZone={x:zx,y:zy,r:zr};
    for(let i=0;i<14;i++){
      const a=Math.random()*TAU, rr=Math.sqrt(Math.random())*zr;
      G.mines.push({x:zx+Math.cos(a)*rr, y:zy+Math.sin(a)*rr, live:true});
    }
    say("Consigne de départ : champ de mines dans le secteur, il est porté sur la carte.","cmd");
  }
}

/* ---------- aircraft (air patrols) ---------- */
function spawnPlane(){
  const s=G.sub, e=Math.floor(Math.random()*4); let x,y;
  if(e===0){x=-200;y=Math.random()*WORLD;} else if(e===1){x=WORLD+200;y=Math.random()*WORLD;}
  else if(e===2){x=Math.random()*WORLD;y=-200;} else {x=Math.random()*WORLD;y=WORLD+200;}
  const hdg=angTo(x,y, s.x+(Math.random()-.5)*1600, s.y+(Math.random()-.5)*1600);
  G.planes.push({x,y,hdg,spd:28/dif().plane,state:"patrol",dropT:0,tx:0,ty:0});
  if(G.sub.depth<6) say(dif().plane>1.3?"Veille : un point à l'horizon — AVION ! Vous avez le temps de plonger.":"Veille : avion ennemi en vue !","alarm");
  else if(hasUpg('metox')) sayOnce("metox","Metox : émission radar détectée — un avion approche.","alarm");
}
function planeAttack(p){
  const s=G.sub;
  let mult=1;
  if(todInfo(G.env.clock).light<0.35 && s.depth<6 && (!G.era || G.era.leigh)){
    mult=1.3; flashScreen();
    say("LEIGH LIGHT ! Un projecteur nous cloue en surface !","alarm");
  }
  boom(); flashScreen(); vibrate([0,160,50,110]);
  secousse(1.3); if(s.depth<14) G.flickT=1.1;
  G.booms.push({x:s.x,y:s.y,life:.5});
  G.explosions.push({x:s.x,y:s.y,life:1.4,max:1.4});
  const dmg = (s.depth<6?38 : s.depth<14?20 : 4)*mult;
  s.hull-=dmg;
  if(dmg>15){ say("Bombes d'avion — touchés !","alarm");
    if(Math.random()<0.4){ s.leak=clamp(s.leak+1,0,3); say("Voie d'eau !","alarm"); } }
  else say("Bombes tombées au large — vous étiez assez profond.","cmd");
}
function updatePlanes(dt){
  const s=G.sub;
  const cveUp=G.contacts.some(c=>c.alive&&c.kind==="cve");
  if(cveUp) sayOnce("cve","PORTE-AVIONS d'escorte dans le convoi — couverture aérienne permanente ! Coulez-le.","alarm");
  if((G.air&&!(G.era&&G.era.plane===0))||cveUp){ G.planeT-=dt; if(G.planeT<=0 && G.planes.length<1){ spawnPlane();
    let pt=cveUp?80+Math.random()*70:(G.scenario.milk?70+Math.random()*70:200+Math.random()*160);
    if(G.era) pt*=(G.era.plane||1)||1;
    const nearLand=(G.terrain&&G.terrain.blobs||[]).some(b=>!b.reef&&b.rx>=WORLD*0.4);
    if(!cveUp && !G.scenario.milk && !nearLand && !G.scenario.river && !G.scenario.drumbeat)
      pt*=2.6;                                       // the Mid-Atlantic Gap: shore-based air can't reach this far
    G.planeT=pt; } }
  for(const p of G.planes){
    if(p.state==="patrol"){
      // spotting range depends on depth: easy on the surface, harder at periscope depth, none if deep
      const light=todInfo(G.env.clock).light;
      let spotR = s.depth<6 ? 1300 : s.depth<14 ? 650 : 0;
      spotR*=1-0.07*comp("wache");                             // des veilleurs aguerris nous font plonger à temps
      if(light<0.35) spotR*=0.55;                             // dark nights hide you… until the Leigh Light
      if(spotR>0 && dist(p.x,p.y,s.x,s.y)<spotR){
        p.state="attack"; p.tx=s.x; p.ty=s.y; if(s.depth<6) planeSfx(p);
        sayOnce("air","Avion droit sur nous — plongée d'urgence !","alarm");
        let alerted=false;
        for(const e of G.contacts){ if(e.alive&&e.type==="escort"){
          e.state="hunt"; e.lkx=s.x; e.lky=s.y; e.fixT=5; alerted=true; } }
        if(alerted){ G.det=clamp(Math.max(G.det,60),0,100);
          say("L'avion transmet notre position — les escortes accourent !","alarm"); } }
    } else if(p.state==="attack"){
      if(s.depth<16){ p.tx=s.x; p.ty=s.y; }        // keeps track only while shallow
      if(dist(p.x,p.y,p.tx,p.ty)<170 && p.dropT<=0){ planeAttack(p); p.dropT=3; p.state="leave"; saidOnce.air=0; }
      const da=norm(angTo(p.x,p.y,p.tx,p.ty)-p.hdg); p.hdg=norm(p.hdg+clamp(da,-0.5*dt,0.5*dt));
    }
    if(p.dropT>0) p.dropT-=dt;
    p.x+=Math.cos(p.hdg)*p.spd*dt; p.y+=Math.sin(p.hdg)*p.spd*dt;
  }
  G.planes=G.planes.filter(p=>p.x>-400&&p.x<WORLD+400&&p.y>-400&&p.y<WORLD+400);
  if(!G.planes.length) saidOnce.metox=0;
}

