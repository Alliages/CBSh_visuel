"use strict";
// CBSh visuel — état de l'interface et accès partagés par les scripts d'interface (popups.js, sauvegarde.js, app.js).
// Ordre de chargement (index.html) : config, formats, calcul, projet_io, vue_ciel, etiquettes, saisie (modules purs, testés sous Node)
// → etat, popups, sauvegarde, app (interface). Scripts classiques : leurs déclarations de premier niveau sont communes à toute la page ;
// les réglages et les fonctions des modules purs sont donc déstructurés ici, une seule fois. Un script peut appeler une fonction
// d'un script chargé après lui : les appels ont lieu au démarrage (fin de app.js) ou sur une action de l'utilisateur.

// ================= Réglages (config.js) et modules purs =================
const { CHEMIN_NOMENCLATURE, CHEMIN_PROJET, CHEMIN_ZONES, CHEMIN_AXO, LANGUE,
        CLES_SCENARIOS, SCENARIO_BASE, SCENARIO_VARIANTE, SCENARIO_PAR_DEFAUT, NOM_SCENARIO_MAX, NOM_COURT_MAX, CAT_TOITURE,
        ECHELLE_BARRE_KPI, SEUIL_NUMERO_MOSAIQUE, SEUIL_M2_MOSAIQUE, SEUIL_ECART_AFFICHE, ETIQ_RAYON_REPERE, AIDE_SEUIL_SECTION,
        CLE_STOCKAGE, DIMENSION_MAX, DELAI_SAUVEGARDE_MS, DELAI_CONFIRMATION_MS, ERREURS_AFFICHEES, TAILLE_FICHIER_MAX,
        LIBELLE_ECO_AMENAGEABLES, TEXTES } = CBShConfig;
const { indexerTypologies, calculerScenario, ecartScenarios, verifierDonnees, zoneDeLigne: zoneDeLigneDans } = CBShCalcul;
const { serialiser, lireSauvegarde, validerProjet, lireFichierProjet, genererCsv, nomFichier } = CBShProjet;
const { construireVue, dimensionsParcelle } = CBShVueCiel;
const { NBSP, entier, dec1, cbshTxt, coefTxt, signe, esc } = CBShFormats;
const { nomEtiquette, disposerEtiquettes } = CBShEtiquettes;
const { typologieDefaut, stratesParDefaut, classesToiture, stratesPossibles, typologieDeClasse, stratesPourClasse, lireNombre } = CBShSaisie;

// ================= État =================
let nomenclature = null;     // data/nomenclature.json
let projet = null;           // data/projet_exemple.json (copie de travail : les surfaces du scénario actif sont modifiées ici)
let typologies = null;       // index id → typologie
let classesDeToiture = [];   // classes de toiture de la popup (épaisseur de substrat), calculées une fois au démarrage
let zonesDonnees = null;     // data/zones.json
let resultats = {};          // clé de scénario → résultat de calculerScenario
let scenarioActif = SCENARIO_PAR_DEFAUT;   // scénario modifiable (bascule A / B)
let sauvegardeActive = false;  // vrai dès la première modification (ou après une restauration) : avant, rien n'est écrit dans le navigateur
let minuteurSauvegarde = null; // sauvegarde différée en attente (null = aucune)
let vueActive = "axo";          // affichage du plan de l'Accueil : "axo" (axonométrie) ou "ciel" (vue du ciel à l'échelle)
let cleGrisage = null;         // zones actuellement grisées (clé) : le calque n'est refait que si elle change
let disposition = { cle: null, etiquettes: [] };   // disposition des étiquettes, refaite seulement si les lignes ou leurs zones changent
let declencheur = null;        // étiquette (ou surface de la vue du ciel) qui a ouvert la popup (redessinée à la validation : le focus lui est rendu par son n° de ligne)
let brouillon = null;          // saisie en cours dans la popup : { zone, categorie, lignes: [lignes brouillon], initial } (rien n'est appliqué avant « Valider »)
let avertiFermeture = false;   // la popup a déjà averti qu'une saisie non validée serait perdue
let afficherMenuParcelle = null;  // met à jour le menu « Parcelle » s'il est ouvert (fonction définie par initialiserParcelle)

