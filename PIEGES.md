# PIEGES — U-Boot

## À retenir
- [2026-12-22] Le U-Boot n'a pas de sonar actif : seuls les ennemis en chasse émettent. Faire plutôt : hydrophone et bruits perçus.
- [2026-12-22] Navires lents à tourner, avions rares. Faire plutôt : varier les situations, pas la vivacité.
- [2026-12-22] Un geste impossible doit s'accomplir ou s'expliquer. Faire plutôt : « Hisser » remonte de lui-même à 12 m puis hisse.
- [2026-12-22] Toute durée de simulation se date avec `G.t`, jamais `setTimeout` ni `Date.now`. Faire plutôt : `G.t + secondes`, sinon 4× et 8× faussent la règle.
- [2026-12-22] Même adresse web que les autres applis. Faire plutôt : clés `uboot_*` et caches `uboot-*` seulement, jamais `localStorage.clear()`.
- [2026-12-22] Pas de rechargement pendant une patrouille. Faire plutôt : bandeau au menu.
- [2026-12-23] L'accélération du temps ne se coupe jamais seule, même au contact. La lenteur réelle (plongée ~1 m/s) est voulue : c'est au joueur d'accélérer.
- [2026-12-23] « Alarm ! » : garder `vx_alarm.mp3` d'origine, seule prise. Traductions des voix : seulement dans la bande au-dessus des commandes, jamais sur la vue.
- [2026-12-23] Endurance d'un vrai type VII, à l'horloge du bord (1 h = 600 s simulées) : air 24 h, batterie plus de 50 h à Lente et 1 h 30 à Rapide. Ne pas s'en servir pour créer de la tension.
- [2026-12-23] Aucune réception radio en plongée. Faire plutôt : `radioDit` ou `radioReport`, qui gardent le message jusqu'à la surface.
- [2026-12-23] Aucun bandeau ni message par-dessus la carte (l'alerte « Repéré » gênait la lecture). Faire plutôt : en-tête coloré (`etatBord`).
- [2026-12-22] L'adresse https://chrissorbadere.github.io/Sous-marin-/ et la clé de signature de l'APK ne changent jamais.

## Pièges rencontrés
- [2026-12-23] Carte : le fond imprimé est mis en cache (`CARTE_CLE`). Toute nouvelle donnée fixe doit entrer dans la clé, sinon elle n'apparaît pas.
- [2026-12-23] Tir manuel : les navires sont dessinés environ 2,6 fois plus gros que leur angle réel. Ne jamais mesurer à l'écran un temps de passage étrave-poupe ; le chrono travaille sur la dérive du relèvement.
- [2026-12-23] `uboot_equipage` : deux groupes, `libre` et `camp`. Les avantages passent tous par `comp(id)`, nul si l'homme est blessé ou absent.
- [2026-12-23] Une image déjà en cache déclenche `onload` avant les scripts suivants : ne rien y utiliser qui soit déclaré plus loin (`BLOC`).
- [2026-12-23] Copie automatique : après une réinstallation, Android refuse d'écrire sur le fichier de l'installation précédente ; `autoCopie` en crée alors un daté. Ne jamais copier une carrière vide.
- [2026-12-23] Duel : le pilote gagnait en 1 minute en tirant à 210 m sur une cible ronde de 80 m. Coque réelle, armement à 250 m, passes et arrêts d'écoute (`c.passe`, `c.ecT`) vont ensemble : remesurer avec `tests/tableau.sh` si l'un change.
- [2026-12-23] Portraits : planche 3 × 2, ordre `ORDRE_POSTES`, recadrée par `outils/images-prepare.py`.
- [2026-12-22] Voix reçues en un seul enregistrement de 10 s : `outils/sons-prepare.sh` les découpe par réplique ; le sous-titre de `VOIX` doit dire exactement ce qui est prononcé.
- [2026-12-23] `nom.mp3` = son d'origine, `nom_b.mp3` = nouveau ; Chris choisit dans la liste des sons (`OPT.sons`). Par défaut : origine pour les événements, nouveau pour les boucles (`NEUF_DEFAUT`).
- [2026-12-23] La rotation du périscope était multipliée par la vitesse du temps (250°/s). Tout geste du joueur se compte en temps réel (`tournePeri`), pas dans `step`.
- [2026-12-23] Pilote automatique : un seuil d'air qui dépend de la profondeur le faisait osciller sans fin ; vérifier le pilote (TR=1) avant de toucher à l'équilibre.
- [2026-12-22] `js/capacitor.js` et tous les scripts partagent la même portée : une constante déclarée deux fois empêche le jeu de démarrer.
- [2026-12-22] Une voix absente de `sons/` n'est pas une erreur : elle est ignorée, le texte reste au journal.
- [2026-12-22] Les sons ont leur cache à part (`SONS_CACHE`) : sans l'augmenter, un son remplacé sous le même nom ne change pas sur le téléphone.
- [2026-12-22] Le filtre rouge de nuit fausse la couleur des pavillons : il est coupé dans la vue périscope.
- [2026-12-22] v76 : profondeur affichée 12 m alors que la vraie valeur dépassait 14 m, et bouton refusé sans explication.
