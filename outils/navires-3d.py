"""Modèles 3D des navires, calculés avec Blender sous 25 angles, puis rangés en planches dans img/navires/.
   pip install bpy ; python3 -W ignore outils/navires-3d.py rendu <navire> <dossier> [angles séparés par des virgules]
   Repère : X vers l'étrave, Y vers bâbord, Z vers le haut, 0 = flottaison. Longueurs et hauteurs : celles de PLANS dans js/decor.js (le télémètre s'en sert). """
import bpy, sys, math, os, random
from math import sin, cos, pi
from mathutils import Vector
PX={"tramp":1000,"liberty":1000,"tanker":1000,"cam":1000,"corvette":900,"destroyer":1000,"troop":1000,"cve":900,"battleship":1000,"cruiser":900,"vedette":620,"fisher":560,"uboat":800}
L_={"tramp":118,"liberty":134,"tanker":152,"troop":190,"cve":151,"cam":130,"battleship":187,"cruiser":190,"destroyer":98,"corvette":63,"vedette":35,"fisher":26,"uboat":67}
TINTES=dict(noir=(.022,.024,.026),gris=(.115,.132,.142),clair=(.255,.285,.285),sombre=(.075,.085,.09),bois=(.24,.155,.085),pont=(.115,.10,.085),acier=(.10,.105,.105),blanc=(.62,.60,.54),chamois=(.46,.31,.15),bleu=(.115,.165,.21),rouge=(.21,.035,.022),verre=(.012,.018,.022),toile=(.33,.31,.24),laiton=(.45,.28,.09),rouille=(.16,.062,.03),chaloupe=(.55,.53,.47),caout=(.02,.02,.02),usure=(.22,.24,.24))
M={}                                                              # matière -> [sommets, faces, lisse]
def pose(mat,V,F):
    A=M.setdefault(mat,[[],[]]); n=len(A[0]); A[0].extend(V); A[1].extend([tuple(i+n for i in f) for f in F])
def boite(l,b,z,lx,ly,lz,mat,av=0,ar=0,cote=0,haut=1.0):          # av/ar : inclinaison des faces avant et arrière, cote : rentrée des flancs
    x0,x1,y=l-lx/2,l+lx/2,ly/2; V=[(x0,-b-y,z),(x1,-b-y,z),(x1,-b+y,z),(x0,-b+y,z),(x0+ar,-b-y+cote,z+lz),(x1-av,-b-y+cote,z+lz),(x1-av,-b+y-cote,z+lz),(x0+ar,-b+y-cote,z+lz)]
    pose(mat,V,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def tube(p,q,r,mat,n=8,r2=None):
    p,q=Vector((p[0],-p[1],p[2])),Vector((q[0],-q[1],q[2])); d=(q-p); 
    if d.length<1e-6: return
    d.normalize(); u=d.orthogonal().normalized(); w=d.cross(u); r2=r if r2 is None else r2; V=[]
    for c,R in ((p,r),(q,r2)):
        for i in range(n): a=2*pi*i/n; V.append(tuple(c+u*cos(a)*R+w*sin(a)*R))
    pose(mat,V,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))])
def fil(p,q,r=.055,mat="acier"): tube(p,q,r,mat,4)
def disque_x(l,b,z,r,mat,ep=.12): tube((l,b-ep,z),(l,b+ep,z),r,mat,16)
def ovale(l,b,z,rx,ry,h,mat,n=28,av=0,haut=1.0):                   # maison arrondie ou cheminée ovale
    V=[]; 
    for zz,s,d in ((z,1,0),(z+h,haut,av)):
        for i in range(n): a=2*pi*i/n; V.append((l+cos(a)*rx*s+d,-b+sin(a)*ry*s,zz))
    pose(mat,V,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))])

# ---- coque : sections du brion à la voûte, carène comprise ----
class Coque:
    def __init__(s,L,B,F,T,av,ar,plein=.55,elan=6,voute=5,garde=1.0,fin=2.2,gaillard=None,dunette=None):
        s.__dict__.update(locals()); s.gaillard=gaillard; s.dunette=dunette
    def livet(s,u):                                                # hauteur du bord, tonture comprise
        z=s.F+(s.av*((u-.2)/.8)**2 if u>.2 else 0)+(s.ar*((-u-.4)/.6)**2 if u<-.4 else 0)
        if s.gaillard and u>s.gaillard[0]: z+=s.gaillard[1]
        if s.dunette and u<s.dunette[0]: z+=s.dunette[1]
        return z
    def bf(s,u): p=s.plein; a=abs(u); return s.B/2*(1-max(0,(a-p*.95)/(1-p*.95))**s.fin) if u>0 else s.B/2*(1-max(0,(a-p)/(1.03-p))**2.6)*1.0     # largeur à la flottaison
    def bp(s,u): a=abs(u); return s.B/2*math.sqrt(max(0,1-max(0,(a-s.plein)/(1-s.plein))**2.6)) if u>0 else s.B/2*math.sqrt(max(0,1-max(0,(a-s.plein)/(1.012-s.plein))**3.4))      # largeur au pont
    def y(s,u,z):
        if z>=0: t=min(1,z/max(.1,s.livet(u))); return s.bf(u)+(s.bp(u)-s.bf(u))*(t**1.35 if u>0 else t**.7)
        T=s.T*(1 if u>-.80 else max(.14,1-((-u-.80)/.2)*.86)); t=max(0,(z+T)/T); p=2+6*max(0,1-abs(u)/.8); return s.bf(u)*(1-(1-t)**p)**(1/p)
    def x(s,u,z):
        h=z/max(.1,s.livet(u)); return u*s.L/2*.985+(max(0,u-.55)/.45)**2*(s.elan*(h if z>0 else h*.35)-s.elan*.25)-(max(0,-u-.7)/.3)**2*(s.voute*(max(0,h)**.8)-s.voute*.35)
    def creuse(s,u): return s.T*(1 if u>-.80 else max(.14,1-((-u-.80)/.2)*.86))
    def pose(s,mat="coque",pont="pont",N=88,K=15):
        us=[-1+2*i/N for i in range(N+1)]
        if s.gaillard: us+= [s.gaillard[0],s.gaillard[0]+1e-4]
        if s.dunette: us+= [s.dunette[0]-1e-4,s.dunette[0]]
        us=sorted(us); 
        for c in (1,-1):
            V=[];F=[]
            for u in us:
                T,H=s.creuse(u),s.livet(u)
                for k in range(K+1):
                    t=k/K; z=-T+T*(t/.4)**.8 if t<.4 else H*(t-.4)/.6; V.append((s.x(u,z),c*s.y(u,z),z))
            n=K+1
            for i in range(len(us)-1):
                for k in range(K): a=i*n+k; F.append((a,a+n,a+n+1,a+1) if c<0 else (a,a+1,a+n+1,a+n))
            pose(mat,V,F)
        V=[];F=[]                                                  # pont, un mètre sous le livet
        for u in us: z=s.livet(u)-s.garde; w=max(.05,s.y(u,z)-.06); X=s.x(u,z); V+= [(X,-w,z),(X,w,z)]
        F=[(2*i,2*i+2,2*i+3,2*i+1) for i in range(len(us)-1)]; pose(pont,V,F)
        z0,z1=-s.creuse(-1),s.livet(-1); A=[]                      # tableau arrière
        for k in range(9): z=z0+(z1-z0)*k/8; A.append((s.x(-1,z),s.y(-1,z),z))
        V=[p for p in A]+[(p[0],-p[1],p[2]) for p in A]; pose(mat,V,[(k,k+1,k+10,k+9) for k in range(8)])
        for u0,u1 in zip(us,us[1:]):                               # liston, pour accrocher la lumière
            for c in (1,-1): a,b=s.livet(u0),s.livet(u1); tube((s.x(u0,a),c*s.y(u0,a),a),(s.x(u1,b),c*s.y(u1,b),b),.10,"usure",5)
    def pont(s,l): u=l/(s.L/2); return s.livet(u)-s.garde
    def bord(s,l,z=None): u=max(-1,min(1,l/(s.L/2))); return s.y(u,s.livet(u) if z is None else z)
def helice(C,l,z,r,nb=1,e=0):
    for b in ([0] if nb==1 else [-e,e]):
        tube((l+4,b,z),(l,b,z),.28,"laiton",10)
        for i in range(4): a=i*pi/2+.4; tube((l,b,z),(l,b+cos(a)*r,z+sin(a)*r),.32,"laiton",6,.12)
def safran(l,z0,z1,lx): boite(l+lx*.35,0,z0,lx,.5,z1-z0+.5,"carene")
def hublots(l0,l1,z,b,pas,r=.24,mat="verre"):
    n=max(1,int(abs(l1-l0)/pas)); 
    for i in range(n+1):
        l=l0+(l1-l0)*i/n
        for c in (1,-1): w=b(l) if callable(b) else b; disque_x(l,c*(w+.01),z,r,mat,.05)
def fenetres(l,z,ly,n,h=.95,lx=None,b=0,av=True):                 # bandeau de fenêtres d'une passerelle, face avant ou arrière
    pas=ly/n
    for i in range(n): boite(l,b-ly/2+pas*(i+.5),z,.10,pas*.72,h,"verre")
