# Changelog — Outil CBSh

## 0.9.8 — retouches de l'axonométrie
Corrections de l'illustration demandées en relecture (1er décembre 2026). Aucun changement de code ni de données.
- **Sol sous l'acrotère** : la terrasse bois du plot et l'allée bois de la barre sont désormais dessinées avant les murs et les rebords de l'acrotère, qui les recouvrent (le sol passait au-dessus).
- **Garde-corps du plot** : retour sur l'acrotère gauche, de l'angle gauche jusqu'à la barre ; le poteau d'angle et le début de la lisse avant passent sur l'acrotère (décalage de 2 px).
- **Portes** : la porte du plot et la porte de la cour (barre) descendent jusqu'au sol (+ 0,25 m) ; les fenêtres gardent leur allège.
- **Balcons** : store dépassant sous un balcon supprimé ; 33 lianes vertes pendantes devant les balcons supprimées.
- **Fichiers** : `assets/axo.svg` (675 Ko), `VERSION`, `README.md`, `index.html` (pied de page), `ROADMAP.md`, `CHANGELOG.md`.
- **Tests** : 77, inchangés (tous passent).

## 0.9.6 — audit du code : découpage de app.js, sécurité, performances et lisibilité
Audit du dépôt du 30/11/2026 (sécurité, simplicité, rapidité, efficacité, lisibilité), 26 points traités. Aucun changement visible, sauf la correction de l'espace insécable.
- **Découpage de `app.js`** (1 539 lignes) : trois modules purs testés sous Node, `formats.js` (nombres en français, signe, échappement, communs avec la vue du ciel), `etiquettes.js` (disposition des étiquettes du plan) et `saisie.js` (classes de toiture, strates, lecture des nombres) ; quatre scripts d'interface, `etat.js` (état partagé, accès aux données, menus déroulants), `popups.js` (zones cliquables, calques, popups), `sauvegarde.js` (sauvegarde locale, menu Projet, import / export) et `app.js` (rendu, tableau, vue du ciel, démarrage).
- **Étiquettes du plan** : le rangement (≈ n⁴ tests par passe) était refait à chaque frappe et pouvait figer la page après l'import d'un projet de plusieurs centaines de lignes (500 acceptées). Il est maintenant mémorisé, refait seulement quand une ligne est ajoutée, supprimée ou change de zone, et borné à 20 étiquettes par colonne (`ETIQ_RANGEMENT_MAX`) : 400 lignes sont disposées en quelques millisecondes.
- **Sécurité** : la politique de sécurité de contenu n'autorise plus `'unsafe-inline'` pour les styles. Le HTML généré ne porte plus d'attribut `style` (variables CSS posées par `style.setProperty`, attributs `data-css-<nom>`) ; identifiants et contours des zones échappés partout ; taille d'un fichier importé contrôlée avant sa lecture.
- **Correction** : la constante `NBSP` de l'interface contenait une espace ordinaire (perdue lors d'une modification antérieure) : « 1 000 m² » pouvait se couper en fin de ligne. Les caractères invisibles sont désormais écrits en séquences d'échappement (`NBSP`, espace fine, BOM du CSV, accents retirés des noms de fichiers).
- **Nomenclature** : champs explicites `substrat` (« Substrat < 8 cm ») et `vegetation` (« sédum », « 2 strates ») générés par `nomenclature_xlsx_vers_json.py` ; l'interface ne découpe plus le texte des conditions. Générateur vérifié sur une grille reconstruite (sortie identique à l'ancien JSON, plus les deux champs) ; lecture de la grille en `data_only` (valeurs des formules).
- **Réglages** : clés des catégories (`CAT_VOIRIE`, `CAT_EV`, `CAT_EAU`), couleurs et motifs de la vue du ciel (une seule table par typologie au lieu de trois mécanismes) et seuils d'affichage déplacés dans `config.js`. La concordance de la palette entre `style.css`, `config.js` et `constantes.py` est testée.
- **Simplifications** : menus « Parcelle » et « Projet » construits par la même fonction ; calques de l'axo (zones grisées, zone ouverte), filtre des zones vides, pied des popups et lecture des nombres factorisés ; tableau généré par boucle sur les scénarios ; liste des zones de saisie mise en cache ; classes de toiture calculées une fois ; commentaires d'historique de version retirés du code (l'historique reste ici).
- **Outils** : `coupe_tranche.svg` allégé par `optimiser_axo.py` (363 → 248 Ko, − 32 % ; écart de rendu de 2/255 au plus sur 0,14 % des canaux) ; `generer_image_aide.py` lit les fourchettes de coefficients dans la nomenclature (figure régénérée identique) ; `optimiser_axo.py` reprend le chemin de `constantes.py`.
- **Fichiers** : `js/` (4 nouveaux scripts d'interface, 3 nouveaux modules), `index.html`, `css/style.css`, `data/nomenclature.json`, `assets/coupe_tranche.svg`, `outils/*.py`, `outils/tests/`.
- **Tests** : 77 (13 nouveaux dans `test_modules.mjs` : formats, étiquettes, règles de saisie, champs de la nomenclature, ordre des scripts, déclarations en double, politique de sécurité, palette). Vérifié dans le navigateur : aucune erreur ni violation de la politique de sécurité, étiquettes, mosaïque, popups (changement de substrat, validation), tableau (saisie invalide puis valide), vue du ciel, bascule A / B, menus, sauvegarde.

## 0.9.5 — corrections de l'audit impeccable (P1 à P3) et allègement de l'axo
Contre-audit impeccable du 30/11/2026 sur la 0.9.4 (15/20 : 1 P1, 2 P2, 3 P3).
- **Étiquettes à 0 m² (P1)** : le texte n'est plus estompé (opacité 0,5 : nom à ≈ 3:1, calcul à ≈ 2,2:1 sur un bouton actif). L'état vide passe par une bordure pointillée, un fond gris, une bande de couleur et une pastille éco éteintes ; texte mesuré à 11,6:1 (nom) et 5,2:1 (calcul).
- **Lettres A / B d'un scénario non actif** (cartes, sélecteur du plan) : gris plein au lieu d'une opacité de 0,6 ; plus aucun texte estompé par `opacity`.
- **Tableau sur écran étroit (P2)** : quand des colonnes sont cachées, le bord concerné s'efface en fondu (gauche, droite ou les deux, suivant le défilement) et la mention « Faites défiler le tableau vers la droite… » s'affiche ; marges latérales de l'en-tête du tableau réduites sous 900 px.
- **axo.svg allégé (P2)** : 942 → 679 Ko (− 28 %), 109 → 104 Ko compressé (gzip), sans changer le rendu. Nouveau script `outils/optimiser_axo.py` (idempotent) : styles répétés regroupés dans des `<g>`, `opacity` converti en `fill-opacity` / `stroke-opacity` seulement quand c'est équivalent, « 659.0 » → « 659 ». Comparaison pixel par pixel dans le navigateur : écart de 9/255 au plus, sur 0,4 % des canaux (lissage des bords).
- **Textes à 11 px au moins (P3)** : numéros de la mosaïque (pastille de 20 px) et pastille « défaut » du tableau (10 px avant).
- **Renommage du scénario (P3)** : cible de 24 px de haut (18 px avant).
- **Interlignage (P3)** : 1,4 pour les conditions des typologies (`.cond`), 1,35 pour le nom des scénarios. Les lignes du tableau ont une hauteur minimale de 50 px au lieu d'une hauteur fixe : une condition sur 2 ou 3 lignes ne déborde plus.
- **Fichiers** : `css/style.css`, `index.html`, `js/app.js` (`initialiserDefilementTableau`), `assets/axo.svg`, `outils/optimiser_axo.py`.
- **Tests** : 64 (2 nouveaux : pas d'opacité sur le texte des états vide et inactif, tailles ≥ 11 px, mention de défilement ; axo < 700 Ko sans opacité de groupe). Vérifié dans le navigateur à 1 280 et 390 px : aucun débordement de page ni de ligne, fondu et mention selon le défilement.
- Le découpage de `app.js` passe en 0.9.6.

## 0.9.4 — corrections des audits d'interface (Web Interface Guidelines P1 à P3)
Audits du 30/11/2026 (`.impeccable/audit/`, non versionné) : revue « Web Interface Guidelines » de Vercel (3 P1, 12 P2, 17 P3) et audit impeccable.
- **Lisibilité (P1)** : surfaces de la mosaïque sur une pastille blanche (2,8:1 sur fern et 3,8:1 sur le bâti hachuré avant) ; texte des étiquettes du plan à 11 px au moins (9 px à 1 280 px avant) ; le sélecteur « Affichage » passe à la ligne et la mosaïque ne force plus la largeur de la page : plus de débordement horizontal à 390 px (607 px de large avant), sur les trois onglets.
- **Scénario non actif** : n'est plus estompé en bloc (texte gris à 2,9:1) ; seules ses marques de couleur (barres, pastilles, badge) sont désaturées.
- **Navigation** : lien d'évitement « Aller au contenu » ; sommaire de l'aide en liens (`#aide-calcul`… : Ctrl + clic, lien partageable, adresse à jour, section ouverte au chargement) ; la vue du plan et le scénario affiché sont dans l'adresse (`?vue=ciel&scenario=B`, valeurs par défaut omises ; un lien prime sur la sauvegarde).
- **Lecteurs d'écran** : en-têtes du tableau « m², scénario A » / « m² éco, scénario B »… (texte masqué) ; erreur de saisie d'une surface ou de la parcelle forcée affichée sous le champ et reliée par `aria-describedby` ; « à venir » visible à côté des modes d'affichage inactifs (bordure pointillée).
- **Pas de perte silencieuse** : popup de zone avec une saisie non validée, Échap ou clic sur le fond avertit d'abord (le second essai ferme, « Annuler » ferme toujours) ; import d'un .json par-dessus des saisies : confirmation en deux clics, comme « Revenir à l'exemple ».
- **États et confort** : survol des onglets, menus, export, « + Ajouter une surface » et bouton « Fermer » ; ✕ du tableau à 24 px ; défilement des popups contenu (`overscroll-behavior`) ; pas de focus automatique dans un champ sur écran tactile (clavier virtuel) ; `touch-action: manipulation` ; transitions coupées sous « réduire les animations » ; plus de transition de filtre sur l'axonométrie.
- **Typographie et textes** : apostrophe typographique (’) dans la page et tous les messages ; « Cliquez » partout ; « Confirmer : effacer vos saisies » ; titres équilibrés (`text-wrap: balance`) ; chiffres tabulaires dans les cartes, le gain et les étiquettes ; import d'un fichier non JSON : le message indique quoi faire ; exemples dans les champs de la popup (« ex. 120 ») ; `translate="no"` sur CBSh et Cap 2030.
- **Divers** : `theme-color` = fond de page ; `fetchpriority="high"` sur l'axonométrie ; couleurs de la légende de la vue du ciel en variables CSS ; `name` / `autocomplete="off"` sur les champs de dimensions et de parcelle ; nom de scénario long coupé dans sa carte.
- **Fichiers** : `index.html`, `css/style.css`, `js/app.js`, `js/config.js` (textes de confirmation et d'erreur), `js/projet_io.js`, `js/calcul.js` (apostrophes des messages).
- **Tests** : 62 (3 nouveaux : structure de la page, apostrophes et impératif, textes de confirmation). Vérifié dans le navigateur à 1 280 et 390 px : aucun débordement, étiquettes sans chevauchement, popup (Échap avec saisie), message d'erreur du tableau, confirmation d'import, liens de l'aide, paramètres d'adresse.
- Le découpage de `app.js` passe en 0.9.5.

## 0.9.3 — dimensions de la parcelle déduites de la surface (correction de la vue du ciel)
- **Problème corrigé** : en 0.9.2, les dimensions de la parcelle (40 × 25 m = 1 000 m²) étaient saisies à part et n'étaient pas reliées à la surface du CBSh (Σ des surfaces, ou valeur forcée). Dès qu'une surface changeait, la vue du ciel restait à 1 000 m² et affichait un dépassement ou une part « non saisie » qui n'existait pas.
- **La surface fait foi** : la vue du ciel et la pastille « Parcelle L × P m » de l'en-tête utilisent la surface de la parcelle du **scénario affiché** (forcée, sinon Σ des surfaces). Largeur × profondeur = surface, toujours.
- **Mode auto (par défaut) : rectangle d'or**. Largeur = √(surface × φ) arrondie à 5 m (5 m au moins), profondeur = surface / largeur (non arrondie, l'aire reste exacte). Exemple : 966 m² → 40 × 24,2 m ; 1 000 m² → 40 × 25 m ; 1 200 m² → 45 × 26,7 m.
- **Cadenas** à côté de chaque champ du menu « Parcelle » : figer la largeur ou la profondeur (une seule à la fois) ; l'autre vaut surface / dimension figée et passe en lecture seule. Saisir une dimension la fige ; rouvrir le cadenas revient au nombre d'or. La dimension figée est commune aux deux scénarios (même terrain). Le menu rappelle la surface du scénario affiché et son origine (Σ ou forcée).
- **Données** : `parcelle` devient `{ blocage: "auto" | "largeur" | "profondeur", largeur, profondeur }` ; la « surface » n'est plus enregistrée. Un fichier ou une sauvegarde d'avant 0.9.3 est relu en mode auto (sa surface est ignorée). Projet d'exemple : mode auto, Σ = 966 m² → plan de 40 × 24,2 m (CBSh inchangés).
- **Fichiers** : `js/vue_ciel.js` (`dimensionsParcelle`, pure), `js/app.js` (pastille, menu, vue du ciel), `js/calcul.js` et `js/projet_io.js` (contrôle du nouveau réglage), `js/config.js` (φ, pas de 5 m, textes), `index.html`, `css/style.css`, `data/projet_exemple.json`.
- **Tests** : 59 (6 nouveaux : rectangle d'or et arrondi, dimension figée, surface modifiée sans dépassement, parcelle forcée > Σ, import d'un fichier ancien et refus d'un réglage invalide, cadenas dans `index.html`). Vérifié dans le navigateur : saisie, cadenas, surface modifiée, parcelle forcée, rechargement, bascule A / B, aucune erreur de console.

## 0.9.2 — vue du ciel à l'échelle de la parcelle
- **Nouveau sélecteur d'affichage « Axonométrie | Vue du ciel »** (l'ancien libellé « Illustration » devient « Axonométrie »). La vue du ciel est un plan à l'échelle de la parcelle, généré à partir des surfaces saisies du scénario actif : les aires sont exactement proportionnelles aux m² (disposition en treemap ; la position est indicative, pas une localisation).
- **Dimensions de la parcelle** (largeur × profondeur, de 10 à 300 m ou plus selon le site) saisies dans la pastille « Parcelle L × P m » de l'en-tête ; validation immédiate, la surface de la parcelle devient L × P. Cotes de la parcelle, de l'emprise bâtie et du reste affichées sur le plan.
- **Lecture** : emprise bâtie (toitures) à gauche avec acrotère vu du dessus, voiries regroupées (bleu foncé), espaces verts et eau (bleuté), toitures bitumées grises, toitures végétalisées vert clair, arbres et arbustes dessinés en élévation selon les strates cochées, part non saisie hachurée. Si Σ des surfaces > L × P, le plan est réduit à l'échelle et un avertissement s'affiche.
- **Interaction** : clic (ou Entrée / Espace) sur une surface = ouverture de la popup de sa zone ; les autres surfaces sont grisées pendant l'édition ; les zones sans surface sont proposées par un bouton « + ».
- **Fichiers** : `js/vue_ciel.js` (nouveau, logique pure) ; modifiés : `index.html`, `css/style.css`, `js/config.js` (constantes de la vue), `js/app.js`, `js/projet_io.js` (dimensions de parcelle > 0 exigées à l'import).
- **Tests** : 53 (8 nouveaux dans `outils/tests/test_vue_ciel.mjs` : proportionnalité, emprise, dépassement, SVG, plafonds de végétation, validation, ordre des scripts) ; `npm test` lance les deux fichiers.
- Le découpage de `app.js` est décalé en 0.9.4.

## 0.9.1 — nouveaux scénarios d'exemple : A = valeurs par défaut, B = variante « best », mêmes surfaces
- **Projet d'exemple refait sur les surfaces de l'axonométrie** : les deux scénarios ont désormais, zone par zone, les mêmes surfaces (Σ = 966 m² comptés ; la venelle dallée de 34 m² reste hors CBSh). Seules les typologies, donc les coefficients, changent. Avant, la base comptait 400 m² de toitures, 450 m² de voiries et 150 m² d'espaces verts, là où l'illustration en dessine 504, 231 et 217 (+ 14 m² d'eau) : les deux scénarios décrivaient deux projets différents.
- **A = « Projet de base » = coefficients par défaut de la nomenclature** (ceux de « Je ne sais pas » : sédum 0,1 sur les toitures végétalisées, minérale imperméable 0 pour les voiries, pleine terre 1 strate 0,7, espace vert sur dalle < 30 cm 0,3, bassin 0,2). **CBSh 198,7 / 966 = 0,2057.**
- **B = « Variante « best » » = typologies dessinées dans l'axonométrie** (inchangées depuis 0.9.0, ex-scénario A). **CBSh 368,7 / 966 = 0,3817.** Gain B − A : **+ 170,0 m² éco, + 0,176** (il était négatif, − 232,7, depuis l'échange des noms en 0.8.14).
- **Cinq lignes ajoutées (n° 13 à 17)** : valeur par défaut des zones dont la variante change de typologie (butte du plot, place stabilisée, cour pavée, jardin sur dalle, noue). Une ligne porte une seule typologie : changer de typologie sur la même surface revient à déplacer la surface d'une ligne à l'autre. Ces lignes sont à 0 m² dans B, comme les lignes propres à B le sont dans A. La ligne 2 (sédum) porte les 264 m² de toiture extensive de la barre dans A (60 m² dans B).
- `outils/generer_zones.py` : les cinq lignes sont rattachées à leurs zones, avec un repère propre (`ancres_m`) ; `data/zones.json` régénéré (seules les zones concernées changent).
- **Tests** : 45, dont un nouveau (surfaces égales dans A et B, zone par zone) ; cas de référence recalculé à la main (tableau dans `outils/tests/test_calcul.mjs`) ; gain testé dans le sens B − A.
- **Pied de page et README** : version 0.9.1.
- **Inchangé** : code de l'application (`js/`), nomenclature, aide. Une sauvegarde locale existante dans le navigateur reste affichée à la place de l'exemple : menu « Projet » → « Revenir à l'exemple ».

## 0.9.0 — version test : l'outil fonctionne
- **Calcul vérifié sur un cas de référence** : le projet d'exemple enregistré (Σ des surfaces = 966 m² dans A comme dans B). Valeurs calculées à la main, indépendamment du code, et inscrites dans les tests : A = 368,7 m² éco, CBSh 0,3817 ; B = 136 m² éco, CBSh 0,1408 ; contributions par catégorie (toitures, voiries, espaces verts, eau) et variante à parcelle forcée (1 000 m² : 0,3687 et 0,136 ; 34 m² non comptés ; dépassement signalé).
- **Règle de la somme des surfaces harmonisée** : l'aide disait que la somme « doit être égale » à la parcelle, l'outil accepte Σ ≤ parcelle. Texte corrigé : la somme ne peut pas dépasser la surface de la parcelle ; la part non saisie compte pour 0 ; sans valeur, l'outil retient la somme des surfaces.
- **Arrondi commun des m² éco** : totaux et écarts à une décimale partout (gain de l'Accueil « −232,7 », cartes de l'onglet Saisie « 368,7 m² éco », tableau, étiquettes, popups) ; sous-totaux par catégorie en entiers. Règle écrite en commentaire à côté des formats dans `app.js`.
- **Mise en page** : plus de débordement horizontal de la page de 1 101 à 1 920 px de large (17 px à 1 280 px en 0.8.16). Cause : la grille des cartes de chiffres clés (`600fr 280fr 600fr`) ne pouvait pas descendre sous la largeur de son contenu (`minmax(0, …)` ajouté). Sous 1 400 px, les cartes se resserrent (colonne de gauche limitée à 180 px, texte de parcelle sur deux lignes, chiffre à 60 px, puis 52 px sous 1 200 px) : aucune valeur ne sort de sa carte, libellés des catégories lisibles. Mesuré à 1 101, 1 150, 1 200, 1 201, 1 280, 1 366, 1 400, 1 401 et 1 600 px. En dessous de 1 100 px, l'empilement de secours existant est conservé (mise en page mobile : voir ROADMAP).
- **Aide** : section « Utiliser l'outil » complétée (sauvegarde automatique dans le navigateur, export / import JSON, retour à l'exemple, export CSV).
- **Données confirmées** : coefficients par défaut (repérés dans la grille) et texte de la mention GT 7 / Cap 2030 confirmés.
- **Version test** : pied de page « version 0.9.0 (version test) » ; README mis à jour.
- Tests Node : 44 (3 nouveaux : cas de référence, parcelle forcée, texte de l'aide).
- **Pied de page** : mention « Conception et développement : Guillaume Meunier » ajoutée avant la ligne de licence.

## 0.8.18 — lisibilité : réglages regroupés dans `js/config.js`, outils Python factorisés (aucun changement de comportement)
- **`js/config.js`** (chargé en premier, expose `CBShConfig`, sans logique) : chemins des données, langue, clés et longueurs des scénarios, clé de la catégorie « toitures » (`CAT_TOITURE`, remplace huit « bat » écrits dans le code), tolérances et bornes de surface, seuils d'affichage, dimensions du plan et des étiquettes, délais, limites d'import, paramètres du CSV, libellé « éco-aménageables » et messages d'état (`TEXTES`). Importé par `calcul.js`, `projet_io.js` et `app.js`. Supprime les doublons (`NOM_SCENARIO_MAX`, clés « A » / « B »).
- **Variables en tête de fichier** : `app.js` ne garde en tête que ses réglages propres (onglets, constantes dérivées) ; l'état de la popup, les éléments de la page et le seuil de l'aide sont regroupés en tête au lieu d'être déclarés en milieu de fichier. Nombres écrits dans le code remplacés par des constantes nommées (`ETIQ_PASSES_MAX`, `ETIQ_RAYON_REPERE`, `ZONE_ID_MAX`).
- **Lignes longues** : toutes les lignes de plus de 200 caractères sont coupées (gabarits HTML coupés entre attributs, messages concaténés) ; la plus longue passe de 340 à moins de 200.
- **Outils Python** : `outils/constantes.py` (chemins, palette, projection isométrique) partagé par `generer_zones.py`, `generer_image_aide.py` et `nomenclature_xlsx_vers_json.py` (qui n'écrit plus dans le dossier courant mais dans le dépôt). `generer_image_aide.py` écrit par défaut `assets/aide_cbsh_nomenclature.svg`. Sorties régénérées vérifiées identiques (`zones.json`, figure d'aide). `retoucher_axo.py` (usage unique, plus rejouable) supprimé ; l'historique reste dans git.
- **README** : rubriques « Réglages » et « Régénérer la figure de l'aide », arborescence à jour.
- Tests Node : 41 (2 nouveaux : cohérence de la configuration, absence de réglages dupliqués hors `config.js`).

## 0.8.17 — corrections issues de l'audit (sécurité, rapidité, cohérence)
- **Zone d'une ligne** : `ligne.zone` (zone mémorisée à la création) prime désormais sur les listes de `zones.json`. Corrige le rattachement d'une ligne créée qui reprend le numéro d'une ligne supprimée (elle apparaissait dans l'ancienne zone). La règle est dans `calcul.js` (`zoneDeLigne`, pure et testée) et partagée par l'interface et l'import.
- **Import / sauvegarde** : la surface de parcelle forcée doit être un nombre > 0 (un texte comme « 5 » était accepté) ; toute surface est bornée (`SURFACE_MAX` = 10⁹ m²) pour éviter les débordements numériques.
- **Sécurité** : politique de sécurité de contenu (`<meta http-equiv="Content-Security-Policy">`) : scripts, polices, images et requêtes limités au site lui-même, pas d'objet ni de formulaire externe ; `rel="noopener noreferrer"` sur le lien externe ouvert dans un nouvel onglet. Vérifié : aucune violation de la politique, y compris page ouverte depuis un fichier.
- **Rapidité** : le calque de grisage (qui recharge l'image de l'axonométrie, 941 Ko) n'est refait que lorsque la liste des zones à 0 m² change, plus à chaque frappe ; la sauvegarde locale est différée de 400 ms après la dernière modification (et écrite à la fermeture de la page). Un import ou un retour à l'exemple abandonne toute sauvegarde en attente, pour qu'elle n'écrase pas le résultat.
- **Simplicité** : plus d'`innerHTML` pour la pastille « forcée / = Σ » ; tableau rendu une seule fois au démarrage.
- **Divers** : lien de déploiement du README en minuscules ; `engines` (Node ≥ 20) dans `package.json` ; `outils/requirements.txt` (openpyxl).
- Tests Node : 39 (5 nouveaux : priorité de la zone, parcelle forcée invalide, surface démesurée, nom contenant du HTML, politique de sécurité).

## 0.8.16 — sauvegarde locale, export / import JSON, export CSV
- **Sauvegarde automatique dans le navigateur** (localStorage) : surfaces, lignes ajoutées ou supprimées, noms de scénarios, surface de parcelle forcée, façade végétalisée et scénario affiché sont conservés au rechargement. Rien n'est écrit avant la première modification (l'exemple, mis à jour d'une version à l'autre, n'est pas figé à la première visite). Un message en haut de page indique qu'un projet a été restauré (date et heure), avec un bouton « Fermer ».
- **Menu « Projet »** dans l'en-tête (à côté d'« Exporter .csv ») : état de l'enregistrement, « Exporter le projet (.json) », « Importer un projet (.json)… », « Revenir à l'exemple » (deux clics : le premier demande confirmation, annulée par Échap, la fermeture du menu ou 5 s).
- **Export JSON** : le projet tel qu'il est dans `data/projet_exemple.json` (même structure, relisible à l'import). Nom `cbsh_<nom du projet>_<date>.json`.
- **Import JSON** : fichier de projet (ou enveloppe de sauvegarde). Contrôle complet avant acceptation : scénarios A et B, parcelle, façade, typologies connues, strates compatibles, surfaces ≥ 0, numéros uniques, Σ ≤ parcelle forcée, chaque ligne rattachée à une zone de l'illustration. Les champs inconnus sont ignorés, les textes tronqués (nom de scénario : 40 caractères). Un fichier refusé n'écrase rien ; le message cite les trois premiers motifs. Un projet accepté est enregistré, puis la page est rechargée.
- **Export CSV** (bouton « Exporter .csv », jusque-là désactivé) : une ligne par surface (n°, catégorie, typologie, précision, strates, coefficient, m² et m² éco de A et de B, écart B − A), puis une synthèse (surface saisie, parcelle, m² éco, CBSh, écart) et la façade (hors CBSh). Prêt pour Excel en français : séparateur « ; », virgule décimale, UTF-8 avec BOM, fins de ligne CRLF. Un texte commençant par = + - @ est neutralisé (apostrophe) pour ne pas être lu comme formule.
- **Sauvegarde illisible** (JSON corrompu, version de format inconnue, projet invalide) : ignorée, l'exemple est affiché, un message l'indique ; elle est remplacée à la prochaine modification.
- **Mise en page** : sous 1 400 px, espaces et marges des onglets et des boutons de l'en-tête réduits (le sous-titre reste sur une ligne à 1 280 px) ; en-tête empilé (< 1 100 px) : le menu s'ouvre vers la droite.
- **Technique** : nouveau fichier `js/projet_io.js` (sans accès au DOM : enveloppe de sauvegarde, validation, CSV, noms de fichiers), chargé entre `calcul.js` et `app.js`. Réglages en tête de chaque fichier. Tests Node : 33 (10 nouveaux : aller-retour, refus motivés, nettoyage, CSV, noms de fichiers, `index.html`).
- **Limites** : la sauvegarde est propre à un navigateur et à une adresse (pas de partage entre appareils : passer par l'export JSON) ; elle est perdue si l'utilisateur vide les données du site ; en navigation privée stricte, l'état du menu signale que l'enregistrement est impossible. Un projet restauré ne suit plus les mises à jour de l'exemple (« Revenir à l'exemple »).
- **Compléments (même version)** :
  - **Démarrage sur le scénario A** : `SCENARIO_PAR_DEFAUT` passe de « B » à « A » (état initial de `index.html` aligné : cartes, sélecteurs, filigrane, fond). Une sauvegarde locale existante garde son scénario affiché.
  - **Aide** : rubriques renommées (« Comment se calcule-t-il ? », « Les 4 catégories », « Utiliser l'outil ») ; la section des catégories reçoit 4 cartes aux couleurs de l'application (toitures, voiries, espaces verts, masses d'eau) avec fourchette de coefficients et coefficient par défaut.
  - **Figure de la nomenclature** : `assets/aide_cbsh_nomenclature.svg` (palette du projet, pictogrammes dessinés pour l'outil) remplace la JPEG ; générée par `outils/generer_image_aide.py`.
  - Tests Node : 34 (cartes de catégories, scénario par défaut ; image SVG).

## 0.8.15 — onglet Aide intégré
- **Troisième onglet « Aide »** (après Accueil et Saisie) : page à sommaire fixe à gauche (6 rubriques : définition, calcul, nomenclature, règles de saisie, utilisation de l'outil, pour aller plus loin), sections en cartes à droite. Un clic dans le sommaire fait défiler jusqu'à la section ; la rubrique courante est repérée (la dernière en bas de page). Sous 1 100 px, le sommaire passe au-dessus du contenu. Lien profond `#aide` ; `aria-current` sur la rubrique courante.
- **Contenu** : textes de l'aide fournie (`aide.html`), reprise de la formule, des trois exemples de coefficients et de l'exemple 410 m² / 1 000 m² ; figure `assets/aide_cbsh_nomenclature.jpg` (chargement différé) ; lien vers le livrable GT 7 phase 1.
- **Adaptations du texte d'origine** : « A (projet de base) et B (variante) » rendu neutre (les noms ont été échangés en 0.8.14 et sont modifiables) ; ajout de deux conseils (renommer un scénario, ✕ de suppression d'une ligne vide).
- **À trancher** : l'aide d'origine écrit que la somme des surfaces « doit être égale » à la parcelle ; l'outil accepte Σ ≤ parcelle (parcelle par défaut = Σ). Texte laissé tel quel pour validation.
- `aide.html` autonome non repris (remplacé par l'onglet).
- Tests Node : 23 (présence de l'image, onglet et panneau, équilibre des `<div>`, panneau Saisie refermé avant l'Aide, 6 cibles du sommaire, liste `ONGLETS`).

## 0.8.14 — retours sur la 0.8.13 : légendes des deux côtés et cliquables, zones vides grisées, noms modifiables, suppression des lignes vides
**Accueil**
- **Légendes à gauche et à droite** de l'illustration : scène élargie de 1 082 à 1 370 unités (colonne 280 + espace 20 + axo 770 + espace 20 + colonne 280 ; l'axo garde sa taille). Une légende va du côté de sa zone (moitié gauche ou droite de la scène, 8 au plus par côté), rangée dans l'ordre qui limite les croisements de traits dans chaque colonne. Sous 900 px, empilement sous l'illustration comme avant.
- **Légendes cliquables** (boutons) : un clic ouvre la popup de la zone, le champ de surface de la ligne cliquée a le focus ; à la fermeture, le focus revient à la légende. Le survol (ou le focus) d'une légende surligne sa zone dans l'axo, et réciproquement.
- **Zones à 0 m² grisées** : une zone de saisie dont toutes les lignes valent 0 m² dans le scénario affiché est désaturée (copie de l'axo découpée sur son contour, sur le fond du scénario). Elle reste cliquable. Les zones d'information, la venelle et la façade ne sont jamais grisées. Limite : un arbre qui déborde sur la zone voisine est coupé net au contour.
- **Cartes de résultat** (Accueil et Saisie) : la carte du scénario actif prend la teinte du fond de l'axo (bronze clair pour A, céladon clair pour B) ; contour noir conservé.
- **Panneaux photovoltaïques** : la zone d'information couvre toute la largeur de la barre (x 6,35 → 11 m, y 1,35 → 12,65 m) ; la zone de toiture extensive de la barre ne la comprend plus (cliquer sur les panneaux n'ouvre plus sa saisie). Le repère de la ligne 2 pointe sur les panneaux.
- **Pleine terre (bande ouest)** : les repères des lignes 9 et 10 pointent sur la pointe basse de la bande (visibles, plus masqués par l'arbre et la butte), décalés de 2 m.
- **Noms de scénarios modifiables** : clic sur le nom dans une carte (Accueil ou Saisie) → champ de saisie sur place (Entrée ou sortie du champ valide, Échap annule, 40 caractères, nom vide refusé). Le nom se propage aux sélecteurs, à la coupe (nom tronqué à 14 caractères) et aux étiquettes d'accessibilité ; les lettres A et B restent fixes. Le nom n'est pas conservé au rechargement (sauvegarde locale prévue en 0.8.16).
**Suppression de lignes**
- **Popup** : le ✕ met la ligne à 0 m² dans le scénario affiché ; à la validation, une ligne qui vaut 0 m² dans A et dans B est supprimée (tableau, légende, calcul), sans renumérotation. Sinon elle reste, et un message indique où elle subsiste. Infobulle du ✕ explicite. Ce n'était pas un défaut de code : l'ancien ✕ ne retirait jamais la ligne.
- **Onglet Saisie et détails** : nouvelle colonne étroite à droite de « Écart » ; un ✕ y apparaît sur les lignes vides dans les deux scénarios (il suit la saisie) et supprime la ligne immédiatement, sans confirmation.
**Données et coupe**
- **Données d'exemple** : surfaces de A et B échangées, noms échangés (A = « Variante « best » », B = « Projet de base »). Le gain B − A est donc négatif (−0,24). Le scénario affiché au chargement reste B.
- **Surface de parcelle non forcée** : `surface_parcelle` passe de 1000 à `null` pour A et B ; le dénominateur est la somme des surfaces (966 m²). Les CBSh changent donc légèrement : variante 0,382 (avant : 0,369 sur 1 000 m²), base 0,141 (avant : 0,136). Le champ « Surface de la parcelle » reste vide, avec la somme en grisé ; la parcelle de 1 000 m² (40 × 25 m) reste dans les données comme référence.
- **Coupe de principe** : une seule voiture dans le parking souterrain (la verte, recentrée dans la salle ; elle dépassait dans la noue) ; la voiture orange est retirée de `coupe_tranche.svg`.
**Technique**
- `outils/generer_zones.py` : zone des panneaux, repères propres des lignes 9, 10 et 2 (`ancres_m`, avec altitude facultative) ; `zones.json` regénéré.
- `app.js` : calques `calque-gris` et `calque-focus` sous les zones ; `supprimerLigne`, `ligneVide` ; étiquettes en deux colonnes (`ETIQ_*` en tête de fichier).
- Tests Node : 22 (parcelle `null`, valeurs de A et B échangées, ligne vide dans les deux scénarios, panneaux et repères).
- Limites connues : légendes plus étroites que la scène sous 1 448 px de large (réduction proportionnelle, texte plus petit) ; débordement horizontal de 17 px à 1 280 px dû aux cartes de chiffres clés (déjà présent en 0.8.13).

## 0.8.13 — retours sur la 0.8.12 : étiquettes de toutes les lignes, popup 2 colonnes, bascule par les cartes
**Accueil**
- **Étiquettes** : une étiquette (n°, intitulé, surface × coef., m² éco) pour **chaque** ligne rattachée à une zone (12), générée par le code (plus de liste écrite à la main). Rangées dans la colonne de gauche, dans l'ordre qui limite les croisements de traits ; repères calculés au centre de la zone (`ancre` dans `zones.json`). Une ligne sans surface dans le scénario actif reste affichée, atténuée (0 m²). Corrige l'absence de coefficient sur la bande plantée (ligne 8) et les légendes manquantes.
- **Toute ligne appartient à une zone** : la bande « Surfaces non représentées » est supprimée. La ligne 9 (A seulement) rejoint la zone « Pleine terre » ; « + Ajouter une surface » demande la catégorie, puis la zone (liste ; directement si la catégorie n'en a qu'une) et ouvre la popup de cette zone avec une nouvelle ligne. Une ligne créée garde sa zone, apparaît dans l'axo (étiquette) et dans le tableau.
- **Zone « Toiture sédum de la barre » supprimée** : la ligne 2 (sédum) rejoint « Toiture extensive de la barre » (lignes 2 et 3) dont le contour reprend l'emprise de l'ancienne zone. La zone « Panneaux photovoltaïques » reste informative, inchangée.
- **Venelle** : zone totalement inerte (aucun événement souris, plus d'infobulle).
- **Cartes de résultat A et B** : un clic bascule le scénario (bouton transparent sur toute la carte, accessible au clavier). Carte inactive : curseur main, pleine opacité, liseré doré et pastille « Voir ce scénario » au survol.
- **Fond de l'axo et de la coupe** selon le scénario actif : bronze clair (A, `#f5e8e3`), céladon clair (B, `#e6f3ec`). Le rectangle de fond a été retiré des deux SVG (transparents) ; le fond vient du CSS (`--fond-scenario`, `body[data-scenario]`). La copie en couleur de la zone sélectionnée garde ce fond.
- Pastille « Parcelle 40 × 25 m · 1 000 m² » de l'en-tête supprimée (la surface reste dans les cartes et dans le tableau).
**Popup de zone**
- **2 colonnes** (largeur 900 px) : à gauche le choix (épaisseur, strates, « Je ne sais pas » ; liste de typologies pour les autres catégories), à droite la surface, le rappel de l'autre scénario et le résultat. Titre et zone sur une ligne. Une colonne sous 760 px.
- Bouton « Supprimer » remplacé par une pastille ✕ (24 px) ; la ligne retirée reste rétablissable avant « Valider ».
**Onglet Saisie et détails**
- Cartes A et B cliquables (bascule), comme à l'Accueil.
- Survol (et focus clavier) d'une ligne du tableau : fond céladon et trait doré à gauche.
- Le cadre du scénario actif (et le voile de l'autre) couvre tout le tableau, de l'en-tête à la ligne « Façade » (total, parcelle et façade compris).
**Technique**
- `verifierDonnees` signale toute ligne sans zone. Tests Node : 20 (zone sédum supprimée, ligne 2 → barre, ligne 9 → pleine terre, ligne sans zone, ancres).
- `outils/generer_zones.py` : zone `pleine-terre` = lignes 9 et 10, zone barre = lignes 2 et 3, calcul des ancres (`ancre`, `ancres` par ligne).
- Fonds retirés de `axo.svg` et `coupe_tranche.svg` par suppression du rectangle `#f6f3ec` (opération manuelle, hors `retoucher_axo.py` qui reste à usage unique sur l'axo 0.8.9).
- Limites connues : traits de repère longs vers les zones à droite de l'axo ; un nom d'étiquette trop long est tronqué (texte complet en infobulle) ; sous 900 px les étiquettes s'empilent sous l'illustration.

## 0.8.12 — bascule de scénario et grisage de la zone sélectionnée
- **Bascule A / B** : les deux sélecteurs nommés (plan de l'Accueil et coupe de l'onglet Saisie) sont actifs et synchronisés ; le scénario choisi devient le seul modifiable (B par défaut au chargement).
- **Repérage du scénario actif**, partout : cadre épais sur sa carte de chiffres clés (Accueil et Saisie), l'autre carte estompée ; filigrane du plan à sa lettre ; mosaïque (ligne inactive estompée) ; étiquettes du plan sur ses valeurs ; popup avec bandeau « Scénario X · nom », bouton « Valider dans X » et rappel « Scénario Y (lecture seule) : … m² ».
- **Tableau** : les colonnes A et B gardent leur place (A à gauche, B à droite) ; les champs de saisie passent dans la colonne du scénario actif, l'autre est voilée et marquée « lecture seule » ; cadre sur la colonne active. Le champ « Surface de la parcelle » suit : la surface forcée de A devient modifiable quand A est actif. L'écart et le gain restent « B − A ».
- **Grisage** : à l'ouverture d'une popup de zone, l'illustration est grisée ; la zone sélectionnée reste en couleur (copie de l'axo découpée sur son contour, dans le calque de zones) avec son contour doré pointillé ; retrait à la fermeture (Valider, Annuler, Échap). Pas de grisage pour les surfaces non représentées (aucun contour).
- Corrections d'affichage : liste déroulante de la popup contenue dans sa largeur ; badge « défaut » placé à gauche du coefficient (il débordait sur la colonne A).
- Limites connues : en A, les étiquettes du plan (lignes 7, 10, 11, propres à B) affichent 0 m² ; la popup, centrée, masque une grande part de l'illustration grisée.
- Le calcul (`calcul.js`) est inchangé ; tests Node : 18.

## 0.8.10 — axonométrie recentrée et illustration cohérente
- **Axonométrie** : retrait du contexte (immeubles et arbres voisins), des lignes grises et des cotes « 40 m » / « 25 m » (la parcelle 40 × 25 m reste dans la pastille de l'en-tête) ; contenu recentré (seul le `viewBox` change : `290 78 920 840`, taille inchangée) ; `axo.svg` passe de 963 à 942 Ko.
- **Cohérence avec les données** : toiture de la barre sans arbustes ni arbres (couverture herbacée / sédum seule, ligne 3 = extensive 9 à 12 cm herbacées) ; sol de la bande est en herbe (pleine terre, ligne 8) au lieu de pavés enherbés ; venelle dallée conservée ; local technique, passerelle bois, panneaux et personnages inchangés.
- **Oiseaux** : les quatre sont conservés et rapprochés de la toiture de la barre.
- **Coupe de principe** : arbustes de la toiture n° 3 retirés (herbacées seules).
- **Répercussion** : nouveau `viewBox` dans `data/zones.json` (lu désormais dans l'axo par `outils/generer_zones.py`) et dans `index.html` ; traits de repère étiquettes → illustration décalés de 15,1 unités vers le haut.
- Nouvel outil `outils/retoucher_axo.py` (bibliothèque standard) : applique ces retouches une seule fois et refuse de s'exécuter si l'axo n'est pas celui de 0.8.9 ou s'il est déjà retouché.
- Limite connue : les deux arbres de la bande est (illustration et coupe) subsistent alors que la ligne 8 est en « pleine terre · 1 strate » (voir ROADMAP).

## 0.8.9 — zones à lignes multiples, surfaces non représentées, données d'exemple cohérentes
- **Modèle zone ↔ lignes** : une zone de l'axonométrie porte une ou plusieurs lignes de sa catégorie (`zones.json` : `type`, `categorie`, `lignes`). La popup liste les lignes de la zone (typologie + surface), avec **« + Ajouter une typologie »** (nouvelle ligne de la même catégorie, rattachée à la zone) et **« Supprimer »** par ligne (surface remise à 0 dans B ; une ligne créée par la popup est retirée) ; rien n'est appliqué avant « Valider dans B ».
- **Surfaces non représentées** : bande sous l'illustration listant les lignes sans zone (ex. ligne 9), ouvrant la même popup ; bouton « + Autre surface ». Le bouton **« + Ajouter une surface »** du tableau est activé (choix de la catégorie, puis popup). L'illustration reste symbolique et ne montre pas toutes les lignes.
- **Types de zones** : `saisie`, `info` (popup d'information sans saisie), `inerte` (non sélectionnable), `facade`.
  - Venelle dallée : ni survol ni focus, infobulle « non comptée dans le CBSh » ; hors tableau et hors calcul.
  - Panneaux photovoltaïques : zone d'information (la végétalisation et le photovoltaïque se cumulent ; texte provisoire, sans source), pas une ligne du tableau.
  - Terrasse bois du plot : zone d'information (assimilée à une toiture classique, comptée dans la ligne 1, modifiable depuis la zone « Toiture bitume »).
- **Données d'exemple** : parcelle forcée à 1 000 m² dans A et B (venelle de 34 m² non comptée) ; ligne 3 = toiture extensive + 9 à 12 cm herbacées (zone `toit-extensive-barre`, ancienne `toit-intensive-barre`) ; ligne 5 : A 306 / B 72 ; ligne 8 = pleine terre 1 strate (coef. 0,7). Nouvelles valeurs : **A 0,136 ; B 0,3687 ; gain +0,23 (+233 m² éco)**.
- `verifierDonnees(nomenclature, projet, zones)` contrôle aussi les zones (lignes existantes, catégorie cohérente, une ligne dans une seule zone). Tests : 18.
- Infobulles « disponible en… » : bascule de scénario et grisage → 0.8.12, export → 0.8.14.

## 0.8.8 — axonométrie cliquable et popups de saisie
- Calque de **14 zones cliquables** sur l'axonométrie (`data/zones.json`, généré par `outils/generer_zones.py` d'après la projection isométrique de l'illustration) : survol et focus clavier (Tab, Entrée / Espace), contour doré pointillé sur les zones de la ligne en cours d'édition.
- **Popup de saisie** (scénario B ; bandeau « Scénario B · Variante « best » », A en lecture seule) ; rien n'est appliqué avant « Valider dans B » ; « Supprimer » remet la surface à 0 ; Échap, clic sur le fond ou « Annuler » ferment sans rien changer :
  - Toitures : épaisseur de substrat + strates (arbustes et arbres : ≥ 20 % de la surface ; sédum réservé à l'extensif −), « Je ne sais pas » = coefficient par défaut, combinaison absente de la nomenclature signalée ;
  - Masses d'eau, Voiries, Espaces verts au sol : liste des typologies de la catégorie avec coefficient ;
  - Façade végétalisée : popup informative (non comptabilisée), surface indicative et case « Mentionner dans le rapport » appliquées au tableau.
- Une popup modifie la **typologie et la surface de la ligne entière** du tableau (ex. bitume de la barre et terrasse du plot = ligne 1) ; le tableau, les cartes, la mosaïque, le gain et les étiquettes de l'axo se recalculent.
- Limites connues : écran étroit (< 900 px), calque masqué ; pour les espaces verts, les strates affichées dans le tableau sont celles par défaut de la typologie choisie ; grisage du reste de l'illustration prévu en 0.8.10.
- Correction : le tableau est regénéré à chaque modification de typologie (`rendreTableau`).
- Tests : cohérence de `zones.json` (15 tests).

## 0.8.6 — surface de la parcelle sur l'Accueil
- Les cartes des scénarios A et B de l'Accueil rappellent la surface de la parcelle sous le CBSh (« Parcelle · 1 000 m² (Σ des surfaces) » ou « (forcée) »), comme dans l'onglet Saisie et détails.
- Étapes suivantes de la ROADMAP décalées d'un cran (axo cliquable 0.8.8, bascule 0.8.10, export 0.8.12) ; infobulles « disponible en… » alignées.

## 0.8.4 — surface de la parcelle : somme des surfaces ou valeur forcée
- La surface de la parcelle (dénominateur du CBSh) n'est plus une constante : par défaut elle vaut la **somme des surfaces** du scénario ; on peut la **forcer** à une valeur supérieure quand tout n'est pas compté (la part non comptée vaut 0 m² éco).
- Deux valeurs distinctes, une par scénario (`scenarios[].surface_parcelle` dans les données, `null` = somme) : A en lecture seule, B saisissable.
- Onglet Saisie et détails : nouvelle ligne « Surface de la parcelle » sous le Total (pastille « = Σ » ou « forcée » ; le champ propose la somme en grisé) ; rappel « Parcelle · … m² » sous « CBSh · … m² éco » dans la carte de chaque scénario ; message de contrôle adapté (part non comptée, ou alerte si Σ dépasse la parcelle forcée).
- Valeur forcée ≤ 0 ou illisible refusée ; mosaïque de l'Accueil calée sur la surface de parcelle de chaque scénario.
- `calculerScenario(lignes, typologies, scénario, surfaceForcée)` : renvoie en plus `forcee` et `nonComptee` ; plus de division par zéro quand rien n'est saisi (CBSh = 0). Tests : 14.
- Les valeurs d'exemple ne changent pas (A = 0,136 ; B = 0,4107).

## 0.8.3 — correctif : onglets et valeurs à 0
- Cause : `js/app.js` et `js/calcul.js` étaient des modules ES, que le navigateur refuse de charger hors serveur (`file://`) ou si le serveur envoie un mauvais type MIME pour `.js` (cas fréquent avec `python -m http.server` sous Windows). Résultat : aucun onglet actif et aucune valeur.
- Les deux fichiers sont maintenant des scripts classiques (`calcul.js` expose `CBShCalcul`, chargé avant `app.js`) : les onglets fonctionnent dans tous les cas.
- Si les données (`fetch` de `data/*.json`) ne peuvent pas être chargées, un message explicite s'affiche (consigne `python -m http.server` en `file://`).
- `package.json` : suppression de `"type": "module"` ; tests adaptés (10/10).

## 0.8.2 — nomenclature JSON, calcul, tableau éditable
- Nomenclature de septembre 2024 convertie en `data/nomenclature.json` (41 typologies, coefficients et valeurs par défaut lus dans la grille ; identifiants attribués dans l'ordre de la grille, ses `#REF!` étant cassés). Script de conversion : `outils/nomenclature_xlsx_vers_json.py`.
- Projet d'exemple en `data/projet_exemple.json` (parcelle, scénarios A et B, 12 lignes, façade végétalisée hors CBSh).
- Calcul pur dans `js/calcul.js` : CBSh = Σ (surface × coef.) / surface de la parcelle, par scénario et par catégorie, gain B / A, contrôle Σ surfaces = surface de la parcelle, règles de strates, contrôle de cohérence des données.
- Tests : `npm test` (Node ≥ 20, aucune dépendance) — nomenclature, projet d'exemple (A 0,136 ; B 0,4107), modification de surface, cas limites.
- Tableau d'occupation des sols généré depuis les données ; **surfaces du scénario B modifiables** (A en lecture seule). Cartes, gain, étiquettes de l'axo, mosaïque et totaux se recalculent à la saisie ; alerte si Σ surfaces ≠ surface de la parcelle ; valeur vide = 0, valeur négative refusée.
- Textes : titre « Capacité d’accueil biodiversité d’un projet », sous-titre « Calcul du Coefficient de Biotope Surfacique harmonisé », pied de page réduit à la mention GT 7 / Cap 2030 avec le seul lien GT 7 Biodiversité, « Outil CBSh » remplacé par « CBSh visuel ».
- Libellé « éco-aménageables » en variable (`LIBELLE_ECO_AMENAGEABLES`, en tête de `js/app.js`).
- Le site charge ses données par `fetch` : il doit être servi (GitHub Pages ou `python -m http.server`), pas ouvert en `file://`.
- `package.json` minimal (script de test).

## 0.8.0 — squelette statique
- Squelette HTML/CSS/JS statique (GitHub Pages, sans dépendance, sans appel externe).
- Deux onglets fonctionnels : **Accueil** et **Saisie et détails** (navigation clavier, lien direct `#saisie`).
- Accueil : cartes A / gain / B, plan de la parcelle (axonométrie illustrée, 3 étiquettes reliées), mosaïque « de la surface à la valeur écologique ».
- Saisie et détails : cartes A / B, coupe de principe « tranche », tableau d'occupation des sols (12 lignes, total, façade végétalisée hors CBSh).
- Données d'exemple en dur (A = 0,14 ; B = 0,41 ; gain +0,27), remplacées en 0.8.2. Sélecteurs, champs de saisie et export présents mais non actifs.
- Police Inter auto-hébergée (sous-ensemble latin, licence OFL dans `assets/fonts/`).
- Mention GT 7 / Cap 2030 en pied de page.
- Axonométrie recadrée (viewBox) sur la zone utile ; couleurs de texte secondaires assombries pour le contraste (≥ 4,5:1).
