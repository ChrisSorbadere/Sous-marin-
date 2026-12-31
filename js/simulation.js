"use strict";
/* ---------- simulation ---------- */
// vitesse verticale en m par seconde simulée (4 s simulées = 1 s à l'écran en 1×) : 1,2 m/s en plongée normale, 2 m/s en alerte, 1 m/s en remontée, 2,4 m/s ballasts chassés
function vitessePlongee(s,dd){
  const barres=0.6+0.4*clamp(s.vel/3,0,1);                       // sans vitesse, les barres de plongée ne mordent pas
  if(dd>0) return s.crashT>0 ? (s.depth<10?0.30:0.52) : (s.depth<6?0.16:0.30)*barres;
  return s.blowT>0 ? 0.60 : 0.26*(0.75+0.25*barres);
}
function dureePlongee(s){ const dd=s.tDepth-s.depth; return Math.abs(dd)/vitessePlongee({...s,depth:Math.max(s.depth,12)},dd)/SIM/TC+3/TC; }   // secondes à l'écran
// une torpille touche une coque, pas un cercle : de travers le navire offre toute sa longueur, de face il n'offre que sa largeur
function toucheCoque(t,c){
  const rx=t.x-c.x, ry=t.y-c.y; if(rx*rx+ry*ry>40000) return false;
  const L=(PLANS[planDe(c)]||{L:110}).L, h=c.moored&&c.hdg==null?0:c.hdg, ax=Math.abs(rx*Math.cos(h)+ry*Math.sin(h)), tr=Math.abs(-rx*Math.sin(h)+ry*Math.cos(h));
  return ax<L/2+12&&tr<L*0.065+13;                              // demi-largeur, plus la portée de la mise de feu magnétique
}
function step(dt){
  const s=G.sub;
  G.t+=dt;
  G.env.clock += dt/600;                  // a sim-hour every ~10 min of play (dusk creeps in)
  { const w=G.env.weather, k=Math.min(1,dt/100);            // fog banks and squalls build up slowly
    G.env.visCur = G.env.visCur==null ? w.vis : G.env.visCur+(w.vis-G.env.visCur)*k;
    G.env.fogCur = G.env.fogCur==null ? w.fog : G.env.fogCur+(w.fog-G.env.fogCur)*k; }

  // periscope bearing — rotates with hull but can be slewed independently of course
  s.scope=norm(s.hdg + s.scopeRel);

  // rudder & heading — slow, deliberate turning
  s.rudder=clamp(s.rudder + rud*dt*0.5 - (rud===0? Math.sign(s.rudder)*Math.min(Math.abs(s.rudder),dt*0.6):0), -1,1);
  const surfaced=s.depth<4;
  // fuel : the diesels burn oil — hard on the throttle, hard on the bunkers
  const dieselsOn = surfaced && s.fuel>0;
  if(dieselsOn && s.vel>0.2){
    const load=Math.pow(s.vel/17.6,2.2) + (s.batt<99?0.06:0);           // recharging costs extra
    s.fuel=clamp(s.fuel - load*0.0165*dt*(hasUpg('typeIX')?0.7:1)*(1-0.06*comp('stm')),0,100);
    if(s.fuel<25) sayOnce("fu25","Gazole : moins d'un quart des soutes. Le Chef recommande le retour.","cmd");
    if(s.fuel<10) sayOnce("fu10","Gazole : réserve critique ! Vitesse Lente conseillée.","alarm");
    if(s.fuel<=0) say("PANNE SÈCHE — les diesels s'arrêtent. Moteurs électriques seuls.","alarm");
  }
  // battery : electric motors drain submerged (or when out of fuel); diesels recharge on the surface
  if(dieselsOn){ s.batt=clamp(s.batt+0.05*(hasUpg('batt2')?1.3:1)*dt,0,100); }
  // chiffres d'un type VII C à l'horloge du bord (1 h = 600 s simulées) : 2,5 nœuds plus de 50 h, 5 nœuds 11 h, 8 nœuds 1 h 30
  else { s.batt=clamp(s.batt-(0.0018+9.3e-6*Math.pow(Math.max(0,s.vel),4.5))*(hasUpg('batt2')?0.65:1)*dt,0,100); }
  if(!dieselsOn && s.batt<=1){ if(s.spd>1){ s.spd=1; syncSpeedBtns(); }
    sayOnce("batt", surfaced?"Batterie à plat, soutes vides — nous dérivons. Rentrez (Carte, Menu, « Rentrer au port ») tant que c'est possible."
                            :"Batterie à plat — vitesse réduite. Faire surface aux diesels.","alarm"); }
  else if(s.batt>15){ saidOnce.batt=0; }
  let effSpd=(G.engineFail>0)?Math.min(s.spd,1):s.spd;   // machinery casualty caps at Lente
  if(G.scenario.v2 && G.mission && G.mission.state==="active") effSpd=Math.min(effSpd,2);   // towing the V2 barge
  if(G.scenario.biber) effSpd=Math.min(effSpd,2);
  if(surfaced && s.fuel<=0 && s.batt<=1) effSpd=0;                       // dead in the water
  const speedKn=SPEEDS[effSpd]*(dieselsOn?2.2:1);      // Type VII: ~17.7 kn surfaced, ~7.6 submerged
  s.vel += (speedKn - s.vel)*Math.min(1,dt*0.5);     // inertia
  if(G.current){ s.x+=Math.cos(G.current.a)*G.current.v*dt; s.y+=Math.sin(G.current.a)*G.current.v*dt; }
  for(const b of (G.bergs||[])){
    b.x+=Math.cos(b.a)*b.v*dt; b.y+=Math.sin(b.a)*b.v*dt;
    if(b.x<-200||b.x>WORLD+200||b.y<-200||b.y>WORLD+200){ b.a=norm(b.a+Math.PI); }
    if(s.depth<16 && dist(s.x,s.y,b.x,b.y)<b.r*0.8 && s.vel>1){
      s.hull-=s.vel*2; s.vel*=0.3; creak(); vibrate(120); secousse(0.9);
      say("COLLISION avec la glace ! La coque encaisse.","alarm");
      const away=angTo(b.x,b.y,s.x,s.y); s.x+=Math.cos(away)*12; s.y+=Math.sin(away)*12;
    }
  }
  for(const c of G.contacts){
    if(!c.alive) continue;
    const dM2=dist(s.x,s.y,c.x,c.y);
    if(dM2<330 && s.depth>20 && !c._passed && c.spd>1){
      c._passed=true; duck(2); play("navire_passe",.9,false,0.85); voix("zerstoerer");
      repete("dessus",["Ses hélices passent au-dessus de nous. Tout le bord lève les yeux.","Il est juste au-dessus.","Le voilà. On entend battre ses hélices à travers la coque."],"cmd","horcher");
    } else if(dM2>800) c._passed=false;
  }
  G.nearIce = (G.bergs||[]).some(b=>dist(s.x,s.y,b.x,b.y)<b.r+220);
  const nearWk=(G.wrecks||[]).some(w2=>dist(s.x,s.y,w2.x,w2.y)<180);
  if(nearWk && !G.nearIce) sayOnce("wkcov","Sonar : l'épave masque nos échos — bonne cachette.","cmd");
  G.nearIce = G.nearIce || nearWk;
  for(const wl of (G.whales||[])){
    wl.x+=Math.cos(wl.hdg)*wl.spd*KN*dt; wl.y+=Math.sin(wl.hdg)*wl.spd*KN*dt;
    wl.wT=(wl.wT||0)-dt;
    if(wl.wT<=0){ wl.wT=40+Math.random()*40; wl.hdg=norm(wl.hdg+(Math.random()-.5)*1.4); }
    if(wl.x<80||wl.x>WORLD-80||wl.y<80||wl.y>WORLD-80) wl.hdg=angTo(wl.x,wl.y,WORLD/2,WORLD/2);
  }
  if(G.courseTgt){                                   // tap-set course: helm steers for you
    const want=angTo(s.x,s.y,G.courseTgt.x,G.courseTgt.y);
    const da=norm(want-s.hdg);
    s.rudder=clamp(da*2,-1,1);
    if(dist(s.x,s.y,G.courseTgt.x,G.courseTgt.y)<120){ G.courseTgt=null; s.rudder=0; say("Point de route atteint.","cmd"); }
  }
  s.hdg = norm(s.hdg + s.rudder*0.038*dt*(0.4+s.vel/6));

  // move (meters)
  const v=s.vel*KN;
  const nx=clamp(s.x+Math.cos(s.hdg)*v*dt,40,WORLD-40);
  const ny=clamp(s.y+Math.sin(s.hdg)*v*dt,40,WORLD-40);
  if(landAt(nx,ny)){ s.vel*=0.1; sayOnce("ground","Bas-fond ! Échouement, on stoppe !","alarm"); }
  else { s.x=nx; s.y=ny; saidOnce.ground=0; }

  // depth toward target — slow, realistic flooding / blowing rates
  const dd=s.tDepth-s.depth;
  if(G.scenario.biber) s.tDepth=Math.min(s.tDepth,20);   // a Biber cannot go deeper
  if(s.crashT>0){ s.crashT-=dt; if(dd<2) s.crashT=0; }          // l'alerte dure jusqu'à la cote ordonnée
  if(s.blowT>0){  s.blowT-=dt;  if(dd>-1) s.blowT=0; }
  s.pitch = clamp(s.pitch + (clamp(dd*0.05,-1,1)-s.pitch)*dt*2, -1,1);
  s.vz=s.vz||0;
  { const v=vitessePlongee(s,dd), want=Math.sign(dd)*Math.min(v,Math.max(Math.abs(dd)/7,0.05));   // la barre de plongée a de l'inertie, l'arrivée se fait en douceur
    s.vz+=(want-s.vz)*Math.min(1,dt/4); const pas=s.vz*dt; s.depth += Math.abs(dd)<0.06||(Math.sign(pas)===Math.sign(dd)&&Math.abs(pas)>Math.abs(dd)) ? dd : pas; }
  s.depth += s.leak*0.06*dt;
  if(s.tDepth<=0 && s.leak>0){                                  // flooding robs her buoyancy: decks awash
    G._settle=Math.min((G._settle||0)+dt*0.22, s.leak*1.8);
    if(s.depth<G._settle) s.depth=G._settle;
    if(G._settle>2.5) sayOnce("awash","La voie d'eau nous fait enfoncer — le pont est balayé par les vagues.","cmd");
  } else { G._settle=0; if(s.leak<=0) saidOnce.awash=0; }

  // seabed: you cannot pass the bottom, but you may leave it freely
  const seabed=seabedAt(s.x,s.y);
  if(s.depth > seabed){                                    // clamp only when pushing INTO the bottom
    if(dd>0 && s.vel>2 && (s.depthPrev||s.depth) < seabed-2) s.hull-=3;   // grounded hard while diving
    s.depth=seabed;
  }
  s.onBottom = (s.depth >= seabed-0.4);
  if(s.onBottom) sayOnce("bottom","Posé sur le fond.","cmd"); else saidOnce.bottom=0;
  s.depth=clamp(s.depth,0,MAXDEPTH); s.depthPrev=s.depth;
  // ballast tanks: flood to dive, blow to surface, neutral when holding
  const bTarget = (s.tDepth>s.depth+1)?90 : (s.tDepth<s.depth-1)?8 : 50;
  s.ballast += (bTarget - s.ballast)*Math.min(1,dt*1.0);

  // crush-depth stress past the rated 210 m — descend deeper at your peril
  if(s.depth>crushDepth()){
    const over=s.depth-crushDepth();                 // metres past the limit
    s.stress=(s.stress||0)+over*dt;
    s.hull -= (0.4+over*0.06)*dt;                    // continuous hull loss
    sayOnce("crush","Cote d'écrasement dépassée — la coque gémit dangereusement !","alarm");
    G.creakT=(G.creakT||0)-dt; if(G.creakT<=0){ creak(); G.creakT=1.6+Math.random()*2.2; }
    if(Math.random() < clamp(over*0.006,0,0.3)*dt){  // pressure incident
      if(Math.random()<0.5){ s.leak=clamp(s.leak+1,0,3); say("La pression force une voie d'eau !","alarm"); }
      else { s.fire=clamp(s.fire+0.8,0,2); say("Court-circuit sous la pression !","alarm"); }
      // (incident sous pression : le craquement est déjà joué)
    }
    if(Math.random() < Math.max(0,over-20)*0.0012*(1+s.stress/150)*dt){
      boom(); vibrate([0,400,80,300]); lose("Implosion. La coque a cédé sous la pression."); 
    }
  } else { s.stress=Math.max(0,(s.stress||0)-dt*4); saidOnce.crush=0; }

  // periscope mast
  if(s.periAuto && s.tDepth!==12) s.periAuto=false;
  if(s.periAuto && s.depth>=4 && s.depth<=13.2){ s.periAuto=false; s.periUp=true; play("periscope",.5,false); }
  s.peri += ((s.periUp && s.depth<=PERISCOPE_DEPTH?1:0)-s.peri)*Math.min(1,dt*2.5);
  if(s.periUp && s.depth>PERISCOPE_DEPTH)s.periUp=false;

  // tube reloading
  s.tubes.forEach((tube,ti2)=>{
    if(!tube.loaded && tube.rt>0 && ti2!==G.dmgTube){ tube.rt-=dt; if(tube.rt<=0){ tube.loaded=true; updateFireBtn(); play("rechargement",.55,false); say("Tube rechargé.","cmd"); } }
  });
  // TDC : track the locked target, compute intercept (gyro) solution
  updateTDC(dt);

  // leak: takes on water -> slow sink + hull stress; auto-stabilises slowly if shallow & slow
  // ---- air / CO₂ : 24 h de plongée à l'horloge du bord, soit 1 h réelle en 1× ; 15 min pour le Biber ----
  const snork = hasUpg('schnorchel') && s.depth<=PERISCOPE_DEPTH && s.depth>=4 && G.det<40;
  if(snork){ s.batt=clamp(s.batt+0.03*dt,0,100); s.air=clamp(s.air+3*dt,0,100); }
  if(s.depth>=4){
    s.air=clamp(s.air - (snork?0:dt*(0.00694 + s.fire*0.02))*(G.scenario.biber?4:1),0,100);
    if(s.air<40) sayOnce("air40","L'air se vicie — l'équipage respire mal. Il faudra ventiler.","cmd");
    if(s.air<15) sayOnce("air15","CO₂ critique ! Faites surface pour ventiler !","alarm");
    if(s.air<=0){ s.hull-=dt*2.5; sayOnce("air0","L'équipage suffoque !","alarm"); }
  } else if(s.air<100){
    s.air=clamp(s.air + dt*6,0,100);             // hatches open: fresh Atlantic air
    if(s.air>=99){ saidOnce.air40=0; saidOnce.air15=0; saidOnce.air0=0; }
    sayOnce("vent","Ventilation — l'air redevient respirable.","cmd");
  }
  if(s.depth>=4) saidOnce.vent=0;

  // ---- damage control : one repair party, pick its priority ----
  const tgt=G.repairTgt||"auto";
  const crewEff = (1-0.13*Math.min(G.wounded||0,3)) * (G.morale<40?0.7:1) * (1+0.10*comp("li"));   // wounded & shaken crews work slower
  const leakRate = (tgt==="leak" ? 0.11 : tgt==="auto" ? 0.04 : 0.015)*crewEff;
  const fireRate = (tgt==="fire" ? 0.26 : tgt==="auto" ? 0.10 : 0.04)*crewEff;
  if(s.leak>0){
    s.leak=clamp(s.leak - dt*leakRate,0,3);      // crew patches — faster when prioritised
    s.hull-=s.leak*dt*0.5;
  }
  // fire
  if(s.fire>0){
    s.fire=clamp(s.fire-dt*fireRate,0,2); s.hull-=s.fire*dt*0.6;
    if(s.fire<=0) say("Incendie maîtrisé.","cmd");
  }

  // ---- torpedoes ----
  for(const t of G.torps){
    t.run+=TORP_SPD*dt;
    if(t.fat && t.run>t.fatAt){                            // FaT ladder search
      t.fatT=(t.fatT==null?0:t.fatT)-dt;
      if(t.fatT<=0){ t.fatT=14; t.fatDir=-(t.fatDir||1); t.hdg=norm(t.hdg0 + t.fatDir*1.05); }
    }
    if(t.homing && t.homing.alive && t.run<TORP_RANGE){    // T5 acoustic homing
      const want=angTo(t.x,t.y,t.homing.x,t.homing.y);
      t.hdg=norm(t.hdg+clamp(norm(want-t.hdg),-1.6*dt,1.6*dt));
    }
    t.x+=Math.cos(t.hdg)*TORP_SPD*dt; t.y+=Math.sin(t.hdg)*TORP_SPD*dt;
    if(t.eta!=null && !t.ally && G.t-t.t0 > t.eta+10){                    // stopwatch ran out: a miss
      t.eta=null; say("Chrono écoulé — Fehlschuss ! La torpille a manqué"+(t.tgtNm?" le "+t.tgtNm:"")+".","cmd");
    }
    // lookouts may spot the wake (day/calm = likely; night/storm = rarely)
    if(!t.ally && !t.spotted && t.run>260){
      const light=todInfo(G.env.clock).light, sea=G.env.weather.sea;
      const near=G.contacts.some(c=>c.alive && dist(t.x,t.y,c.x,c.y)<1300);
      const ecoute=G.contacts.some(c=>c.alive&&c.type==="escort"&&dist(t.x,t.y,c.x,c.y)<(G.scenario.duel?1500:1200))?(G.scenario.duel?0.13:0.05)*dif().det:0;      // l'escorte entend aussi courir la torpille
      if(near && Math.random() < dt*((G.scenario.duel?0.05:0.4)*light*(1-sea*0.6)+ecoute)){ t.spotted=true; torpedoSpotted(t); }
    }
    if(t.fault==="premature" && t.run>t.premAt){     // magnetic-pistol premature
      t.dead=true; boom(); G.explosions.push({x:t.x,y:t.y,life:1.4,max:1.4});
      say("Torpille : explosion prématurée (amorce magnétique).","alarm"); continue;
    }
    for(const c of G.contacts){
      if(!c.alive) continue;
      if(toucheCoque(t,c)&&!t.sourde){
        if(t.run<250&&!t.ally){ t.sourde=true; say("Trop près : la torpille n'a pas eu le temps de s'armer. Il lui faut 250 m.","alarm"); continue; }
        t.dead=true;
        if(t.fault==="dud"){ say("Torpille au but — RATÉ ! Percuteur défectueux.","alarm"); break; }
        if(t.ally){ sinkAllied(c); break; }
        G.hits++;
        G.explosions.push({x:c.x,y:c.y,life:3,max:3,geyser:true,coup:true}); coupAuBut(c,placeCoup(t,c));
        duck(1.6); if(!play("torpille_impact",1,false,0,c)) boom();
        voix("treffer");
        if(G.sub.depth<4 && !t.ally) G._lastHitSurf=G.t;
        if(t.eta!=null){ const lt=Math.round((G.t-t.t0)/SIM); sayOnce("trf"+G.t,"Treffer ! Laufzeit "+lt+" s — impact au chrono.","cmd"); }
        if(t.salvoId){ G._salvoHits=G._salvoHits||{}; G._salvoHits[t.salvoId]=(G._salvoHits[t.salvoId]||0)+1;
          if(G._salvoHits[t.salvoId]===2) achieve("double"); }
        if(t.run>2500) achieve("sniper");
        if(t.man){ G.hitsMan=(G.hitsMan||0)+1; achieve("manuel"); }
        if(G.contacts.some(k=>k.alive&&k.type==="escort"&&k.state==="hunt")) achieve("sangfroid");
        if(t.run>(G.longestHit||0)) G.longestHit=Math.round(t.run);
        if(c.type!=="cargo" || c.sinking || Math.random()<0.35){
          sinkShip(c, c.sinking);                       // breaks in two / coup de grâce
        } else {
          startSinking(c);                              // she settles slowly — will she go down?
        }
        break;
      }
    }
    if(t.run>TORP_RANGE || t.x<0||t.y<0||t.x>WORLD||t.y>WORLD) t.dead=true;
  }
  G.torps=G.torps.filter(t=>!t.dead);

  // convoy zigzag plan: long legs of several minutes, as the convoy commodore ordered them
  G.zigT-=dt; if(G.zigT<=0){ G.zigDir*=-1; G.zig=G.zigDir*(0.35+Math.random()*0.35); G.zigT=180+Math.random()*300; }
  const convoyHdg=norm(G.convoyBase+G.zig);

  // ---- contacts AI ----
  for(const c of G.contacts){
    if(!c.alive) continue;
    if(c.type==="cargo" && c.moored) continue;               // moored: dead still until torpedoed
    if(c.type==="cargo"){
      let want=null;                                          // the course the master wants — the helm gets there slowly
      if(c.sinking){ want=null; }
      else if(c.leaving){ want=c.leaveHdg!=null?c.leaveHdg:c.hdg; }
      else if(c.loner){                                       // neutrals & fishermen wander their own way
        c.wT=(c.wT||0)-dt;
        if(c.wT<=0){ c.wT=160+Math.random()*200; c.wHdg=norm(c.hdg+(Math.random()-.5)*1.0); }
        want=c.wHdg==null?c.hdg:c.wHdg;
      } else if(c.riverLane){                                 // hold the channel axis
        const axis=Math.cos(c.hdg-Math.PI/2)>=0?Math.PI/2:-Math.PI/2;
        const corr=clamp(((c.laneX||WORLD*0.5)-c.x)/900,-0.4,0.4)*(axis>0?-1:1);
        want=norm(axis+corr);
      } else if(c.evadeT>0){ c.evadeT-=dt; want=c.evHdg; }    // emergency turn — full rudder, but 8 000 t answer slowly
      else want=convoyHdg;                                    // steer onto the zigzag leg
      if(want!=null){
        want=hazardWant(c,want);
        if(!c.withdraw && !c.leaving){                        // stay in the sector while the fight is on
          const cxm=WORLD/2, edge=Math.min(c.x,WORLD-c.x,c.y,WORLD-c.y);
          if(edge<500) want=angTo(c.x,c.y,cxm,cxm);
        }
        steerTo(c,want,dt);
      }
      const spdEff = c.sinking?0.4 : (c.evadeT>0?7.2:c.spd); c.vNow=spdEff;            // flank speed under attack
      const cnx=c.x+Math.cos(c.hdg)*spdEff*KN*dt, cny=c.y+Math.sin(c.hdg)*spdEff*KN*dt;
      if(!landAt(cnx,cny)){ c.x=cnx; c.y=cny; } else { echouage(c); c.rot=turnMax(c)*(c.rot<0?-1:1); c.wHdg=norm(c.hdg+Math.PI*0.6); }
      if(c.x<60||c.x>WORLD-60||c.y<60||c.y>WORLD-60){
        if(c.loner && !c.withdraw){ c.wHdg=angTo(c.x,c.y,WORLD/2,WORLD/2); }
        else if(!c.leaving){ c.leaving=true;                        // she sails off the chart, no vanishing act
          const ex = c.x<200 ? -1 : c.x>WORLD-200 ? 1 : 0, ey = c.y<200 ? -1 : c.y>WORLD-200 ? 1 : 0;
          c.leaveHdg = Math.atan2(ey||0.0001, ex||(ey?0.0001:1));
          if(!c.withdraw) say("Un "+shipLabel(c).toLowerCase()+" s'échappe hors du secteur.","cmd"); } }
      if(c.leaving && (c.x<-500||c.x>WORLD+500||c.y<-500||c.y>WORLD+500) && outOfSight(c)){
        c.fled=true; c.alive=false; if(!c.withdraw) G.escaped++; }
    } else {
      escortAI(c,dt);
    }
  }
  updateCharges();
  for(const q of (G.todo||[])) if(G.t>=q.t){ q.fait=true; if(q.k==="usnavy") usNavy(); }
  if(G.todo&&G.todo.length) G.todo=G.todo.filter(q=>!q.fait);
  updatePlanes(dt);
  updateAllies(dt);
  updateHydrophone(dt); hydroAudio();

  // mines : moored mid-water — contact while shallow enough
  if(s.depth<70){
    for(const mn of G.mines){
      if(!mn.live||mn.friendly) continue;
      if(dist(s.x,s.y,mn.x,mn.y)<45){
        mn.live=false; boom(); flashScreen(); vibrate([0,200,60,140]); creak();
        G.explosions.push({x:s.x,y:s.y,life:1.8,max:1.8}); G.booms.push({x:s.x,y:s.y,life:.5});
        s.hull-=46; s.leak=clamp(s.leak+1.4,0,3);
        say("MINE ! Explosion contre la coque — voie d'eau !","alarm");
      }
    }
  }

  // radio intelligence drops
  updateRadio(dt);
  G.radioT-=dt; if(G.radioT<=0){ radioReport(!G.radioDep); G.radioDep=true; G.radioT=85+Math.random()*75; }

  // visual confirmation: mark contacts "seen" when in visual range & in view
  const visR=currentVisRange(), surf=s.depth<4, scopeOK=s.peri>0.8 && s.depth<=PERISCOPE_DEPTH;
  if(surf||scopeOK){
    for(const c of G.contacts){
      if(!c.alive) continue;
      const dM=dist(s.x,s.y,c.x,c.y);
      if(dM>visR) continue;
      let inView = surf ? true : Math.abs(norm(angTo(s.x,s.y,c.x,c.y)-s.scope))<0.62;
      if(inView) c.seen=G.t;
    }
  }

  // ---- continuous patrol : engage -> disperse -> transit (repairs) -> next ----
  if(G.phase==="attack" && !G.over){
    if(G.scenario.duel){
      if(!G.contacts.some(c=>c.type==="escort"&&c.alive)) disperseConvoy(true);
    } else if(G.scenario.merchants>0 || G.scenario.anchorage || G.scenario.river){
      const reachable=G.contacts.some(c=>c.type==="cargo"&&c.alive&&!c.loner&&!c.withdraw);
      if(!reachable) disperseConvoy(G.merchSunk>=G.need);
    }
  }
  if(seul()) G.morale=100;                                     // pas d'équipage, pas de panique au poste avant
  if(G.morale!=null && G.morale<100 && G.det<25 && s.leak<=0 && s.fire<=0)
    G.morale=clamp(G.morale+0.15*dt,0,100);
  if(G.morale!=null && G.morale<25){ G.panicNoiseT=(G.panicNoiseT==null?20:G.panicNoiseT)-dt;
    if(G.panicNoiseT<=0){ G.panicNoiseT=40+Math.random()*40;
      s.detSpike=(s.detSpike||0)+8; vibrate(20);
      say(["Une clé à molette tombe sur le plancher — le bruit court dans la mer.",
           "Quelqu'un heurte une vanne dans le noir. Tout le bord retient son souffle.",
           "Un cri étouffé au poste avant — trop fort."][Math.floor(Math.random()*3)],"alarm"); } }
  if(G.morale!=null && G.morale<35){ G.panicT=(G.panicT||0)-dt;
    if(G.panicT<=0){ G.panicT=25+Math.random()*25;
      say(["« On va tous y rester… »","Des sanglots au poste avant.","« Faites-le taire, ce sonar ! »"][Math.floor(Math.random()*3)],"alarm"); } }
  if(G.phase==="transit" && !G.over){
    G.nextConvoyT-=dt*(1+0.12*comp("funker"));
    // crew repairs the boat while not under fire
    if(G.det<25 && s.leak<=0 && s.fire<=0 && s.hull<100) s.hull=clamp(s.hull+0.3*dt,0,100);
    if(G.nextConvoyT<=0) nextConvoy();
  }
  if(G.repairTgt==="hull" && G.det<25 && G.sub.leak<=0 && G.sub.fire<=0 && G.sub.hull<100){
    G.sub.hull=clamp(G.sub.hull+0.35*dt,0,100);
  }

  // ---- detection accumulation (from living escorts) ----
  const light=todInfo(G.env.clock).light;
  let detRate=-1.2; // passive decay baseline
  const colonnes=dansLesColonnes(); if(colonnes) sayOnce("colonnes","Nous sommes entre les colonnes. De nuit, en surface, leur Asdic ne voit rien et les veilleurs regardent dehors.","cmd","iwo");
  for(const c of G.contacts){
    if(!c.alive||c.type!=="escort") continue;
    const dM=dist(s.x,s.y,c.x,c.y);
    const near=clamp(1-dM/2600,0,1);
    if(near<=0) continue;
    // noise floor is dominated by speed; rigging for silent running cuts it drastically
    const pf = s.scopeType==='obs'?1.5:0.7;
    let noise = s.silent ? (0.10 + s.vel*0.45 + s.peri*0.8*pf)
                         : (0.30 + s.vel*0.80 + s.peri*1.0*pf);
    if(s.depth<4) noise += 2.6*(0.3+0.7*light)*(colonnes?0.35:1);     // surfaced: spotted by day, less at night
    noise += (s.detSpike>0?2.4:0) + s.leak*0.5 + s.fire*0.4;
    const depthHide=clamp(s.depth/60,0,1)*0.6+(s.silent&&s.depth>(G.layer||130)?0.22:0);
    detRate=Math.max(detRate, near*(noise-depthHide)*2.4 - 0.8);
  }
  discretion(dt);
  if(s.detSpike>0) s.detSpike=Math.max(0,s.detSpike-dt*1);
  if(s.silent && s.depth>30 && G.t<(G.remous||0)) detRate=Math.min(detRate,-1.1);     // ses propres grenades l'assourdissent : c'est le moment de s'écarter
  if(s.onBottom && s.vel<1.2) detRate-=1.4;          // lying doggo on the seabed
  // "silence total" : silent + stopped + no recent noise → the boat all but vanishes
  G.totalSilence = s.silent && s.vel<0.4 && (s.detSpike||0)<=0 && s.depth>=4;
  if(G.totalSilence){ detRate-=1.6; sayOnce("siltot","SILENCE TOTAL — moteurs stoppés, équipage figé.","cmd");
    if(G.contacts.some(c=>c.alive&&c.type==="escort"&&(c.state==="hunt"||c.state==="search"))){ G._silT=(G._silT||0)+dt; if(G._silT>=120) achieve("statue"); } }
  else { G._silT=0; saidOnce.siltot=0; }
  if(s.depth>220) G._abyss=true; else if(G._abyss && s.depth<150){ G._abyss=false; achieve("abysse"); }
  { const traque=G.contacts.some(c=>c.alive&&c.type==="escort"&&(c.state==="hunt"||c.state==="search")), up=detRate*dif().det;   // avant l'alerte, l'oreille ennemie doute un moment : le bord a le temps de réagir
    G.det=clamp(G.det+(detRate>0?(traque?up:Math.min(up,dif().montee||1.8)):detRate)*dt,0,100); }
  // ---- audio ambience ----
  if(planeSnd && s.depth>=6){ try{ planeSnd.stop(); }catch(e){} planeSnd=null; }  // underwater: no aircraft noise
  engineSet(s.vel, s.depth<4);
  if(loops){ const tc=AC.currentTime;
    loops.voie_eau.gain.setTargetAtTime(s.leak>0?clamp(0.3+s.leak*0.25,0,0.8):0, tc, .4);
    loops.incendie.gain.setTargetAtTime(s.fire>0?clamp(0.35+s.fire*0.3,0,0.85):0, tc, .4);
  }
  if(G.det>=72){ G.hbT=(G.hbT||0)-dt; if(G.hbT<=0){ heartbeat(); G.hbT=clamp(1.5-G.det*0.007,0.5,1.4); } }

  // (no ambient sonar: the U-boat has no ASDIC — only the escorts ping, and only while hunting)

  // ---- depth charges damage ----
  G.booms=G.booms.filter(b=>{ b.life-=dt; return b.life>0; });
  G.explosions=G.explosions.filter(e=>{ e.life-=dt; return e.life>0; });
  G.wrecks=G.wrecks.filter(w=>{ w.life-=dt; return w.life>0; });
  G.pings=G.pings.filter(p=>{ p.life-=dt; return p.life>0; });
  if(G.gunT>0) G.gunT-=dt;
  const crewR=(1-0.10*Math.min(G.wounded||0,3))*(G.morale<40?0.85:1)*(1+0.10*comp("li"));
  if(G.dmgScope){ G.dmgScope-=dt*crewR;
    if(G.dmgScope<=0){ G.dmgScope=0; say("Périscope réaligné — optique claire.","cmd"); } }
  if(G.dmgTube!=null){ G.dmgTubeT-=dt*crewR;
    if(G.dmgTubeT<=0){ say("Tube "+(G.dmgTube+1)+" dégagé et rechargeable.","cmd"); G.dmgTube=null; } }
  if(G.shakeT>0) G.shakeT-=dt*0.4;
  { const p=G._prof==null?s.depth:G._prof;                 // l'équipage annonce la descente au passage de la cote
    if(p<140&&s.depth>=140) voix("tiefe140"); if(p<165&&s.depth>=165) voix("druck"); G._prof=s.depth; }
  if(s.depth>172 && s.tDepth>s.depth) voix("tiefe");
  if(s.depth>150){ G.creakT=(G.creakT||0)-dt;
    if(G.creakT<=0){ G.creakT=8+Math.random()*14; creak(); if(s.depth>crushDepth()-15) secousse(0.25); } }
  for(const c of G.contacts){
    if(c.alive && c.kind==="fisher" && !c.reported && s.depth<6 &&
       dist(s.x,s.y,c.x,c.y)<800 && todInfo(G.env.clock).light>0.25){
      c.reported=true; G.det=clamp(Math.max(G.det,35),0,100);
      say("Le bateau de pêche nous a vus — il va donner l'alerte par radio.","alarm");
    }
  }
  G.trailT=(G.trailT==null?6:G.trailT)-dt;
  if(G.trailT<=0){ G.trailT=6;
    if(!G.trails) G.trails=[];
    if((G.sound||[]).length) G.trails.push({t:G.t, bs:G.sound.map(sn=>sn.b)});
    while(G.trails.length>4) G.trails.shift();
    G.trails=G.trails.filter(tr=>G.t-tr.t<22);
  }
  G.routeT=(G.routeT||0)-dt; if(G.routeT<=0){ G.routeT=20; const R=G.route||(G.route=[]), p=R[R.length-1]; if(!p||dist(p[0],p[1],s.x,s.y)>25) R.push([Math.round(s.x),Math.round(s.y),Math.round(G.t)]); if(R.length>500) G.route=R.filter((_,i)=>i%2===0||i>400); }   // la route tracée sur la carte
  updateMission(dt);
  updateEvents(dt);
  ecole(dt); imprevus(dt);
  G.ghosts=(G.ghosts||[]).filter(g=>{ g.t+=dt; if(Math.random()<dt*2) G.smokes.push({x:g.x+(Math.random()-.5)*30,y:g.y,t:5+Math.random()*4,drift:(Math.random()-.3)*8,r:18+Math.random()*24}); return g.t<g.T; });
  G.smokes=(G.smokes||[]).filter(p=>{ p.t-=dt; p.y-=6*dt; p.x+=p.drift*dt; return p.t>0; });
  for(const c of G.contacts){ if(c.alive && c.smoke && Math.random()<dt*3)
    G.smokes.push({x:c.x+(Math.random()-.5)*30, y:c.y-10, t:6+Math.random()*4, drift:(Math.random()-.3)*8, r:20+Math.random()*30}); }
  G.decoys=(G.decoys||[]).filter(d=>{ d.t-=dt; return d.t>0; });
  G.rafts=(G.rafts||[]).filter(r=>{ r.t-=dt; return r.t>0; });
  for(const r of (G.rafts||[])){
    if(!r.seen && s.depth<6 && dist(s.x,s.y,r.x,r.y)<260){
      r.seen=true; G.morale=clamp((G.morale==null?100:G.morale)-2,0,100);
      repete("naufrages",[anneeJeu()>=1943||(anneeJeu()===1942&&G.jour&&G.jour[1]>9)?"Des naufragés s'accrochent aux débris. Le B.d.U. interdit de s'arrêter. Personne ne parle.":"Des naufragés sur un radeau. On leur crie le cap de la terre la plus proche, puis on s'éloigne.","Encore des hommes à l'eau. Quelqu'un, en bas, demande ce qui se passe. Lange ne répond pas."],"cmd","wache");
    }
  }
  for(const c of G.contacts){
    if(!c.alive||!c.sinking) continue;
    c.sinkT-=dt;
    if(c.sinking){
    if(c.sosT!=null){ c.sosT-=dt;
      if(c.sosT<=0){ c.sosT=8+Math.random()*6; if(enOndes()){ play("morse",.35,false);
        sayOnce("sos"+(c.id||(c.id=Math.random())),"Radio : SOS capté — « "+shipName(c)+", torpillé, nous coulons… »","cmd"); } } }
    if(c.ammo && Math.random()<dt*0.12){ surfBoom(); coupAuBut(c,null,true); G.explosions.push({x:c.x,y:c.y,life:1.6,max:1.6,coup:true});
      if(dist(s.x,s.y,c.x,c.y)<2600) vibrate(30); }        // munitions cooking off
    if(c.breakT>0){ c.breakT-=dt;
      if(c.breakT<=0){ c.broken=true; c.sinkT=Math.min(c.sinkT,10); surfBoom(); flashScreen();
        G.explosions.push({x:c.x,y:c.y,life:2.4,max:2.4,coup:true}); coupAuBut(c,0.02,true);
        say("Le "+shipName(c)+" se BRISE EN DEUX — la poupe se dresse et sombre !","alarm"); } }
  }
  if(c.burning && Math.random()<dt*0.5)
      G.explosions.push({x:c.x,y:c.y,life:0.9,max:0.9,coup:true});
    if(c.sinkT<=0) sinkShip(c,true);
  }

  // hull / lose
  s.hull=clamp(s.hull,0,100);
  if(s.hull<=0 && !G.over) lose("La coque cède. Le U-Boot sombre corps et biens.");
}

