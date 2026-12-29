# Squalandes

**Ouvrir l'application : https://tterraz.github.io/squalandes/**

Application web qui aide à déterminer les dents de requins du Miocène des Landes à partir de photos. Elle s'installe sur un téléphone ou un ordinateur, puis fonctionne **sans réseau** ; les photos ne quittent pas l'appareil.

- **Photos** : la dent est détourée, redressée, puis ses denticules et ses stries sont cherchés. Dans la paume ou entre les doigts, on trace un cadre autour d'elle.
- **Trouvaille** : mode terrain, photos, lieu, date et position GPS (facultative) enregistrés en quelques secondes, analyse plus tard. Alerte si la photo est floue, sombre ou mal cadrée.
- **Taille** : mesurée automatiquement si la dent est posée sur une feuille à carreaux de 5 mm.
- **Bords** : les deux bords de la couronne mis à plat et agrandis, pour chercher des crénelures.
- **Résultat** : trois genres et trois espèces avec leur pourcentage, ou « Incertain ».
- **Fiches** : une page A4 par dent, à imprimer, à enregistrer en PDF ou à partager en image.
- **Photos de musées** : 12 des 18 espèces ou groupes, photos libres (CC0, CC BY).
- **Pointe ou racine cassée** : reconstitution hypothétique en pointillé sur la fiche, sans effet sur l'identification.
- **Sauvegarde** : toutes les fiches et le Squalodex dans un fichier, à recharger sur le même appareil ou sur un autre.
- **Envoi** : des fiches choisies partent dans un fichier par le menu de partage, et s'ajoutent à celles d'un autre appareil.
- **Squalodex** : avancement des trouvailles, sur 18 espèces ou groupes, avec pour chacun les citations publiées en Aquitaine.

C'est une aide, pas une détermination. Mesuré sur 568 photos de collections, prises dans des musées que le modèle n'avait jamais vus : bon groupe de genres en premier dans 56 % des cas, parmi les trois premiers dans 78 %, sans répondre aux questions sur la forme.

## Installation
Ouvrir [la page](https://tterraz.github.io/squalandes/) avec du réseau, toucher « Installer pour le terrain » (89 Mo, une seule fois), puis « Ajouter à l'écran d'accueil » dans le menu du navigateur. Le mode d'emploi complet est dans l'application (bouton « Aide »).

## Développement
Pas de construction : `python3 -m http.server 8000`, puis http://localhost:8000. À chaque livraison, changer `VERSION` dans `sw.js` et `js/horsligne.js`. Les essais de `tests/` demandent Node, Firefox et des photos qui ne sont pas publiées.

## Licences
Code sous GPL 3 ou ultérieure (`LICENSE`). Composants de tiers : `LICENCES.txt` et `licences/`. Les contours de dents de `js/contours.js` gardent la licence de leur photo : plus de la moitié sont en CC BY-NC (usage non commercial).
