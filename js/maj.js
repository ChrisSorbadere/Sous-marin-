"use strict";
/* ---------- mises à jour : jamais pendant une patrouille ----------
   APK : paquet web téléchargé depuis GitHub (LiveUpdate), sans réinstaller. Web : service worker en attente, activé au menu. */
const Maj=(()=>{
  const DEPOT="ChrisSorbadere/Sous-marin-", ESSAI="uboot_maj_essai", M={touche:false,pret:null};
  const LU=()=>greffon("LiveUpdate"), enJeu=()=>!!(G&&G.running&&!G.over);
  const recente=(a,b)=>{ const x=String(a).split(".").map(Number), y=String(b).split(".").map(Number); for(let i=0;i<3;i++) if((x[i]||0)!==(y[i]||0)) return (x[i]||0)>(y[i]||0); return false; };
  M.recente=recente;
  const lire=k=>{ try{ return localStorage.getItem(k); }catch(e){ return null; } }, poser=v=>{ try{ v?localStorage.setItem(ESSAI,v):localStorage.removeItem(ESSAI); }catch(e){} };
  addEventListener("load",()=>{ if(natif()&&LU()) LU().ready().catch(()=>{}); if(lire(ESSAI)===VERSION) poser(null); });
  function bandeau(){
    let b=$("#bandeauMaj"); if(!M.pret||enJeu()){ if(b) b.remove(); return; }
    if(!b){ b=document.createElement("button"); b.id="bandeauMaj"; document.body.appendChild(b); }
    b.textContent=M.pret.apk?"Nouvelle appli à installer : télécharger":"Version "+(M.pret.version||"nouvelle")+" prête : redémarrer"; b.onclick=appliquer;
  }
  function appliquer(){ const p=M.pret; if(!p||enJeu()) return; const b=$("#bandeauMaj"); if(b) b.textContent="Un instant…";
    if(p.apk) return void(location.href=p.apk);
    if(p.sw){ navigator.serviceWorker.addEventListener("controllerchange",()=>location.reload(),{once:true}); p.sw.postMessage("activer"); return; }
    poser(p.version); LU().reload(); }
  // Service worker : demandée pendant que la page se charge encore, l'activation reste bloquée dans Chrome. On laisse passer 2,5 s de calme.
  function annoncer(p){ if(p.sw&&!p.calme){ p.calme=true; return void setTimeout(annoncer,2500,p); } M.pret=p; if(!enJeu()&&!M.touche&&!p.apk&&document.body.classList.contains("menu")&&lire(ESSAI)!==p.version) appliquer(); else bandeau(); }
  M.auMenu=()=>bandeau();
  async function chercherApk(){
    const v=await (await fetch("https://raw.githubusercontent.com/"+DEPOT+"/main/version.json",{cache:"no-store"})).json();
    const I=greffon("App"), build=I?+(await I.getInfo()).build||0:0;
    if(build<(+v.natif||0)) return {apk:"https://github.com/"+DEPOT+"/releases/latest",version:v.version};
    if(!recente(v.version,VERSION)) return null;
    try{ await LU().downloadBundle({url:"https://github.com/"+DEPOT+"/releases/download/web-v"+v.version+"/uboot-web-"+v.version+".zip",bundleId:v.version}); }catch(e){ if(!/exist/i.test(String(e&&e.message))) throw e; }
    await LU().setNextBundle({bundleId:v.version}); return {version:v.version};
  }
  let reg=null; const guetter=r=>{ const suivre=()=>{ const w=r.installing; if(w) w.addEventListener("statechange",()=>{ if(w.state==="installed"&&navigator.serviceWorker.controller) annoncer({sw:w}); }); };
    if(r.waiting&&navigator.serviceWorker.controller) annoncer({sw:r.waiting}); suivre(); r.addEventListener("updatefound",suivre); };      // l'installation a pu commencer avant qu'on écoute
  let dern=0;
  M.auto=async force=>{ if(!navigator.onLine||(!force&&Date.now()-dern<3600000)) return; dern=Date.now();
    try{ if(natif()){ if(LU()){ const p=await chercherApk(); if(p) annoncer(p); } } else if(reg) await reg.update(); }catch(e){} };
  M.verifier=async()=>{ if(!navigator.onLine) return avis("Pas de connexion","Réessaie quand tu seras en ligne.");
    if(M.pret) return appliquer();
    try{ if(natif()){ const p=LU()?await chercherApk():null; if(p){ M.pret=p; return bandeau(); } }
      else if(reg){ await reg.update(); if(reg.installing||reg.waiting) return avis("Mise à jour trouvée","Elle se télécharge. Un bandeau s'affichera quand elle sera prête."); }
      avis("Tu es à jour","Version "+VERSION+"."); }catch(e){ avis("Recherche impossible","GitHub ne répond pas, réessaie plus tard."); } };
  addEventListener("pointerdown",()=>{ M.touche=true; },{capture:true,passive:true});
  const auRetour=()=>{ M.touche=false; setTimeout(()=>M.auto(false),1500); };
  if(natif()){ const A=greffon("App"); if(A) A.addListener("appStateChange",e=>{ if(e&&e.isActive) auRetour(); else savePatrol(); }); }
  else if("serviceWorker" in navigator) addEventListener("load",()=>navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(r=>{ reg=r; guetter(r); dern=Date.now(); r.update().catch(()=>{}); }).catch(()=>{}));
  addEventListener("visibilitychange",()=>{ if(!document.hidden&&!natif()) auRetour(); });
  setTimeout(()=>M.auto(true),4000);
  return M;
})();
