"use strict";
// CBSh — règles de saisie des popups et des champs (aucun accès au DOM : testable sous Node, `npm test`).
// Toitures : une « classe » par épaisseur de substrat (libellé de typologie), dont la typologie exacte dépend des strates cochées.
// Script classique (pas de module ES) : il se charge aussi quand la page est ouverte depuis un fichier.

(function () {
const { CAT_TOITURE } = globalThis.CBShConfig;
const { strateValide } = globalThis.CBShCalcul;

/** Typologie par défaut d'une catégorie (coefficient marqué d'un astérisque dans la grille). */
const typologieDefaut = (nomenclature, categorie) => nomenclature.typologies.find((t) => t.categorie === categorie && t.defaut);

/** Strates par défaut d'une typologie : les premières de la liste autorisée (ex. 2 strates → herbacées + arbustes) ; null sans strates. */
const stratesParDefaut = (t) => (t.strates ? t.strates.parmi.slice(0, t.strates.nombre) : null);

/** Classes de toiture, dans l'ordre de la nomenclature : { libelle, nom (« Substrat < 8 cm »), detail, typos }. */
function classesToiture(nomenclature) {
  const classes = new Map();
  for (const t of nomenclature.typologies.filter((x) => x.categorie === CAT_TOITURE)) {
    if (!classes.has(t.libelle)) {
      classes.set(t.libelle, { libelle: t.libelle, nom: t.substrat ?? t.libelle, detail: t.substrat ? t.libelle : t.condition, typos: [] });
    }
    classes.get(t.libelle).typos.push(t);
  }
  return [...classes.values()];
}

/** Strates proposées pour une classe (les autres cases sont désactivées : ex. sédum seulement en extensive −). */
const stratesPossibles = (classe) => new Set(classe.typos.flatMap((t) => t.strates?.parmi ?? []));

/** Typologie de la classe qui correspond aux strates cochées ; null si la combinaison n'existe pas dans la nomenclature. */
const typologieDeClasse = (classe, strates) => classe.typos.find((t) => strateValide(t, t.strates ? strates : null)) ?? null;

/** Strates gardées quand on change de classe : celles déjà cochées si elles forment une combinaison de la nouvelle classe,
 *  sinon les strates par défaut de sa première typologie. */
function stratesPourClasse(classe, strates) {
  const gardees = strates.filter((s) => stratesPossibles(classe).has(s));
  return typologieDeClasse(classe, gardees) ? gardees : stratesParDefaut(classe.typos[0]) ?? [];
}

/** Nombre saisi dans un champ (texte brut) : `vide` si le champ est vide ; undefined s'il est illisible, négatif, infini, ou nul
 *  quand `strict` (surface de parcelle : > 0). */
function lireNombre(brut, vide, strict = false) {
  const texte = String(brut).trim();
  if (texte === "") return vide;
  const v = Number(texte);
  return Number.isFinite(v) && (strict ? v > 0 : v >= 0) ? v : undefined;
}

globalThis.CBShSaisie = Object.freeze({ typologieDefaut, stratesParDefaut, classesToiture, stratesPossibles, typologieDeClasse,
                                        stratesPourClasse, lireNombre });
})();
