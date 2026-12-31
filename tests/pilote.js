const Hn=require('./harnais');
// node tests/pilote.js . atlantic officier 24 100 [année]
const [,,file,scId,diff,N,seed0,yearArg]=process.argv;
function rng(a){return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
const DT=.25,MAX=+process.env.MAXS||10800, out=[];
const H=Hn(file),{X}=H,W=X.WORLD,dist=X.dist,ang=X.angTo,norm=X.norm;
function game(seed){
  H.w.Math.random=rng(seed); H.clearTimers(); H.store.uboot_diff=diff; H.store.uboot_tuto='1';
  delete H.store.uboot_upg;
  let sc=X.SCENARIOS.find(s=>s.id===scId); if(yearArg) sc={...sc,camp:true,campYear:+yearArg,escorts:X.escortesAn?X.escortesAn(sc,+yearArg)[1]:sc.escorts};
  X.saidOnceReset(); X.newGame(sc); const G=X.G,s=G.sub; G.running=true;
  const f={maxHunt:0,stuck:0,startLand:X.seabedAt(s.x,s.y)<20?1:0,forced:0,sighted:-1,firstFire:-1};
  const set=(d)=>{s.tDepth=Math.max(0,Math.min(300,d)); if(d>s.depth+15&&near0()<3200&&!s.crashT){s.crashT=400;s.blowT=0} if(d<s.depth-15&&(s.air<25||(G.dcs||[]).some(q=>q.tb>G.t))) {s.blowT=400;s.crashT=0}}, near0=()=>Math.min(1e9,...G.contacts.filter(c=>c.alive&&c.type==='escort').map(c=>dist(c.x,c.y,s.x,s.y))), spd=n=>{s.spd=(s.silent&&n>1)?1:n};
  const peri=u=>{s.periUp=u&&s.depth<=14};
  let path=null,pathT=-99,evade=0,jink=0,lastShot={},track=new Map(),noTarget=0;
  const cell=200,NC=W/cell;
  const okc=(i,j)=>{const x=(i+.5)*cell,y=(j+.5)*cell; if(X.seabedAt(x,y)<16)return false; for(const m of G.mines) if(!m.friendly&&m.live&&dist(m.x,m.y,x,y)<260)return false; return true};
  let grid=null;
  const buildGrid=()=>{grid=[];for(let i=0;i<NC;i++)for(let j=0;j<NC;j++)grid[i*NC+j]=okc(i,j)};
  function clear(ax,ay,bx,by){const d=dist(ax,ay,bx,by),n=Math.ceil(d/150);for(let k=1;k<n;k++){const x=ax+(bx-ax)*k/n,y=ay+(by-ay)*k/n;if(!grid[Math.min(NC-1,Math.max(0,x/cell|0))*NC+Math.min(NC-1,Math.max(0,y/cell|0))])return false}return true}
  function go(tx,ty){ tx=Math.max(80,Math.min(W-80,tx));ty=Math.max(80,Math.min(W-80,ty));
    if(clear(s.x,s.y,tx,ty)){G.courseTgt={x:tx,y:ty};path=null;return}
    if(!path||G.t-pathT>40){pathT=G.t;const st=(tx/cell|0)*NC+(ty/cell|0),D=new Int32Array(NC*NC).fill(-1);D[st]=0;let q=[st];
      for(let h=0;h<q.length;h++){const c=q[h],i=c/NC|0,j=c%NC;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b;if(u<0||v<0||u>=NC||v>=NC)continue;const k=u*NC+v;if(D[k]<0&&(grid[k])){D[k]=D[c]+1;q.push(k)}}}
      path=D}
    let i=s.x/cell|0,j=s.y/cell|0,best=null;for(let k=0;k<4;k++){let b=null,bv=1e9;for(const[a,c]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const u=i+a,v=j+c;if(u<0||v<0||u>=NC||v>=NC)continue;const d=path[u*NC+v];if(d>=0&&d<bv){bv=d;b=[u,v]}}if(!b)break;[i,j]=b;best=b}
    if(best)G.courseTgt={x:(best[0]+.5)*cell,y:(best[1]+.5)*cell}; else G.courseTgt={x:tx,y:ty}; }
  buildGrid();
  const pointMission=()=>['commando','v2','minelay','milk'].includes((G.mission||{}).type);
  let next=0;
  while(!G.over&&G.t<MAX){
    X.step(DT); H.advance(DT/4*1000);
    if(G.t<next) continue; next=G.t+1;
    const esc=G.contacts.filter(c=>c.alive&&c.type==='escort'&&!c.withdraw);
    if(process.env.TR&&(G.t|0)%6===0){const e=esc[0]||{};console.log((G.t|0),'dep',s.depth.toFixed(0),'>',s.tDepth.toFixed(0),'v',s.vel.toFixed(1),'hull',s.hull.toFixed(0),'det',G.det.toFixed(0),'leak',s.leak.toFixed(1),e.state,'d',e.x?dist(e.x,e.y,s.x,s.y).toFixed(0):'-','dcs',(G.dcs||[]).filter(d=>d.tb>G.t).map(d=>d.fuse+'@'+dist(d.x,d.y,s.x,s.y).toFixed(0)+'/'+(d.tb-G.t|0)).join(' '))}
    const near=esc.reduce((m,c)=>Math.min(m,dist(c.x,c.y,s.x,s.y)),1e9);
    const hunt=esc.some(c=>c.state==='hunt'||c.state==='search')&&near<4500;
    // navires immobiles anormalement
    if((G.t|0)%300===0){for(const c of G.contacts){if(!c.alive||c.moored||c.sinking)continue;const p=track.get(c);if(p&&dist(p[0],p[1],c.x,c.y)<60&&c.kind!=='fisher'){f.stuck++;f.stuckKind=c.kind||c.type}track.set(c,[c.x,c.y])}}
    if(G._objDone) break;
    const sb=X.seabedAt(s.x,s.y);
    const plane=G.planes.find(p=>dist(p.x,p.y,s.x,s.y)<2600&&p.state!=='leave');
    // --- cibles
    const M=G.mission;
    let tg=G.contacts.filter(c=>c.alive&&c.type==='cargo'&&!['neutral','fisher'].includes(c.kind)&&!c.sinking&&!c.withdraw&&!c.straggler);
    if(G.scenario.duel) tg=esc; 
    tg.sort((a,b)=>dist(a.x,a.y,s.x,s.y)-dist(b.x,b.y,s.x,s.y));
    if(scId==='scapa'){tg.sort((a,b)=>dist(a.x,a.y,s.x,s.y)-dist(b.x,b.y,s.x,s.y))}
    const t=tg[0], dT=t?dist(t.x,t.y,s.x,s.y):1e9;
    if(f.sighted<0&&t&&dT<X.currentVisRange()&&(s.depth<4||s.peri>.8)) f.sighted=G.t;
    const maxD=Math.min(sb-6,(G.layer||130)+25,205);
    const deepNeed=hunt&&!G.scenario.duel&&!(scId==='port'&&near>1800)&&!(scId==='river');
    // urgence air
    const besoin=6+s.depth*0.2; if(s.air<besoin||(s.air<besoin+6&&!hunt)) f._vent=1; if(s.air>45) f._vent=0; if(f._vent){ f.forced++; s.silent=false; set(0); spd(3); peri(false); if(near<1e8){const e=esc.find(c=>dist(c.x,c.y,s.x,s.y)===near);const a=ang(e.x,e.y,s.x,s.y);go(s.x+Math.cos(a)*2500,s.y+Math.sin(a)*2500)} f.air=1; f._sur=1; continue }
    if(f._sur){ if(s.air<95&&s.depth<8&&near>900){set(0);spd(3);continue} f._sur=0 }
    if(plane&&s.depth<16){ s.crashT=400; set(Math.max(s.depth,Math.min(45,maxD))); peri(false); evade=G.t+60; continue }
    if(G.t<evade&&!hunt) { continue }
    const inc=(G.dcs||[]).filter(d=>d.tb>G.t&&dist(d.x,d.y,s.x,s.y)<400);
    const fire=()=>{ const vis=X.currentVisRange(); const can=(s.depth<4||(s.peri>.7&&s.depth<=14)); if(!t||!can||dT>vis) return;
      s.tdc.on=true;s.tdc.tgt=t; X.updateTDC(0); const k=t.nm||t.x; const ls=lastShot[G.contacts.indexOf(t)]||-99;
      if(s.tdc.valid&&dT<(G.scenario.duel?1500:2200)&&dT>250&&Math.abs(s.tdc.gyro)<1.2&&G.t-ls>s.tdc.tau+12&&s.tubes.some(z=>z.loaded)){ if(G.t<8) return; lastShot[G.contacts.indexOf(t)]=G.t; if(f.firstFire<0)f.firstFire=G.t; X.fireOne(); if(t.kind==='battleship'||t.kind==='cruiser') X.fireOne(); } };
    if(G.scenario.duel&&t){                                       // duel : plonger quand il arrive sur nous, remonter quand il s'éloigne, tirer s'il montre le flanc
      const asp=Math.abs(Math.sin(t.hdg-ang(t.x,t.y,s.x,s.y)));
      const flanc=asp>0.5&&(t.vNow||9)<9;
      if((dT<600&&!flanc)||inc.length){ f._dv=1; peri(false); s.silent=false; s.crashT=s.depth<30?400:0; set(Math.min(maxD,inc.length?maxD:45)); spd(2); if(G.t>jink){ jink=G.t+30; const a=s.hdg+(Math.random()<.5?1.3:-1.3); go(s.x+Math.cos(a)*900,s.y+Math.sin(a)*900); } continue; }
      if(t.state==='hunt'&&!flanc&&dT<900&&s.depth>20){ s.silent=true; spd(1); continue; }
      f._dv=0; s.silent=true; set(12); peri(s.depth<14); spd(1); go(t.x,t.y); if(flanc||(asp<0.3&&dT<620&&t.state==='hunt')) fire(); continue; }
    if(deepNeed||(G.scenario.survive)){
      f.maxHunt+=1; f._hid=G.t; peri(false); s.silent=true; spd(inc.length?1:(near<900?1:near>2500?1:0));
      if(s.depth>(G.layer||130)+4&&s.air>30){ set(maxD); s.silent=true; spd(inc.length?1:0); continue; }     // sous la couche : on se tait, on ne bouge presque plus
      if(inc.length){ const fu=inc[0].fuse; if(!jink||G.t>jink){ jink=G.t+25; s.silent=false; const up=s.depth-75, dn=Math.min(sb-4,s.depth+50,208); set(process.env.EV==='naif'?s.depth:process.env.EV==='haut'?up:dn>s.depth+12?dn:s.depth-25)   /* plongée lente : on continue vers le fond, sous la couche */; G.courseTgt=null; const a=s.hdg+(Math.random()<.5?1.4:-1.4); go(s.x+Math.cos(a)*700,s.y+Math.sin(a)*700)} spd(2) }
      else { if(process.env.EV!=='naif'||1) set(maxD); if(near<1000&&G.bolds>0&&!G.decoys.length&&s.depth>8){G.bolds--;G.decoys.push({x:s.x,y:s.y,t:40})} const e=esc.find(c=>dist(c.x,c.y,s.x,s.y)===near); if(e&&!G.courseTgt){const a=ang(e.x,e.y,s.x,s.y)+.6;go(s.x+Math.cos(a)*1500,s.y+Math.sin(a)*1500)} }
      continue; }
    s.silent=near<2900&&s.depth>=4;
    const quiet=near<2900;
    // reste tapi apres une chasse tant que l'escorte est proche
    if(f._hid&&near<2500&&G.t-f._hid<500&&!pointMission()&&s.air>25&&s.batt>10){ s.silent=true; spd(near<1600?0:1); set(maxD); if(!G.courseTgt&&near<2500){const e=esc.find(c=>dist(c.x,c.y,s.x,s.y)===near);const a=ang(e.x,e.y,s.x,s.y);go(s.x+Math.cos(a)*1500,s.y+Math.sin(a)*1500)} continue }
    f._hid=0;
    // recharge
    if((s.batt<22||s.air<30)&&near>2600){ f._ch=1 } if(f._ch){ if(s.batt>85&&s.air>95) f._ch=0; else if(near>1500){ set(0); spd(1); peri(false); if(s.depth<4&&t) fire(); continue } }
    // --- missions a point
    let pt=null; if(M&&M.state==='active'&&['commando','v2','minelay'].includes(M.type)) pt=M; if(G.milk&&!G.milk.done) pt=G.milk;
    if(pt){ const d=dist(s.x,s.y,pt.x,pt.y);
      if(M.type==='minelay'){ const tight=d<480; spd(d<900?1:2); if(near<2900){spd(G.det>40?0:1)}; if(d>2500&&near>3000&&G.t>1){set(0);spd(3)} else set(Math.min(16,Math.max(9,sb-4))); if(d>200) go(pt.x,pt.y); else G.courseTgt=null; continue }
      const inR=d<(M.type==='commando'?330:M.type==='v2'?260:190);
      if(inR){ G.courseTgt=null; s.rudder=0; spd(0); set(0) } else { go(pt.x,pt.y); if(near<2600){ set(Math.min(45,maxD)); spd(G.det>40?0:1)} else {set(0); spd(d<600?1:3)} }
      continue }
    if(scId==='port'){ const z=G.structs.filter(z=>z.alive&&z.kind!=='battery').sort((a,b)=>dist(a.x,a.y,s.x,s.y)-dist(b.x,b.y,s.x,s.y))[0]; if(z){const d=dist(z.x,z.y,s.x,s.y); if(d>1350){go(z.x,z.y);spd(3);set(d>3500?0:0)} else {G.courseTgt=null;spd(0);set(0);
        X.fireGun()} } if(s.hull<30){set(20)} continue }
    if(!t){ peri(false); set(s.batt<80||s.air<80?0:12); spd(1); if((G.t|0)%120===0) go(W*(.3+Math.random()*.4),W*(.3+Math.random()*.4)); noTarget++; continue }
    // --- approche d'attaque
    const lead=Math.min(400,dT/(s.vel*.514+3)); let ax=t.x+Math.cos(t.hdg)*t.spd*.514*lead*(t.moored?0:1), ay=t.y+Math.sin(t.hdg)*t.spd*.514*lead*(t.moored?0:1);
    const night=X.todInfo(G.env.clock).light<.35;
    if(near>(night?2600:4200)&&dT>(night?1500:4500)){ set(0); spd(3); peri(false); go(ax,ay) }
    else { set(12); peri(dT<3500&&s.depth<=13.5); const a=ang(s.x,s.y,t.x,t.y); if(dT<1300){ spd(1); go(t.x,t.y) } else { spd(dT>1800?2:1); go(ax,ay) } }
    if(quiet&&s.depth>=4){ spd(G.det>40?0:1); }
    fire();
  }
  const ok=!!G._objDone&&!G.over; const alive=G.contacts.filter(c=>c.alive&&c.type==='cargo'&&!c.loner).length;
  let why=ok?'':G.over?(/Implosion/.test(G.loseReason)?'implosion':s.air<=0?'asphyxie':(G.log||'coque')):'temps';
  if(!ok&&G.over&&why==='coque'){const L=G.eventLog.slice(-14).map(e=>e.txt).join(' '); why=/MINE !/.test(L)?'mine':/avion|LEIGH|Bombes/.test(L)?'avion':/batterie côtière|Coup au but ennemi/.test(L)?'canon':/Grenades|Tout près !|Encore une !|WASSER/.test(L)?'grenades':/glace/.test(L)?'glace':'autre'}
  return {ok,t:G.t,why,fired:G.fired,hits:G.hits,dc:G.chargesTaken||0,hull:s.hull|0,tons:G.patrolTons,esc:G.escaped,conv:G.convoyNum,sunk:G.merchSunk,rem:X.torpRemaining(),...f,left:alive};
}
for(let i=0;i<+N;i++) out.push(game(+seed0+i*7919));
const w=out.filter(o=>o.ok),avg=(a,k)=>a.length?a.reduce((s,o)=>s+o[k],0)/a.length:0;
const med=a=>a.length?a.sort((x,y)=>x-y)[a.length>>1]:0;
const why={};out.filter(o=>!o.ok).forEach(o=>why[o.why]=(why[o.why]||0)+1);
console.log(JSON.stringify({sc:scId,diff,yr:yearArg||0,n:out.length,win:Math.round(100*w.length/out.length),medMin:+(med(w.map(o=>o.t))/240).toFixed(1),why,fire1:+(med(out.filter(o=>o.firstFire>0).map(o=>o.firstFire))/240).toFixed(1),hit:Math.round(100*avg(out,'hits')/Math.max(.01,avg(out,'fired'))),dc:+avg(out,'dc').toFixed(1),stuck:out.filter(o=>o.stuck).length,stuckKind:[...new Set(out.map(o=>o.stuckKind).filter(Boolean))].join(),land:out.filter(o=>o.startLand).length,air:out.filter(o=>o.air).length,tons:Math.round(avg(w,'tons'))}));
if(process.env.V) console.log(out);