def fen_cote(l0,l1,z,b,n,h=.95):
    pas=(l1-l0)/n
    for i in range(n):
        for c in (1,-1): boite(l0+pas*(i+.5),c*b,z,pas*.7,.10,h,"verre")
def porte(l,b,z,mat="sombre"):
    for c in (1,-1): boite(l,c*(b+.02),z+.2,.8,.08,1.8,mat)
def rambarde(pts,z,h=1.05,mat="blanc",ferme=False,pas=2.2):
    P=pts+[pts[0]] if ferme else pts
    for (a,b),(c,d) in zip(P,P[1:]):
        L=math.hypot(c-a,d-b); n=max(1,int(L/pas))
        for i in range(n+1): t=i/n; fil((a+(c-a)*t,b+(d-b)*t,z),(a+(c-a)*t,b+(d-b)*t,z+h),.035,mat)
        for q in (.38,.7,1): fil((a,b,z+h*q),(c,d,z+h*q),.035,mat)
def cadre(l,lx,ly,z,mat="blanc"): rambarde([(l-lx/2,-ly/2),(l+lx/2,-ly/2),(l+lx/2,ly/2),(l-lx/2,ly/2)],z,mat=mat,ferme=True)
def canot(l,b,z,L=7.4,mat="chaloupe",bache=True):
    for c in (1,-1):
        V=[];F=[];N=12
        for i in range(N+1):
            u=-1+2*i/N; w=1.15*math.sqrt(max(0,1-abs(u)**2.6)); h=.35*u*u
            for t in (0,.35,.7,1): V.append((l+u*L/2,-(c*b)+w*t**.55,z+h*1+1.25*t-(0 if t else 0)))
            for t in (1,.7,.35,0): V.append((l+u*L/2,-(c*b)-w*t**.55,z+h*1+1.25*t))
        for i in range(N):
            for k in range(7): a=i*8+k; F.append((a,a+1,a+9,a+8))
        pose(mat,V,F)
        if bache: pose("toile",[(l-L/2*.96,-c*b,z+1.6),(l+L/2*.96,-c*b,z+1.6),(l+L*.3,-c*b+1.05,z+1.27),(l-L*.3,-c*b+1.05,z+1.27),(l+L*.3,-c*b-1.05,z+1.27),(l-L*.3,-c*b-1.05,z+1.27)],[(0,1,2,3),(0,5,4,1)])
        for d in (-L*.36,L*.36): tube((l+d,c*(b-1.5),z-.9),(l+d,c*(b-1.35),z+1.9),.11,"blanc",6); tube((l+d,c*(b-1.35),z+1.9),(l+d,c*b,z+2.7),.11,"blanc",6); fil((l+d,c*b,z+2.7),(l+d,c*b,z+1.2),.04)
def manche(l,b,z,h=2.6,r=.42,mat="blanc",dir=1):                   # manche à air
    for c in ((1,-1) if b else (1,)):
        tube((l,c*b,z),(l,c*b,z+h),r*.7,mat,10); tube((l-.25*dir,c*b,z+h-.05),(l+.75*dir,c*b,z+h+.45),r*.75,mat,12,r*1.35); tube((l+.76*dir,c*b,z+h+.455),(l+.78*dir,c*b,z+h+.465),r*1.2,"rouge",12)
def ecoutille(l,z,lx,ly): boite(l,0,z,lx,ly,1.1,"acier"); boite(l,0,z+1.1,lx-.3,ly-.3,.22,"toile"); [boite(l-lx/2+lx*(i+.5)/5,0,z+1.32,.12,ly-.2,.06,"acier") for i in range(5)]
def treuil(l,b,z):
    for c in (1,-1): boite(l,c*b,z,1.6,1.3,.5,"acier"); tube((l,c*b-1.1,z+.95),(l,c*b+1.1,z+.95),.42,"sombre",10)
def mat_charge(C,l,ztop,cornes,zp=None,mat="chamois",port=9.5,larg=1.6,r=.36):
    z=C.pont(l) if zp is None else zp; tube((l,0,z),(l,0,z+(ztop-z)*.62),r,mat,12); tube((l,0,z+(ztop-z)*.60),(l,0,ztop),r*.55,mat,8,r*.28)
    zc=z+(ztop-z)*.60; boite(l,0,zc,.5,larg*2.4,.35,mat); boite(l,0,z,3.2,4.4,2.5,"sombre"); treuil(l+2.7,1.5,z); treuil(l-2.7,1.5,z)
    for d in cornes:
        for c in (1,-1): p=(l+.5*d,c*larg,z+2.7); q=(l+d*port,c*(larg+.7),z+2.7+port*.30); tube(p,q,.17,mat,8,.12); fil(q,(l,c*larg*.9,zc+.2)); fil(q,(q[0]-d*.3,c*(C.bord(q[0])-.3),C.pont(q[0])+1)); fil((q[0]-.3*d,q[1],q[2]-.1),(q[0]-.3*d,q[1],z+1.8),.04)
    for c in (1,-1):
        for d in (-3.2,-1.6,1.6,3.2): fil((l,0,zc),(l+d,c*(C.bord(l+d)-.2),C.pont(l+d)+.9),.05)
def etais(P):
    for p,q in P: fil(p,q,.05)
def cheminee(l,z,h,r,mat,bande=None,inc=.05,ry=None,cap=True):
    ry=ry or r; ovale(l,0,z,r,ry,h,mat,32,-h*inc); 
    if bande: ovale(l-h*inc*.62,0,z+h*.62,r*1.012,ry*1.015,h*.17,bande,32,-h*inc*.17)
    if cap: ovale(l-h*inc*.93,0,z+h*.93,r*1.07,ry*1.08,h*.075,"noir",32,-h*inc*.07); ovale(l-h*inc,0,z+h*1.006,r*.86,ry*.86,.04,"caout",24)
    tube((l+r*.92,0,z+.3),(l+r*.86-h*inc,0,z+h*1.05),.13,"acier",8)                                             # sifflet et tuyau de vapeur
    for c in (1,-1): fil((l-h*inc*.8,c*ry,z+h*.82),(l+3,c*(ry+3.2),z),.045); fil((l-h*inc*.8,c*ry,z+h*.82),(l-4,c*(ry+3.2),z),.045)
    for i in range(int(h/.6)): fil((l-r*.99-inc*(i*.6),-.25,z+i*.6),(l-r*.99-inc*(i*.6),.25,z+i*.6),.03)
def piece(l,z,cal=1,dir=1,mat="gris",bouclier=True,b=0,el=.10):    # pièce simple
    k=cal; ovale(l,b,z,1.0*k,1.0*k,.35*k,"acier",16); tube((l,b,z+.3*k),(l,b,z+1.25*k),.45*k,mat,10); tube((l-1.1*dir*k,b,z+1.35*k-.10*k),(l+4.4*dir*k,b,z+1.35*k+4.4*k*el),.20*k,mat,10,.11*k); boite(l-.5*dir*k,b,z+1.05*k,1.5*k,.7*k,.7*k,"acier")
    if bouclier: boite(l+.75*dir*k,b,z+.35*k,.12*k,2.7*k,1.9*k,mat); [boite(l+.1*dir*k,b+c*1.3*k,z+.45*k,1.3*k,.1*k,1.7*k,mat) for c in (1,-1)]
def tourelle(l,z,lx,ly,h,dir,tubes,lt,ec,cal=.42,mat="gris"):
    ovale(l,0,z-1.4,ly*.52,ly*.52,1.5,mat,30); a,b=(1.6,.25) if dir>0 else (.25,1.6); boite(l,0,z,lx,ly,h,mat,av=a,ar=b,cote=.35); 
    for i in range(tubes): y=(i-(tubes-1)/2)*ec; p=l+dir*(lx/2-1.2); tube((p,y,z+h*.55),(p+dir*lt,y,z+h*.55+lt*.05),cal,mat,12,cal*.62); tube((p,y,z+h*.55),(p+dir*1.6,y,z+h*.55+.1),cal*1.5,"toile",12)
    for c in (1,-1): boite(l-dir*lx*.25,c*(ly/2-.1),z+h*.6,1.6,.7,.5,mat)
def oerlikon(l,b,z,mat="gris"):
    for c in ((1,-1) if b else (1,)):
        ovale(l,c*b,z,1.35,1.35,.12,"acier",16); ovale(l,c*b,z+.1,1.3,1.3,.85,mat,16); tube((l,c*b,z+.1),(l,c*b,z+1.5),.16,"acier",8); tube((l-.5,c*b,z+1.5),(l+1.7,c*b,z+2.1),.07,"noir",6)
def radeaux(l,b,z,inc=.5):
    for c in (1,-1): V=[(l-1.4,-c*b,z),(l+1.4,-c*b,z),(l+1.4,-c*(b+1.1),z+2.3),(l-1.4,-c*(b+1.1),z+2.3)]; tube((l-1.4,c*b,z),(l-1.4,c*(b+1.1),z+2.3),.3,"toile",8); tube((l+1.4,c*b,z),(l+1.4,c*(b+1.1),z+2.3),.3,"toile",8); tube((l-1.4,c*b,z),(l+1.4,c*b,z),.3,"toile",8); tube((l-1.4,c*(b+1.1),z+2.3),(l+1.4,c*(b+1.1),z+2.3),.3,"toile",8); boite(l,c*(b+.55),z+1.0,2.6,.5,.15,"bois")