let detLockSaid=false;
function escortAI(c,dt){
  const s=G.sub;
  if(G.det>=70){ if(c.state!=="hunt"){ c.state="hunt"; } c.searchT=0; }
  else if(G.det<25 && c.state==="hunt"){ c.state="search"; c.searchT=(G.era?G.era.search:80)*dif().tenace; c.sq=0; G.semees=(G.semees||0)+1;
    if(s.depth>(G.layer||130)) achieve("couche");
    repete("quadrille",["Elle a perdu le contact. Elle quadrille le secteur.","Elle nous cherche ailleurs. Restons muets.","Plus d'écho sur nous. Elle recommence ses ronds."],"cmd","horcher"); }
  else if(c.state==="search"){ c.searchT-=dt; if(c.searchT<=0) c.state="patrol";
    if(G.det>=45) { c.state="hunt"; } }

  c.fixT=(c.fixT||0)-dt;                 // periodic fix, no continuous jitter
  let tx,ty,spd,turn;
  if(c.state==="hunt"){
    if(!detLockSaid){ detLockSaid=true; sayOnce("lock","Ils nous ont repérés ! L'escorte fait route sur nous !","alarm"); }
    const dec=activeDecoy();
    if(c.fixT<=0){
      if(dec){ c.lkx=dec.x+(Math.random()-.5)*90; c.lky=dec.y+(Math.random()-.5)*90; c.fixT=3.5; }  // fooled by the bubbles
      else if((G.whales||[]).some(wl=>dist(wl.x,wl.y,s.x,s.y)<420) && Math.random()<0.3){
        const wl=G.whales.find(w2=>dist(w2.x,w2.y,s.x,s.y)<420);
        c.lkx=wl.x; c.lky=wl.y; c.fixT=3.5;                     // the echo was a whale
      }
      else { const fuzz=(1-G.det/100)*700+120;
        c.lkx=clamp(s.x+(Math.random()-.5)*fuzz,40,WORLD-40);
        c.lky=clamp(s.y+(Math.random()-.5)*fuzz,40,WORLD-40); c.fixT=3.5; }
    }
    // team tactics: nearest hunter is the KILLER (runs in silent), others are POINTERS (hold off, keep pinging)
    const hunters=G.contacts.filter(k=>k.alive&&k.type==="escort"&&k.state==="hunt");
    let killer=c;
    for(const k of hunters){ if(dist(k.x,k.y,s.x,s.y)<dist(killer.x,killer.y,s.x,s.y)) killer=k; }
    const isKiller = (killer===c) || hunters.length<2;
    // lead pursuit: aim ahead of the boat's estimated track (better fix = better lead)
    const q=clamp(G.det/100,0,1);
    const tLead=dist(c.x,c.y,c.lkx,c.lky)/(12*KN);
    let ax=c.lkx + Math.cos(s.hdg)*s.vel*KN*tLead*q*0.8;
    let ay=c.lky + Math.sin(s.hdg)*s.vel*KN*tLead*q*0.8;
    if(!isKiller){                                    // pointer: stand off ~850 m on the beam, hold contact
      const away=angTo(s.x,s.y,c.x,c.y);
      ax=s.x+Math.cos(away)*850; ay=s.y+Math.sin(away)*850;
    }
    tx=clamp(ax,40,WORLD-40); ty=clamp(ay,40,WORLD-40);
    const dM=dist(c.x,c.y,s.x,s.y);
    const eb=(G.era?G.era.esc:0)+dif().esc;
    spd = (isKiller ? (dM>1600?18:15) : 10)+eb; turn=0.075*Math.max(dif().turn,0.6);      // destroyers sprint, slow for the Asdic run
    if(!isKiller && c.asdicT>1.8) c.asdicT=1.8;       // pointers ping twice as often
    // active Asdic: periodic ping; refines fix & spikes detection when in range & above the layer
    c.asdicT=(c.asdicT||0)-dt;
    if(dM<eraAsdic() && c.asdicT<=0){
      c.asdicT=4.0; if(dM>1500) play("sonar_lointain",.8,false,0,c); else ping(900,.10,c);
      if(dM<2000) vibrate(dM<900?[0,30,20,30]:22);                       // you FEEL the Asdic hit the hull
      G.pings.push({x:c.x,y:c.y,life:1.1,max:1.1});
      if(dec && dist(c.x,c.y,dec.x,dec.y)<eraAsdic()){
        c.lkx=dec.x; c.lky=dec.y; c.fixT=4;                     // the echo returns the decoy, not us
        G.det=clamp(G.det-2.5,0,100);
      } else {
        let layer = s.depth>(G.layer||130) ? 0.32 : (s.depth<14?0.6:1);   // deep dive (below layer) or surface duct defeats it
      if(G.nearIce) layer*=0.4;                                        // ice clutter masks the echo
        const stillness = 0.45+0.55*clamp(s.vel/3,0,1);          // a stopped boat is harder to pick out from the seabed
        const ret = clamp(1-dM/eraAsdic(),0,1)*layer*stillness*(1-G.env.weather.sea*0.6)*dif().echo*(hasUpg('alberich')?0.62:1)*(G.t<(G.remous||0)?0.35:1)*(s.silent?0.8:1);
        if(ret>0.25 && dM>280){ c.lkx=s.x+(Math.random()-.5)*120; c.lky=s.y+(Math.random()-.5)*120; c.fixT=4;
          G.det=clamp(G.det+ret*22,0,100); }
        else if(dM<=280) sayOnce("blind","Il passe à l'attaque. Sous lui, son Asdic est aveugle : barre toute, maintenant !","cmd","horcher");
      }
    }
    c.dcT-=dt;
    // she drops on her ESTIMATE (last Asdic fix) — if you moved in her blind spot, the pattern lands behind you
    // éperonnage : un bateau à fleur d'eau sous l'étrave d'une escorte lancée
    if(dM<34 && s.depth<13.5 && !(c.epT>G.t) && !c.sinking){ c.epT=G.t+90; const dg=(s.depth<5?46:26)*dif().dmg*(0.8+Math.random()*0.4); s.hull-=dg; secousse(1.6); boom(); creak(); vibrate([0,120,60,200]);
      if(s.periUp){ s.periUp=false; s.periAuto=false; G.dmgScope=Math.max(G.dmgScope||0,200); }
      say("ÉPERONNÉS ! Il nous est passé dessus. À cette immersion, l'étrave nous atteint.","alarm"); }
    if(dM<130 && c.passe==null){ c.passe=c.hdg; }                     // la passe finie, il file droit et reprend du champ avant de revenir
    if(c.passe!=null){ if(dM>(G.scenario.duel?1150:750)){ c.passe=null; if(G.scenario.duel){ c.ecT=120/dif().det*(0.45+Math.random()*0.3); c.ecH=norm(angTo(c.x,c.y,s.x,s.y)+(Math.random()<.5?1:-1)*(1.0+Math.random()*0.5)); say("Hydrophone : ses hélices ralentissent. Il nous écoute… il va montrer le flanc.","cmd"); } } else { tx=c.x+Math.cos(c.passe)*900; ty=c.y+Math.sin(c.passe)*900; spd=17+eb; } }
    if(c.ecT>0){ c.ecT-=dt; tx=c.x+Math.cos(c.ecH)*900; ty=c.y+Math.sin(c.ecH)*900; spd=7; }          // duel : il lève le pied pour écouter, cap constant
    if((dist(c.x,c.y,c.lkx,c.lky)<230 && dM<520 || dM<110 && G.det>=50) && c.dcT<=0){
      c.dcT=112*dif().dc;                                         // reload + set up the next attack run
      dropCharges(c);
      c.fixT=0;                                                  // contact lost in her own wake — must regain it
    }
  } else if(c.state==="search"){
    // methodical box search around the last datum
    if(c.fixT<=0){
      c.sq=(c.sq||0)+1;
      const leg=400+c.sq*260, ang=c.sq*Math.PI/2 + (c.sqBase||(c.sqBase=Math.random()*TAU));
      c.px=clamp((c.lkx||s.x)+Math.cos(ang)*leg,40,WORLD-40);
      c.py=clamp((c.lky||s.y)+Math.sin(ang)*leg,40,WORLD-40); c.fixT=G.scenario.duel?60:30;         // de vrais bords de quadrillage, pas des zigzags
    }
    tx=c.px; ty=c.py; spd=G.scenario.duel?8:10; turn=0.06*Math.max(dif().turn,0.6);
    const dM=dist(c.x,c.y,s.x,s.y);
    c.asdicT=(c.asdicT||0)-dt;
    if(dM<eraAsdic() && c.asdicT<=0){ c.asdicT=3.2; if(dM>1500) play("sonar_lointain",.7,false,0,c); else ping(900,.09,c); if(dM<2000) vibrate(22);
      G.pings.push({x:c.x,y:c.y,life:1.1,max:1.1});
      const dec=activeDecoy();
      if(dec && dist(c.x,c.y,dec.x,dec.y)<eraAsdic()){ c.lkx=dec.x; c.lky=dec.y; }
      else { let layer=s.depth>(G.layer||130)?0.32:(s.depth<14?0.6:1); if(G.nearIce) layer*=0.4;
        const still=0.45+0.55*clamp(s.vel/3,0,1);
        const ret=clamp(1-dM/eraAsdic(),0,1)*layer*still*(1-G.env.weather.sea*0.6)*dif().echo*(hasUpg('alberich')?0.62:1)*(G.t<(G.remous||0)?0.35:1)*(s.silent?0.8:1);
        if(ret>0.28){ G.det=clamp(G.det+ret*20,0,100); c.lkx=s.x; c.lky=s.y; c.fixT=0; } else echoDouteux(c,dM); } }
  } else if(c.withdraw){
    const ex=c.x<WORLD/2?-100:WORLD+100, ey=c.y<WORLD/2?-100:WORLD+100;
    const toX=Math.min(c.x,WORLD-c.x)<Math.min(c.y,WORLD-c.y);
    tx=toX?ex:c.x; ty=toX?c.y:ey; spd=12; turn=0.06;
    if((c.x<-500||c.x>WORLD+500||c.y<-500||c.y>WORLD+500) && outOfSight(c)){ c.alive=false; }
  } else {
    detLockSaid=false;
    if(G.scenario.duel||G.scenario.survive){
      // lone hunter: creeping expanding search around the last datum, pinging to re-acquire
      if(c.fixT<=0){ const r=350+Math.random()*1000, a=Math.random()*TAU;
        c.px=clamp((c.lkx||s.x)+Math.cos(a)*r,40,WORLD-40);
        c.py=clamp((c.lky||s.y)+Math.sin(a)*r,40,WORLD-40); c.fixT=G.scenario.duel?70:20; }
      tx=c.px; ty=c.py; spd=G.scenario.duel?8:11; turn=0.05;
      const dM=dist(c.x,c.y,s.x,s.y);
      c.asdicT=(c.asdicT||0)-dt;
      if(dM<eraAsdic() && c.asdicT<=0){ c.asdicT=4.5; if(dM>1500) play("sonar_lointain",.7,false,0,c); else ping(900,.09,c); if(dM<2000) vibrate(22);
        G.pings.push({x:c.x,y:c.y,life:1.1,max:1.1});
        const dec=activeDecoy();
        if(dec && dist(c.x,c.y,dec.x,dec.y)<eraAsdic()){ c.lkx=dec.x; c.lky=dec.y; }
        else { let layer=s.depth>(G.layer||130)?0.32:(s.depth<14?0.6:1); if(G.nearIce) layer*=0.4;
        const still=0.45+0.55*clamp(s.vel/3,0,1);
          const ret=clamp(1-dM/eraAsdic(),0,1)*layer*still*(1-G.env.weather.sea*0.6)*dif().echo*(hasUpg('alberich')?0.62:1)*(G.t<(G.remous||0)?0.35:1);
          if(ret>0.30){ G.det=clamp(G.det+ret*16,0,100); c.lkx=s.x; c.lky=s.y; } else echoDouteux(c,dM); } }
    } else if(c.guard){
      if(c.fixT<=0){ c.fixT=40; c.gs=-(c.gs||1); c.px=c.guard.x+c.gs*c.guard.r; c.py=c.guard.y; }
    } else if(c.fixT<=0){
      const merch=G.contacts.filter(k=>k.type==="cargo"&&k.alive);
      if(merch.length){
        const mx=merch.reduce((a,k)=>a+k.x,0)/merch.length;
        const my=merch.reduce((a,k)=>a+k.y,0)/merch.length;
        c.px=clamp(mx+(Math.random()-.5)*1100,40,WORLD-40);
        c.py=clamp(my+200+Math.random()*400,40,WORLD-40); c.fixT=5; }   // screen ahead of convoy
      else { c.px=clamp(WORLD*0.5+(Math.random()-.5)*WORLD*0.5,40,WORLD-40);
             c.py=clamp(WORLD*0.5+(Math.random()-.5)*WORLD*0.5,40,WORLD-40); c.fixT=7; }
    }
    if(!G.scenario.duel&&!G.scenario.survive){ tx=c.px||WORLD*0.5; ty=c.py||WORLD*0.4; spd=8; turn=0.05; }
  }
  if(c.state==="hunt"){
    const dS=dist(c.x,c.y,s.x,s.y);
    if(c.passe==null && !(c.ecT>0) && dS>520 && dS<3600 && s.depth<20 && !(c.evadeT>0)){          // il sait que vos tubes sont devant : il approche en lacets
      c.wv=(c.wv==null?Math.random()*TAU:c.wv)+dt*(c.wr||0.1); const w=Math.sin(c.wv)>0?1:-1, k=(G.scenario.duel?0.62:0.4)*clamp(dif().det,0.7,1.2);
      if(w!==c.ww){ c.ww=w; c.wr=(G.scenario.duel?0.06:0.08)+Math.random()*0.12; }        // des bords inégaux : impossible de prévoir le prochain
      const a=angTo(c.x,c.y,tx,ty)+w*k; tx=c.x+Math.cos(a)*900; ty=c.y+Math.sin(a)*900; }
  }
  if(c.evadeT>0){ c.evadeT-=dt; tx=c.x+Math.cos(c.evHdg)*900; ty=c.y+Math.sin(c.evHdg)*900; }
  c.vNow=spd;
  // steer with a limited rate of turn and rudder lag — a ship cannot pivot on the spot
  steerTo(c, hazardWant(c,angTo(c.x,c.y,tx,ty)), dt, c.state==="hunt"?1:0.75);
  const enx=clamp(c.x+Math.cos(c.hdg)*spd*KN*dt,20,WORLD-20);
  const eny=clamp(c.y+Math.sin(c.hdg)*spd*KN*dt,20,WORLD-20);
  if(!landAt(enx,eny)){ c.x=enx; c.y=eny; } else { echouage(c); c.rot=turnMax(c); c.fixT=0; }
}
/* ---- ship handling: realistic rates of turn, and a rudder that takes time to bite ---- */
function turnMax(c){                                          // rad per sim-second at full rudder
  let deg;
  if(c.type==="escort") deg=(c.tons||1300)>=1250 ? 3.4 : 3.0;
  else deg=({tanker:0.8, troop:0.9, battleship:0.85, cruiser:1.4, cve:1.1, fisher:2.5})[c.kind]||1.0;
  return deg*D2R*dif().turn;
}
function steerTo(c,want,dt,frac){
  const max=turnMax(c)*(frac||1), err=norm(want-c.hdg);
  const desired=clamp(err*0.25,-max,max);                     // ease off the rudder as she comes onto the new course
  const tau=c.type==="escort"?6:14;                           // seconds for the rudder & hull to answer
  c.rot=(c.rot||0)+(desired-(c.rot||0))*Math.min(1,dt/tau);
  c.hdg=norm(c.hdg+c.rot*dt);
}
function echoDouteux(c,dM){                                  // pendant un quadrillage serré, l'opérateur finit par douter
  if(dM<750 && G.det<30 && Math.random()<0.05*dif().det){
    G.det=Math.max(G.det,48); c.lkx=G.sub.x+(Math.random()-.5)*300; c.lky=G.sub.y+(Math.random()-.5)*300; c.state="hunt"; c.searchT=0;
    say("L'Asdic s'attarde sur nous… il a un doute.","alarm"); }
}
function outOfSight(c){
  const s=G.sub; return dist(s.x,s.y,c.x,c.y) > Math.max(currentVisRange()*1.25, 3000);
}
// au ras de la côte : barre vers l'eau profonde pendant deux minutes, sans rester planté
function echouage(c){
  let best=0,bd=-1; for(let k=0;k<16;k++){ const a=k/16*TAU, d=seabedAt(c.x+Math.cos(a)*600,c.y+Math.sin(a)*600)+seabedAt(c.x+Math.cos(a)*1500,c.y+Math.sin(a)*1500); if(d>bd){ bd=d; best=a; } }
  c.degH=best; c.degT=G.t+150; c.x+=Math.cos(best)*3; c.y+=Math.sin(best)*3;
}
function hazardWant(c,want){
  if(G.t<(c.degT||0)) return c.degH;
  if(G.terrain.blobs.some(b=>!b.reef)){                         // côte ou île : regarder devant, une fois par seconde
    if(!(G.t-(c.navT||-9)<1)){ c.navT=G.t; c.navOff=norm(routeLibre(c,want)-want); }
    want=norm(want+(c.navOff||0)); }
  const z=G.mineZone; if(!z) return want;
  const d=dist(c.x,c.y,z.x,z.y);
  return d<z.r+400 ? angTo(z.x,z.y,c.x,c.y) : want;
}
/* ---- ce que l'équipage sent venir : aucun appareil ne mesure notre discrétion, mais chacun connaît son métier ---- */
const RISQUES={
  vite:{b:"Trop de bruit à cette allure",qui:"li",m:["Une escorte n'est pas loin. À cette allure, elle va nous entendre : passons à Lente.","Nos hélices s'entendent de loin. Moins vite, Herr Kaleun."]},
  lent:{b:"Elle peut nous entendre",qui:"horcher",m:["Elle approche. Même à Lente, on finira par nous entendre : Silence.","Escorte à portée d'oreille. Il faudrait le Silence."]},
  tube:{b:"Périscope sorti, on peut le voir",qui:"iwo",m:["Le tube est sorti depuis longtemps, une escorte est proche. Baissons-le.","Un coup d'œil, puis on baisse : elle peut voir le sillage du tube."]},
  surface:{b:"En surface, on peut nous voir",qui:"wache",m:["Une escorte à portée de vue. En surface, elle finira par nous voir.","On se découpe sur l'horizon. Il faudrait plonger."]} };
