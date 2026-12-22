"use strict";
function drawMap(){
  const w=cvM.width,h=cvM.height,cx=cxM,s=G.sub;
  cx.clearRect(0,0,w,h);
  cx.fillStyle="#0d2a30"; cx.fillRect(0,0,w,h);
  const m=Math.min(w,h)*0.99, ox=(w-m)/2, oy=(h-m)/2, sc=m/WORLD*MAPV.z;
  // keep the view centre inside the world so you can't pan into the void
  const span=WORLD/MAPV.z;
  MAPV.cx=clamp(MAPV.cx,span/2,WORLD-span/2); MAPV.cy=clamp(MAPV.cy,span/2,WORLD-span/2);
  const X=v=>ox+m/2+(v-MAPV.cx)*sc, Y=v=>oy+m/2+(v-MAPV.cy)*sc;
  MAPV.toWorld=(px,py)=>({x:(px-ox-m/2)/sc+MAPV.cx, y:(py-oy-m/2)/sc+MAPV.cy});
  cx.save(); cx.beginPath(); cx.rect(ox,oy,m,m); cx.clip();

  // grid (world-anchored so it zooms/pans with the chart)
  { const fd=cx.createRadialGradient(w/2,h/2,0,w/2,h/2,m*0.75); fd.addColorStop(0,"#12363d"); fd.addColorStop(1,"#0b2329"); cx.fillStyle=fd; cx.fillRect(ox,oy,m,m); }
  cx.strokeStyle="rgba(159,192,184,.20)"; cx.lineWidth=1; cx.fillStyle="rgba(180,208,200,.45)"; cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="left";   // quadrats de la Kriegsmarine
  for(let i=0;i<=8;i++){ const gw=WORLD*i/8; cx.beginPath(); cx.moveTo(X(gw),Y(0)); cx.lineTo(X(gw),Y(WORLD)); cx.moveTo(X(0),Y(gw)); cx.lineTo(X(WORLD),Y(gw)); cx.stroke(); }
  for(let j=0;j<8;j++) for(let i=0;i<8;i++) if(MAPV.z>1.6||(i+j)%2===0) cx.fillText("B"+"ABCDEFGH"[i]+" "+(j+1),X(WORLD*i/8)+4*DPR,Y(WORLD*j/8)+13*DPR);
  cx.strokeStyle="#a77c2f"; cx.strokeRect(X(0),Y(0),WORLD*sc,WORLD*sc);

  // terrain: shoals + landmasses + reefs (labelled like the minefield)
  const zlabel=(txt,bx,by,col)=>{
    const lx=clamp(X(bx),ox+22*DPR,ox+m-22*DPR), ly=clamp(Y(by),oy+14*DPR,oy+m-8*DPR);
    cx.font=`600 ${13*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillStyle="rgba(4,10,7,.6)"; const tw=cx.measureText(txt).width;
    cx.fillRect(lx-tw/2-4*DPR,ly-9*DPR,tw+8*DPR,13*DPR);
    cx.fillStyle=col; cx.fillText(txt,lx,ly+1*DPR);
  };
  function blobPath(b,mult){
    const seed=(b.x*7.3+b.y*3.1)%TAU, N=b.rx>WORLD*0.2?140:36;
    cx.beginPath();
    for(let k=0;k<=N;k++){
      const a=k/N*TAU;
      const n=1+Math.sin(a*3+seed)*0.10+Math.sin(a*7+seed*2.2)*0.06+Math.sin(a*11+seed*3.7)*0.035;
      const vx=X(b.x)+Math.cos(a)*b.rx*mult*n*sc, vy=Y(b.y)+Math.sin(a)*b.ry*mult*n*sc;
      k?cx.lineTo(vx,vy):cx.moveTo(vx,vy);
    }
    cx.closePath();
  }
  for(const b of G.terrain.blobs){
    if(b.reef){
      cx.fillStyle="rgba(120,150,90,.14)";
      cx.beginPath(); cx.ellipse(X(b.x),Y(b.y),b.rx*b.shoal*sc,b.ry*b.shoal*sc,0,0,TAU); cx.fill();
      cx.strokeStyle="rgba(150,180,110,.5)"; cx.lineWidth=1*DPR; cx.setLineDash([3*DPR,3*DPR]);
      cx.beginPath(); cx.ellipse(X(b.x),Y(b.y),b.rx*sc,b.ry*sc,0,0,TAU); cx.stroke(); cx.setLineDash([]);
      zlabel("Haut-fond", b.x, b.y, "rgba(180,205,120,.85)");
      continue;
    }
    cx.fillStyle="rgba(40,95,80,.20)";                       // shoal water
    blobPath(b,b.shoal); cx.fill();
    cx.strokeStyle="rgba(210,225,235,.35)"; cx.lineWidth=2.2*DPR;   // surf line breaking on the shore
    blobPath(b,1.035); cx.stroke();
    cx.fillStyle="#4a4c30"; cx.strokeStyle="#a9a878"; cx.lineWidth=1.5*DPR;
    blobPath(b,1); cx.fill(); cx.stroke();
    cx.fillStyle="rgba(92,88,54,.55)";                        // inland relief
    blobPath(b,0.62); cx.fill();
    zlabel(b.rx>=WORLD*0.4?"Côte":"Île", b.x, b.y, "rgba(150,200,140,.9)");
  }
  // minefield danger zone
  if(G.mineZone){
    const z=G.mineZone;
    cx.fillStyle="rgba(224,83,58,.10)";
    cx.beginPath(); cx.arc(X(z.x),Y(z.y),z.r*sc,0,TAU); cx.fill();
    cx.strokeStyle="rgba(224,83,58,.45)"; cx.lineWidth=1.2*DPR; cx.setLineDash([6*DPR,5*DPR]);
    cx.beginPath(); cx.arc(X(z.x),Y(z.y),z.r*sc,0,TAU); cx.stroke(); cx.setLineDash([]);
    zlabel("Mines", z.x, z.y, "rgba(255,120,95,.9)");
  }

  // visual range (what the periscope/lookout can see) + hydrophone reach
  const visR=currentVisRange();
  cx.strokeStyle="rgba(95,240,138,.16)"; cx.lineWidth=1;
  cx.beginPath(); cx.arc(X(s.x),Y(s.y),visR*sc,0,TAU); cx.stroke();
  cx.setLineDash([3*DPR,5*DPR]); cx.strokeStyle="rgba(95,180,240,.14)";
  cx.beginPath(); cx.arc(X(s.x),Y(s.y),HYDRO_BASE*sc,0,TAU); cx.stroke(); cx.setLineDash([]);
  // periscope view cone (when raised)
  if(s.peri>0.6 && s.depth<=PERISCOPE_DEPTH){
    cx.fillStyle="rgba(232,200,120,.06)";
    cx.beginPath(); cx.moveTo(X(s.x),Y(s.y));
    cx.arc(X(s.x),Y(s.y),visR*sc,s.scope-0.62,s.scope+0.62); cx.closePath(); cx.fill();
  }

  // depth-charge booms
  for(const b of G.booms){
    cx.strokeStyle=`rgba(224,83,58,${b.life})`; cx.lineWidth=2*DPR;
    cx.beginPath(); cx.arc(X(b.x),Y(b.y),(1-b.life)*40*DPR+6*DPR,0,TAU); cx.stroke();
  }
  // wrecks (fading markers where ships went down)
  for(const wk of G.wrecks){
    const a=clamp(wk.life/7,0,1), X1=X(wk.x),Y1=Y(wk.y),r=4*DPR;
    cx.strokeStyle=`rgba(150,160,150,${a*0.7})`; cx.lineWidth=1.5*DPR;
    cx.beginPath(); cx.moveTo(X1-r,Y1-r);cx.lineTo(X1+r,Y1+r);
    cx.moveTo(X1+r,Y1-r);cx.lineTo(X1-r,Y1+r); cx.stroke();
  }
  // ship explosions — filled fireball
  for(const e of G.explosions){
    const p=1-e.life/e.max, r=(8+p*40)*DPR, a=e.life/e.max;
    if(e.geyser){ cx.strokeStyle=`rgba(220,235,240,${a*0.8})`; cx.lineWidth=1.5*DPR; cx.beginPath(); cx.arc(X(e.x),Y(e.y),(4+p*16)*DPR,0,TAU); cx.stroke(); continue; }
    const g=cx.createRadialGradient(X(e.x),Y(e.y),0,X(e.x),Y(e.y),r);
    g.addColorStop(0,`rgba(255,235,160,${a})`);
    g.addColorStop(.5,`rgba(240,140,40,${a*0.85})`);
    g.addColorStop(1,"rgba(120,40,20,0)");
    cx.fillStyle=g; cx.beginPath(); cx.arc(X(e.x),Y(e.y),r,0,TAU); cx.fill();
  }

  // torpedoes + wakes
  for(const t of G.torps){
    cx.strokeStyle="rgba(232,185,74,.5)"; cx.lineWidth=1.5*DPR;
    cx.beginPath(); cx.moveTo(X(t.x),Y(t.y));
    cx.lineTo(X(t.x-Math.cos(t.hdg)*120),Y(t.y-Math.sin(t.hdg)*120)); cx.stroke();
    cx.fillStyle="#e8b94a"; cx.beginPath(); cx.arc(X(t.x),Y(t.y),2.5*DPR,0,TAU); cx.fill();
  }

  // --- radio intelligence datums (uncertain, may be stale or false) ---
let intelIdx=0;
  for(const it of G.intel){
    const age=G.t-it.time, a=clamp(1-age/240,0.12,1);
    cx.strokeStyle=`rgba(232,185,74,${a*0.6})`; cx.lineWidth=1.2*DPR; cx.setLineDash([5*DPR,4*DPR]);
    cx.beginPath(); cx.arc(X(it.x),Y(it.y),it.r*sc,0,TAU); cx.stroke(); cx.setLineDash([]);
    // reported course arrow
    cx.strokeStyle=`rgba(232,185,74,${a*0.7})`;
    cx.beginPath(); cx.moveTo(X(it.x),Y(it.y));
    cx.lineTo(X(it.x)+Math.cos(it.course)*22*DPR, Y(it.y)+Math.sin(it.course)*22*DPR); cx.stroke();
    cx.fillStyle=`rgba(232,185,74,${a*0.8})`; cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText("convoi ? "+Math.max(1,Math.round(age/60*6))+" min", X(it.x), Y(it.y)-it.r*sc-4*DPR-(intelIdx++%3)*11*DPR);
  }

  // --- hydrophone listening needle (rotatable, cyan) ---
  if(s.depth>=4){
    const L=Math.min(w,h)*0.42;
    cx.strokeStyle="rgba(120,235,200,.85)"; cx.lineWidth=2*DPR;
    cx.beginPath(); cx.moveTo(X(s.x),Y(s.y));
    cx.lineTo(X(s.x)+Math.cos(s.hydro)*L, Y(s.y)+Math.sin(s.hydro)*L); cx.stroke();
    cx.fillStyle="rgba(120,235,200,.9)"; cx.font=`600 ${13*DPR}px ${POL}`; cx.textAlign="left";
    const brg=Math.round((s.hydro*R2D+90+360)%360);
    cx.fillText("écoute "+String(brg).padStart(3,"0")+"°", X(s.x)+Math.cos(s.hydro)*L+6*DPR, Y(s.y)+Math.sin(s.hydro)*L);
  }

  // --- hydrophone bearings: operator reports are COARSE; listening on the needle REFINES one ---
  let tunedLabeled=false;
  for(const snd of G.sound){
    const tuned = Math.abs(norm(snd.b - s.hydro))<0.28;      // needle on the bearing
    const b = tuned ? snd.tb : snd.b;                        // tuned = true bearing, else drifted report
    const len=(snd.strong?visR*1.4:visR*1.0)*sc;
    cx.strokeStyle = tuned ? "rgba(140,255,190,.9)" : snd.strong ? "rgba(95,240,138,.4)" : "rgba(95,240,138,.18)";
    cx.lineWidth=(tuned?2.6:snd.strong?2:1)*DPR; if(!snd.strong&&!tuned) cx.setLineDash([4*DPR,5*DPR]);
    cx.beginPath(); cx.moveTo(X(s.x),Y(s.y));
    cx.lineTo(X(s.x)+Math.cos(b)*len, Y(s.y)+Math.sin(b)*len); cx.stroke(); cx.setLineDash([]);
    if(tuned && !tunedLabeled){ tunedLabeled=true;
      cx.fillStyle="rgba(140,255,190,.9)"; cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="left";
      cx.fillText(snd.strong?"contact FORT":"contact faible", X(s.x)+Math.cos(b)*len*0.6+5*DPR, Y(s.y)+Math.sin(b)*len*0.6); }
  }
  if(G.sound.length){ cx.fillStyle="rgba(95,240,138,.7)"; cx.font=`600 ${13*DPR}px ${POL}`;
    cx.textAlign="left"; cx.fillText("bruits d'hélices", X(s.x)+10*DPR, Y(s.y)-10*DPR); }


  // active Asdic pings (expanding cyan rings)
  for(const p of G.pings){
    const a=p.life/p.max;
    cx.strokeStyle=`rgba(120,210,255,${a*0.7})`; cx.lineWidth=2*DPR;
    cx.beginPath(); cx.arc(X(p.x),Y(p.y),(1-a)*2400*sc+6*DPR,0,TAU); cx.stroke();
  }
  // --- hydrophone bearing history: ghost lines showing how contacts drift (their course) ---
  for(const tr of (G.trails||[])){
    const age=G.t-tr.t, a=clamp(1-age/22,0,1)*0.16;
    if(a<=0.015) continue;
    cx.strokeStyle=`rgba(120,220,160,${a.toFixed(3)})`; cx.lineWidth=1*DPR;
    for(const b of tr.bs){
      cx.beginPath(); cx.moveTo(X(s.x),Y(s.y));
      cx.lineTo(X(s.x+Math.cos(b)*4200),Y(s.y+Math.sin(b)*4200)); cx.stroke();
    }
  }
  // --- contacts actually SEEN (visual), fading from memory ---
  for(const c of G.contacts){
    if(!c.alive || c.seen===undefined) continue;
    const age=G.t-c.seen; if(age>30) continue;
    const a=clamp(1-age/25,0,1), fade=clamp((30-age)/7,0,1), px=X(c.x),py=Y(c.y), esc=c.type==="escort";
    cx.fillStyle= esc?`rgba(224,83,58,${(0.4+0.6*a)*fade})`:`rgba(232,185,74,${(0.4+0.6*a)*fade})`;
    cx.strokeStyle=cx.fillStyle; cx.lineWidth=1.5*DPR;
    cx.beginPath(); cx.arc(px,py,4*DPR,0,TAU); cx.fill();
    cx.beginPath(); cx.moveTo(px,py);
    cx.lineTo(px+Math.cos(c.hdg)*11*DPR,py+Math.sin(c.hdg)*11*DPR); cx.stroke();
    cx.fillStyle= esc?`rgba(224,83,58,${a*fade})`:`rgba(232,185,74,${a*fade})`;
    cx.font=`600 ${13*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText(c.sinking?"en perdition":esc?"Escorte":!c.ident?"Navire ?":shipLabel(c), px, py-9*DPR);
  }

  // TDC locked target bracket
  if(s.tdc.on && s.tdc.tgt && s.tdc.tgt.alive){
    const c=s.tdc.tgt, px=X(c.x),py=Y(c.y), r=9*DPR;
    cx.strokeStyle="rgba(95,240,138,.9)"; cx.lineWidth=1.6*DPR;
    cx.beginPath();
    cx.moveTo(px-r,py-r+3*DPR);cx.lineTo(px-r,py-r);cx.lineTo(px-r+3*DPR,py-r);
    cx.moveTo(px+r,py-r+3*DPR);cx.lineTo(px+r,py-r);cx.lineTo(px+r-3*DPR,py-r);
    cx.moveTo(px-r,py+r-3*DPR);cx.lineTo(px-r,py+r);cx.lineTo(px-r+3*DPR,py+r);
    cx.moveTo(px+r,py+r-3*DPR);cx.lineTo(px+r,py+r);cx.lineTo(px+r-3*DPR,py+r);
    cx.stroke();
  }

  // Bold decoys — expanding bubble rings
  for(const d of (G.decoys||[])){
    const a=clamp(d.t/40,0,1), px=X(d.x),py=Y(d.y);
    cx.strokeStyle=`rgba(120,235,170,${0.25+0.45*a})`; cx.lineWidth=1.2*DPR;
    for(let r=4;r<=10;r+=3){ cx.beginPath(); cx.arc(px,py,r*DPR,0,TAU); cx.stroke(); }
    cx.fillStyle=`rgba(120,235,170,${0.6*a})`; cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText("LEURRE",px,py-13*DPR);
  }

  // aircraft — only known when surfaced (visual lookout); no air-search radar aboard, none tracked submerged
  if(s.depth<6) for(const p of G.planes){
    const px=X(p.x),py=Y(p.y), atk=p.state==="attack";
    cx.save(); cx.translate(px,py); cx.rotate(p.hdg);
    cx.fillStyle= atk?"#ff7a4a":"#cfe0d2";
    cx.beginPath(); cx.moveTo(10*DPR,0); cx.lineTo(-5*DPR,-5*DPR); cx.lineTo(-2*DPR,0); cx.lineTo(-5*DPR,5*DPR); cx.closePath(); cx.fill();
    cx.fillRect(-1*DPR,-9*DPR,2*DPR,18*DPR);   // wings
    cx.restore();
    if(atk){ cx.strokeStyle="rgba(255,122,74,.5)"; cx.lineWidth=1*DPR;
      cx.beginPath(); cx.arc(px,py,12*DPR,0,TAU); cx.stroke(); }
  }

  // allied wolfpack boats
  for(const a of (G.allies||[])){
    const px=X(a.x),py=Y(a.y);
    cx.save(); cx.translate(px,py); cx.rotate(a.hdg);
    cx.fillStyle="rgba(150,180,190,.85)";
    cx.beginPath(); cx.moveTo(9*DPR,0); cx.lineTo(-6*DPR,-4*DPR); cx.lineTo(-6*DPR,4*DPR); cx.closePath(); cx.fill();
    cx.restore();
    cx.fillStyle="rgba(150,180,190,.75)"; cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText("U-"+a.num,px,py-8*DPR);
  }

  // own sub
  const sx=X(s.x),sy=Y(s.y);
  cx.save(); cx.translate(sx,sy); cx.rotate(s.hdg);
  cx.fillStyle="#5ff08a"; cx.strokeStyle="#06140d"; cx.lineWidth=1.5*DPR;
  cx.beginPath();
  cx.moveTo(11*DPR,0); cx.lineTo(-7*DPR,-5*DPR); cx.lineTo(-4*DPR,0); cx.lineTo(-7*DPR,5*DPR);
  cx.closePath(); cx.fill(); cx.stroke();
  cx.restore();
  // sub heading line + periscope bearing
  cx.strokeStyle="rgba(95,240,138,.3)"; cx.setLineDash([4*DPR,4*DPR]);
  cx.beginPath(); cx.moveTo(sx,sy);
  cx.lineTo(sx+Math.cos(s.hdg)*60*DPR,sy+Math.sin(s.hdg)*60*DPR); cx.stroke();
  cx.setLineDash([]);

  // compass mark
  cx.fillStyle="rgba(95,240,138,.5)"; cx.font=`600 ${13*DPR}px ${POL}`;
  cx.textAlign="center"; cx.fillText("N",ox+m/2,oy+12*DPR);
  // shore cities (Drumbeat)
  for(const ci of (G.cities||[])){
    const px=X(ci.x),py=Y(ci.y);
    cx.fillStyle="rgba(255,205,120,.85)";
    cx.beginPath(); cx.arc(px,py,2.4*DPR,0,TAU); cx.fill();
    cx.beginPath(); cx.arc(px+5*DPR,py+4*DPR,1.6*DPR,0,TAU); cx.fill();
    cx.beginPath(); cx.arc(px-4*DPR,py+6*DPR,1.4*DPR,0,TAU); cx.fill();
  }
  if((G.cities||[]).length){ cx.fillStyle="rgba(255,205,120,.8)"; cx.font=`600 ${12*DPR}px ${POL}`;
    cx.textAlign="center"; cx.fillText("CÔTE ÉCLAIRÉE", X(G.cities[0].x), Y(G.cities[0].y)-8*DPR); }
  // harbour structures (port raid)
  for(const z of (G.structs||[])){
    if(!z.alive) continue;
    const px=X(z.x),py=Y(z.y);
    cx.fillStyle = z.kind==="battery" ? "rgba(224,83,58,.85)" : "rgba(232,185,74,.85)";
    cx.fillRect(px-4*DPR,py-4*DPR,8*DPR,8*DPR);
    cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText(z.kind==="fuel"?"Dépôt":z.kind==="crane"?"Grues":"Batterie",px,py-8*DPR);
  }
  // minelaying channel
  if(G.mission && G.mission.type==="minelay" && G.mission.state==="active"){
    const M2=G.mission, px=X(M2.x),py=Y(M2.y);
    cx.strokeStyle="rgba(232,185,74,.8)"; cx.lineWidth=1.4*DPR; cx.setLineDash([5*DPR,4*DPR]);
    cx.beginPath(); cx.arc(px,py,520*sc,0,TAU); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle="rgba(232,185,74,.9)"; cx.font=`600 ${13*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText("CHENAL — mines "+M2.laid+"/"+M2.needM,px,py-524*sc-5*DPR);
  }
  // drift ice
  for(const b of (G.bergs||[])){
    const px=X(b.x),py=Y(b.y),r=b.r*sc;
    cx.fillStyle="rgba(225,240,248,.35)"; cx.strokeStyle="rgba(225,240,248,.6)"; cx.lineWidth=1*DPR;
    cx.beginPath();
    for(let k=0;k<6;k++){ const a=k/6*TAU, rr=r*(0.7+((k*37+((b.x|0)%7))%10)/22);
      const vx=px+Math.cos(a)*rr, vy=py+Math.sin(a)*rr; k?cx.lineTo(vx,vy):cx.moveTo(vx,vy); }
    cx.closePath(); cx.fill(); cx.stroke();
  }
  if((G.bergs||[]).length){ zlabel("GLACES DÉRIVANTES", G.bergs[0].x, G.bergs[0].y-200, "rgba(225,240,248,.8)"); }
  // current arrow (passes & estuaries: it sets you off course)
  if(G.current){
    const px=ox+m-36*DPR, py=oy+34*DPR;
    cx.save(); cx.translate(px,py); cx.rotate(G.current.a);
    cx.strokeStyle="rgba(120,200,255,.8)"; cx.lineWidth=2*DPR;
    cx.beginPath(); cx.moveTo(-10*DPR,0); cx.lineTo(8*DPR,0); cx.stroke();
    cx.beginPath(); cx.moveTo(8*DPR,0); cx.lineTo(3*DPR,-4*DPR); cx.moveTo(8*DPR,0); cx.lineTo(3*DPR,4*DPR); cx.stroke();
    cx.restore();
    cx.fillStyle="rgba(120,200,255,.8)"; cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="right";
    cx.fillText("COURANT "+G.current.v.toFixed(1)+" m/s", ox+m-8*DPR, py+16*DPR);
  }
  // weather on the chart: whitecaps in heavy seas, haze veil in fog
  {
    const sea=G.env.weather.sea, fog=G.env.weather.fog;
    if(sea>0.45){
      cx.strokeStyle="rgba(220,235,240,"+(0.10+sea*0.14).toFixed(2)+")"; cx.lineWidth=1*DPR;
      for(let k=0;k<44;k++){
        const wx=((k*397+((G.t*22)|0)*(k%3+1))% (m|0)), wy=((k*263+((G.t*13)|0))% (m|0));
        const px=ox+wx, py=oy+wy;
        cx.beginPath(); cx.moveTo(px,py); cx.quadraticCurveTo(px+4*DPR,py-2*DPR,px+8*DPR,py); cx.stroke();
      }
    }
    if(fog>0.4){ cx.fillStyle="rgba(150,160,158,"+(fog*0.10).toFixed(2)+")"; cx.fillRect(ox,oy,m,m); }
  }
  // smoke plumes
  for(const p of (G.smokes||[])){
    const px=X(p.x),py=Y(p.y),a=clamp(p.t/8,0,0.5);
    cx.fillStyle="rgba(70,72,70,"+a.toFixed(2)+")";
    cx.beginPath(); cx.arc(px,py,p.r*sc*(1.2-p.t/12),0,TAU); cx.fill();
  }
  // burning ships glow
  for(const c of G.contacts){ if(c.alive&&c.burning){ const px=X(c.x),py=Y(c.y);
    cx.fillStyle="rgba(255,140,40,"+(0.4+0.3*Math.sin(G.t*8)).toFixed(2)+")";
    cx.beginPath(); cx.arc(px,py,4*DPR,0,TAU); cx.fill(); } }
  // survivors' rafts
  for(const r of (G.rafts||[])){
    const px=X(r.x),py=Y(r.y);
    cx.fillStyle="rgba(232,185,74,.7)";
    cx.fillRect(px-2*DPR,py-2*DPR,4*DPR,4*DPR);
    if(dist(s.x,s.y,r.x,r.y)<1500){ cx.font=`600 ${12*DPR}px ${POL}`; cx.textAlign="center";
      cx.fillText("naufragés",px,py-6*DPR); }
  }
  // milk-cow rendezvous
  if(G.milk && !G.milk.done){
    const px=X(G.milk.x),py=Y(G.milk.y);
    cx.save(); cx.translate(px,py);
    cx.fillStyle="rgba(150,190,180,.9)";
    cx.beginPath(); cx.moveTo(11*DPR,0); cx.lineTo(-8*DPR,-5*DPR); cx.lineTo(-8*DPR,5*DPR); cx.closePath(); cx.fill();
    cx.restore();
    cx.fillStyle="rgba(150,220,200,.9)"; cx.font=`600 ${13*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText(G.milk.t<60?("U-TANKER "+Math.ceil(G.milk.t)+" s"):"U-TANKER (RDV)",px,py-12*DPR);
  }
  // V2 firing point
  if(G.mission && G.mission.type==="v2" && G.mission.state!=="done"){
    const M2=G.mission, px=X(M2.x),py=Y(M2.y);
    cx.strokeStyle="rgba(255,140,60,.9)"; cx.lineWidth=1.6*DPR;
    cx.beginPath(); cx.moveTo(px,py-10*DPR); cx.lineTo(px,py+10*DPR); cx.moveTo(px-10*DPR,py); cx.lineTo(px+10*DPR,py); cx.stroke();
    cx.fillStyle="rgba(255,140,60,.9)"; cx.font=`600 ${13*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText(M2.t<120?("TIR V2 "+Math.ceil(M2.t)+" s"):"POINT DE TIR V2",px,py-14*DPR);
  }
  // commando landing mark
  if(G.mission && G.mission.type==="commando" && G.mission.state!=="done"){
    const M=G.mission, px=X(M.x),py=Y(M.y);
    cx.strokeStyle="rgba(232,185,74,.9)"; cx.lineWidth=1.5*DPR; cx.setLineDash([4*DPR,4*DPR]);
    cx.beginPath(); cx.arc(px,py,9*DPR,0,TAU); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle="rgba(232,185,74,.9)"; cx.font=`600 ${13*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText(M.t<90?("DÉBARQUEMENT "+Math.ceil(M.t)+" s"):"DÉBARQUEMENT",px,py-13*DPR);
  }
  // weather-report mark
  if(G.mission && G.mission.type==="weather" && G.mission.state!=="done"){
    const M=G.mission, px=X(M.x),py=Y(M.y);
    cx.strokeStyle="rgba(120,200,255,.85)"; cx.lineWidth=1.5*DPR; cx.setLineDash([5*DPR,4*DPR]);
    cx.beginPath(); cx.arc(px,py,10*DPR,0,TAU); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle="rgba(120,200,255,.9)"; cx.font=`600 ${13*DPR}px ${POL}`; cx.textAlign="center";
    cx.fillText(M.state==="active"&&M.t<120?("MÉTÉO "+Math.ceil(M.t)+" s"):"MÉTÉO",px,py-14*DPR);
  }

  // tap-set waypoint marker
  if(G.courseTgt){
    const px=X(G.courseTgt.x),py=Y(G.courseTgt.y);
    cx.strokeStyle="rgba(232,185,74,.85)"; cx.lineWidth=1.4*DPR;
    cx.beginPath(); cx.arc(px,py,7*DPR,0,TAU); cx.stroke();
    cx.beginPath(); cx.moveTo(px-11*DPR,py); cx.lineTo(px+11*DPR,py);
    cx.moveTo(px,py-11*DPR); cx.lineTo(px,py+11*DPR); cx.stroke();
    cx.setLineDash([4*DPR,4*DPR]); cx.strokeStyle="rgba(232,185,74,.4)";
    cx.beginPath(); cx.moveTo(X(s.x),Y(s.y)); cx.lineTo(px,py); cx.stroke(); cx.setLineDash([]);
  }
  // TDC predictive firing line (torpedo track → intercept, target lead → intercept)
  if(s.tdc.on && s.tdc.valid && s.tdc.tgt && s.tdc.tgt.alive){
    const t=s.tdc, aim=s.hdg+t.gyro, tt=t.rng/TORP_SPD;
    const ix=s.x+Math.cos(aim)*Math.min(t.rng*1.05,TORP_RANGE);
    const iy=s.y+Math.sin(aim)*Math.min(t.rng*1.05,TORP_RANGE);
    cx.setLineDash([6*DPR,4*DPR]); cx.lineWidth=1.4*DPR;
    cx.strokeStyle="rgba(95,240,138,.75)";
    cx.beginPath(); cx.moveTo(X(s.x),Y(s.y)); cx.lineTo(X(ix),Y(iy)); cx.stroke();
    const c=t.tgt, fx=c.x+Math.cos(c.hdg)*c.spd*KN*tt, fy=c.y+Math.sin(c.hdg)*c.spd*KN*tt;
    cx.strokeStyle="rgba(232,185,74,.55)";
    cx.beginPath(); cx.moveTo(X(c.x),Y(c.y)); cx.lineTo(X(fx),Y(fy)); cx.stroke();
    cx.setLineDash([]);
    cx.fillStyle="rgba(95,240,138,.9)";
    cx.beginPath(); cx.arc(X(fx),Y(fy),3*DPR,0,TAU); cx.fill();
  }
  cx.restore();   // end world clip
  mapInfoUpdate();
}
let mapInfoPrev="", mapZoomPrev="";
function mapInfoUpdate(){
  const obj = G.scenario.survive ? (G.mission&&G.mission.state==="done" ? "ÉCHAPPÉ — rentrez à la base"
      : "SURVIVRE — encore "+(G.mission?Math.floor(G.mission.t/240)+" min "+String(Math.floor((G.mission.t/4)%60)).padStart(2,"0")+" s":""))
    : G.scenario.drumbeat ? `PAUKENSCHLAG — coulés ${G.merchSunk}/${G.need}`
    : G.scenario.minelay ? "MINAGE — chenal du port"
    : G.scenario.port ? "RAID — port ennemi"
    : G.scenario.river ? `ESTUAIRE — coulés ${G.merchSunk}/${G.need}`
    : G.scenario.anchorage ? (G.phase==="transit"?"OBJECTIF DÉTRUIT — sortir de la baie":"MOUILLAGE — couler le cuirassé")
    : G.scenario.milk ? (G.milk&&G.milk.done?"Ravitaillé — en chasse":"RDV — rallier le U-tanker")
    : G.scenario.commando ? "INFILTRATION — point de débarquement"
    : G.phase==="transit" ? "EN PATROUILLE — recherche d'un convoi"
    : G.scenario.duel ? "DUEL — couler le destroyer"
    : `Convoi #${G.convoyNum||1} — coulés ${G.merchSunk}/${G.need}`;
  const M=G.mission, ord=(M && M.state!=="done" && G.missionAnnT<=0) ? missionOrderText(M) : null;
  const tod=todInfo(G.env.clock), hh=Math.floor(((G.env.clock%24)+24)%24);
  const html=`<div class="o">${obj}</div>`+(ord?`<div class="m">${ord}</div>`:"")+
    `<div class="w">${G.env.weather.name} · ${tod.label} ${String(hh).padStart(2,"0")}h · secteur ${grid(G.sub.x,G.sub.y)}</div>`;
  if(html!==mapInfoPrev){ mapInfoPrev=html; $("#mapInfo").innerHTML=html; }
  const zt = MAPV.z>1.01 ? "zoom ×"+MAPV.z.toFixed(1)+" · double-toucher = recentrer" : "";
  if(zt!==mapZoomPrev){ mapZoomPrev=zt; $("#mapZoom").textContent=zt; }
}

/* ---------- rendering: periscope ---------- */