// Éléments de la page (les scripts sont chargés en fin de <body> : ils existent déjà)
const popup = document.getElementById("popup-zone");
const pointeurFin = window.matchMedia("(pointer: fine)");   // souris : focus automatique dans un champ ; écran tactile : pas de clavier ouvert d'office

// ================= Accès aux données =================
const classeCat = (cle) => `cat-${cle}`;
const libelleCategorie = (cle) => nomenclature.categories.find((c) => c.cle === cle).libelle;
const scenarioDe = (cle) => projet.scenarios.find((s) => s.cle === cle);
const scenarioCourant = () => scenarioDe(scenarioActif);
const autreScenario = () => projet.scenarios.find((s) => s.cle !== scenarioActif).cle;
/** Surface de parcelle forcée du scénario (null = somme des surfaces). */
const surfaceForcee = (cle) => scenarioDe(cle).surface_parcelle ?? null;
const ligneDe = (n) => projet.lignes.find((l) => l.n === n);
const surfaceActive = (ligne) => ligne.surfaces[scenarioActif] ?? 0;
/** Vrai si la ligne vaut 0 m² dans tous les scénarios. */
const ligneVide = (ligne) => projet.scenarios.every(({ cle }) => (ligne.surfaces[cle] ?? 0) === 0);

const trouverZone = (id) => zonesDonnees.zones.find((z) => z.id === id);
/** Zone de saisie d'une ligne : celle mémorisée sur la ligne (ligne créée), sinon celle qui la liste (zones.json) ; undefined si aucune. */
const zoneDeLigne = (ligne) => zoneDeLigneDans(ligne, zonesDonnees);
const lignesDeZone = (zone) => projet.lignes.filter((l) => zoneDeLigne(l)?.id === zone.id);
const zonesDeSaisie = (categorie) => zonesDonnees.zones.filter((z) => z.type === "saisie" && z.categorie === categorie);
/** Zones de saisie dont toutes les lignes valent 0 m² dans le scénario actif (grisées sur l'axonométrie, boutons « + » de la vue du ciel). */
const zonesVides = () => zonesDonnees.zones.filter((z) => z.type === "saisie" && lignesDeZone(z).every((l) => surfaceActive(l) === 0));

// ================= Utilitaires d'interface =================
/** Nombre lu dans un champ numérique (voir lireNombre) ; undefined si le navigateur le juge illisible (« 1e », « -- »…). */
const nombreDuChamp = (champ, vide, strict = false) => (champ.validity.badInput ? undefined : lireNombre(champ.value, vide, strict));

/** Pose les variables CSS portées par les attributs data-css-<nom> des descendants de `racine` (propriété --<nom>). La politique
 *  de sécurité de contenu interdit les attributs style dans le HTML généré ; style.setProperty reste permis. */
function poserVariablesCss(racine) {
  for (const el of racine.querySelectorAll("*")) {
    for (const { name, value } of [...el.attributes]) {
      if (name.startsWith("data-css-")) el.style.setProperty(`--${name.slice("data-css-".length)}`, value);
    }
  }
}

/** Menu déroulant (pastille « Parcelle », menu « Projet ») : le bouton l'ouvre et le ferme ; un clic hors de `selecteur`, Échap
 *  (focus rendu au bouton) ou un focus parti hors du menu le ferment. `surBascule(ouvert)` suit chaque ouverture et fermeture.
 *  Renvoie la fonction d'ouverture / fermeture. */
function menuDeroulant(bouton, panneau, selecteur, surBascule = () => {}) {
  const ouvrir = (ouvert) => {
    panneau.hidden = !ouvert;
    bouton.setAttribute("aria-expanded", String(ouvert));
    surBascule(ouvert);
  };
  bouton.addEventListener("click", () => ouvrir(panneau.hidden));
  document.addEventListener("click", (e) => { if (!panneau.hidden && !e.target.closest(selecteur)) ouvrir(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panneau.hidden) { ouvrir(false); bouton.focus(); } });
  panneau.addEventListener("focusout", (e) => { if (e.relatedTarget && !e.relatedTarget.closest(selecteur)) ouvrir(false); });
  return ouvrir;
}