function repete(cle,L,cls,qui){ G.dits=G.dits||{}; const n=G.dits[cle]=(G.dits[cle]||0)+1; if(n<=L.length||n%3===0) say(L[(n-1)%L.length],cls,qui); }      // on varie, puis on se tait deux fois sur trois
function discretion(dt){
  const s=G.sub, E=G.contacts.filter(c=>c.alive&&c.type==="escort"); let d=1e9, chassent=false; for(const c of E){ d=Math.min(d,dist(c.x,c.y,s.x,s.y)); if(c.state==="hunt"||c.state==="search") chassent=true; }
  let k=null; if(!chassent&&d<3500){
    const jour=todInfo(G.env.clock).light, surf=s.depth<4?2.6*(0.3+0.7*jour):0, vit=s.vel*(s.silent?0.45:0.8), tube=s.depth>=4?s.peri*(s.scopeType==="obs"?1.5:0.7)*(s.silent?0.8:1):0, tot=surf+vit+tube+(s.silent?0.1:0.3)-clamp(s.depth/60,0,1)*0.6, portee=tot>0.34?2600*(1-0.333/tot):0;
    if(portee>300&&d<portee+850) k=surf>1.2&&surf>=vit?"surface":s.vel>3.2?"vite":tube>0.35&&(s.silent||tube>vit)?"tube":!s.silent?"lent":null; }
  if(k) G.risque={k,t:G.t}; else if(G.risque&&(chassent||G.t-G.risque.t>10)) G.risque=null;
  if(k){ G.risqueT=G.risqueT||{}; if(!(G.risqueT[k]>G.t)){ G.risqueT[k]=G.t+170; const m=seul()?[RISQUES[k].b+"."]:RISQUES[k].m; say(m[Math.floor(Math.random()*m.length)],"cmd",RISQUES[k].qui); } }
  if(!chassent&&G.det>=38&&!(G.douteT>G.t)&&d<3500){ G.douteT=G.t+120; say("Ses hélices changent de rythme. Elle a remarqué quelque chose.","alarm","horcher"); }
}
// le bon réflexe du moment, celui que l'on n'a pas encore eu
function conseilTraque(){
  const s=G.sub, L=G.layer||130, fond=seabedAt(s.x,s.y);
  if(s.depth<L&&s.tDepth<L&&fond>L+12) return "Descendons sous la couche : Profond."; if(!s.silent) return "Silence à bord, vite.";
  if(!G.decoys.length&&G.bolds>0&&s.depth>=8&&!(G.leurreT>G.t)){ G.leurreT=G.t+240; return "Un leurre l'occuperait."; }
  if(s.spd>0&&Math.abs(norm(s.hdg-(G.capT==null?s.hdg+9:G.capT)))<0.35) return "Changeons de route."; G.capT=s.hdg;
  return s.spd>0?"Arrêtons les machines : Silence encore une fois.":"Ne bougeons plus.";
}
function dropCharges(c){
  voix("wabos");
  // depth-charge FUSES: the escort sets them to its ESTIMATE of your depth at drop time.
  // a fresh Asdic fix = tight estimate; then changing depth before they sink & burst saves you.
  const s=G.sub;
  const fixAge=clamp(4-(c.fixT||0),0,4);                       // how stale the fix is
  const err=(30+fixAge*18)*dif().err*(Math.random()<.5?-1:1)*Math.random();
  const STOPS=[15,30,50,70,90,120,150,180,210];                // historical fuse settings
  const want=clamp(s.depth+err,10,220);
  const fuse=STOPS.reduce((a,b)=>Math.abs(b-want)<Math.abs(a-want)?b:a);
  // a PATTERN of three charges laid along the escort's run — moving targets get bracketed
  const drops=[0,1,2].map(i=>({
    x:c.x+Math.cos(c.hdg)*i*95, y:c.y+Math.sin(c.hdg)*i*95,
    roll:i*800, sink:fuse*60+450 }));                           // rolled off the stern, then ~3.7 m/s sink: time to react
  G.dcs=G.dcs||[];                                            // tout est daté en temps de jeu : pause et sauvegarde sûres
  for(const d of drops) G.dcs.push({x:d.x,y:d.y,fuse,t0:G.t+d.roll/250,tb:G.t+(d.roll+d.sink)/250,st:0});
}
function updateCharges(){
  const s=G.sub;
  for(const d of (G.dcs||[])){
    if(d.st===0 && G.t>=d.t0){ d.st=1; splashSfx(d); G.booms.push({x:d.x,y:d.y,life:.5,r:1}); }
    if(d.st===1 && G.t>=d.tb-1.6){ d.st=2; if(dist(d.x,d.y,s.x,s.y)<450) play("grenade_clic",.8,false); }
    if(d.st===2 && G.t>=d.tb){ d.st=3; chargeBoom(d); chargeHit(d.x,d.y,d.fuse);
      if(d.fuse<=70) G.explosions.push({x:d.x,y:d.y,life:1.8,max:1.8,geyser:true,small:true}); }
  }
  G.dcs=(G.dcs||[]).filter(d=>G.t<d.tb+3.6);
  if((G.dcs||[]).some(d=>d.st===3)){ if(!(G.remous>G.t)) { const cs=conseilTraque(); repete("remous "+cs,["L'eau bouillonne, leur Asdic est sourd.","Il n'entend plus rien pendant un moment.","Ses grenades brouillent tout."].map(q=>q+" "+cs),"cmd","horcher"); } G.remous=G.t+30; }
}
function chargeHit(cxp,cyp,fuse){
  const s=G.sub;
  const dM=dist(cxp,cyp,s.x,s.y);
  const dD=Math.abs(s.depth-fuse);                              // vertical miss distance
  const prox=clamp(1-dM/180,0,1);
  let depthFactor=clamp(1-dD/34,0,1);                           // burst depth is everything…
  if(dD<32) depthFactor=Math.max(depthFactor,0.08);             // …but a near-depth burst still shakes the boat
  if(prox>0.15 && depthFactor<=0 && !(G._fuseMsgT>G.t)){
    say(s.depth>fuse?"Les grenades explosent AU-DESSUS de nous !":"Les grenades explosent SOUS nous !","cmd");
    G._fuseMsgT=G.t+16;
  }
  const dmg=Math.pow(prox*depthFactor,1.8)*46*dif().dmg*(G.scenario.duel&&dif().id==="as"?0.62:1)*(hasUpg('hull2')?0.85:1);
  if(dmg>2){
    s.hull-=dmg; G.chargesTaken=(G.chargesTaken||0)+1; chocMachines(dmg);
    secousse(clamp(0.5+dmg/18,0.6,1.8));
    if(dmg>12) G.flickT=1.3;
    // localized damage: ONE at a time, close bursts only, the repair gang clears it in time
    if(dmg>14 && !G.dmgScope && G.dmgTube==null && Math.random()<0.25){
      if(Math.random()<0.5){ G.dmgScope=100+Math.random()*60;
        say("Le PÉRISCOPE a pris le choc — l'optique est faussée !"+(seul()?"":" L'équipe s'en occupe."),"alarm"); }
      else { G.dmgTube=Math.floor(Math.random()*s.tubes.length); G.dmgTubeT=120+Math.random()*80;
        say("Tube "+(G.dmgTube+1)+" DÉFORMÉ par l'explosion — hors service le temps de la réparation.","alarm"); }
    }
    G.morale=clamp((G.morale==null?100:G.morale)-4,0,100);
    if(dmg>10 && !seul() && Math.random()<0.3){ G.wounded=(G.wounded||0)+1;
      say("Un homme est blessé ! ("+G.wounded+" blessé"+(G.wounded>1?"s":"")+" à bord)","alarm"); equipage.blesse(); }
    vibrate(clamp(Math.round(dmg*4),40,300)); if(dmg>18) creak();
    repete("secousse",["Grenades sous-marines ! Secousse violente !","Tout près ! Le bateau a sauté sur place.","Encore une ! Accrochez-vous !"],"alarm");
    // chance of incident
    const roll=Math.random();
    if(dmg>22 && roll<0.5){ s.leak=clamp(s.leak+1.2,0,3); say("Voie d'eau ! On embarque de l'eau !","alarm"); }
    else if(dmg>16 && roll<0.75){ s.fire=clamp(s.fire+1,0,2); say("Départ de feu au compartiment moteur !","alarm"); }
  }
}

