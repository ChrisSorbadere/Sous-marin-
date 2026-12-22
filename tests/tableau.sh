#!/bin/bash
# Tableau des 15 scénarios : bash tests/tableau.sh [parties par case] [fichier]
N=${1:-24}; F=${2:-/tmp/tableau.jsonl}; : > $F
for s in meute duel survive scapa wolf coastal atlantic drumbeat river commando milchkuh minelay port biber v2; do for d in recrue officier as; do echo $s $d; done; done | xargs -P2 -L1 sh -c 'node tests/pilote.js . $0 $1 '$N' 100 >> '$F
node -e 'const D={};require("fs").readFileSync(process.argv[1],"utf8").trim().split("\n").map(JSON.parse).forEach(o=>(D[o.sc]=D[o.sc]||{})[o.diff]=o);for(const s in D)console.log(s.padEnd(10),["recrue","officier","as"].map(d=>{const o=D[s][d];return o?(o.win+"% "+o.medMin+"min "+JSON.stringify(o.why)+(o.stuck?" bloq"+o.stuck+":"+o.stuckKind:"")).padEnd(44):"-"}).join(" | "))' $F
