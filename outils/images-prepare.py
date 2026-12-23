#!/usr/bin/env python3
# Prépare les images fournies par Chris : python3 outils/images-prepare.py portrait.png paysage.jpg planche-cadran.png scene.jpg oculaire.jpg equipage.jpg
import sys, numpy as np, cv2
P,L,C,S,O,E=[cv2.imread(f) for f in sys.argv[1:7]]
def ecrit(n,im,q): cv2.imwrite(f"img/{n}.webp",im,[cv2.IMWRITE_WEBP_QUALITY,q])
ecrit("poste-portrait",P,74)
ecrit("poste-paysage",cv2.resize(L,(1500,1000),interpolation=cv2.INTER_AREA),74)
ecrit("zentrale",cv2.resize(S,(1080,1620),interpolation=cv2.INTER_AREA),74)
ecrit("periscope",cv2.resize(O,(1440,1440),interpolation=cv2.INTER_AREA),76)
# cadran : remis parfaitement rond, face de rayon 1, lunette jusqu'à 1,22 ; extérieur transparent
N=640; k=1.24*2/N; y,x=np.mgrid[0:N,0:N].astype(np.float32); X=(x-N/2+.5)*k; Y=(y-N/2+.5)*k; r=np.hypot(X,Y)+1e-6; ux,uy=X/r,Y/r
t=np.clip((r-1)/0.22,0,1.1)
rx=np.where(r<1,201*r,201+(251.5-201)*t); ry=np.where(r<1,205*r,205+(254-205)*t)
cx=np.where(r<1,257.5,257.5+(255.5-257.5)*t); cy=np.where(r<1,1100.5,1100.5-1*t)
im=cv2.remap(C,(cx+ux*rx).astype(np.float32),(cy+uy*ry).astype(np.float32),cv2.INTER_CUBIC)
a=np.clip((1.215-r)/k+.5,0,1)*255
ecrit("cadran",np.dstack([im,a.astype(np.uint8)]),84)
# équipage : six visages recadrés serré (centre x, centre y, côté, dans la planche 2496×1664), ordre de ORDRE_POSTES
F=[(415,330,600),(1260,330,560),(2085,335,560),(420,1140,560),(1240,1130,600),(2085,1140,560)]; T=256
g=np.zeros((2*T,3*T,3),np.uint8)
for i,(x,y,c) in enumerate(F):
    y0=max(0 if i<3 else 836,y-c//2); g[i//3*T:(i//3+1)*T,i%3*T:(i%3+1)*T]=cv2.resize(E[y0:y0+c,x-c//2:x-c//2+c],(T,T),interpolation=cv2.INTER_AREA)
ecrit("equipage",g,82)