def ancre(C,l,z):
    for c in (1,-1): w=C.bord(l,z); disque_x(l,c*(w+.02),z,.5,"noir",.1); tube((l+.1,c*(w+.18),z+.2),(l-.2,c*(w+.2),z-1.5),.16,"noir",6); tube((l-.95,c*(w+.2),z-1.0),(l-.2,c*(w+.22),z-1.65),.15,"noir",6); tube((l+.55,c*(w+.2),z-1.0),(l-.2,c*(w+.22),z-1.65),.15,"noir",6)
def gaillard(C,l):
    z=C.pont(l); boite(l,0,z,2.4,3.2,1.1,"acier"); [tube((l,c*1.9,z+.9),(l,c*2.6,z+.9),.55,"sombre",10) for c in (1,-1)]
    for d in (4,-4): [tube((l+d,c*max(.8,C.bord(l+d)-1.1),z),(l+d,c*max(.8,C.bord(l+d)-1.1),z+.7),.26,"noir",8) for c in (1,-1)]
def mat_signal(l,z,ztop,mat="gris",tri=False,vergue=3,cote=.25):
    if tri: [tube((l-2.2,c*1.6,z),(l,0,z+(ztop-z)*.62),.17,mat,8) for c in (1,-1)]
    tube((l,0,z),(l,0,z+(ztop-z)*.62),cote,mat,10); tube((l,0,z+(ztop-z)*.6),(l,0,ztop),cote*.5,mat,8,cote*.22)
    zv=z+(ztop-z)*.80; tube((l,-vergue,zv),(l,vergue,zv),.08,mat,6); [fil((l,c*vergue*.9,zv),(l-1.5,c*vergue*.6,z),.035) for c in (1,-1)]
def pavois(l,z,h): tube((l,0,z),(l,0,z+h),.07,"bois",6)

# ---- les navires ----
def tramp():
    C=Coque(118,16,6.2,6.6,2.4,1.4,plein=.60,elan=1.6,voute=5.5,garde=1.05,gaillard=(.80,2.1),dunette=(-.77,2.0)); C.pose(); helice(C,-53,-4.1,2.2); safran(-54.6,-6.3,-.4,2.6); ancre(C,53,6.9); gaillard(C,51)
    d=C.pont(0); boite(4,0,d,21,14.6,2.6,"bois_"); hublots(-5,13,d+1.5,7.3,1.9); boite(4,0,d+2.6,23,15.6,.22,"pont"); cadre(4,22.6,15.4,d+2.8)
    z=d+2.8; boite(8,0,z,11,10.6,2.5,"blanc"); hublots(3.6,12.6,z+1.4,5.3,1.7); fenetres(13.5,z+.95,8.6,6,.8); porte(4.4,5.3,z); boite(8.6,0,z+2.5,12.4,13.6,.2,"pont"); cadre(8.6,12.2,13.4,z+2.7)
    z+=2.7; boite(9,0,z,6.6,8,2.4,"bois_"); fenetres(12.35,z+1.05,7.4,7,.95); fen_cote(6.2,12,z+1.05,4.0,4); boite(9,0,z+2.4,7.6,9.4,.18,"toile"); boite(10,0,z,3,15.8,1.1,"bois_"); rambarde([(6,-4.4),(12.4,-4.4),(12.4,4.4),(6,4.4)],z+2.6,ferme=True); tube((9.6,0,z+2.6),(9.6,0,z+4),.3,"laiton",8)
    zc=d+2.8; boite(-2.6,0,zc,8.4,9.4,1.5,"bois_"); cheminee(-2,zc+1.4,10.4,1.75,"noir","rouge",.035); [manche(x,b,zc+1.4,3.4,.55) for x,b in ((1.4,3.4),(-5.6,3.2),(-3,4.2))]; canot(-1.2,7.2,zc+1.5); canot(5,7.4,zc+3.4,6.4)
    da=C.pont(-49); boite(-49,0,da,12,10.4,2.5,"bois_"); hublots(-54,-44,da+1.4,5.2,2); cadre(-49,11.6,10.2,da+2.5); boite(-52,0,da+2.5,4.6,4,2,"blanc"); manche(-45.5,2.4,da+2.5,2.2); piece(-56,C.pont(-55)+1.4,.85,-1); ovale(-56,0,C.pont(-55),2.2,2.2,1.4,"gris",18)
    for l in (41,24,-15,-35): ecoutille(l if l!=24 else 22.5,C.pont(l),9.5,6)
    mat_charge(C,32,24,(1,-1)); mat_charge(C,-26,23,(1,-1)); [manche(l,4.6,C.pont(l),2.4,.45) for l in (30,-24)]
    etais([((32,0,23.6),(57,0,C.livet(.97))),((-26,0,22.6),(-57,0,C.livet(-.96))),((32,0,23.4),(-26,0,22.4)),((32,0,17),(12,0,d+7.5)),((-26,0,17),(-6,0,zc+7))]); rambarde([(47,-7),(49,-6),(57,-1.2)],C.pont(53)+1,mat="acier"); rambarde([(47,7),(49,6),(57,1.2)],C.pont(53)+1,mat="acier"); pavois(-57.6,C.livet(-1)-.4,5.5)
def cargo_guerre(cam=False):
    L=130 if cam else 134; e=L/134; C=Coque(L,17.5*e,7.6,7.6,3.0,1.0,plein=.66,elan=6.5,voute=4,garde=1.05); C.pose(); helice(C,-60*e,-4.7,2.5); safran(-63.5*e,-7.2,-.6,2.8); ancre(C,60*e,7.4); gaillard(C,57*e)
    d=C.pont(0); m="gris"; boite(1.6,0,d,21,14.8,2.5,m); hublots(-7,10,d+1.45,7.4,1.8); porte(-4,7.4,d); porte(6,7.4,d); boite(1.6,0,d+2.5,22.6,16.4,.2,"pont"); cadre(1.6,22.2,16.2,d+2.7,m)
    z=d+2.7; boite(2.4,0,z,16.4,13,2.5,m); hublots(-4,9,z+1.45,6.5,1.7); fenetres(10.65,z+1,11,7,.75); boite(2.6,0,z+2.5,17.6,15,.2,"pont"); cadre(2.6,17.2,14.8,z+2.7,m)
    z+=2.7; boite(4.6,0,z,10.6,11,2.45,m); fenetres(9.95,z+1.05,10.2,9,.95); fen_cote(3,9.4,z+1.05,5.5,4); boite(5,0,z+2.45,11.6,16.8,.2,"pont"); boite(8.6,0,z+2.65,3.2,16.8,1.15,m); boite(5.6,0,z+2.65,3.4,4.2,2.2,m); fenetres(7.35,z+3.6,3.8,4,.8); cadre(4,9,15,z+2.65,m); [ovale(9,c*7.6,z+2.65,1.5,1.5,1.2,m,14) for c in (1,-1)]
    cheminee(-3.6,z,7.6,2.05,m,None,.02,1.8); [manche(x,b,z,3,.5,m) for x,b in ((-.6,4.2),(-6.8,3.6))]; canot(-3.4,7.8,d+5.3); canot(5,8.0,d+5.3); [oerlikon(x,6.4,z+.1) for x in (-.4,)]
    da=C.pont(-57*e); boite(-57*e,0,da,9.6,11,2.6,m); hublots(-61*e,-53*e,da+1.4,5.5,2); cadre(-57*e,10,11,da+2.6,m); ovale(-59.5*e,0,da+2.6,2.9,2.9,1.3,m,20); piece(-59.5*e,da+3.9,1,-1); oerlikon(-54*e,3.8,da+2.7)
    piece(61*e,C.pont(61*e)+1.6,.8,1); ovale(61*e,0,C.pont(61*e),2,2,1.6,m,16)
    if not cam:
        for l in (53,35,17,-16,-36): ecoutille(l,C.pont(l),9.5,6)
        mat_charge(C,46,24,(1,-1),mat=m); mat_charge(C,26,24,(1,-1),mat=m); mat_charge(C,-26,24,(1,-1),mat=m); radeaux(-22,6.4,C.pont(-22)); radeaux(30,6.4,C.pont(30)); etais([((46,0,23.6),(66,0,C.livet(.97))),((46,0,23),(26,0,23)),((-26,0,23.6),(-65,0,C.livet(-.96))),((26,0,18),(10,0,z+3))])
        [boite(l,c*3.4,C.pont(l)+1.4,5.6,2.2,1.9,"toile") for l,c in ((16,1),(16,-1),(-37,1),(-15,-1))]
    else:
        for l in (-16,-38,20): ecoutille(l,C.pont(l),9,6)
        mat_charge(C,24,22,(-1,),mat=m); mat_charge(C,-28,22,(1,-1),mat=m); zc=12.4                              # catapulte et chasseur
        for l in range(33,60,4): [tube((l,c*1.3,C.pont(l)),(l,c*1.3,zc),.18,m,6) for c in (1,-1)]; fil((l,-1.3,C.pont(l)+1),(l+4,-1.3,zc),.09); fil((l,1.3,C.pont(l)+1),(l+4,1.3,zc),.09)
        [boite(45.5,c*1.3,zc,28,.45,.5,m) for c in (1,-1)]; chasseur(46,0,zc+.35); etais([((24,0,21.6),(62,0,C.livet(.95))),((-28,0,21.6),(-62,0,C.livet(-.95)))])
    pavois(-L*.485,C.livet(-1)-.5,6)
