"use strict";
// CBSh — réglages et textes modifiables, regroupés ici pour être retrouvés et relus facilement.
// Aucune logique : seulement des valeurs. Chargé en premier ; les autres scripts les lisent via `CBShConfig`.
// Script classique (pas de module ES) : il se charge aussi quand la page est ouverte depuis un fichier.
// La palette et les dimensions de la mise en page restent dans css/style.css (variables de :root).

(function () {
// ================= Données et langue =================
const CHEMIN_NOMENCLATURE = "data/nomenclature.json";
const CHEMIN_PROJET = "data/projet_exemple.json";
const CHEMIN_ZONES = "data/zones.json";            // zones cliquables de l'axonométrie (généré par outils/generer_zones.py)
const CHEMIN_AXO = "assets/axo.svg";               // illustration (copie en couleur découpée sur la zone sélectionnée)
const LANGUE = "fr-FR";

// ================= Scénarios =================
const CLES_SCENARIOS = ["A", "B"];                 // l'interface gère exactement ces deux scénarios, dans cet ordre
const SCENARIO_BASE = "A";                         // le gain se lit « variante / base »
const SCENARIO_VARIANTE = "B";
const SCENARIO_PAR_DEFAUT = "A";                   // scénario actif au chargement (seul modifiable ; l'autre est en lecture seule)
const NOM_SCENARIO_MAX = 40;                       // longueur maximale du nom d'un scénario
const NOM_COURT_MAX = 14;                          // nom abrégé (sélecteur de la coupe) : tronqué au-delà

// ================= Nomenclature =================
// Clés des catégories (nomenclature.json, reprises dans les classes CSS .cat-<clé>)
const CAT_TOITURE = "bat";                         // toitures (popup à épaisseur de substrat et strates)
const CAT_VOIRIE = "voi";
const CAT_EV = "ev";                               // espaces verts au sol
const CAT_EAU = "eau";

// ================= Calcul et affichage des résultats =================
const TOLERANCE_SURFACE = 0.05;                    // m² : dépassement toléré de la surface de la parcelle (forcée) par Σ des surfaces
const SURFACE_MAX = 1e9;                           // m² : borne haute d'une surface saisie ou importée (évite les débordements numériques)
const ECHELLE_BARRE_KPI = 250;                     // m² éco correspondant à une barre pleine (cartes de l'Accueil)
const SEUIL_NUMERO_MOSAIQUE = 0.027;               // part de la parcelle à partir de laquelle un bloc de la mosaïque affiche son n°
const SEUIL_M2_MOSAIQUE = 0.087;                   // … et sa surface en m²
const SEUIL_ECART_AFFICHE = 0.05;                  // m² éco : en dessous, l'écart d'une ligne n'est pas affiché

// ================= Plan de l'Accueil (scène en unités de conception, voir .plan-stage dans style.css) =================
// PLAN_LARGEUR / PLAN_HAUTEUR / PLAN_X_AXO / PLAN_LARGEUR_AXO doivent rester cohérents avec style.css (aspect-ratio, --u, .zones)
// et avec le viewBox du calque « liens » de index.html.
const PLAN_LARGEUR = 1370, PLAN_HAUTEUR = 703;      // scène entière : colonne de légendes | axonométrie | colonne de légendes
const PLAN_X_AXO = 300, PLAN_LARGEUR_AXO = 770;     // position et largeur de l'axonométrie dans la scène
const ETIQ_LARGEUR = 280, ETIQ_HAUTEUR = 50;        // étiquette
const ETIQ_ECART_AXO = 20;                          // espace entre l'axonométrie et chaque colonne d'étiquettes
const ETIQ_MAX_PAR_COTE = 8;                        // au-delà, les étiquettes les plus proches du centre passent de l'autre côté
const ETIQ_PAS_MAX = 66;                            // écart maximal entre deux étiquettes (le pas se resserre s'il y en a beaucoup)
const ETIQ_COUDE_DANS_AXO = 20;                     // le coude des traits de repère est à cette distance du bord de l'axonométrie
const ETIQ_DECALAGE_REPERE = 10;                    // décalage vertical entre deux repères d'une même zone
const ETIQ_RAYON_REPERE = 5;                        // rayon du point de repère sur l'illustration
const ETIQ_PASSES_MAX = 50;                         // rangement des étiquettes : nombre maximal de passes d'échanges
const ETIQ_RANGEMENT_MAX = 20;                      // au-delà (par colonne), étiquettes rangées par hauteur seulement (le rangement coûte ≈ n⁴)

// ================= Vue du ciel (plan à l'échelle de la parcelle) =================
// Plan dessiné à partir des dimensions de la parcelle (largeur × profondeur) et des surfaces saisies : l'échelle s'adapte (10 m comme 300 m).
// Unités du dessin : « u » = unité du viewBox du SVG (le SVG se met à la largeur de la carte).
const VUE_LARGEUR = 800;                           // u : largeur du viewBox
const VUE_MARGES = { gauche: 16, droite: 44, haut: 50, bas: 36 };    // u : cotes, couronnes d'arbres qui dépassent du plan
const VUE_HAUTEUR_PLAN_MAX = 420;                  // u : hauteur maximale du plan (parcelle étroite et profonde)
const DIMENSION_MAX = 10000;                       // m : largeur ou profondeur maximale saisissable
// Dimensions de la parcelle : déduites de la surface de la parcelle du scénario affiché (forcée, sinon Σ des surfaces).
// Mode auto : rectangle d'or, largeur = √(surface × φ) arrondie au pas, profondeur = surface / largeur (l'aire reste exacte).
// Une dimension peut être figée (cadenas) : l'autre vaut surface / dimension figée.
const NOMBRE_OR = (1 + Math.sqrt(5)) / 2;          // φ ≈ 1,618 : rapport largeur / profondeur en mode auto
const PARCELLE_PAS_M = 5;                          // m : arrondi de la largeur en mode auto (et largeur minimale)
const BLOCAGES_PARCELLE = ["auto", "largeur", "profondeur"];   // dimension figée : aucune (auto), largeur ou profondeur
const ARBRE_M2 = 50;                               // 1 arbre pour 50 m² d'une surface dont la strate arborée est cochée
const ARBRE_VOIRIE_M2 = 40;                        // voirie « avec arbres » : plus de 2 arbres / 100 m² (ici 2,5)
const ARBUSTE_M2 = 40;                             // 1 massif d'arbustes pour 40 m² (strate arbustive cochée)
const ARBRES_MAX = 12, ARBUSTES_MAX = 10;          // nombre maximal par surface (lisibilité)
const ARBRE_RAYON_M = 3, ARBUSTE_RAYON_M = 1.2;    // m : rayon réel de la couronne ; le pictogramme suit l'échelle, borné ci-dessous
const ARBRE_RAYON_U = [6, 13], ARBUSTE_RAYON_U = [3, 6.5];     // u : bornes du rayon des pictogrammes
const ACROTERE_M = 0.35, ACROTERE_U = [3, 6];       // épaisseur de l'acrotère (m) et ses bornes d'affichage (u)
const ETIQ_VUE_MIN_U = [18, 14];                   // u : taille minimale (largeur, hauteur) d'une surface pour afficher son numéro
const M2_VUE_MIN_U = [56, 34];                     // u : … et sa surface en m²
const NON_SAISIE_MIN_U = [70, 22];                 // u : taille minimale de la part non saisie pour afficher « non saisie · … m² »
const EMPRISE_LIBELLE_MIN_U = 120;                 // u : en dessous, la cote de l'emprise bâtie s'écrit sans le mot « emprise »
// Couleurs du dessin (palette du projet ; la légende de la page reprend les mêmes valeurs dans les variables --vc-* de style.css)
const VUE_COULEURS = { trait: "#2a3439", acrotere: "#efeae0", horsSaisie: "#f4f4f2", arbre: "#b9d6a8", arbuste: "#8fb07a" };
// Fond, motif et texte clair (fond foncé) par typologie : [identifiants de nomenclature.json, style].
// Motifs (ids du <defs> de vue_ciel.js) : gravier, sedum, herbe, points, paves, vague.
const VUE_STYLES = [
  [[1], { fond: "#7d8288", motif: "gravier", clair: true }],                     // toiture classique : bitume gris
  [[2], { fond: "#d4e3b5", motif: "sedum" }],                                    // toiture extensive − : sédum
  [[3, 4], { fond: "#c6dca8", motif: "herbe" }],                                 // extensive +
  [[5, 6], { fond: "#b9d6a0", motif: "herbe" }],                                 // semi-intensive
  [[7, 8, 9], { fond: "#acd092", motif: "herbe" }],                              // intensive −
  [[10, 11, 12], { fond: "#a0c486", motif: "herbe" }],                           // intensive +
  [[13, 16], { fond: "#27415c", motif: "points", clair: true }],                 // voirie minérale imperméable
  [[14, 17], { fond: "#4d6f93", motif: "points", clair: true }],                 // semi-perméable
  [[15, 18], { fond: "#35567a", motif: "paves", clair: true }],                  // mixte
  [[19, 20, 21, 22, 23, 24, 25, 26], { fond: "#6f9a6d", motif: "herbe", clair: true }],   // espace vert sur dalle
  [[27, 28, 29], { fond: "#588157", motif: "herbe", clair: true }],              // pleine terre
  [[30, 31, 32, 33, 34], { fond: "#9aa85f", motif: "herbe" }],                   // espace agricole
  [[35], { fond: "#7fae63", motif: "herbe" }],                                   // prairie permanente
  [[36], { fond: "#4a7348", motif: "herbe", clair: true }],                      // espace naturel
  [[37, 40, 41], { fond: "#6fb3d9", motif: "vague" }],                           // bassin, noue, fossé
  [[38, 39], { fond: "#5aa7c9", motif: "vague" }],                               // milieux humides
];
const VUE_STYLES_CATEGORIE = {                     // repli pour une typologie ajoutée plus tard
  [CAT_TOITURE]: { fond: "#b9d6a0", motif: "herbe" },
  [CAT_VOIRIE]: { fond: "#35567a", motif: "points", clair: true },
  [CAT_EV]: { fond: "#588157", motif: "herbe", clair: true },
  [CAT_EAU]: { fond: "#6fb3d9", motif: "vague" },
};
const VUE_STYLE_DEFAUT = { fond: "#d9d9d4", motif: "points" };

// ================= Aide =================
const AIDE_SEUIL_SECTION = 0.3;                     // une section est « courante » quand son haut a passé ce rapport de la hauteur de l'écran

// ================= Sauvegarde, import et export =================
const CLE_STOCKAGE = "cbsh_visuel_projet";          // clé de localStorage
const FORMAT = "cbsh-visuel";                       // marque de l'enveloppe de sauvegarde
const VERSION_FORMAT = 1;                           // à incrémenter si la structure du projet change
const DELAI_SAUVEGARDE_MS = 400;                    // sauvegarde locale différée après la dernière modification (évite une écriture par frappe)
const DELAI_CONFIRMATION_MS = 5000;                 // « Revenir à l'exemple » : délai pour confirmer
const ERREURS_AFFICHEES = 3;                        // import refusé : nombre de motifs cités dans le message
const TEXTE_MAX = 200;                              // longueur maximale d'un texte libre (nom du projet, précisions)
const ZONE_ID_MAX = 60;                             // longueur maximale d'un identifiant de zone lu dans un projet
const LIGNES_MAX = 500;                             // nombre maximal de lignes d'un projet importé
const TAILLE_FICHIER_MAX = 1_000_000;               // octets : au-delà, un fichier importé est refusé
const SEPARATEUR_CSV = ";";                         // Excel en français
const DECIMALES_M2 = 2, DECIMALES_CBSH = 4;         // arrondis du CSV

// ================= Textes =================
const LIBELLE_ECO_AMENAGEABLES = "éco-aménageables";   // texte « m² éco-aménageables » (cartes de l'Accueil)
const TEXTES = {
  // Chargement des données
  erreurFichier: "Page ouverte depuis un fichier : les données ne peuvent pas être chargées. À la racine du dépôt, lancez « python -m http.server 8000 » puis ouvrez http://localhost:8000/.",
  erreurDonnees: "Impossible de charger les données (nomenclature ou projet). Vérifiez le dossier data/ et rechargez la page.",
  // Sauvegarde locale
  sauvegardeFaite: (heure) => `Enregistré dans ce navigateur à ${heure}.`,
  sauvegardeImpossible: "Enregistrement dans ce navigateur impossible : pensez à exporter le projet (.json).",
  restaurationIllisible: "La sauvegarde de ce navigateur n’a pas pu être relue : l’exemple est affiché. Elle sera remplacée à votre prochaine modification.",
  restaurationFaite: (debut, date) => `${debut} (${date}). Menu « Projet » → « Revenir à l’exemple » pour repartir de l’exemple.`,
  debutRestaurationAuto: "Projet restauré depuis la sauvegarde de ce navigateur",
  debutRestaurationImport: "Projet importé",
  // Import
  importIllisible: "Import impossible : le fichier n’a pas pu être lu.",
  importRefuse: (motifs) => `Import refusé : ${motifs}`,
  importAutres: (n) => ` (+ ${n} autres)`,
  parcelleInvalide: (max) => `Dimension invalide : un nombre supérieur à 0 et d’au plus ${max} m.`,
  parcelleSurface: (cle, surface, forcee) => `Surface du scénario ${cle} : ${surface} m² (${forcee ? "forcée" : "Σ des surfaces"}).`,
  parcelleSansSurface: (cle) => `Scénario ${cle} : aucune surface saisie, dimensions non calculées.`,
  parcelleMode: { auto: "Auto (nombre d’or) : largeur ≈ √(surface × 1,618) arrondie à 5 m, profondeur = surface / largeur. Saisir une dimension la fige.",
                  largeur: "Largeur figée : profondeur = surface / largeur. Rouvrir le cadenas pour revenir au nombre d’or.",
                  profondeur: "Profondeur figée : largeur = surface / profondeur. Rouvrir le cadenas pour revenir au nombre d’or." },
  planDepasse: (somme, parcelle) => `La somme des surfaces (${somme} m²) dépasse la parcelle (${parcelle} m²) : le plan est réduit à l’échelle.`,
  sousPlan: { axo: "Isométrie à l’échelle · coupe du sol par type de surface",
              ciel: "Plan à l’échelle de la parcelle · surfaces proportionnelles, localisation non représentative" },
  aidePlan: { axo: "Cliquez sur une zone de l’illustration ou sur une étiquette pour saisir ses surfaces · une étiquette par ligne du tableau",
              ciel: "Cliquez sur une surface pour modifier ses m² · une zone sans surface s’ajoute avec les boutons « + » sous le plan" },
  planVide: "Aucune surface saisie : le plan apparaît dès la première surface.",
  importStockage: "Import impossible : ce navigateur n’autorise pas l’enregistrement local.",
  importTropGros: "Fichier trop volumineux pour un projet CBSh.",
  // Confirmations et erreurs de saisie
  confirmerReinitialisation: "Confirmer : effacer vos saisies",
  confirmerImport: "Confirmer : remplacer vos saisies",
  brouillonNonValide: (cle) => `Saisie non validée : « Valider dans ${cle} » l’enregistre, « Annuler » ou Échap l’abandonne.`,
  surfaceInvalide: (n) => `Ligne ${n} : surface invalide. Saisissez un nombre positif (vide = 0 m²) ; le calcul garde la dernière valeur valide.`,
  parcelleForceeInvalide: "Surface de la parcelle invalide : saisissez un nombre supérieur à 0, ou videz le champ pour retenir la somme des surfaces.",
};

globalThis.CBShConfig = Object.freeze({
  CHEMIN_NOMENCLATURE, CHEMIN_PROJET, CHEMIN_ZONES, CHEMIN_AXO, LANGUE,
  CLES_SCENARIOS, SCENARIO_BASE, SCENARIO_VARIANTE, SCENARIO_PAR_DEFAUT, NOM_SCENARIO_MAX, NOM_COURT_MAX,
  CAT_TOITURE, CAT_VOIRIE, CAT_EV, CAT_EAU,
  TOLERANCE_SURFACE, SURFACE_MAX, ECHELLE_BARRE_KPI, SEUIL_NUMERO_MOSAIQUE, SEUIL_M2_MOSAIQUE, SEUIL_ECART_AFFICHE,
  PLAN_LARGEUR, PLAN_HAUTEUR, PLAN_X_AXO, PLAN_LARGEUR_AXO, ETIQ_LARGEUR, ETIQ_HAUTEUR, ETIQ_ECART_AXO, ETIQ_MAX_PAR_COTE,
  ETIQ_PAS_MAX, ETIQ_COUDE_DANS_AXO, ETIQ_DECALAGE_REPERE, ETIQ_RAYON_REPERE, ETIQ_PASSES_MAX, ETIQ_RANGEMENT_MAX,
  AIDE_SEUIL_SECTION,
  VUE_LARGEUR, VUE_MARGES, VUE_HAUTEUR_PLAN_MAX, DIMENSION_MAX, NOMBRE_OR, PARCELLE_PAS_M, BLOCAGES_PARCELLE, ARBRE_M2, ARBRE_VOIRIE_M2, ARBUSTE_M2, ARBRES_MAX, ARBUSTES_MAX,
  ARBRE_RAYON_M, ARBUSTE_RAYON_M, ARBRE_RAYON_U, ARBUSTE_RAYON_U, ACROTERE_M, ACROTERE_U, ETIQ_VUE_MIN_U, M2_VUE_MIN_U,
  NON_SAISIE_MIN_U, EMPRISE_LIBELLE_MIN_U, VUE_COULEURS, VUE_STYLES, VUE_STYLES_CATEGORIE, VUE_STYLE_DEFAUT,
  CLE_STOCKAGE, FORMAT, VERSION_FORMAT, DELAI_SAUVEGARDE_MS, DELAI_CONFIRMATION_MS, ERREURS_AFFICHEES,
  TEXTE_MAX, ZONE_ID_MAX, LIGNES_MAX, TAILLE_FICHIER_MAX, SEPARATEUR_CSV, DECIMALES_M2, DECIMALES_CBSH,
  LIBELLE_ECO_AMENAGEABLES, TEXTES,
});
})();
