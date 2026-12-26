# DESIGN — U-Boot

Direction retenue par Chris le 22/12/2026 : **Laiton** (direction A). Le poste central d'un type VII : tôle peinte, instruments en laiton, cadrans ivoire.

- Couleurs : fond `#060907`, tôle `#1a241e`, laiton `#ffcf6b` / `#8a6420`, texte `#ece6d2`, vert d'état `#8fe0a8`, rouge `#b3321c`.
- Police : Barlow Semi Condensed 600 et 700 (OFL), dans `polices/`. Rien sous 13 px.
- Boutons : 44 à 56 px de haut, quatre rangées ; seule la première change selon l'onglet. Le rouge est réservé au feu et au danger.
- Signature : le manomètre « Tiefe » ivoire, et les flammes blanches de victoire au retour.
- Navires (26/12/2026) : modèles 3D calculés sous 13 ou 25 angles, peinture passée et rouille, teintés selon l'heure ; la nuit, presque noirs. Trois teintes par type de cargo.
- Périscope : optique d'attaque à deux grossissements (1,5× et 6×), navires projetés en volume, pavillon à sa taille réelle, illisible de loin. L'alerte colore le bord haut ; les messages passent sous le compas.
- Pavillons : option 1, le pavillon exact du pays et de l'année, sur les navires et dans la fiche de visée. Côté allemand, aucun emblème nazi : flamme et numéro du bateau.
- Poste central photographique (`img/`, 23/12/2026) : tôle et tuyaux en fond, lunette de laiton à vis à fente. Seuls aiguilles, chiffres et graduations sont dessinés. Le même poste, vu depuis la porte étanche, sert au menu et à l'ordre de mission. Onglet Périscope, tube rentré : le bloc oculaire du kiosque (un seul oculaire, selle) ; en hissant, on plonge dans le verre. Sans les images, le décor dessiné revient.
- Pupitre (23/12/2026) : volant de barre rouge sombre, transmetteur d'ordres en laiton, plaques émaillées noires vissées, tir en rouge cerclé de laiton. Aux Postes, six officiers parlent en une phrase ; le détail vient au toucher.
- Équipage (23/12/2026) : l'expérience se lit en galons de laiton sous le portrait (0 à 3) ; un blessé passe en gris, cerclé de rouge. Décorations en toutes lettres, jamais dessinées.
- Tir manuel : pupitre sous la vue du périscope, trois mesures en onglets. L'horizon remonte pour ne jamais être caché (`TM_H`).
- Carte (23/12/2026) : papier marine jauni, côtes gravées, sondes, quadrats, rose des vents ; tout ce qui bouge est au crayon. Encre : nous et les cargos ; rouge : danger et objectifs ; vert : écoute et tir ; bleu : radio, aiguille d'écoute. Rien ne se pose sur la feuille : l'alerte et la situation vont dans l'en-tête, les messages dessous.
- Leçon (26/12/2026) : bande sombre à liseré vert entre la vue et les chiffres, bouton attendu cerclé de vert (`.cible`). Elle pousse la mise en page, elle ne recouvre rien.
- Distinctions : insignes de laiton gravés (`js/insignes.js`), un tracé par distinction, jamais d'émoji ni d'emblème nazi.
- Nuit : coques presque noires sur l'horizon plus clair, lueur orangée des villes ; seuls les neutres sont éclairés.
- Campagne : coupure de journal crème à double filet, lettre bleu nuit légèrement penchée, ordres à liseré de laiton. Ton sobre : ni triomphe ni slogan.
- À éviter : majuscules partout, émojis dans les boutons, texte vert sur vert, vitres ou néons.
