"""Tests dans un vrai navigateur : python3 tests/navigateur.py [dossier de captures]"""
import sys,json,subprocess,time,os,threading,http.server,functools
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D=sys.argv[1] if len(sys.argv)>1 else '/tmp/captures'; os.makedirs(D,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(s): s.send_header("Cache-Control","no-store"); super().end_headers()
    def log_message(s,*a): pass
class S(http.server.ThreadingHTTPServer): allow_reuse_address=True
def serveur(d,port):
    s=S(("",port),functools.partial(H,directory=d)); threading.Thread(target=s.serve_forever,daemon=True).start(); return s
ko=[]
def ok(c,t,x=""):
    print(("  ok  " if c else "ÉCHEC ")+t+(" : "+str(x) if x and not c else ""));  ko.append(t) if not c else None
LANCER="""([id,x])=>{localStorage.setItem('uboot_tuto','1');const d=__dbg;d.startMission(d.SCENARIOS.find(s=>s.id===id));const G=d.G;G.planeT=1e9;G.air=false;G.sub.depth=G.sub.tDepth=12;eval(x)}"""
DEB="""()=>{const W=innerWidth,H=innerHeight,r=[];for(const e of document.querySelectorAll('button,.gz .v,.gz .l,#mLab')){if(!e.offsetParent)continue;const b=e.getBoundingClientRect();if(!b.width)continue;const t=(e.textContent||e.id).trim().slice(0,20);if(b.left<-1||b.right>W+1||b.bottom>H+1)r.push('hors écran '+t);if(e.scrollWidth>e.clientWidth+2)r.push('déborde '+t+' '+e.scrollWidth+'>'+e.clientWidth);if(e.tagName=='BUTTON'&&e.id!='ctlGrip'&&(b.height<39.5||b.width<39.5))r.push('petit '+t+' '+Math.round(b.width)+'x'+Math.round(b.height))}return r}"""
def page(b,w=360,h=760,mob=True,sw="block",port=8301):
    c=b.new_context(viewport={"width":w,"height":h},device_scale_factor=2 if mob else 1,is_mobile=mob,has_touch=mob,service_workers=sw); pg=c.new_page(); pg.err=[]
    pg.on("pageerror",lambda e:pg.err.append(str(e))); pg.on("response",lambda r:pg.err.append(f"{r.status} {r.url}") if r.status>=400 else None); pg.goto(f"http://localhost:{port}/index.html?dbg"); pg.wait_for_timeout(600); return c,pg
def main():
    serveur(R,8301)
    with sync_playwright() as p:
        b=p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        print("Affichage"); 
        for nom,w,h,z in (("tel",360,740,1),("tel130",360,740,1.3),("petit",360,640,1),("paysage",800,360,1),("pc",1366,768,1)):
            c,pg=page(b,w,h,nom!="pc")
            if z!=1: pg.evaluate("""z=>{const f=L=>{for(const r of L){if(r.cssRules)f(r.cssRules);if(r.style&&r.style.fontSize){const v=r.style.fontSize;r.style.fontSize=/clamp/.test(v)?v.replace(/([\\d.]+)(px|vw)/g,(m,a,u)=>a*z+u):/px/.test(v)?parseFloat(v)*z+'px':v}}};for(const s of document.styleSheets)f(s.cssRules)}""",z)
            pg.screenshot(path=f"{D}/{nom}_menu.png"); pg.evaluate(LANCER,["atlantic",""])
            for v in ("cockpit","peri","map","comms"):
                pg.click(f'.tab[data-v={v}]'); pg.wait_for_timeout(300); pg.screenshot(path=f"{D}/{nom}_{v}.png"); r=[x for x in pg.evaluate(DEB) if not (v=="comms" and "hors écran" in x)]
                ok(not r,f"{nom} {v} : rien ne déborde",r[:6]); hh=pg.evaluate("document.querySelector('#stage').clientHeight"); ok(hh>=200,f"{nom} {v} : vue d'au moins 200 px",hh)
            ok(not pg.err,f"{nom} : aucune erreur",pg.err[:3]); c.close()
        print("Périscope"); c,pg=page(b); pg.evaluate(LANCER,["wolf","G.contacts=[];G.sub.depth=G.sub.tDepth=30"]); pg.click('.tab[data-v=peri]')
        pg.wait_for_timeout(300); ok(pg.is_visible("#periHint"),"le bouton « hisser » est au milieu de la vue"); pg.click("#periHint"); pg.evaluate("TC=8"); pg.wait_for_timeout(5500)
        ok(pg.evaluate("G.sub.periUp&&G.sub.peri>.9&&G.sub.depth<14"),"un seul geste depuis 30 m : le périscope est hissé",pg.evaluate("[G.sub.depth,G.sub.peri]")); ok(not pg.is_visible("#periHint"),"la vue s'ouvre");
        ok(pg.evaluate("Object.keys(IMG).length")==4 and not pg.is_visible("#scene"),"les images du poste sont chargées")
        bt=pg.locator("#telegraphe").bounding_box(); pt=lambda x,y,b: pg.mouse.click(b["x"]+b["width"]*x,b["y"]+b["height"]*y); r=[]
        for x,y in ((.88,.5),(.36,.2),(.12,.5),(.64,.2),(.3,.8)): pt(x,y,bt); r.append(pg.evaluate("G.sub.spd"))
        ok(r==[3,1,0,2,1],"le transmetteur donne les quatre allures",r)
        bv=pg.locator("#volant").bounding_box(); pg.mouse.move(bv["x"]+bv["width"]*.85,bv["y"]+bv["height"]*.5); pg.mouse.down(); r=[pg.evaluate("rud")]; pg.mouse.move(bv["x"]+bv["width"]*.15,bv["y"]+bv["height"]*.5); r.append(pg.evaluate("rud")); pg.mouse.up(); r.append(pg.evaluate("rud")); ok(r[0]>.8 and r[1]<-.8 and r[2]==0,"le volant tourne des deux côtés et revient",r)
        pg.click(".tab[data-v=comms]"); pg.evaluate("G.sub.leak=2"); pg.wait_for_timeout(400); ok(pg.locator(".poste").count()==6 and "equipage" in pg.evaluate("getComputedStyle(document.querySelector('.tete.photo')).backgroundImage") and "n2" in pg.locator("[data-p=li]").get_attribute("class"),"six officiers, le chef mécanicien alerte sur la voie d'eau")
        vide=pg.evaluate("""()=>{const r=[];for(const d of [0,60,220])for(const x of [()=>{},()=>{G.sub.fire=2},()=>{G.sub.fire=0;G.dmgTube=1;G.dmgTubeT=60},()=>{for(const t of G.sub.tubes){t.loaded=false;t.rt=0}G.sub.reserve=0}]){G.sub.depth=d;x();for(const id of ORDRE_POSTES){const s=[rapport(id)[0],...detailPoste(id).flat()].join(' ');if(/undefined|NaN|\\bnull\\b|Infinity/.test(s))r.push(id+':'+s.slice(0,160))}}G.sub.depth=G.sub.tDepth=12;G.dmgTube=null;for(const t of G.sub.tubes)t.loaded=true;G.sub.reserve=10;return r}"""); ok(not vide,"tous les rapports sont complets",vide[:2])
        pg.click("[data-p=li]"); pg.click("[data-rep=leak]"); pg.wait_for_timeout(400); ok(pg.evaluate("G.repairTgt")=="leak" and pg.locator("[data-rep=leak].on").count()==1,"priorité de réparation chez le chef mécanicien"); pg.click("#pRetour"); pg.wait_for_timeout(300); ok(pg.locator(".poste").count()==6,"retour à la liste"); pg.evaluate("G.sub.leak=0;G.sub.hull=100;G.repairTgt=null"); pg.click(".tab[data-v=peri]"); pg.wait_for_timeout(1800)
        ok(pg.evaluate("OEIL")==1 and pg.is_visible("#scopeZ"),"on est passé de l'oculaire à la vue")
        pg.click("#bPeri"); pg.wait_for_timeout(1500); ok(pg.evaluate("OEIL")==0 and pg.is_visible("#periHint") and not pg.is_visible("#scopeZ"),"tube rentré : retour au bloc oculaire"); pg.click("#bPeri"); pg.wait_for_timeout(2500); ok(pg.evaluate("OEIL")==1,"et on peut hisser à nouveau")
        tour="""async tc=>{TC=tc;G.sub.zoom=false;const a=G.sub.scopeRel;G.scopeRot=1;await new Promise(r=>{const f=()=>(G.scopeT||0)>=1?r():requestAnimationFrame(f);G.scopeT=0;f()});G.scopeRot=0;return Math.abs(norm(G.sub.scopeRel-a))*R2D}"""
        r=[pg.evaluate(tour,1),pg.evaluate(tour,8)]; ok(4<r[0]<16 and abs(r[0]-r[1])<4,"le périscope tourne lentement, même en 8×",r)
        r=pg.evaluate("async()=>{TC=8;G.contacts=[{...SCENARIOS&&{},type:'cargo',kind:'liberty',x:G.sub.x+1500,y:G.sub.y,hdg:0,spd:3,vel:3,alive:true,hp:100,tons:5000,maxTons:5000}];await new Promise(r=>setTimeout(r,600));return TC}"); ok(r==8,"l'accélération tient au contact",r)
        r=pg.evaluate("async()=>{TC=1;chargeBoom({x:G.sub.x+150,y:G.sub.y,fuse:20});await new Promise(r=>setTimeout(r,120));const a=document.querySelector('#stage').style.transform;await new Promise(r=>setTimeout(r,2500));return [a,document.querySelector('#stage').style.transform]}"); ok("translate" in r[0] and r[1]=="","l'écran tressaille puis se calme",r)
        c.close()
        print("Veille et son"); c,pg=page(b); pg.mouse.click(180,300); pg.evaluate(LANCER,["wolf",""]); pg.wait_for_timeout(1500)
        t=pg.evaluate("AC.state"); pg.evaluate("()=>{Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange',{bubbles:true}))}"); pg.wait_for_timeout(500)
        ok(t=="running" and pg.evaluate("AC.state")=="suspended","le son s'arrête écran éteint",[t,pg.evaluate("AC.state")]); q=pg.evaluate("G.t"); pg.wait_for_timeout(400); ok(pg.evaluate("G.t")==q,"le jeu s'arrête aussi")
        ok(pg.evaluate("sndOK")==pg.evaluate("SND_TOTAL"),"tous les sons sont chargés",pg.evaluate("[sndOK,SND_TOTAL]"));
        pg.evaluate("()=>{Object.defineProperty(document,'hidden',{get:()=>false,configurable:true});document.dispatchEvent(new Event('visibilitychange',{bubbles:true}))}"); pg.wait_for_timeout(300)
        r=pg.evaluate("()=>{vxFin=0;vxDer={};voix('wassereinbruch');const e=document.querySelector('#soustitre'),a=e.getBoundingClientRect(),v=document.querySelector('#stage').getBoundingClientRect();return [a.top>=v.bottom-1,e.scrollWidth<=e.clientWidth,a.height]}"); ok(r[0] and r[1] and r[2]<=22,"la traduction tient dans sa bande, hors de la vue",r)
        pg.evaluate("listeSons()"); pg.locator(".ligneSon").first.locator("[data-c=x]").click(); r=pg.evaluate("[Object.values(OPT.sons),document.querySelectorAll('.ligneSon').length]"); ok(r[0]==["x"] and r[1]>45,"on choisit chaque son",r); pg.screenshot(path=f"{D}/sons.png"); pg.evaluate("()=>{OPT.sons={};saveOpt();document.querySelector('#klog').classList.add('hide')}")
        r=pg.evaluate("""()=>{const L=Object.keys(SONS).filter(n=>/^vx_/.test(n)).map(n=>n.slice(3).replace(/_\\d$/,'')); return [...new Set(L)].filter(id=>{vxFin=0;vxDer={};return !(voix(id)>0.4)})}"""); ok(not r,"chaque voix se joue avec son sous-titre",r)
        r=pg.evaluate("""()=>{const dit=t=>{vxFin=0;vxDer={};document.querySelector('#soustitre').textContent='';voixPour(t);return document.querySelector('#soustitre').textContent}; return ['AVION !',"Voie d'eau !",'Départ de feu','CO₂ critique',"Cote d'écrasement",'Fehlschuss'].filter(t=>!dit(t))}"""); ok(not r,"les moments forts ont une voix",r)
        r=pg.evaluate("""()=>{G.torps=[];G.contacts=[];vxFin=0;vxDer={};G.sub.depth=139;G.sub.tDepth=200;step(.25);G.sub.depth=141;step(.25);return document.querySelector('#soustitre').textContent}"""); ok("140" in r,"« 140 mètres » est annoncé au passage",r); c.close()
        print("Équipage et tir manuel"); c,pg=page(b); pg.evaluate("localStorage.setItem('uboot_career',JSON.stringify({patrols:3,tonnage:9000}));showBrief()"); pg.click("#showEq"); ok(pg.locator(".fiche").count()==6 and "Aguerri, 3 patrouilles" in pg.inner_text(".role"),"le rôle d'équipage s'ouvre du menu"); pg.click("[data-e=camp]"); ok("Nouveau" in pg.inner_text(".role"),"la campagne a son équipage"); pg.click("#backBtn")
        pg.evaluate("OPT.tirManuel=true"); pg.evaluate(LANCER,["wolf",""]); pg.click(".tab[data-v=peri]")
        pg.evaluate("""()=>{const s=G.sub;G.env.clock=12;G.env.weather={...G.env.weather,sea:.1,fog:0};s.periUp=true;s.peri=1;s.scopeRel=0;const c=G.contacts.find(c=>c.type==='cargo'&&c.kind!=='fisher'&&c.kind!=='neutral');G.contacts=[c];c.x=s.x+Math.cos(s.hdg)*1300;c.y=s.y+Math.sin(s.hdg)*1300;c.hdg=G.convoyBase=s.hdg+1.4;G.zig=0;G.zigT=1e9;c.spd=c.vNow=8}"""); pg.wait_for_timeout(1500); pg.click("#scopeTDC"); pg.wait_for_timeout(500)
        ok(pg.is_visible("#tirMan") and pg.is_hidden("#tmX") and pg.is_hidden("#tmVue"),"viser ouvre le pupitre de visée sur la distance"); r=pg.evaluate("manDist(G.sub.tdc.man)"); pg.click("#tmPlus"); pg.click("#tmPlus"); ok(pg.evaluate("manDist(G.sub.tdc.man)")>r+15,"plus et moins règlent la distance")
        pg.locator("#tmCurseur").fill("400"); r=pg.evaluate("manDist(G.sub.tdc.man)"); ok(abs(r-828)<25,"le curseur aussi",r); r=pg.evaluate("[vueScope(cvP.width,cvP.height).cy/DPR,document.querySelector('#stage').clientHeight-TM_H]"); ok(r[0]<r[1],"l'horizon reste visible au-dessus du pupitre",r)
        pg.click("[data-o=a]"); pg.wait_for_timeout(200); r=pg.evaluate("manAngle(G.sub.tdc.man).cote"); pg.click("#tmX"); ok(pg.evaluate("manAngle(G.sub.tdc.man).cote")==-r and pg.is_visible("#tmVue"),"la maquette change de bord"); pg.click("#tmX")
        pg.evaluate("()=>{const m=G.sub.tdc.man;manPoseDist(m,1300);m.hdg=G.sub.tdc.tgt.hdg;m.v=2}"); pg.click("[data-o=v]"); pg.wait_for_timeout(200); pg.click("#tmX"); pg.evaluate("TC=8"); pg.wait_for_timeout(2600); r=pg.evaluate("[G.sub.tdc.man.v,G.sub.tdc.tgt.vNow]"); ok(abs(r[0]-r[1])<=1,"le chrono donne la vitesse",r); pg.click("[data-o=v]"); pg.wait_for_timeout(200); ok(pg.is_hidden("#tmCurseur"),"le pupitre se replie")
        pg.evaluate("()=>{TC=1;G.blesses={wache:1};G.reussie=G._objDone=true;G.hits=G.fired=3;G.over=true;__dbg.showEnd(true)}"); pg.wait_for_timeout(200); pg.click("[data-h=horcher]"); ok("Croix de fer 2e classe" in pg.inner_text("#decoTxt") and pg.locator(".homme:disabled").count()==6 and pg.evaluate("equipage.tout().libre.horcher.d")==1,"au retour, on décore un seul homme",pg.inner_text("#decoTxt")); ok(not pg.err,"aucune erreur",pg.err[:3]); c.close()
        print("Bouton Retour"); c,pg=page(b); pg.mouse.click(5,5); pg.evaluate(LANCER,["wolf",""]); pg.click('.tab[data-v=map]'); pg.go_back(); pg.wait_for_timeout(200); ok(pg.evaluate("document.body.dataset.vue")=="cockpit","Retour ramène au pilotage")
        pg.go_back(); pg.wait_for_timeout(200); ok(pg.is_visible("#ask"),"Retour demande avant de quitter"); pg.click("#askYes"); pg.wait_for_timeout(300); ok(pg.is_visible(".go.resume"),"la patrouille est gardée"); c.close()
        print("Carrière"); c,pg=page(b); pg.evaluate("localStorage.setItem('uboot_career',JSON.stringify({patrols:7,tonnage:54321}));localStorage.setItem('autre_appli','x')"); t=pg.evaluate("sauvegarde.faire()")
        pg.evaluate("localStorage.setItem('uboot_career','{}')"); pg.evaluate("t=>sauvegarde.poser(sauvegarde.lire(t))",t); ok(pg.evaluate("loadCareer().tonnage")==54321 and pg.evaluate("localStorage.getItem('autre_appli')")=="x","export puis import, sans toucher aux autres applis")
        ok(pg.evaluate("()=>{try{sauvegarde.lire('{\"jeu\":\"autre\"}');return false}catch(e){return true}}"),"un mauvais fichier est refusé")
        pg.evaluate("localStorage.setItem('uboot_patrol','{\"patrolTons\":0}')"); pg.reload(); pg.wait_for_timeout(700); ok(pg.locator("#scenList button").count()>10,"une sauvegarde abîmée ne vide plus le menu"); ok(pg.evaluate("loadCareer().tonnage")==54321,"la carrière est intacte")
        ok(pg.evaluate("autoCopie.etat()").startswith("Dans le navigateur"),"dans le navigateur, conseil d'exporter"); c.close()
        print("Copie automatique (appli)"); c,pg=page(b)
        faux="""x=>{const d=window.__fic=x.fic||{};window.__refus=x.refus||0;Object.defineProperty(Capacitor,'isNativePlatform',{value:()=>true,configurable:true});
          greffon.Filesystem={checkPermissions:async()=>({publicStorage:'granted'}),writeFile:async o=>{const k=o.directory+'/'+o.path;if(o.directory=='DOCUMENTS'&&window.__refus&&!/\\d{4}-/.test(k))throw new Error('EACCES');d[k]=o.data;return{}},readFile:async o=>{const v=d[o.directory+'/'+o.path];if(v==null)throw new Error('absent');return{data:v}}};
          Capacitor.isPluginAvailable=n=>n==='Filesystem'; }"""
        pg.evaluate(faux,{}); pg.evaluate("autoCopie.prete=true")
        ok(pg.evaluate("autoCopie.faire(true)")==False,"une carrière vide n'est jamais copiée"); pg.evaluate("localStorage.setItem('uboot_career',JSON.stringify({patrols:3,tonnage:20000}))")
        ok(pg.evaluate("autoCopie.faire(false)") and pg.evaluate("Object.keys(__fic).sort()")==["DATA/U-Boot/uboot-carriere.json","DOCUMENTS/U-Boot/uboot-carriere.json"],"la carrière est copiée dans Documents et dans l'appli",pg.evaluate("Object.keys(__fic)"))
        ok(pg.evaluate("autoCopie.faire(false)")==False,"rien n'est réécrit sans changement"); pg.evaluate("showOptions()"); ok("Documents/U-Boot" in pg.inner_text("#etatCopie"),"Options donne la date et le lieu"); pg.locator("#etatCopie").scroll_into_view_if_needed(); pg.screenshot(path=f"{D}/options_copie.png")
        pg.evaluate("localStorage.setItem('uboot_career',JSON.stringify({patrols:1,tonnage:500}))"); pg.evaluate("autoCopie.faire(false)"); ok("20000" in pg.evaluate("__fic['DATA/U-Boot/uboot-carriere-precedente.json']||''"),"une carrière plus petite n'efface pas l'ancienne copie")
        pg.evaluate("()=>{__refus=1;localStorage.setItem('uboot_career',JSON.stringify({patrols:4,tonnage:30000}))}"); pg.evaluate("autoCopie.faire(false)"); ok(pg.evaluate("Object.keys(__fic).some(k=>/DOCUMENTS.*\\d{4}-\\d\\d-\\d\\d/.test(k))"),"fichier d'une ancienne installation : nouveau fichier daté")
        pg.evaluate("()=>{for(const k of Object.keys(localStorage)) if(/^uboot_(career|autosauve|patrol)/.test(k)) localStorage.removeItem(k)}"); pg.evaluate("autoCopie.demarrer()"); ok(pg.is_visible("#ask") and "30" in pg.inner_text("#ask"),"carrière disparue : l'appli propose de la rendre"); pg.click("#askYes"); pg.wait_for_timeout(700); ok(pg.evaluate("loadCareer().tonnage")==30000,"et la rend"); ok(not pg.err,"aucune erreur",pg.err[:3]); c.close()
        b.close()
        print("Hors ligne et mise à jour"); import shutil; W="/tmp/uboot-sw"; shutil.rmtree(W,ignore_errors=True); shutil.copytree(R,W,ignore=shutil.ignore_patterns('.git','node_modules','android')); s=serveur(W,8302); b=p.chromium.launch()
        c=b.new_context(viewport={"width":360,"height":740}); pg=c.new_page(); pg.goto("http://localhost:8302/version.json"); pg.evaluate("caches.open('odyssee-v1').then(c=>c.put('/x',new Response('d')))"); pg.goto("http://localhost:8302/index.html?dbg"); pg.wait_for_timeout(5000)
        pg.evaluate(LANCER,["wolf",""]); pg.wait_for_timeout(300); v=json.load(open(W+"/version.json"))["version"]; n="99.0.0"
        for f in ("sw.js","js/base.js"): t=open(f"{W}/{f}").read().replace(f'VERSION="{v}"',f'VERSION="{n}"'); open(f"{W}/{f}","w").write(t)
        pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())"); pg.wait_for_timeout(3500); ok(pg.evaluate("G&&G.running")==True and pg.evaluate("VERSION")==v,"une mise à jour ne coupe pas la patrouille"); ok(not pg.locator("#bandeauMaj").count(),"pas de bandeau pendant la patrouille")
        pg.evaluate("()=>{savePatrol();versMenu()}"); pg.wait_for_timeout(300); ok(pg.is_visible("#bandeauMaj"),"le bandeau attend au menu"); pg.click("#bandeauMaj"); pg.wait_for_timeout(2500); ok(pg.evaluate("VERSION")==n,"la nouvelle version démarre",pg.evaluate("VERSION")); ok(pg.is_visible(".go.resume"),"la patrouille est toujours là")
        k=pg.evaluate("caches.keys()"); ok("odyssee-v1" in k,"les autres applis gardent leurs copies",k); pg.wait_for_timeout(1500); s.shutdown(); s.server_close(); pg.reload(); pg.wait_for_timeout(2500); ok(pg.evaluate("sndOK===SND_TOTAL"),"hors ligne, sons compris",pg.evaluate("sndOK"))
        pg.goto("http://localhost:8302/guide.html"); ok("Guide" in pg.title(),"le guide s'ouvre hors ligne"); pg.goto("http://localhost:8302/index.html"); ok("Guide" not in pg.title(),"et ne remplace pas le jeu"); b.close()
    print(f"\n{len(ko)} échec(s)"); sys.exit(1 if ko else 0)
if __name__=="__main__": main()