def chasseur(l,b,z,k=1.0):
    tube((l-4.2*k,b,z+.9),(l+2.6*k,b,z+1.1),.16*k,"kaki",12,.55*k); tube((l+2.6*k,b,z+1.1),(l+3.9*k,b,z+1.05),.55*k,"kaki",12,.2*k); tube((l-1.5*k,b,z+1.4),(l+.9*k,b,z+1.55),.3*k,"verre",8,.35*k); boite(l+.7*k,b,z+.75,2.1*k,11.5*k,.2,"kaki",av=.3,ar=.3); boite(l-3.9*k,b,z+.95,1.1*k,3.8*k,.12,"kaki"); boite(l-3.9*k,b,z+1,1.3*k,.12,1.6*k,"kaki",av=.6); [tube((l+1.2*k,b+c*1.4*k,z+.8),(l+1.3*k,b+c*1.4*k,z-.1),.12,"noir",6) for c in (1,-1)]
def tanker():
    C=Coque(152,21,5.0,8.4,3.4,2.4,plein=.68,elan=7,voute=5,garde=.35,gaillard=(.80,2.3),dunette=(-.56,2.3)); C.pose(); helice(C,-68,-5.2,2.7); safran(-72,-8,-.6,3); ancre(C,69,7.8); gaillard(C,66); m="gris"; d=C.pont(0)
    rambarde([(-41,-10.3),(60,-10.2)],d,mat=m); rambarde([(-41,10.3),(60,10.2)],d,mat=m)
    boite(13,0,d,11,15,3,m); hublots(8.4,17.6,d+1.7,7.5,1.7); boite(13,0,d+3,12.4,17,.2,"pont"); cadre(13,12.2,16.8,d+3.2,m); z=d+3.2; boite(13.4,0,z,10.4,13.6,2.7,"clair"); hublots(9,17.6,z+1.5,6.8,1.7); fenetres(18.65,z+1.1,12,7,.8); boite(13.4,0,z+2.7,11.6,15.6,.2,"pont"); cadre(13.4,11.4,15.4,z+2.9,m); z+=2.9; boite(14.6,0,z,8,11.6,2.5,"clair"); fenetres(18.65,z+1.1,11,10,.95); fen_cote(11.6,18,z+1.1,5.8,4); boite(14.8,0,z+2.5,9,20.4,.2,"pont"); boite(17.6,0,z+2.7,3,20.4,1.1,m); [ovale(17.6,c*9.6,z+2.7,1.5,1.5,1.2,m,14) for c in (1,-1)]; canot(11,8.9,d+5.5,6.6); mat_signal(15,z+2.5,24,m,vergue=4)
    da=C.pont(-58); boite(-57.5,0,da,29,16.6,2.7,m); hublots(-70,-44.5,da+1.5,8.3,1.9); porte(-50,8.3,da); boite(-57.5,0,da+2.7,30.6,18.4,.2,"pont"); cadre(-57.5,30.2,18.2,da+2.9,m); z=da+2.9; boite(-58.5,0,z,20,13,2.6,"clair"); hublots(-67,-50,z+1.5,6.5,1.9); boite(-58.5,0,z+2.6,21,14.4,.2,"pont"); cadre(-58.5,20.6,14.2,z+2.8,m); cheminee(-62,z+2.7,21.4-z-2.7,2.7,"noir","rouge",.03,2.2); [manche(x,b,z+2.7,3,.6,m) for x,b in ((-56.6,3.4),(-67,3.6),(-54,4.6))]; canot(-56,9.2,z+2.6,8); canot(-65.5,8.4,z+2.6,7); ovale(-72.5,0,da+2.9,2.6,2.6,1.2,m,18); piece(-72.5,da+4.1,1,-1); oerlikon(-50,5.6,z+2.8)
    zc=d+2.4                                                       # passerelle volante, tuyaux, vannes
    boite(-17,0,zc,49,1.8,.18,"bois"); boite(39,0,zc,40,1.8,.18,"bois"); [rambarde([(a,c*.9),(b,c*.9)],zc+.1,mat=m) for a,b in ((-41,7),(20,59)) for c in (1,-1)]; [tube((l,c*.8,d),(l,c*.8,zc),.12,m,6) for l in list(range(-40,8,6))+list(range(20,60,6)) for c in (1,-1)]
    [tube((-41,b,d+.6),(60,b,d+.6),.26,"rouille",8) for b in (-2.6,-3.4,2.6,3.4)]; [(tube((l,-8.6,d+.75),(l,8.6,d+.75),.22,"rouille",8),[ovale(l+3,c*5.6,d,1.0,1.0,.8,"acier",12) for c in (1,-1)],[tube((l+1,c*7.4,d),(l+1,c*7.4,d+1.3),.13,"rouge",6) for c in (1,-1)]) for l in range(-38,60,8) if not 5<l<21]
    for l in (52,-27): tube((l,0,d),(l,0,17),.3,m,10,.16); [(tube((l+.4,c*1,d+2.6),(l+8,c*2.2,d+5.4),.15,m,8),fil((l+8,c*2.2,d+5.4),(l,0,15.6))) for c in (1,-1)]; [fil((l,0,15.8),(l+q,c*9.8,d+.4),.05) for c in (1,-1) for q in (-2.4,2.4)]
    etais([((52,0,16.8),(74,0,C.livet(.97))),((52,0,16.6),(15,0,23.6)),((15,0,23.4),(-27,0,16.6)),((-27,0,16.4),(-56,0,z+4))]); piece(71,C.pont(71)+1.4,.8,1); ovale(71,0,C.pont(71),2,2,1.4,m,16); pavois(-73.6,C.livet(-1)-.2,6)
def troop():
    C=Coque(190,23,10.6,8.8,3.4,1.6,plein=.50,elan=9,voute=8,garde=1.1,gaillard=(.72,.0)); C.pose(); helice(C,-82,-5.4,2.7,2,4); safran(-88,-8.4,-.6,3.6); ancre(C,86,9.6); gaillard(C,80); hublots(-78,80,7.6,lambda l:C.bord(l,7.6),2.5,.22); hublots(-70,72,5.0,lambda l:C.bord(l,5.0),2.5,.22); m="gris"; d=C.pont(0)
    boite(0,0,d,118,20.6,3.2,m,av=1); fen_cote(-56,57,d+1.3,10.3,34,1.2); boite(0,0,d+3.2,119,22.4,.2,"pont"); rambarde([(-59,-11),(59,-11)],d+3.4,mat=m); rambarde([(-59,11),(59,11)],d+3.4,mat=m); z=d+3.4; boite(2,0,z,104,19,3.1,m,av=1); fen_cote(-48,52,z+1.2,9.5,32,1.2); boite(2,0,z+3.1,105,22.4,.2,"pont"); rambarde([(-50,-11),(54,-11)],z+3.3,mat=m); rambarde([(-50,11),(54,11)],z+3.3,mat=m)
    z+=3.3; boite(6,0,z,84,16,2.8,"clair",av=1); hublots(-34,46,z+1.6,8,2.3); boite(6,0,z+2.8,85,17.6,.2,"pont"); z+=3.0; boite(38,0,z,14,15.4,2.7,"clair",av=.6); fenetres(44.8,z+1.2,14.4,12,1); fen_cote(33,44,z+1.2,7.7,6); boite(39,0,z+2.7,13,24,.2,"pont"); boite(44,0,z+2.9,2.6,24,1.1,m); boite(39,0,z+2.9,5,6,2.2,m); fenetres(41.55,z+3.8,5.4,5,.9)
    for l in (16,-14): cheminee(l,z-.1,33.2-z,3.6,"noir","rouge",.06,2.7); [manche(l+q,b,z,3.2,.62,"clair") for q,b in ((6,3.4),(-6,3.4),(6.5,6),(-6.5,6))]
    for l in (27,15.5,4,-7.5,-19,-30.5): canot(l,10.4,z+.3,9)
    [oerlikon(l,7,z) for l in (-34,10)]
    da=C.pont(-72); boite(-72,0,da,18,16,3,m); hublots(-80,-64,da+1.6,8,2); cadre(-72,17.6,15.6,da+3,m); ovale(-78,0,da+3,3,3,1,m,18); piece(-78,da+4,1.2,-1); [ecoutille(l,C.pont(l),8,6) for l in (76,-60)]; mat_signal(68,C.pont(68),38,m,vergue=4,cote=.42); mat_signal(-64,C.pont(-64),36,m,vergue=3,cote=.4)
    for l in (68,-64):
        for d_ in (1,-1): [(tube((l+d_*.6,c*1.6,C.pont(l)+2),(l+d_*9,c*2.6,C.pont(l)+6),.18,m,8),fil((l+d_*9,c*2.6,C.pont(l)+6),(l,0,C.pont(l)+17))) for c in (1,-1)]
    etais([((68,0,37),(93,0,C.livet(.98))),((68,0,37),(-64,0,35)),((-64,0,35),(-92,0,C.livet(-.97)))]); pavois(-91.5,C.livet(-1)-.4,6.5)
