"use strict";
/* ---------- carrière : export, import, copie de secours ; bouton Retour ; écran allumé ---------- */
const CLES=["uboot_career","uboot_camp","uboot_upg","uboot_ach","uboot_best","uboot_ktb","uboot_patrol","uboot_opt","uboot_diff","uboot_tuto","uboot_mute"];
const natif=()=>{ try{ return Capacitor.isNativePlatform(); }catch(e){ return false; } };
const greffon=n=>{ try{ return natif()&&Capacitor.isPluginAvailable(n)?(greffon[n]||(greffon[n]=Capacitor.registerPlugin(n))):null; }catch(e){ return null; } };
const sauvegarde={
  faire(){ const d={}; for(const k of CLES){ let v=null; try{ v=localStorage.getItem(k); }catch(e){} if(v!=null) d[k]=v; } return JSON.stringify({jeu:"uboot",version:VERSION,date:new Date().toISOString(),donnees:d}); },
  lire(t){ let o; try{ o=JSON.parse(t); }catch(e){ throw new Error("Ce fichier n'est pas une sauvegarde U-Boot."); }
    if(!o||o.jeu!=="uboot"||!o.donnees||typeof o.donnees!=="object") throw new Error("Ce fichier n'est pas une sauvegarde U-Boot.");
    for(const k of CLES) if(o.donnees[k]!=null){ if(typeof o.donnees[k]!=="string") throw new Error("Sauvegarde abîmée."); if(!["uboot_diff","uboot_tuto","uboot_mute"].includes(k)) try{ JSON.parse(o.donnees[k]); }catch(e){ throw new Error("Sauvegarde abîmée."); } }
    return o; },
  poser(o){ ecrire("uboot_secours",this.faire()); for(const k of CLES){ if(o.donnees[k]!=null) ecrire(k,o.donnees[k]); else try{ localStorage.removeItem(k); }catch(e){} } },
  resume(o){ let c={}; try{ c=JSON.parse(o.donnees.uboot_career)||{}; }catch(e){} return (c.tonnage||0).toLocaleString("fr")+" t, "+(c.patrols||0)+" patrouille(s), du "+new Date(o.date).toLocaleDateString("fr"); }
};
async function exporterCarriere(){
  const t=sauvegarde.faire(), nom="uboot-carriere-"+dayKey()+".json", F=greffon("Filesystem"), S=greffon("Share");
  try{
    if(F&&S){ await F.writeFile({path:nom,data:t,directory:"CACHE",encoding:"utf8"}); const u=await F.getUri({path:nom,directory:"CACHE"}); await S.share({title:nom,files:[u.uri]}); return; }
    if(!natif()){ const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([t],{type:"application/json"})); a.download=nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); avis("Carrière exportée","Le fichier "+nom+" est dans tes téléchargements."); return; }
  }catch(e){ if(/cancel/i.test(String(e&&e.message))) return; }
  try{ await navigator.clipboard.writeText(t); avis("Carrière copiée","Colle-la dans une note pour la garder."); }catch(e){ avis("Export impossible","Réessaie plus tard."); }
}
function importerCarriere(){
  const i=document.createElement("input"); i.type="file"; i.accept=".json,application/json,text/plain"; i.id="fichierImport"; i.style.display="none"; document.body.appendChild(i);
  i.onchange=async()=>{ const f=i.files[0]; i.remove(); if(!f) return;
    try{ const o=sauvegarde.lire(await f.text());
      askConfirm("Importer cette carrière ?",sauvegarde.resume(o)+". Elle remplace celle de cet appareil. Une copie de secours de l'actuelle est gardée.",()=>{ sauvegarde.poser(o); location.reload(); },{oui:"Importer"});
    }catch(e){ avis("Import impossible",e.message); } };
  i.click();
}
/* ---- bouton Retour : écran précédent, puis demande avant de quitter ---- */
function retour(){
  if(!$("#ask").classList.contains("hide")){ if($("#askNo").style.display==="none") $("#askYes").click(); else $("#askNo").click(); return true; }
  if(!$("#klog").classList.contains("hide")){ $("#klog").classList.add("hide"); return true; }
  if(G&&G.running&&!G.over){ if($(".view.on").dataset.v!=="cockpit") document.querySelector('.tab[data-v="cockpit"]').click(); else quitter(); return true; }
  const b=$("#backBtn")||$("#goBtn"); if(b&&b.offsetParent){ b.click(); return true; }
  return false;
}
if(natif()){ const A=greffon("App"); if(A) A.addListener("backButton",()=>{ if(!retour()) A.exitApp(); }); }
else { try{ history.replaceState({u:0},""); history.pushState({u:1},"");
  addEventListener("popstate",()=>{ if(retour()) history.pushState({u:1},""); else history.back(); }); }catch(e){} }
/* ---- l'écran reste allumé en patrouille ---- */
let veille=null, veilleT=0;
async function garderAllume(oui){
  if(!navigator.wakeLock) return;
  if(oui&&!veille&&!document.hidden&&Date.now()-veilleT>3000){ veilleT=Date.now(); try{ veille=await navigator.wakeLock.request("screen"); veille.addEventListener("release",()=>{ veille=null; }); }catch(e){ veille=null; } }
  else if(!oui&&veille){ try{ veille.release(); }catch(e){} veille=null; }
}
setInterval(()=>garderAllume(!!(G&&G.running&&!G.over)),1500);
