"use strict";
/* ---------- carrière : export, import, copie de secours ; bouton Retour ; écran allumé ---------- */
const CLES=["uboot_career","uboot_camp","uboot_upg","uboot_ach","uboot_best","uboot_ktb","uboot_equipage","uboot_patrol","uboot_opt","uboot_diff","uboot_tuto","uboot_mute","uboot_ouvert"];
const natif=()=>{ try{ return Capacitor.isNativePlatform(); }catch(e){ return false; } };
const greffon=n=>{ try{ return natif()&&Capacitor.isPluginAvailable(n)?(greffon[n]||(greffon[n]=Capacitor.registerPlugin(n))):null; }catch(e){ return null; } };
const sauvegarde={
  faire(){ const d={}; for(const k of CLES){ let v=null; try{ v=localStorage.getItem(k); }catch(e){} if(v!=null) d[k]=v; } return JSON.stringify({jeu:"uboot",version:VERSION,date:new Date().toISOString(),donnees:d}); },
  lire(t){ let o; try{ o=JSON.parse(t); }catch(e){ throw new Error("Ce fichier n'est pas une sauvegarde U-Boot."); }
    if(!o||o.jeu!=="uboot"||!o.donnees||typeof o.donnees!=="object") throw new Error("Ce fichier n'est pas une sauvegarde U-Boot.");
    for(const k of CLES) if(o.donnees[k]!=null){ if(typeof o.donnees[k]!=="string") throw new Error("Sauvegarde abîmée."); if(!["uboot_diff","uboot_tuto","uboot_mute","uboot_ouvert"].includes(k)) try{ JSON.parse(o.donnees[k]); }catch(e){ throw new Error("Sauvegarde abîmée."); } }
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
/* ---- copie automatique (appli Android) : un fichier dans Documents/U-Boot, qui survit à une désinstallation, et un double interne ---- */
const COPIE="U-Boot/uboot-carriere.json";
const autoCopie={
  lue(){ try{ return JSON.parse(localStorage.getItem("uboot_autosauve"))||{}; }catch(e){ return {}; } },
  poids(d){ try{ const c=JSON.parse(d.uboot_career)||{}; return (c.tonnage||0)+(c.patrols||0); }catch(e){ return 0; } },
  empreinte(d,tout){ let h=0; const t=JSON.stringify({...d,uboot_patrol:tout?d.uboot_patrol:0}); for(let i=0;i<t.length;i++) h=h*31+t.charCodeAt(i)|0; return h; },
  enCours:false,
  async faire(tout){
    const F=greffon("Filesystem"); if(!F||this.enCours||!this.prete) return false;
    const t=sauvegarde.faire(), d=JSON.parse(t).donnees, m=this.lue(), e=this.empreinte(d,tout), p=this.poids(d);
    if(!p&&!d.uboot_patrol) return false;                                              // jamais de carrière vide par-dessus une vraie
    if(m[tout?"et":"e"]===e) return false;
    this.enCours=true;
    try{
      const w=(path,directory,data)=>F.writeFile({path,directory,data,encoding:"utf8",recursive:true});
      if(p<(m.p||0)) try{ const v=await F.readFile({path:COPIE,directory:"DATA",encoding:"utf8"}); await w(COPIE.replace(".json","-precedente.json"),"DATA",v.data); }catch(x){}
      await w(COPIE,"DATA",t);
      let doc=m.doc||COPIE, vu=false;
      try{ const q=await F.checkPermissions(); if(q.publicStorage==="granted"){
        try{ await w(doc,"DOCUMENTS",t); vu=true; }
        catch(x){ doc=COPIE.replace(".json","-"+dayKey()+".json"); await w(doc,"DOCUMENTS",t); vu=true; } } }catch(x){}      // fichier d'une installation précédente : on n'a plus le droit d'y écrire
      ecrire("uboot_autosauve",JSON.stringify({date:Date.now(),p,e:this.empreinte(d,false),et:this.empreinte(d,true),doc:vu?doc:""})); return true;
    }catch(x){ return false; } finally{ this.enCours=false; }
  },
  prete:false,
  async demarrer(){                                                                    // carrière disparue du téléphone alors que la copie est là : on propose de la rendre
    const F=greffon("Filesystem"); if(!F){ if(!natif()) try{ navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{}); }catch(e){} return; }
    let vide=true; try{ vide=localStorage.getItem("uboot_autosauve")==null&&!this.poids(JSON.parse(sauvegarde.faire()).donnees); }catch(e){}
    if(vide) try{ const o=sauvegarde.lire((await F.readFile({path:COPIE,directory:"DATA",encoding:"utf8"})).data);
      if(!(G&&G.running)) askConfirm("Retrouver votre carrière ?","Une copie automatique existe : "+sauvegarde.resume(o)+".",()=>{ sauvegarde.poser(o); location.reload(); },{oui:"La reprendre"}); }catch(e){}
    this.prete=true;
  },
  etat(){ if(!natif()) return "Dans le navigateur, exportez de temps en temps : vider les données de Chrome effacerait la carrière.";
    const m=this.lue(); if(!m.date) return "Copie automatique : après votre première patrouille.";
    return "Dernière copie automatique : "+new Date(m.date).toLocaleString("fr",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})+(m.doc?", dans Documents/"+m.doc+". Ce fichier reste même si l'appli est désinstallée : «&nbsp;Importer&nbsp;» le relit.":", dans la mémoire de l'appli seulement. Pensez à exporter."); }
};
addEventListener("visibilitychange",()=>{ if(document.hidden) autoCopie.faire(true); });
setInterval(()=>autoCopie.faire(false),20000);
setTimeout(()=>autoCopie.demarrer(),1200);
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
