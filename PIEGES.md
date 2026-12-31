# PIEGES — U-Boot

## À retenir
- [2026-12-22] Le U-Boot n'a pas de sonar actif : seuls les ennemis en chasse émettent. Faire plutôt : hydrophone, bruits perçus, avertissements de l'équipage (`discretion`). Navires lents à tourner, avions rares.
- [2026-12-22] Un geste impossible doit s'accomplir ou s'expliquer. Faire plutôt : « Hisser » remonte de lui-même à 12 m puis hisse.
- [2026-12-26] Rien par-dessus la vue, la carte ni les Postes. Faire plutôt : alerte (`etatBord`) dans l'en-tête de la carte, le bord haut du périscope ou la bande au-dessus des commandes, traductions et consignes de la leçon dans des bandes sous la vue. « Alarm ! » : garder `vx_alarm.mp3` d'origine, seule prise.
- [2026-12-22] Toute durée de simulation se date avec `G.t`, jamais `setTimeout` ni `Date.now`. Faire plutôt : `G.t + secondes`, sinon 4× et 8× faussent la règle.
- [2026-12-22] Même adresse web que les autres applis. Faire plutôt : clés `uboot_*` et caches `uboot-*` seulement, jamais `localStorage.clear()`.
- [2026-12-22] Pas de rechargement pendant une patrouille. Faire plutôt : bandeau au menu.
- [2026-12-23] L'accélération du temps ne se coupe jamais seule, même au contact. La lenteur réelle (plongée ~1 m/s) est voulue : c'est au joueur d'accélérer.
- [2026-12-23] Endurance d'un vrai type VII, à l'horloge du bord (1 h = 600 s simulées) : air 24 h, batterie plus de 50 h à Lente et 1 h 30 à Rapide. Ne pas s'en servir pour créer de la tension.
- [2026-12-23] Aucune réception radio en plongée. Faire plutôt : `radioDit` ou `radioReport`, qui gardent le message jusqu'à la surface.
- [2026-12-22] L'adresse https://chrissorbadere.github.io/Sous-marin-/ et la clé de signature de l'APK ne changent jamais.

## Pièges rencontrés
- [2026-12-31] Grands convois (`G.fond`, `js/imprevus.js`) : un décor calculé à partir de `G.t`, à l'opposé du joueur, jamais dessiné à moins de 3 600 m (`FOND_MIN`, au-delà de la portée des torpilles). Vus de flanc, les rangs réels (450 m) se cachaient derrière les cargos proches : ils sont écartés à 1 100 m. Ne pas en faire des `contacts` : le tir, l'écoute et l'équilibre reposent sur cinq ou six cargos.
- [2026-12-31] Ce qui dépend de l'année est groupé dans `js/monde.js` : `numeroBateau`, `camPossible`, `tauxRates`, `escortesAn`. Seuls les 30 à 35 % de ratés de 1940 et l'amélioration fin 1942 sont sourcés ; les autres taux sont des estimations. 1942 garde les réglages d'avant.
- [2026-12-31] Campagne : la carte (`ligneCamp`), le télégramme (`ordreBdu`) et la partie (`scenarioCamp`) passent par `escortesCamp` et `avionsCamp`. Ne pas récrire un nombre d'escortes en dur dans un texte.
- [2026-12-31] Biber : `seul()` coupe voix, radio, blessés, moral, expérience et officiers. Tout nouveau message d'équipage doit en tenir compte.
- [2026-12-29] Mise à jour web : `skipWaiting` demandé dans la première seconde de la page reste sans effet (Chrome, une fois sur deux) et un rechargement forcé fige la page. `annoncer` attend donc 2,5 s. Et `guetter` doit suivre `r.installing` : l'installation peut commencer avant l'écoute.
- [2026-12-29] Hors connexion : l'installation du service worker était tout ou rien (`addAll`, tout retéléchargé) et les sons perdus en silence ; sur un réseau lent, le jeu ne s'ouvrait jamais sans réseau. `sw.js` reprend fichier par fichier, `js/horsligne.js` complète et affiche l'état au menu. L'adresse sans barre finale (`/Sous-marin-`) sort de la portée : elle ne marche pas hors ligne.
- [2026-12-26] Navires : les images viennent de `outils/navires-3d.py` (Blender, `pip install bpy`), modèles compris. Pour en changer un : `rendu <nom> <dossier>`, puis `range <dossier>`, puis augmenter `NAV_CACHE` dans `sw.js`. Hauteurs et longueurs doivent rester celles de `PLANS` : le télémètre et les touches s'en servent (tests G3). L'ancien dessin (`navireTrace`) reste en secours.
- [2026-12-26] Campagne (`js/campagne.js`) : `uboot_camp` garde `y` et `p` comme avant ; 1939 est une étape à part (`pro`), sans avancer `p`. Une ancienne campagne n'a pas `pro` et compte 12 patrouilles. `etapeDe` fait le lien avec `ETAPES`.
- [2026-12-26] `uboot_ouvert` : absent, il se calcule une fois (« tout » si une carrière existe). Ne jamais refermer une mission.
- [2026-12-26] Vue limitée par l'horizon (7,8 km en surface, 5,4 au périscope). Avant, par beau temps, on voyait toute la carte et le convoi dès le départ.
- [2026-12-26] Les nouvelles de la campagne sont des faits vérifiés, les lettres des inventions : ne pas mélanger.
- [2026-12-26] Impact (`js/impact.js`) : l'âge des coups (`c.coups[].r`) avance en secondes réelles, exprès, pour rester visible en 8× ; l'enfoncement suit `sinkT`. Avant, la gerbe durait 3 s simulées, soit 0,75 s à l'écran : on ne la voyait pas.
- [2026-12-26] `CALME` : pendant 5 s après un impact vu au périscope, tout affichage passe par `quandCalme`. Une nouvelle bulle sur la vue doit y passer aussi.
- [2026-12-26] Très gros navires : images de 1 500 px, quatre au plus en mémoire (`NAVIRES`), sinon le téléphone sature.
- [2026-12-26] Traque : attaques rares (112 s) mais dangereuses (46). Chaque bonne tactique doit avoir une issue : le remous des grenades fait perdre le contact si l'on est en silence sous 30 m. Avant ce réglage, se taire à Lente ne servait à rien (20 min de grenades). Remesurer les quatre conduites si l'un des chiffres change.
- [2026-12-26] « Première patrouille » impose `G.diff` (Recrue, dégâts réduits) : `resumePatrol` doit le remettre, puis rappeler `tutoStart`. L'étape est dans `G.lecon`.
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
