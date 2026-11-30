"use strict";
// CBSh — disposition des étiquettes du plan de l'Accueil (aucun accès au DOM : testable sous Node, `npm test`).
// Une étiquette par ligne rattachée à une zone, en deux colonnes de part et d'autre de l'axonométrie, reliées à leur repère
// sur l'illustration par un trait coudé. La disposition ne dépend que des lignes et de leurs zones, pas des surfaces :
// l'interface la mémorise et ne la refait que lorsqu'une ligne est ajoutée, supprimée ou change de zone.
// Script classique (pas de module ES) : il se charge aussi quand la page est ouverte depuis un fichier.

(function () {
// ================= Réglages (voir config.js) =================
const { PLAN_LARGEUR, PLAN_HAUTEUR, PLAN_X_AXO, PLAN_LARGEUR_AXO, ETIQ_LARGEUR, ETIQ_HAUTEUR, ETIQ_ECART_AXO, ETIQ_MAX_PAR_COTE,
        ETIQ_PAS_MAX, ETIQ_COUDE_DANS_AXO, ETIQ_DECALAGE_REPERE, ETIQ_PASSES_MAX, ETIQ_RANGEMENT_MAX } = globalThis.CBShConfig;
const ETIQ_X_DROITE = PLAN_X_AXO + PLAN_LARGEUR_AXO + ETIQ_ECART_AXO;   // abscisse de la colonne de droite

/** Nom court d'une ligne pour son étiquette : intitulé de typologie + strates (typologie à strates) ou précision / condition.
 *  Repli sur la condition complète si `vegetation` manque (nomenclature.json d'avant 0.9.6 encore en cache du navigateur). */
function nomEtiquette(ligne, t) {
  const detail = t.strates ? (t.vegetation ?? t.condition) : (ligne.precision ?? t.condition);
  return `${t.libelle} · ${detail}`;
}

/** Vrai si les segments [a1 a2] et [b1 b2] se croisent (test d'orientation). */
function segmentsSeCroisent(a1, a2, b1, b2) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a1, a2, b1) !== o(a1, a2, b2) && o(b1, b2, a1) !== o(b1, b2, a2);
}

/** Range les étiquettes d'une colonne de façon à limiter les croisements de traits : départ = ordre des repères en hauteur, puis
 *  échanges de deux étiquettes tant que le nombre de croisements diminue. `reperes` est réordonné sur place. Chaque passe coûte
 *  ≈ n⁴ tests : au-delà de ETIQ_RANGEMENT_MAX étiquettes, l'ordre des hauteurs est gardé tel quel. */
function ordonnerEtiquettes(reperes, yDe, xCoude) {
  if (reperes.length > ETIQ_RANGEMENT_MAX) return;
  const croisements = () => {
    let n = 0;
    for (let i = 0; i < reperes.length; i++) {
      for (let j = i + 1; j < reperes.length; j++) {
        if (segmentsSeCroisent({ x: xCoude, y: yDe(i) }, reperes[i], { x: xCoude, y: yDe(j) }, reperes[j])) n++;
      }
    }
    return n;
  };
  let meilleur = croisements();
  for (let passe = 0, ameliore = true; ameliore && passe < ETIQ_PASSES_MAX; passe++) {
    ameliore = false;
    for (let i = 0; i < reperes.length; i++) {
      for (let j = i + 1; j < reperes.length; j++) {
        [reperes[i], reperes[j]] = [reperes[j], reperes[i]];
        const n = croisements();
        if (n < meilleur) { meilleur = n; ameliore = true; }
        else [reperes[i], reperes[j]] = [reperes[j], reperes[i]];          // pas mieux : on annule l'échange
      }
    }
  }
}

/**
 * Dispose les étiquettes. Chaque repère va dans la colonne de la moitié de la scène où il se trouve (au plus ETIQ_MAX_PAR_COTE
 * par côté : les repères les plus proches du centre passent de l'autre côté), puis chaque colonne est centrée verticalement et rangée.
 * @param {Array<{n:number, zone:string, ancre:number[]}>} lignes  dans l'ordre du projet ; `ancre` : [x, y] dans le repère de l'axonométrie
 * @param {string} viewBox  viewBox de l'axonométrie (zones.json)
 * @returns {Array<{n, zone, x, y, xEtiq, yEtiq, xBord, xCoude}>}  coordonnées de la scène : repère (x, y), étiquette (xEtiq, yEtiq),
 *          bord de l'étiquette d'où part le trait (xBord) et coude du trait (xCoude)
 */
function disposerEtiquettes(lignes, viewBox) {
  const [vx, vy, vl] = viewBox.split(" ").map(Number);
  const echelle = PLAN_LARGEUR_AXO / vl;                      // axonométrie (repère du SVG) → scène
  const rangDansZone = new Map();
  const reperes = lignes.map(({ n, zone, ancre: [ax, ay] }) => {
    const rang = rangDansZone.get(zone) ?? 0;                 // deux lignes d'une même zone : repères légèrement décalés
    rangDansZone.set(zone, rang + 1);
    return { n, zone, x: PLAN_X_AXO + (ax - vx) * echelle, y: (ay - vy) * echelle + rang * ETIQ_DECALAGE_REPERE };
  });
  const milieu = PLAN_LARGEUR / 2;
  const gauche = reperes.filter((r) => r.x < milieu), droite = reperes.filter((r) => r.x >= milieu);
  const alleger = (trop, autre) => {
    trop.sort((a, b) => Math.abs(a.x - milieu) - Math.abs(b.x - milieu));
    while (trop.length > ETIQ_MAX_PAR_COTE && autre.length < ETIQ_MAX_PAR_COTE) autre.push(trop.shift());
  };
  if (gauche.length > ETIQ_MAX_PAR_COTE) alleger(gauche, droite);
  else if (droite.length > ETIQ_MAX_PAR_COTE) alleger(droite, gauche);

  const colonne = (liste, xEtiq, xBord, xCoude) => {
    liste.sort((a, b) => a.y - b.y || a.n - b.n);             // ordre de départ : hauteur des repères
    const n = liste.length;
    const pas = n > 1 ? Math.min(ETIQ_PAS_MAX, (PLAN_HAUTEUR - ETIQ_HAUTEUR) / (n - 1)) : 0;
    const haut = (PLAN_HAUTEUR - ETIQ_HAUTEUR - pas * (n - 1)) / 2 + ETIQ_HAUTEUR / 2;     // pile centrée verticalement
    ordonnerEtiquettes(liste, (i) => haut + i * pas, xCoude);
    return liste.map((r, i) => ({ ...r, xEtiq, yEtiq: haut + i * pas, xBord, xCoude }));
  };
  return [
    ...colonne(gauche, 0, ETIQ_LARGEUR, PLAN_X_AXO + ETIQ_COUDE_DANS_AXO),
    ...colonne(droite, ETIQ_X_DROITE, ETIQ_X_DROITE, PLAN_X_AXO + PLAN_LARGEUR_AXO - ETIQ_COUDE_DANS_AXO),
  ];
}

globalThis.CBShEtiquettes = Object.freeze({ nomEtiquette, segmentsSeCroisent, ordonnerEtiquettes, disposerEtiquettes });
})();
