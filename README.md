# U-Boot — Chasse en Atlantique

Simulation de sous-marin 1939-1945, jouable dans le navigateur ou en appli Android.

- Jouer : https://chrissorbadere.github.io/Sous-marin-/
- Appli Android : dernier `.apk` dans les Releases. Les versions suivantes arrivent toutes seules dans l'appli.

## Fichiers
- `index.html`, `css/`, `js/` : le jeu. Les scripts partagent la même portée, l'ordre de `index.html` compte.
- `sons/` : effets et voix. Après un ajout : `node outils/sons-liste.mjs`, puis augmenter `SONS_CACHE` dans `sw.js`.
- `img/` : décor du poste central, préparé par `outils/images-prepare.py` à partir des images fournies par Chris (générées par IA).
- `img/navires/` et `js/navires-vues.js` : navires calculés en 3D par `outils/navires-3d.py`.
- `guide.html` : le guide du commandant, à tenir à jour avec les règles.
- `tests/` : `node tests/regles.test.js` (règles), `python3 tests/navigateur.py` (écrans, hors ligne, mise à jour), `bash tests/tableau.sh` (pilote automatique sur 15 scénarios).
- `android/`, `.github/workflows/` : l'appli Android.

## Publier une version
1. Même numéro dans `js/base.js` (`VERSION`), `sw.js`, `version.json` et `package.json`.
2. Tests au vert, puis pousser sur `main`.

Police Barlow Semi Condensed, licence OFL (`polices/LICENCE-Barlow.txt`).
