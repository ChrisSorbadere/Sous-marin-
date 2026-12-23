"use strict";
let commsT=0;
function updateComms(dt){
  commsT-=dt; if(commsT>0) return; commsT=0.25;
  const s=G.sub, el=$("#comms");
  const car=G.contacts.filter(c=>c.type==="cargo"&&c.alive).length;
  const esc=G.contacts.filter(c=>c.type==="escort"&&c.alive).length;
  let near=1e9; for(const c of G.contacts){ if(c.alive) near=Math.min(near,dist(s.x,s.y,c.x,c.y)); }
  const submerged=s.depth>4;
  const rud=s.rudder<-0.12?"Bâbord":s.rudder>0.12?"Tribord":"Zéro";
  const hd=String(Math.round((s.hdg*R2D+90+360)%360)).padStart(3,"0");
  const hullCls=s.hull<30?"bad":s.hull<60?"amb":"ok";
  const detCls=G.det>=70?"bad":G.det>=35?"amb":"ok";
  const stn=(t,L)=>`<div class="stn"><h3>${t}</h3>${L.map(([k,v,c])=>
    `<div class="ln"><b>${k}</b><span class="${c||''}">${v}</span></div>`).join("")}</div>`;
  el.innerHTML=
   stn("Torpilles",[
     ["Tubes parés", loadedTubes()+" / 4", loadedTubes()?"ok":"amb"],
     ["En réserve", String(s.reserve)],
     ["Total restant", String(torpRemaining()), torpRemaining()?"":"bad"],
     ["TDC", s.tdc.on?(s.tdc.valid?"solution prête":"verrouillé"):"désengagé", s.tdc.on?(s.tdc.valid?"ok":"amb"):""],
     ["Tirées / touchées", G.fired+" / "+G.hits],
     ["Obus de 88 mm", String(G.shells), G.shells?"":"bad"],
     ["Leurres Bold", String(G.bolds), G.bolds?"":"bad"],
   ])+
   stn("Propulsion",[
     ["Source", submerged?"Moteurs électriques":"Diesels (recharge)", submerged?"ok":"amb"],
     ["Régime", MACHINE[s.spd]],
     ["Vitesse", s.vel.toFixed(1)+" nd"],
     ["Batterie", Math.round(s.batt)+" %", s.batt<20?"bad":s.batt<50?"amb":"ok"],
   ])+
   stn("Coque",[
     ["Intégrité", Math.round(s.hull)+" %", hullCls],
     ["État", s.hull<30?"CRITIQUE":s.hull<60?"Endommagée":"Intacte", hullCls],
     ["Profondeur", Math.round(s.depth)+" m / cote "+Math.round(s.tDepth)+" m", s.depth>crushDepth()?"bad":""],
   ])+
   stn("Avaries — équipe de réparation",[
     ["Voie d'eau", s.leak>0?"ACTIVE — colmatage":"Néant", s.leak>0?"bad":"ok"],
     ["Périscope", G.dmgScope?"FAUSSÉ — réparation "+Math.ceil(G.dmgScope)+" s":"En état", G.dmgScope?"bad":"ok"],
     ["Tubes avant", G.dmgTube!=null?"Tube "+(G.dmgTube+1)+" HS — "+Math.ceil(G.dmgTubeT)+" s":"Tous en état", G.dmgTube!=null?"amb":"ok"],
     ["Blessés", String(G.wounded||0), (G.wounded||0)>0?"amb":"ok"],
     ["Moral", (G.morale==null?100:Math.round(G.morale))+" %", G.morale<40?"bad":G.morale<70?"amb":"ok"],
     ["Incendie", s.fire>0?"ACTIF":"Néant", s.fire>0?"bad":"ok"],
     ["Machines", G.engineFail>0?"AVARIE — vitesse limitée":"Nominales", G.engineFail>0?"bad":"ok"],
     ["Gazole", Math.round(s.fuel==null?100:s.fuel)+" %", (s.fuel==null?100:s.fuel)<10?"bad":(s.fuel==null?100:s.fuel)<25?"amb":"ok"],
     ["Air (CO₂)", Math.round(s.air==null?100:s.air)+" %", (s.air==null?100:s.air)<30?"bad":(s.air==null?100:s.air)<60?"amb":"ok"],
     ["Ballasts", Math.round(s.ballast)+" %"+(s.ballast>70?" (noyés)":s.ballast<20?" (chassés)":" (neutre)")],
   ]).slice(0,-6)+
     `<div class="ln" style="gap:5px;justify-content:flex-start;padding-top:5px">
       <button class="rep${(G.repairTgt||"auto")==="auto"?" on":""}" data-rep="auto">Auto</button>
       <button class="rep${G.repairTgt==="leak"?" on":""}" data-rep="leak">Voie d'eau</button>
       <button class="rep${G.repairTgt==="fire"?" on":""}" data-rep="fire">Incendie</button>
       <button class="rep${G.repairTgt==="hull"?" on":""}" data-rep="hull">Coque</button>
     </div></div>`+
   stn("Sonar / Veille",[
     ["Hydrophone", s.depth<4?"inutilisable (surface)":(G.sound.length?G.sound.length+" bruit(s) d'hélice":"silence"),
       s.depth<4?"amb":G.sound.length?"ok":""],
     ["Plus proche (relèvement)", G.sound.length?String(Math.round((G.sound[0].b*R2D+90+360)%360)).padStart(3,"0")+"°":"—"],
     ["Couche thermique (bathy.)", Math.round(G.layer||130)+" m — plonger dessous aveugle l'Asdic"],
   ].concat(G.air?[["Veille aérienne (visuelle)",
       G.planes.some(p=>p.state==="attack")?"AVION EN ATTAQUE":(s.depth<6?(G.planes.length?G.planes.length+" en vue":"RAS"):"— (en plongée)"),
       G.planes.some(p=>p.state==="attack")?"bad":(s.depth<6&&G.planes.length?"amb":"")]]:[]))+
   stn("Conditions",[
     ["Météo", G.env.weather.name],
     ["Heure", todInfo(G.env.clock).label+" — "+String(Math.floor(((G.env.clock%24)+24)%24)).padStart(2,"0")+"h"],
     ["Visibilité", (currentVisRange()>=WORLD?"maximale":Math.round(currentVisRange())+" m")],
     ["Lune", G.moon>0.7?"pleine — nuits claires":G.moon<0.25?"nouvelle — nuits noires":"partielle"],
   ])+
   stn("Patrouille",[
     [G.scenario.duel?"Adversaire":"Convoi n°", G.scenario.duel?"Destroyer":String(G.convoyNum||1)],
     [G.scenario.duel?"Objectif":"Objectif convoi",
        G.scenario.duel?"Couler le destroyer":(G.merchSunk+" / "+G.need+" coulé(s)"),
        (!G.scenario.duel&&G.merchSunk>=G.need)?"ok":""],
     ["Discrétion", G.totalSilence?"SILENCE TOTAL":(s.silent?"Silencieux":"Normal"),
        G.totalSilence?"ok":(s.silent?"amb":"")],
     ["Ordre BdU", !G.mission?"—":G.mission.state==="done"?"ACCOMPLI":G.missionAnnT>0?"En attente radio"
        :missionShort(G.mission),
        G.mission&&G.mission.state==="done"?"ok":"amb"],
     ["Phase", G.phase==="transit"?"Patrouille / réparations":"Engagement", G.phase==="transit"?"amb":""],
     ["Tonnage patrouille", (G.patrolTons||0).toLocaleString("fr")+" t"],
   ])+
   stn("Équipage — officiers",[
     [CREW.iwo.tag+" · "+CREW.iwo.name, s.tdc.on?"au TDC":"attaque / torpilles", s.tdc.on?"ok":""],
     [CREW.li.tag+" · "+CREW.li.name, (s.leak>0||s.fire>0)?"lutte contre l'avarie":"machines, assiette", (s.leak>0||s.fire>0)?"bad":""],
     [CREW.horcher.tag+" · "+CREW.horcher.name, s.depth<4?"hydrophone muet (surface)":(G.sound.length?G.sound.length+" contact(s)":"écoute"), G.sound.length?"ok":""],
     [CREW.funker.tag+" · "+CREW.funker.name, "veille radio BdU"],
     [CREW.stm.tag+" · "+CREW.stm.name, G.courseTgt?"route vers le point":"navigation"],
   ])+
   stn("Barre",[
     ["Cap", hd+"°"],
     ["Gouvernail", rud],
     ["Assiette", s.pitch>0.05?"Plongée":s.pitch<-0.05?"Cabré":"Nulle"],
   ]);
}