def cve():
    C=Coque(151,22,10.6,7.6,1.4,.6,plein=.60,elan=6,voute=4,garde=.6); C.pose(); helice(C,-68,-4.8,2.5); safran(-71.5,-7.2,-.6,2.8); ancre(C,66,9); hublots(-60,60,7.4,lambda l:C.bord(l,7.4),3); m="bleu"; boite(-2,0,9.6,122,18.6,4.4,"sombre"); fen_cote(-58,54,11.2,9.3,13,2.0)
    boite(0,0,14.0,146,25,.9,m); boite(0,0,14.9,146.4,25.4,.35,"pontvol"); [boite(l,c*12.9,14.2,1.0,1.5,.5,"acier") for l in range(-68,72,5) for c in (1,-1)]; [(tube((l,c*9,8.5),(l,c*11.8,14.0),.25,m,6),tube((l,c*11.9,10),(l,c*11.9,14.0),.2,m,6)) for l in list(range(-70,-58,4))+list(range(58,72,4)) for c in (1,-1)]
    [(boite(l,c*13.2,12.4,5.6,3,.3,"acier"),boite(l,c*14.6,12.7,5.6,.15,1.1,m)) for l in (-52,-34,-14,8,28,48) for c in (1,-1)]; [oerlikon(l,13.2,12.7,m) for l in (-52,-34,-14,8,28,48)]; [piece(-69,9.8,1,-1,m,b=c*7) for c in (1,-1)]
    boite(24,11,15.2,12,4,3.8,m); hublots(19,29,17.3,0,2.4); fenetres(30.05,17.2,3.4,4,.9,b=11); boite(24.6,11,19,8.6,4.8,.2,"pont"); boite(25,11,19.2,7,3.4,2.4,m); fenetres(28.55,20.2,3,4,.9,b=11); boite(25,11,21.6,7.6,4.4,1,m); tube((22,11,19),(22,11,29.6),.4,m,10); tube((22,11,29.4),(22,11,34),.16,m,8,.08); boite(22,11,29.6,3.4,2.2,.3,"acier"); boite(22.4,11,30,.3,4.6,1.7,"acier"); tube((22,8.4,27),(22,13.6,27),.09,m,6); [fil((22,11,29),(22+q,11+b,19),.05) for q in (-3,3) for b in (-1.6,1.6)]
    [chasseur(l,b,16.0,1.05) for l,b in ((-54,-5),(-52,5.5),(-41,-5.5),(-39,5),(-28,-5),(-26,5.5))]; [boite(-60+i*4,0,15.27,.3,22,.03,"acier") for i in range(9)]; pavois(-74,14.8,6.5)
def battleship():
    C=Coque(187,30,6.4,9.2,2.4,-.6,plein=.46,elan=3,voute=6,garde=.25,fin=1.9); C.pose(); helice(C,-80,-5.8,2.9,2,5); safran(-86,-8.6,-1,4.4); ancre(C,85,6.8); gaillard(C,82); m="gris"; d=C.pont(0); hublots(-70,76,4.6,lambda l:C.bord(l,4.6),3.4,.2)
    rambarde([(-84,-9),(-40,-14)],C.pont(-60),mat=m); rambarde([(-84,9),(-40,14)],C.pont(-60),mat=m); rambarde([(40,-14),(82,-6.5)],C.pont(62),mat=m); rambarde([(40,14),(82,6.5)],C.pont(62),mat=m)
    boite(0,0,d,88,25,3,m,av=3,ar=2); boite(0,0,d+3,89,26,.2,"pontbois"); [ (tube((l,c*12.6,d+1.5),(l+4.5*(1 if l>0 else -1),c*16,d+1.8),.22,m,10,.15),ovale(l,c*12.3,d+.4,1.7,1.7,2.4,m,16)) for l in (30,22,14,6,-4,-12) for c in (1,-1)]; dd=d+3.2
    tourelle(55,C.pont(55)+1.8,13,10.6,3.4,1,2,12,3.2,.62); ovale(37,0,dd,5.6,5.6,2.6,m,30); tourelle(37,dd+2.6,13,10.6,3.4,1,2,12,3.2,.62); tourelle(-64,C.pont(-64)+1.8,13,10.6,3.4,-1,2,12,3.2,.62); ovale(-46,0,dd,5.6,5.6,2.6,m,30); tourelle(-46,dd+2.6,13,10.6,3.4,-1,2,12,3.2,.62)
    ovale(24,0,dd,5,5.2,8.6,m,26); boite(18,0,dd,14,13,4.6,m,av=1); boite(17,0,dd+4.6,13,15,.2,"pont"); boite(17.6,0,dd+4.8,9.6,10.6,4.2,m,av=.6); fenetres(22.45,dd+7.2,9.6,9,.9); boite(17.6,0,dd+9,11,13,.2,"pont"); boite(17.8,0,dd+9.2,8,8.4,4,m,av=.8); fenetres(21.4,dd+11.4,7.6,8,.9); boite(17.8,0,dd+13.2,9,10,.25,"pont"); boite(18,0,dd+13.4,6,6.4,3.6,m,av=.5); fenetres(21.05,dd+15.4,5.8,7,.9); boite(18,0,dd+17,7,7.6,.2,"pont"); ovale(18.4,0,dd+17.2,2.4,2.4,1.8,m,18); boite(18.4,0,dd+18.6,1.4,8.6,1.2,m); boite(19.4,0,dd+6,5,5,2.4,m); boite(19.4,0,dd+7,1.3,8,1.1,m)
    tube((13,0,dd+9),(13,0,36),.55,m,12); [tube((9,c*3.6,dd+4.6),(13,0,30),.38,m,10) for c in (1,-1)]; boite(13,0,30,4.4,4.8,2.2,m); fenetres(15.25,31,4.2,5,.8); tube((13,0,32),(13,0,46),.22,m,8,.1); tube((13,-5,38),(13,5,38),.1,m,6)
    cheminee(-3,dd,19.4,4.4,m,None,.0,3.3); [manche(l,b,dd,3.4,.7,m) for l,b in ((5,5),(-10,5),(4,8))]; boite(-20,0,dd,13,12,4.6,m); boite(-20,0,dd+4.6,14,13,.2,"pont"); boite(-21,0,dd+4.8,7,7,3.6,m); boite(-22,0,dd+8.6,1.3,7.6,1.1,m); tube((-26,0,dd),(-26,0,31),.45,m,12); [tube((-30,c*3,dd),(-26,0,25),.32,m,8) for c in (1,-1)]; tube((-26,0,31),(-26,0,40),.18,m,8,.08); boite(-26,0,26,3.4,3.8,1.6,m); [canot(l,8.6,dd+1,9) for l in (-2,-12)]; [boite(l,c*9.6,dd,4.4,4,2.6,m) for l in (8,-26) for c in (1,-1)]; [(tube((l,c*(9.6+o),dd+2),(l+3.4,c*(11.4+o),dd+4),.14,m,8)) for l in (8,-26) for c in (1,-1) for o in (-.6,.6)]
    etais([((13,0,45),(90,0,C.livet(.96))),((13,0,45),(-26,0,39)),((-26,0,39),(-90,0,C.livet(-.96)))]); pavois(-90,C.livet(-1)-.2,6.5)
def cruiser():
    C=Coque(190,20,8.6,6.6,2.6,-.2,plein=.40,elan=9,voute=7,garde=.4,fin=1.75); C.pose(); helice(C,-82,-4.6,2.5,2,4); safran(-88,-6.4,-.6,3.6); ancre(C,86,8.6); gaillard(C,80); m="bleu"; d=C.pont(0); hublots(-78,80,6.6,lambda l:C.bord(l,6.6),2.8,.2); hublots(-60,60,4.2,lambda l:C.bord(l,4.2),2.8,.2)
    [rambarde([(a,c*(C.bord(a)-.2)),(b,c*(C.bord(b)-.2))],C.pont((a+b)/2),mat=m) for a,b in ((40,62),(62,84),(-40,-64),(-64,-86)) for c in (1,-1)]
    boite(0,0,d,78,15.4,2.7,m,av=1); hublots(-36,36,d+1.5,7.7,2.6); boite(0,0,d+2.7,79,17.4,.2,"pont"); dd=d+2.9; tourelle(64,C.pont(64)+1.4,8.6,7.2,2.8,1,2,8.6,2.2,.36); tourelle(50,C.pont(50)+4.4,8.6,7.2,2.8,1,2,8.6,2.2,.36); ovale(50,0,C.pont(50),3.8,3.8,3.2,m,24); tourelle(-64,C.pont(-64)+1.4,8.6,7.2,2.8,-1,2,8.6,2.2,.36); tourelle(-50,C.pont(-50)+4.4,8.6,7.2,2.8,-1,2,8.6,2.2,.36); ovale(-50,0,C.pont(-50),3.8,3.8,3.2,m,24)
    ovale(36,0,dd,4.8,5,6.4,m,24); boite(31,0,dd,11,10.4,6.4,m); fenetres(40.4,dd+4.4,4.6,4,.9); boite(32,0,dd+6.4,14.6,12.6,.2,"pont"); boite(32.6,0,dd+6.6,8.6,9,2.8,m,av=.4); fenetres(36.75,dd+7.8,8.4,9,.95); boite(32.6,0,dd+9.4,10,13.6,.2,"pont"); boite(35.6,0,dd+9.6,3,13.6,1.1,m); boite(31.6,0,dd+9.6,4,4,2.6,m); ovale(31.6,0,dd+12.2,1.7,1.7,1.4,m,16); boite(31.6,0,dd+12.7,1.0,5.6,.9,m); mat_signal(27,dd,40,m,True,5,.4)
    for l,r in ((20,2.7),(5,2.7),(-10,2.5)): cheminee(l,dd,26.4-dd,r,m,None,.09,2.1)
    [manche(l,b,dd,2.6,.5,m) for l in (13,-3,-16) for b in (2.8,4.6)]; [piece(l,dd,.95,1,m,b=c*7.2) for l in (13,-2) for c in (1,-1)]; [canot(l,8.4,dd+1.2,8) for l in (6,-9)]; boite(-22,0,dd,12,13,6.4,m); boite(-22,0,dd+6.4,12.6,13.6,.2,"pont"); mat_signal(-29,dd,36,m,True,3.6,.36); boite(-36,0,dd,8,8.4,3.2,m); boite(-36,0,dd+3.2,1.1,5,.9,m); [oerlikon(l,5.8,dd,m) for l in (-34,)]
    etais([((27,0,39),(92,0,C.livet(.96))),((27,0,39),(-29,0,35)),((-29,0,35),(-92,0,C.livet(-.96)))]); pavois(-91.6,C.livet(-1)-.2,6)
