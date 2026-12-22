#!/bin/bash
# Prépare les sons fournis par Chris (réglages gardés pour pouvoir refaire) : bash outils/sons-prepare.sh <dossier reçu>
R=$1; S=sons; A=$R/zip/lot-a-ambiances; B=$R/zip/lot-b-combat-machine
e(){ ffmpeg -v error -y -i "$1" -ac 1 -ar 44100 -c:a libmp3lame -b:a 96k "$S/$2.mp3"; }
# boucles et sons nouveaux ou meilleurs que les anciens
for n in ambiance ambiance_silence diesel electrique helices helices_escorte mer_passerelle tempete; do e $A/$n.mp3 $n; done
for n in klaxon sonar_lointain explosion_moyenne explosion_lointaine grenade_clic coque_1 coque_2 manometre enigma; do e $B/$n.mp3 $n; done
# second enregistrement, joué en alternance avec l'ancien
for n in explosion torpille_impact naufrage ballast chasse torpille avion grenade_eau morse; do e $B/$n.mp3 ${n}_b; done
# voix : une réplique par fichier, silence retiré, son de compartiment en acier
v(){ local d; d=$(awk "BEGIN{print $3-$2}"); ffmpeg -v error -y -ss $2 -t $d -i "$1" -af "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.05,afade=t=in:d=0.03,areverse,highpass=f=130,lowpass=f=6500,equalizer=f=420:t=q:w=1.2:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=5:release=90:makeup=2,aecho=0.9:0.75:17|29|43:0.20|0.13|0.08,apad=pad_dur=0.12,alimiter=limit=0.89:level=0" -ac 1 -ar 44100 -c:a libmp3lame -b:a 112k "$S/vx_$4.mp3"; }
V1=$(ls $R/*Voix_3_1.mp3) V2=$(ls $R/*Voix_2.mp3) V3=$(ls $R/*Voix_3.mp3) V4=$(ls $R/*ElevenLabs*.mp3)
v $V1 0 0.88 ziel; v $V1 0 2.58 ziel800; v $V1 2.58 4.17 fertig; v $V1 4.17 4.98 feuer; v $V1 4.98 6.58 treffer; v $V1 6.58 8.18 fehlschuss; v $V1 8.18 10.6 alarm_2
v $V3 0 0.93 panik; v $V3 0.93 3.43 wassereinbruch; v $V3 3.43 4.88 zeit; v $V3 5.33 7.78 alarm_3; v $V3 7.78 10.44 station
v $V2 0 2.43 tiefe140; v $V2 2.43 4.33 druck; v $V2 4.33 5.73 lange; v $V2 6.23 8.62 alarm_4; v $V2 8.62 10.68 station_2
v $V4 0 3.6 alarm_5