/* ---------- HUD ---------- */
const poser=(id,t)=>{ const e=$(id); if(e.textContent!==t) e.textContent=t; };
function hud(){
  const s=G.sub, pc=v=>Math.round(v==null?100:v)+" %";
  poser("#sDepth",Math.round(s.depth)+" m"); poser("#sHead",String(Math.round((s.hdg*R2D+90+360)%360)).padStart(3,"0")+"°"); poser("#sSpeed",s.vel.toFixed(1).replace(".",","));
  poser("#sBatt",pc(s.batt)); poser("#sAir",pc(s.air)); poser("#sHull",pc(s.hull)); poser("#sFuel",pc(s.fuel));
  // ce que l'équipage perçoit : pings sur la coque, hélices qui approchent
  const hunted=G.contacts.some(c=>c.alive&&c.type==="escort"&&c.state==="hunt"), searched=G.contacts.some(c=>c.alive&&c.type==="escort"&&c.state==="search");
  if(hunted && !G._wasHunted) play("cloche",.6,false);
  G._wasHunted=hunted;
  const et=$("#etat"), tx=hunted?"Repéré : ils foncent sur nous":searched?"Ils nous cherchent":G.totalSilence?"Silence total":"";
  poser("#etat",tx); et.className=tx?(hunted?"on rouge":searched?"on":"on vert"):"";
  $("#alert").classList.toggle("on", hunted);
  $("#gHull").classList.toggle("cache",s.hull>=70); $("#gFuel").classList.toggle("cache",(s.fuel==null?100:s.fuel)>=30);
  $("#gFuel").classList.toggle("warn",s.fuel<20); $("#gAir").classList.toggle("warn",s.air<30); $("#gBatt").classList.toggle("warn",s.batt<20); $("#gHull").classList.toggle("warn",s.hull<45); $("#gDepth").classList.toggle("warn",s.depth>crushDepth());
  // les boutons montrent l'état réel du bateau
  const surf=s.depth<4;
  document.body.classList.toggle("ensurface",surf);
  $("#bPeri").classList.toggle("on", s.periUp); $("#bPeri").classList.toggle("attend", !!s.periAuto); poser("#bPeri", surf?"Jumelles":s.periUp?"Rentrer":s.periAuto?"Annuler":"Hisser"); $("#bPeri").disabled=surf;
  const obs=s.scopeType==="obs"; poser("#scopeT",obs?"Veille":"Attaque"); poser("#scopeTDC",s.tdc.on?"Libérer":"Viser"); $("#scopeTDC").classList.toggle("on",s.tdc.on);
  $('[data-set="0"]').classList.toggle("on", surf); $('[data-set="12"]').classList.toggle("on", !surf && s.depth<=PERISCOPE_DEPTH); $("#bDeep").classList.toggle("on", s.depth>(G.layer||130));
  $("#bSilent").classList.toggle("on", s.silent);
  $("#mLab").classList.toggle("bride",G.engineFail>0); syncSpeedBtns();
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
