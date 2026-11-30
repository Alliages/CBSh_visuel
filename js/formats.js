"use strict";
// CBSh — formats d'affichage des nombres et échappement HTML, communs à l'interface et à la vue du ciel
// (aucun accès au DOM : testable sous Node, `npm test`).
// Script classique (pas de module ES) : il se charge aussi quand la page est ouverte depuis un fichier.

(function () {
const { LANGUE } = globalThis.CBShConfig;

const NBSP = "\u00a0";                              // espace insécable : « 1 000 m² » ne se coupe pas en fin de ligne
// useGrouping « always » : sans lui, le français écrit « 1000 » au lieu de « 1 000 »
const nf0 = new Intl.NumberFormat(LANGUE, { maximumFractionDigits: 0, useGrouping: "always" });
const nf1 = new Intl.NumberFormat(LANGUE, { maximumFractionDigits: 1, useGrouping: "always" });
const nf2 = new Intl.NumberFormat(LANGUE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nfCoef = new Intl.NumberFormat(LANGUE, { minimumFractionDigits: 1, maximumFractionDigits: 2 });

/** Espace fine insécable du français (U+202F, séparateur de milliers) → espace insécable ordinaire, mieux rendue par les polices. */
const espaceInsecable = (t) => t.replace(/\u202f/g, NBSP);
const entier = (x) => espaceInsecable(nf0.format(x));
const dec1 = (x) => espaceInsecable(nf1.format(x));
const cbshTxt = (x) => nf2.format(x);
const coefTxt = (x) => nfCoef.format(x);
const metres = (x) => (x >= 100 ? entier(x) : dec1(x));

// Règle d'arrondi des m² éco : les totaux et les écarts (cartes, tableau, étiquettes, popups) ont une décimale (dec1, signe(…, dec1, 10)) ;
// les sous-totaux par catégorie (barres de l'Accueil, bandeaux du tableau) sont arrondis à l'entier ; les surfaces s'affichent en entiers.
/** Valeur signée (+ / −) selon l'arrondi d'affichage ; `pas` : 1 pour un entier, 10 pour une décimale, 100 pour deux.
 *  L'arrondi précède le signe : un écart de 0,04 s'affiche « 0 », pas « +0 ». */
function signe(x, format, pas) {
  const r = Math.round(x * pas) / pas;
  return r > 0 ? `+${format(r)}` : r < 0 ? `−${format(-r)}` : format(0);
}

const ENTITES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Texte sûr à insérer dans du HTML ou du SVG (contenu ou valeur d'attribut entre guillemets). */
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ENTITES[c]);

globalThis.CBShFormats = Object.freeze({ NBSP, espaceInsecable, entier, dec1, cbshTxt, coefTxt, metres, signe, esc });
})();
