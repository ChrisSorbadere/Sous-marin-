"use strict";
/* ---------- jouer sans connexion ----------
   APK : tout est dans l'appli. Navigateur : le jeu, les sons et les vues des navires sont rangés dans le téléphone ;
   le menu dit où on en est, et ce qui manque est repris à chaque lancement, au retour du réseau ou en touchant la ligne. */
const HorsLigne=(()=>{
  const H={etat:"cours",n:0,tot:0}, SW=()=>navigator.serviceWorker; let actif=false, relance=0;
  const TEXTE={ pret:()=>"✓ Prêt à jouer sans connexion", absent:()=>"Ce navigateur ne permet pas de jouer sans connexion",
    cours:()=>"Préparation du jeu sans connexion"+(H.tot?" : "+Math.floor(100*H.n/H.tot)+" %":"")+". Garder le jeu ouvert.",
    panne:()=>"Pas encore jouable sans connexion : toucher pour finir le téléchargement",
    partiel:()=>"Jouable sans connexion, mais il manque des sons ou des images : toucher pour finir" };
  H.texte=()=>TEXTE[H.etat]();
  H.peindre=()=>{ const b=$("#horsLigne"); if(!b) return; const t=H.texte(); if(b.textContent!==t) b.textContent=t; b.dataset.etat=H.etat; b.onclick=()=>H.lancer(); };
  const poser=e=>{ H.etat=e; H.peindre(); };
  // le jeu lui-même : vrai quand un service worker complet est en place et tient cette page
  async function coeur(){
    const r=await SW().register("./sw.js",{updateViaCache:"none"}).catch(()=>SW().getRegistration()); if(!r) return false;
    if(!r.active){ const w=r.installing||r.waiting; if(!w) return false;
      await new Promise(f=>{ const v=()=>{ if(w.state==="activated"||w.state==="redundant") f(); }; w.addEventListener("statechange",v); v(); }); if(!r.active) return false; }
    if(!SW().controller) await new Promise(f=>{ SW().addEventListener("controllerchange",f,{once:true}); setTimeout(f,3000); });
    return !!SW().controller;
  }
  async function manquants(){
    const la=new Set(); for(const k of await caches.keys()) if(k.startsWith("uboot-")) for(const q of await (await caches.open(k)).keys()) la.add(new URL(q.url).pathname);
    const L=Object.keys(SONS).map(k=>"sons/"+k+".mp3"); for(const n in VUES) VUES[n].v.forEach((_,i)=>L.push("img/navires/"+n+"-"+i+".webp"));
    H.tot=L.length; const m=L.filter(u=>!la.has(new URL(u,location.href).pathname)); H.n=H.tot-m.length; return m;
  }
  H.lancer=async()=>{
    if(natif()) return poser("pret"); if(!("serviceWorker" in navigator)||!window.caches) return poser("absent");
    if(actif||H.etat==="pret") return; actif=true; clearTimeout(relance); let ok=false; poser("cours");
    try{ ok=await coeur();
      if(ok){ const m=await manquants(); let i=0, rate=0; H.peindre();
        const un=async()=>{ while(i<m.length){ const u=m[i++]; try{ const r=await fetch(u); if(!r.ok) throw 0; await r.arrayBuffer(); H.n++; H.peindre(); }catch(e){ if(++rate>8) return; } } };
        await Promise.all([un(),un(),un(),un()]); if(m.length) await manquants(); }
    }catch(e){}
    actif=false; poser(!ok?"panne":H.n<H.tot?"partiel":"pret");
    if(H.etat!=="pret"&&navigator.onLine) relance=setTimeout(H.lancer,30000);
  };
  addEventListener("load",()=>H.lancer()); addEventListener("online",()=>H.lancer());
  addEventListener("visibilitychange",()=>{ if(!document.hidden) H.lancer(); });
  return H;
})();