def destroyer():
    C=Coque(98,9.6,3.6,3.0,1.6,-.3,plein=.34,elan=2.4,voute=3.2,garde=.12,fin=1.7,gaillard=(.36,2.2)); C.pose(); helice(C,-42,-2.0,1.4,2,2.0); safran(-45.6,-2.9,-.3,2); ancre(C,44,5.6); gaillard(C,41.5); m="clair"; hublots(19,44,4.6,lambda l:C.bord(l,4.6),1.9,.17); hublots(-40,15,2.4,lambda l:C.bord(l,2.4),2.4,.15); d=C.pont(0); dg=C.pont(24)
    [rambarde([(a,c*(C.bord(a)-.15)),(b,c*(C.bord(b)-.15))],C.pont((a+b)/2),mat=m) for a,b in ((-46,-30),(-30,-8),(-8,16),(20,34),(34,46)) for c in (1,-1)]
    boite(20,0,dg,10,7.6,2.4,m); hublots(16,24,dg+1.4,3.8,1.6); boite(20.4,0,dg+2.4,11.4,9,.18,"pont"); boite(21,0,dg+2.58,7.4,6.4,2.3,m,av=.3); fenetres(24.6,dg+3.6,6,7,.9); fen_cote(19,24,dg+3.6,3.2,4); boite(21,0,dg+4.88,8.6,9.4,.16,"toile"); rambarde([(17,-4.6),(25,-4.6),(25,4.6),(17,4.6)],dg+5.0,mat=m,ferme=True); ovale(19,0,dg+5,1.1,1.1,2.1,m,14); ovale(19,0,dg+7.1,.8,.8,1.2,"toile",12); piece(33.6,C.pont(33.6),.95,1,m)
    for l in (9.5,3.2,-3.2,-9.4): cheminee(l,d,9.4,1.12,m,None,.02,.95)
    [manche(l,2.6,d,2.3,.42,m) for l in (13.6,6.3,0,-6.3,-13)]; [canot(l,4.2,d+1.6,6.6) for l in (5,-4.6)]; [ (boite(l,c*3,d+.5,1.2,1.2,.9,m),[tube((l-3,c*(3+q),d+1.3),(l+3.4,c*(3+q),d+1.3),.27,"acier",10) for q in (-.6,0,.6)]) for l in (-17.6,) for c in (1,-1)]; boite(-13,0,d,5,4.4,2.3,m); oerlikon(-13,0,d+2.4,m)
    boite(-31,0,C.pont(-31),12,6,2.3,m); hublots(-36,-26,C.pont(-31)+1.3,3,2); boite(-31,0,C.pont(-31)+2.3,12.8,7,.16,"pont"); cadre(-31,12.4,6.8,C.pont(-31)+2.4,m); piece(-28,C.pont(-31)+2.4,.8,-1,m); oerlikon(-34.6,1.9,C.pont(-31)+2.5,m); radeaux(-22.6,2.6,d); mat_signal(16.4,dg,25,m,False,3.2,.24); mat_signal(-24,C.pont(-24),14,m,False,1.6,.17)
    [(boite(-45.6,c*2.2,C.pont(-45),5,1.3,.5,"acier"),[tube((-47.4+i*1.1,c*1.6,C.pont(-45)+1),(-47.4+i*1.1,c*2.8,C.pont(-45)+1),.42,"noir",12) for i in range(5)]) for c in (1,-1)]; [tube((l,c*3.7,C.pont(l)),(l,c*4.1,C.pont(l)+1.5),.32,"noir",10) for l in (-39,-41) for c in (1,-1)]
    etais([((16.4,0,24.6),(47.4,0,C.livet(.97))),((16.4,0,24.4),(-24,0,13.7)),((-24,0,13.6),(-47,0,C.livet(-.96)))]); pavois(-47,C.livet(-1)-.1,5)
def corvette():
    C=Coque(63,10,3.7,4.2,2.0,.9,plein=.36,elan=3.4,voute=2.6,garde=.7,fin=1.9,gaillard=(.26,1.6)); C.pose(); helice(C,-26.6,-2.5,1.5); safran(-29,-3.8,-.3,1.8); ancre(C,27.4,5.4); gaillard(C,25.6); m="clair"; d=C.pont(0); dg=C.pont(14); hublots(9,27,4.4,lambda l:C.bord(l,4.4),2,.18); hublots(-20,7,2.4,lambda l:C.bord(l,2.4),2.6,.16)
    boite(4,0,d,17,7.6,2.4,m); hublots(-3.6,11,d+1.4,3.8,2); boite(5,0,d+2.4,17.6,8.6,.18,"pont"); z=d+2.6; boite(10,0,z,6.6,6.6,2.3,m); fenetres(13.35,z+1.05,6,6,.85); fen_cote(8.4,13,z+1.05,3.3,3); boite(10,0,z+2.3,7.6,9.4,.16,"pont"); boite(10.4,0,z+2.46,6.6,8.6,1.15,m); boite(10,0,z+2.5,2.4,2.6,2.0,m); fenetres(11.25,z+3.3,2.3,3,.8); ovale(6.6,0,z+2.46,1.05,1.05,2.6,m,14); ovale(6.6,0,z+5,.85,.85,1.3,"toile",14)
    ovale(20.4,0,dg-.2,2.3,2.3,1.5,m,20); piece(20.4,dg+1.3,.95,1,m); cheminee(-1.4,d+2.4,14.8-d-2.4,1.45,m,None,.03,1.3); [manche(l,b,d+2.4,2.3,.45,m) for l,b in ((2.2,2.6),(-4.4,2.4),(-3,3.2))]; canot(-5,4.6,d+2.5,6.4); radeaux(3.2,3.6,d+2.6); boite(-9,0,d,7,5.4,1.9,m); ovale(-11.6,0,d+1.9,1.7,1.7,1.5,m,16); piece(-11.6,d+3.3,.55,-1,m,False); boite(-19,0,C.pont(-19),6,3,1.2,"acier")
    mat_signal(4.4,z,21,m,False,2.6,.24); [(boite(-28.4,c*1.9,C.pont(-28),4.6,1.3,.5,"acier"),[tube((-30+i*1.1,c*1.3,C.pont(-28)+1),(-30+i*1.1,c*2.5,C.pont(-28)+1),.42,"noir",12) for i in range(4)]) for c in (1,-1)]; [tube((l,c*3.9,C.pont(l)),(l,c*4.3,C.pont(l)+1.6),.34,"noir",10) for l in (-15.5,-22) for c in (1,-1)]
    [rambarde([(a,c*(C.bord(a)-.1)),(b,c*(C.bord(b)-.1))],C.livet(((a+b)/2)/31.5),.7,mat=m) for a,b in ((-30,-18),(-18,-4),(16,24),(24,30)) for c in (1,-1)]; etais([((4.4,0,20.6),(30.6,0,C.livet(.97))),((4.4,0,20.4),(-30,0,C.livet(-.95)+3))]); pavois(-30.4,C.livet(-1)-.3,4.6)
