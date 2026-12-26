"use strict";
const VERSION="1.10.0";                                  // à garder identique dans package.json, version.json et sw.js
/* ---------- stockage : toute écriture passe par ecrire(), qui prévient si la mémoire est pleine ---------- */
let stockPlein=false;
function ecrire(k,v){
  try{ localStorage.setItem(k,v); stockPlein=false; return true; }
  catch(e){ if(!stockPlein){ stockPlein=true; setTimeout(()=>{ if(typeof avis==="function") avis("Mémoire du téléphone pleine","La partie n'est plus sauvegardée. Libère de la place, puis exporte ta carrière (Options)."); },0); } return false; }
}
const $=s=>document.querySelector(s);
const TAU=Math.PI*2, R2D=180/Math.PI, D2R=Math.PI/180;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const dist=(ax,ay,bx,by)=>Math.hypot(ax-bx,ay-by);
const angTo=(ax,ay,bx,by)=>Math.atan2(by-ay,bx-ax);
const norm=a=>{while(a<-Math.PI)a+=TAU;while(a>Math.PI)a-=TAU;return a;};

/* ---------- terrain (seabed + landmasses) ---------- */
function genTerrain(coastChance=0.5){
  const deep=250, blobs=[];
  if(Math.random()<coastChance){
    // a coastline hugging the left or right edge (convoy lane stays clear in the centre)
    const right=Math.random()<0.5;
    const ex = right ? WORLD*1.18 : -WORLD*0.18;
    blobs.push({x:ex, y:WORLD*(0.2+Math.random()*0.6),
      rx:WORLD*0.50, ry:WORLD*(0.75+Math.random()*0.4), shoal:1.5});
    if(Math.random()<0.55){                      // sometimes an island off that coast
      const ix = right ? WORLD*(0.72+Math.random()*0.12) : WORLD*(0.16+Math.random()*0.12);
      blobs.push({x:ix, y:WORLD*(0.25+Math.random()*0.5),
        rx:WORLD*(0.07+Math.random()*0.05), ry:WORLD*(0.07+Math.random()*0.06), shoal:1.9});
    }
  }
  // occasional treacherous reefs (shallow patches that don't break the surface)
  const nReef=Math.random()<0.5?(Math.random()<0.4?2:1):0;
  for(let i=0;i<nReef;i++){
    blobs.push({x:WORLD*(0.2+Math.random()*0.6), y:WORLD*(0.2+Math.random()*0.6),
      rx:WORLD*(0.05+Math.random()*0.05), ry:WORLD*(0.05+Math.random()*0.05),
      shoal:2.2, reef:true, minD:14+Math.random()*14});
  }
  return {deep,blobs};
}
function genRiver(){
  // a narrow, shallow estuary channel running north–south (Gulf of St. Lawrence, 1942)
  const deep=60, blobs=[];
  blobs.push({x:-WORLD*0.28, y:WORLD*0.5, rx:WORLD*0.48, ry:WORLD*1.4, shoal:1.15});   // west bank
  blobs.push({x:WORLD*1.28,  y:WORLD*0.5, rx:WORLD*0.48, ry:WORLD*1.4, shoal:1.15});   // east bank
  blobs.push({x:WORLD*0.34, y:WORLD*0.28, rx:WORLD*0.16, ry:WORLD*0.10, shoal:1.7});   // meander spurs
  blobs.push({x:WORLD*0.66, y:WORLD*0.58, rx:WORLD*0.16, ry:WORLD*0.10, shoal:1.7});
  blobs.push({x:WORLD*0.36, y:WORLD*0.84, rx:WORLD*0.14, ry:WORLD*0.09, shoal:1.7});
  return {deep,blobs};
}
function genAnchorage(){
  // an enclosed bay: land on three sides, two headlands leaving a narrow southern pass
  const deep=110, blobs=[];
  blobs.push({x:-WORLD*0.14, y:WORLD*0.5,  rx:WORLD*0.36, ry:WORLD*1.3, shoal:1.35});   // west shore
  blobs.push({x:WORLD*1.14,  y:WORLD*0.5,  rx:WORLD*0.36, ry:WORLD*1.3, shoal:1.35});   // east shore
  blobs.push({x:WORLD*0.5,   y:-WORLD*0.16, rx:WORLD*1.3, ry:WORLD*0.36, shoal:1.35});  // north shore
  blobs.push({x:WORLD*0.16,  y:WORLD*1.02, rx:WORLD*0.30, ry:WORLD*0.16, shoal:1.6});   // SW headland
  blobs.push({x:WORLD*0.84,  y:WORLD*1.02, rx:WORLD*0.30, ry:WORLD*0.16, shoal:1.6});   // SE headland
  return {deep,blobs};
}
function seabedAt(x,y){
  const T=G.terrain; let dep=T.deep;
  for(const b of T.blobs){
    const dx=(x-b.x)/b.rx, dy=(y-b.y)/b.ry, d=Math.sqrt(dx*dx+dy*dy);
    if(b.reef){                                   // shallow patch, never breaks the surface
      if(d<b.shoal){ const t=clamp(d/b.shoal,0,1); dep=Math.min(dep, b.minD+(T.deep-b.minD)*t); }
    } else {
      if(d<1) return 0;                           // land
      const t=clamp((d-1)/(b.shoal-1),0,1);
      dep=Math.min(dep, 10*(1-t)+T.deep*t);
    }
  }
  return dep;
}
function landAt(x,y){ return seabedAt(x,y)<=0.5; }
// déplace un objet vers le point d'eau libre le plus proche (rien ne naît à terre)
function auLarge(o,prof){
  if(seabedAt(o.x,o.y)>=prof) return o;
  for(let r=150;r<WORLD;r+=150) for(let k=0;k<24;k++){
    const a=k/24*TAU, x=o.x+Math.cos(a)*r, y=o.y+Math.sin(a)*r;
    if(x>120&&x<WORLD-120&&y>120&&y<WORLD-120&&seabedAt(x,y)>=prof){ o.x=x; o.y=y; return o; } }
  return o;
}
// route la plus proche de « want » qui ne mène pas à la côte
function routeLibre(c,want){
  const libre=a=>{ for(const d of [250,550,950]){ const x=c.x+Math.cos(a)*d, y=c.y+Math.sin(a)*d; if(x>0&&y>0&&x<WORLD&&y<WORLD&&seabedAt(x,y)<13) return false; } return true; };
  if(libre(want)) return want;
  for(let k=1;k<=9;k++) for(const sg of (c.cote>0?[1,-1]:[-1,1])){ const a=want+sg*k*0.35; if(libre(a)){ c.cote=sg; return norm(a); } }
  let best=want,bd=-1; for(let k=0;k<16;k++){ const a=k/16*TAU, d=seabedAt(c.x+Math.cos(a)*500,c.y+Math.sin(a)*500); if(d>bd){ bd=d; best=a; } } return norm(best);
}