def vedette():
    C=Coque(35,6,2.0,1.4,1.5,0,plein=.42,elan=2.4,voute=.5,garde=.12,fin=1.9); C.pose(pont="pontbois"); helice(C,-14.6,-.9,.7,2,1.3); safran(-16.2,-1.3,-.1,.8); m="clair"; d=C.pont(0); boite(1.6,0,d,11,3.8,1.4,m); hublots(-3,6,d+.8,1.9,1.6,.16); boite(4.4,0,d+1.4,4.4,3.6,1.9,m,av=.4); fenetres(6.45,d+2.25,3.3,4,.7); fen_cote(2.6,6,d+2.25,1.8,3,.7); boite(3.8,0,d+3.3,4,3.2,.1,"pont"); boite(5.2,0,d+3.4,.12,3.2,.9,m); ovale(-2.2,0,d+1.4,.62,.5,2.4,m,16); mat_signal(2,d+3.3,11,m,False,1.4,.1); piece(12.6,C.pont(12.6),.62,1,m); oerlikon(-6.4,0,d+.1,m); boite(-11,0,d,3,2.4,1,m); [tube((l,c*2.1,d),(l,c*2.4,d+1),.25,"noir",10) for l in (-9,-12,-14) for c in (1,-1)]
    [rambarde([(a,c*(C.bord(a)-.1)),(b,c*(C.bord(b)-.1))],d,.9,mat=m,pas=1.6) for a,b in ((-16,-6),(-6,6),(6,15)) for c in (1,-1)]; canot(-6.6,1.1,d+1.2,3.2,bache=False); pavois(-16.6,C.livet(-1)-.1,3.4)
def fisher():
    C=Coque(26,6,1.9,2.2,2.0,.9,plein=.36,elan=1.6,voute=1.8,garde=.75,fin=2.0); C.pose(pont="pontbois"); helice(C,-10.6,-1.4,.8); safran(-12,-2,-.2,.9); d=C.pont(0); boite(-6,0,d,6,3.6,2.2,"bois_"); fenetres(-2.95,d+1.2,3.2,4,.7); fen_cote(-5.4,-3.2,d+1.2,1.8,2,.7); boite(-5.8,0,d+2.2,6.6,4.2,.14,"toile"); tube((-8.6,0,d+2.2),(-8.7,0,6.2),.45,"noir",14); tube((-8.64,0,4.8),(-8.66,0,5.4),.47,"rouge",14); ecoutille(3.4,d,3.4,2.4); treuil(-1.2,.8,d); canot(-9.6,0.01,d+2.4,3.2,bache=False)
    tube((5,0,d),(5,0,13),.17,"bois",10,.09); tube((5,.1,d+1.6),(-.8,.6,d+6.4),.1,"bois",8); fil((-.8,.6,d+6.4),(5,0,11)); tube((-11,0,C.pont(-11)),(-11,0,8),.12,"bois",8,.07); [fil((5,0,11.6),(5+q,c*2.5,C.livet(.35)),.035) for q in (-1.4,1.2) for c in (1,-1)]; etais([((5,0,12.6),(12.6,0,C.livet(.95))),((5,0,12.4),(-11,0,7.8))]); [(tube((l,c*2.6,d+.9),(l-1.0,c*2.7,d+2.6),.09,"rouille",6),tube((l+1.4,c*2.6,d+.9),(l,c*2.7,d+2.6),.09,"rouille",6)) for l in (7,-9.2) for c in (1,)]; boite(1,-1.8,d,2.4,1.2,.8,"toile"); pavois(-12.2,C.livet(-1)-.2,2.8)
def uboat():
    C=Coque(67,4.9,1.45,4.4,.7,-.35,plein=.34,elan=1.6,voute=2,garde=.02,fin=1.8); C.pose(pont="pontbois"); helice(C,-29,-2.6,.9,2,1.6); safran(-31.5,-3.6,-.6,1.6); [(tube((l-9,c*2.3,-1.0),(l+9,c*2.3,-1.0),1.2,"coque",14),tube((l+9,c*2.3,-1.0),(l+17,c*1.5,-1.0),1.2,"coque",14,.2),tube((l-9,c*2.3,-1.0),(l-17,c*1.5,-1.0),1.2,"coque",14,.2)) for l in (0,) for c in (1,-1)]; m="gris"; d=1.45
    [boite(-24+i*1.6,c*(C.bord(-24+i*1.6,1.0)+.0),.95,.8,.08,.16,"noir") for i in range(30) for c in (1,-1)]; ovale(2.4,0,d,2.7,1.35,3.0,m,28); ovale(2.4,0,d+2.7,2.95,1.6,.55,m,28); ovale(2.4,0,d+3.0,2.6,1.25,.3,"caout",24); ovale(2.6,0,d+1.5,2.78,1.45,.14,m,28)
    ovale(-2.2,0,d+1.85,2.4,1.55,.18,"pontbois",24); [tube((-2.2+x,b,d),(-2.2+x,b,d+1.9),.1,m,8) for x in (-1.8,.4) for b in (-1,1)]; rambarde([(-.2,-1.5),(-2.4,-1.55),(-4.4,-.8),(-4.4,.8),(-2.4,1.55),(-.2,1.5)],d+2,.95,m,pas=1); tube((-2.4,0,d+2),(-2.4,0,d+3),.14,m,8); tube((-3.0,0,d+3.05),(-.6,0,d+3.5),.07,"noir",6)
    tube((3.0,0,d+2.6),(3.0,0,8.5),.13,m,10); tube((1.7,0,d+2.6),(1.7,0,7.4),.12,m,10,.05); fil((3.2,0,d+3.4),(32,0,C.livet(.96)),.04); fil((1.2,0,d+3.4),(-31,0,C.livet(-.94)),.04); tube((13.6,0,d),(13.6,0,d+1.1),.4,m,10); tube((12.8,0,d+1.25),(17,0,d+1.55),.13,m,8,.09); boite(13.4,0,d+1,1.2,.5,.5,"acier"); rambarde([(6,-1.6),(28,-.7)],d,.8,m,pas=3); rambarde([(6,1.6),(28,.7)],d,.8,m,pas=3); pavois(-5.2,d,3.2)
    [ (tube((3+q,b,d+3.0),(3+q,b,d+3.85),.2,"caout",8),tube((3+q,b,d+3.85),(3+q,b,d+4.12),.14,"chair",8)) for q,b in ((1.2,.5),(1.2,-.5),(-.8,.7)) ]
NAV=dict(tramp=tramp,liberty=cargo_guerre,cam=lambda:cargo_guerre(True),tanker=tanker,troop=troop,cve=cve,battleship=battleship,cruiser=cruiser,destroyer=destroyer,corvette=corvette,vedette=vedette,fisher=fisher,uboat=uboat)
COQUE=dict(tramp="noir",liberty="gris",tanker="gris",troop="sombre",cve="bleu",cam="gris",battleship="gris",cruiser="bleu",destroyer="clair",corvette="clair",vedette="clair",fisher="noir",uboat="sombre")
ROUILLE=dict(tramp=1.0,liberty=.85,tanker=1.0,troop=.5,cve=.5,cam=.7,battleship=.35,cruiser=.35,destroyer=.5,corvette=.75,vedette=.3,fisher=1.0,uboat=.8)

# ---- matières : peinture passée, coulures de rouille, tôles, carène rouge ----
def matiere(nom,nav):
    m=bpy.data.materials.new(nom); t=m.node_tree; N,K=t.nodes,t.links; bsdf=N["Principled BSDF"]
    base={"coque":COQUE[nav],"bois_":"chamois" if nav in("tramp","fisher") else "bois","kaki":"toile","pontvol":"acier","pontbois":"bois","chair":"chaloupe","carene":"rouge"}.get(nom,nom); c=TINTES[base]
    if nom=="kaki": c=(.075,.085,.06)
    if nom=="pontvol": c=(.07,.085,.10)
    if nom=="pontbois": c=(.20,.165,.12)
    if nom=="verre": bsdf.inputs["Base Color"].default_value=(*c,1); bsdf.inputs["Roughness"].default_value=.12; bsdf.inputs["IOR"].default_value=1.6; return m
    co=N.new("ShaderNodeTexCoord"); sep=N.new("ShaderNodeSeparateXYZ"); K.new(co.outputs["Object"],sep.inputs[0]); R=ROUILLE[nav]
    def bruit(sx,sy,sz,sc,det=4,rough=.55):
        mp=N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(sx,sy,sz); K.new(co.outputs["Object"],mp.inputs["Vector"]); n=N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value=sc; n.inputs["Detail"].default_value=det; n.inputs["Roughness"].default_value=rough; K.new(mp.outputs["Vector"],n.inputs["Vector"]); return n.outputs["Factor"]
    def plage(v,a,b,x=0,y=1): r=N.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value=a; r.inputs["From Max"].default_value=b; r.inputs["To Min"].default_value=x; r.inputs["To Max"].default_value=y; K.new(v,r.inputs["Value"]); return r.outputs["Result"]
    def fois(a,b,op="MULTIPLY"):
        q=N.new("ShaderNodeMath"); q.operation=op; q.use_clamp=True
        for i,v in enumerate((a,b)):
            if isinstance(v,(int,float)): q.inputs[i].default_value=v
            else: K.new(v,q.inputs[i])
        return q.outputs["Value"]
    def melange(f,a,b,mode="MIX"):
        x=N.new("ShaderNodeMix"); x.data_type="RGBA"; x.blend_type=mode; e=[i for i in x.inputs if i.type=="RGBA"]; 
        if isinstance(f,(int,float)): x.inputs[0].default_value=f
        else: K.new(f,x.inputs[0])
        for s,v in zip(e,(a,b)):
            if isinstance(v,tuple): s.default_value=(*v,1)
            else: K.new(v,s)
        return [o for o in x.outputs if o.type=="RGBA"][0]
    larges=bruit(1,1,1.6,.16); fins=bruit(1,1,1,1.6,6); col=melange(plage(larges,.32,.68),tuple(v*.74 for v in c),tuple(min(1,v*1.22) for v in c)); col=melange(fois(plage(fins,.45,.75),.35),col,tuple(min(1,v*1.5+.02) for v in c))
    if nom not in("noir","caout","laiton","toile","pont","pontvol","bois"):
        coul=bruit(1.0,1.0,.05,1.15,5,.62); tache=bruit(1,1,1,.55,6,.6); f=fois(plage(coul,.555,.70),plage(tache,.42,.62)); 
        if nom=="coque":
            haut=plage(sep.outputs["Z"],7.5,1.0,.35,1.0); f=fois(fois(f,haut),1.25*R,"MULTIPLY")
            ligne=fois(plage(sep.outputs["Z"],2.4,.5),plage(bruit(1,1,.35,.8,5),.38,.62)); f=fois(f,fois(ligne,.75*R),"ADD")
        else: f=fois(f,.55*R)
        rou=melange(plage(fins,.3,.7),(.085,.030,.014),(.26,.105,.042)); col=melange(f,col,rou)
    if nom=="coque":
        bas=plage(sep.outputs["Z"],.62,.50); rg=melange(plage(bruit(1,1,.3,.7,6),.35,.65),(.070,.014,.010),(.165,.032,.021)); rg=melange(plage(bruit(1,1,.6,1.1,6),.60,.76),rg,(.085,.09,.06)); 
        if nav=="uboat": rg=melange(plage(bruit(1,1,.3,.7,6),.35,.65),(.022,.025,.026),(.055,.055,.052))
        col=melange(bas,col,rg)
        sel=fois(fois(plage(sep.outputs["Z"],1.3,.7),plage(sep.outputs["Z"],-.5,.2)),plage(bruit(1,1,.2,1.6,5),.5,.66)); col=melange(fois(sel,.30),col,(.33,.34,.33))
        br=N.new("ShaderNodeTexBrick"); mp=N.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value=(pi/2,0,0); K.new(co.outputs["Object"],mp.inputs["Vector"]); K.new(mp.outputs["Vector"],br.inputs["Vector"]); br.inputs["Scale"].default_value=1; br.inputs["Brick Width"].default_value=7.5; br.inputs["Row Height"].default_value=1.75; br.inputs["Mortar Size"].default_value=.045; br.inputs["Mortar Smooth"].default_value=.5
        col=melange(fois(br.outputs["Factor"],.30),col,(.012,.012,.012)); h=fois(fois(br.outputs["Factor"],-1,"MULTIPLY"),fois(plage(larges,0,1),.4),"ADD"); bp=N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=.35; bp.inputs["Distance"].default_value=.10; K.new(larges,bp.inputs["Height"]); K.new(bp.outputs["Normal"],bsdf.inputs["Normal"])
    if nom in("pontbois","bois"):
        w=bruit(.05,5.5,1,1.4,3); col=melange(plage(w,.4,.62),col,tuple(v*.55 for v in c))
    K.new(col,bsdf.inputs["Base Color"]); K.new(plage(fins,.3,.7,.42,.78),bsdf.inputs["Roughness"])
    if nom=="laiton": bsdf.inputs["Metallic"].default_value=.9
    return m
def monte(nav):
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear(); random.seed(7); NAV[nav](); objs=[]
    for nom,(V,F) in M.items():
        me=bpy.data.meshes.new(nom); me.from_pydata(V,[],F); me.validate(); me.update(); o=bpy.data.objects.new(nom,me); bpy.context.collection.objects.link(o); me.materials.append(matiere(nom,nav)); me.shade_smooth(); me.set_sharp_from_angle(angle=.62); objs.append(o)
        if nom=="coque":                                           # soude les demi-sections, sinon une couture apparaît
            import bmesh; b=bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b,verts=b.verts,dist=.004); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=.8)
    return objs
def scene(samples=40):
    s=bpy.context.scene; s.render.engine="CYCLES"; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.max_bounces=4; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03; s.render.film_transparent=True; s.view_settings.view_transform="AgX"; s.view_settings.look="AgX - Medium High Contrast"; s.view_settings.exposure=.35; s.render.image_settings.file_format="PNG"; s.render.image_settings.color_mode="RGBA"; s.render.use_persistent_data=True; s.render.threads_mode="AUTO"
    w=bpy.data.worlds.new("ciel"); s.world=w; t=w.node_tree; bg=t.nodes["Background"]; tc=t.nodes.new("ShaderNodeTexCoord"); sp=t.nodes.new("ShaderNodeSeparateXYZ"); r=t.nodes.new("ShaderNodeValToRGB"); t.links.new(tc.outputs["Generated"],sp.inputs[0]); t.links.new(sp.outputs["Z"],r.inputs[0]); e=r.color_ramp.elements; e[0].position=.0; e[0].color=(.045,.075,.085,1); e[1].position=1; e[1].color=(.42,.55,.72,1); a=e.new(.02); a.color=(.78,.82,.82,1); t.links.new(r.outputs["Color"],bg.inputs["Color"]); bg.inputs["Strength"].default_value=.85
    L=bpy.data.lights.new("soleil","SUN"); L.energy=4.2; L.angle=.02; L.color=(1,.93,.82); so=bpy.data.objects.new("soleil",L); s.collection.objects.link(so); c=bpy.data.cameras.new("cam"); c.type="ORTHO"; c.clip_end=2000; co=bpy.data.objects.new("cam",c); s.collection.objects.link(co); s.camera=co; return s,co,so
def rendu(nav,dos,angles,samples=40,echelle=1.0):
    os.makedirs(dos,exist_ok=True); objs=monte(nav); s,cam,sol=scene(samples); k=PX[nav]*echelle/L_[nav]; P=[v for o in objs for v in (tuple(q.co) for q in o.data.vertices)]; zm=max(p[2] for p in P); zb=min(p[2] for p in P); info=[]
    for deg in angles:
        a=math.radians(deg); S,C=sin(a),cos(a); xs=[p[0]*S-p[1]*C for p in P]; x0,x1=min(xs)-.6,max(xs)+.6; W=math.ceil((x1-x0)*k); H=math.ceil((zm-zb+1.2)*k); cx=(x0+x1)/2; cz=(zm+zb)/2; d=Vector((C,S,0)); r=Vector((S,-C,0)); el=.012; vue=(d*cos(el)+Vector((0,0,-sin(el)))).normalized()
        cam.location=r*cx+Vector((0,0,cz))-vue*600; cam.rotation_euler=vue.to_track_quat("-Z","Y").to_euler(); m=max(W,H); cam.data.ortho_scale=m/k; s.render.resolution_x=W; s.render.resolution_y=H; s.render.resolution_percentage=100
        ls=(d*.78+r*.62+Vector((0,0,-.62))).normalized(); sol.rotation_euler=ls.to_track_quat("-Z","Y").to_euler(); f=f"{dos}/{nav}_{int(round(deg*10)):04d}.png"; s.render.filepath=f; bpy.ops.render.render(write_still=True)
        info.append(dict(a=deg,w=W,h=H,X0=W/2-cx*k,Y0=H/2+cz*k,k=k))
    import json; json.dump(info,open(f"{dos}/{nav}.json","w")); return info
def range_vues(src):                                               # PNG calculés -> img/navires/*.webp et js/navires-vues.js
    import json, glob
    from PIL import Image
    R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D=R+"/img/navires"; os.makedirs(D,exist_ok=True); [os.remove(f) for f in glob.glob(D+"/*.webp")]; V={}; tot=0
    for n in NAV:
        J=f"{src}/{n}.json"
        if not os.path.exists(J): continue
        I=json.load(open(J)); V[n]={"pas":I[1]["a"]-I[0]["a"],"k":round(I[0]["k"],4),"v":[[i["w"],i["h"],round(i["X0"],1),round(i["Y0"],1)] for i in I]}
        for j,i in enumerate(I): f=f"{D}/{n}-{j}.webp"; Image.open(f"{src}/{n}_{int(round(i['a']*10)):04d}.png").save(f,"WEBP",quality=80,alpha_quality=85,method=6); tot+=os.path.getsize(f)
    open(R+"/js/navires-vues.js","w").write('"use strict";\n// fait par outils/navires-3d.py : pour chaque navire, pas en degrés, pixels par mètre, puis [largeur, hauteur, x du centre, y de la flottaison] de chaque vue\nconst VUES='+json.dumps(V,separators=(",",":"))+";\n"); print(len(V),"navires,",round(tot/1e6,2),"Mo")
if __name__=="__main__" and sys.argv[1]=="range": range_vues(sys.argv[2])
if __name__=="__main__" and sys.argv[1]=="rendu":
    A=[float(x) for x in sys.argv[4].split(",")] if len(sys.argv)>4 else [i*7.5 for i in range(25)]
    rendu(sys.argv[2],sys.argv[3],A,int(os.environ.get("ECH","40")),float(os.environ.get("K","1")))
