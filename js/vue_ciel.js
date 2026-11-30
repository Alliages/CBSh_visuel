"use strict";
// CBSh — vue du ciel (0.9.2) : plan de la parcelle à l'échelle de ses dimensions (largeur × profondeur) et des surfaces saisies.
// 0.9.3 : les dimensions sont déduites de la surface de la parcelle du scénario (dimensionsParcelle), elles ne sont plus saisies seules.
// Calcul pur de la disposition + génération du SVG sous forme de texte (aucun accès au DOM : testable sous Node, `npm test`).
//
// Principe : l'aire de chaque surface est exactement proportionnelle à ses m² (disposition « treemap carré »). L'emplacement des
// surfaces n'est PAS une localisation : il est calculé, il change quand les surfaces changent. Le plan est donc exact en surfaces,
// indicatif en position. Les toitures forment l'emprise bâtie (bloc à gauche, bordé d'un acrotère) ; les voiries sont regroupées ;
// les espaces verts et l'eau forment un second groupe ; la part de la parcelle sans surface saisie reste hachurée (« non saisie »).
// Script classique (pas de module ES) : il se charge aussi quand la page est ouverte depuis un fichier.

(function () {
// ================= Réglages (voir config.js) =================
const { LANGUE, CAT_TOITURE, TOLERANCE_SURFACE, VUE_LARGEUR, VUE_MARGES, VUE_HAUTEUR_PLAN_MAX,
        ARBRE_M2, ARBRE_VOIRIE_M2, ARBUSTE_M2, ARBRES_MAX, ARBUSTES_MAX, ARBRE_RAYON_M, ARBUSTE_RAYON_M, ARBRE_RAYON_U, ARBUSTE_RAYON_U,
        ACROTERE_M, ACROTERE_U, ETIQ_VUE_MIN_U, M2_VUE_MIN_U, NOMBRE_OR, PARCELLE_PAS_M } = globalThis.CBShConfig;

const CAT_VOIRIE = "voi";                           // clé de la catégorie « voiries » dans nomenclature.json
const JET = "#2a3439";                              // trait « ligne claire » (palette du projet)
const ACROTERE_COULEUR = "#efeae0";
const HORS_SAISIE_COULEUR = "#f4f4f2";

// ================= Couleurs et motifs par typologie =================
// Motifs (ids du <defs>) : gravier, sedum, herbe, points, paves, vague. `clair` : texte blanc (fond foncé).
const STYLES_PAR_ID = {
  1: { fond: "#7d8288", motif: "gravier", clair: true },                                     // toiture classique : bitume gris
  2: { fond: "#d4e3b5", motif: "sedum" },                                                    // extensive − : sédum
  3: { fond: "#c6dca8", motif: "herbe" }, 4: { fond: "#c6dca8", motif: "herbe" },            // extensive +
  5: { fond: "#b9d6a0", motif: "herbe" }, 6: { fond: "#b9d6a0", motif: "herbe" },            // semi-intensive
  7: { fond: "#acd092", motif: "herbe" }, 8: { fond: "#acd092", motif: "herbe" }, 9: { fond: "#acd092", motif: "herbe" },       // intensif −
  10: { fond: "#a0c486", motif: "herbe" }, 11: { fond: "#a0c486", motif: "herbe" }, 12: { fond: "#a0c486", motif: "herbe" },    // intensif +
  13: { fond: "#27415c", motif: "points", clair: true }, 16: { fond: "#27415c", motif: "points", clair: true },   // voiries bleu foncé
  14: { fond: "#4d6f93", motif: "points", clair: true }, 17: { fond: "#4d6f93", motif: "points", clair: true },
  15: { fond: "#35567a", motif: "paves", clair: true }, 18: { fond: "#35567a", motif: "paves", clair: true },
  30: { fond: "#9aa85f", motif: "herbe" }, 31: { fond: "#9aa85f", motif: "herbe" }, 32: { fond: "#9aa85f", motif: "herbe" },       // agricole
  33: { fond: "#9aa85f", motif: "herbe" }, 34: { fond: "#9aa85f", motif: "herbe" },
  35: { fond: "#7fae63", motif: "herbe" }, 36: { fond: "#4a7348", motif: "herbe", clair: true },
  37: { fond: "#6fb3d9", motif: "vague" }, 38: { fond: "#5aa7c9", motif: "vague" }, 39: { fond: "#5aa7c9", motif: "vague" },
  40: { fond: "#6fb3d9", motif: "vague" }, 41: { fond: "#6fb3d9", motif: "vague" },
};
const STYLES_PAR_CATEGORIE = {                      // repli (typologie ajoutée plus tard)
  [CAT_TOITURE]: { fond: "#b9d6a0", motif: "herbe" },
  [CAT_VOIRIE]: { fond: "#35567a", motif: "points", clair: true },
  ev: { fond: "#588157", motif: "herbe", clair: true },           // espaces verts au sol (pleine terre, sur dalle)
  eau: { fond: "#6fb3d9", motif: "vague" },
};
const STYLE_DEFAUT = { fond: "#d9d9d4", motif: "points" };
// Pleine terre (27 à 29) : même fond que la catégorie, texte blanc
Object.assign(STYLES_PAR_ID, { 27: { fond: "#588157", motif: "herbe", clair: true }, 28: { fond: "#588157", motif: "herbe", clair: true }, 29: { fond: "#588157", motif: "herbe", clair: true } });
const FOND_SUR_DALLE = "#6f9a6d";                   // espaces verts sur dalle (ids 19 à 26), un ton plus clair que la pleine terre

function styleTypologie(t) {
  if (STYLES_PAR_ID[t.id]) return STYLES_PAR_ID[t.id];
  if (t.categorie === "ev" && t.id >= 19 && t.id <= 26) return { fond: FOND_SUR_DALLE, motif: "herbe", clair: true };
  return STYLES_PAR_CATEGORIE[t.categorie] ?? STYLE_DEFAUT;
}

// ================= Formats =================
const nf0 = new Intl.NumberFormat(LANGUE, { maximumFractionDigits: 0, useGrouping: "always" });
const nf1 = new Intl.NumberFormat(LANGUE, { maximumFractionDigits: 1, useGrouping: "always" });
const nbsp = (t) => t.replace(/[  ]/g, " ");
const m2 = (x) => nbsp(nf0.format(x));
const metres = (x) => nbsp(x >= 100 ? nf0.format(x) : nf1.format(x));
const coefTxt = (x) => new Intl.NumberFormat(LANGUE, { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(x);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const f1 = (x) => x.toFixed(1);
const borner = (x, [min, max]) => Math.min(max, Math.max(min, x));

// ================= Disposition (treemap carré) =================
/** Plus mauvais rapport d'aspect d'une rangée de côté `cote` (critère de l'algorithme « squarified »). */
function pire(rangee, cote) {
  let somme = 0, max = 0, min = Infinity;
  for (const i of rangee) { somme += i.a; max = Math.max(max, i.a); min = Math.min(min, i.a); }
  return Math.max(cote * cote * max / (somme * somme), somme * somme / (cote * cote * min));
}

/** Découpe le rectangle (x, y, w, h) en rectangles d'aire proportionnelle à `a` (m²) ; `sortie` reçoit { item, x, y, w, h }.
 *  Les éléments sont rangés du plus grand au plus petit (à égalité : par numéro), donc la disposition est stable. */
function disposer(items, x, y, w, h, sortie) {
  const reste = items.filter((i) => i.a > 0).sort((p, q) => q.a - p.a || (p.n ?? 0) - (q.n ?? 0));
  while (reste.length) {
    const cote = Math.min(w, h);
    const rangee = [];
    while (reste.length) {                           // on ajoute à la rangée tant que le rapport d'aspect ne se dégrade pas
      const essai = rangee.concat([reste[0]]);
      if (!rangee.length || pire(essai, cote) <= pire(rangee, cote)) rangee.push(reste.shift()); else break;
    }
    const somme = rangee.reduce((p, i) => p + i.a, 0);
    if (w >= h) {                                    // colonne à gauche, de largeur somme / h
      const largeur = somme / h;
      let yy = y;
      for (const item of rangee) { const hauteur = item.a / largeur; sortie.push({ item, x, y: yy, w: largeur, h: hauteur }); yy += hauteur; }
      x += largeur; w -= largeur;
    } else {                                         // rangée en haut, de hauteur somme / w
      const hauteur = somme / w;
      let xx = x;
      for (const item of rangee) { const largeur = item.a / hauteur; sortie.push({ item, x: xx, y, w: largeur, h: hauteur }); xx += largeur; }
      y += hauteur; h -= hauteur;
    }
  }
}

// ================= Végétation =================
/** Nombre d'arbres et de massifs d'arbustes d'une surface, déduit de ses strates cochées (indicatif). */
function compterVegetation(item) {
  const strates = item.ligne.strates ?? [];
  const borne = (v, max) => Math.min(max, Math.max(1, Math.round(v)));
  const pasArbre = item.t.categorie === CAT_VOIRIE ? ARBRE_VOIRIE_M2 : ARBRE_M2;
  return {
    arbres: strates.includes("arbres") ? borne(item.surface / pasArbre, ARBRES_MAX) : 0,
    arbustes: strates.includes("arbustes") ? borne(item.surface / ARBUSTE_M2, ARBUSTES_MAX) : 0,
  };
}

/** `k` points répartis en grille dans le rectangle (marge de 10 %) ; `decalage` (0 à 1) les décale d'un demi-pas (arbustes entre les arbres). */
function repartir(k, x, y, w, h, decalage = 0) {
  if (k <= 0) return [];
  const colonnes = Math.max(1, Math.min(k, Math.round(Math.sqrt(k * w / h))));
  const lignes = Math.ceil(k / colonnes);
  const points = [];
  for (let i = 0; i < k; i++) {
    const c = i % colonnes, r = Math.floor(i / colonnes);
    const dansLigne = r < lignes - 1 ? colonnes : k - colonnes * (lignes - 1);          // la dernière rangée peut être incomplète
    const fx = (c + 0.5 + decalage * 0.5) / (dansLigne + decalage * 0.5);
    const fy = (r + 0.5 + decalage * 0.5) / (lignes + decalage * 0.5);
    points.push([x + w * (0.1 + 0.8 * fx), y + h * (0.1 + 0.8 * fy)]);
  }
  return points;
}

// ================= Dimensions de la parcelle (0.9.3) =================
/**
 * Dimensions de la parcelle déduites de sa surface (celle du CBSh : forcée, sinon Σ des surfaces) : largeur × profondeur = surface.
 *  - « auto » : rectangle d'or, largeur = √(surface × φ) arrondie à PARCELLE_PAS_M (au moins PARCELLE_PAS_M), profondeur = surface / largeur ;
 *  - « largeur » ou « profondeur » : cette dimension est figée (valeur de `parcelle`), l'autre vaut surface / dimension figée.
 * Une dimension figée absente ou ≤ 0 fait revenir au mode auto.
 * @param {number} surface  surface de la parcelle (m²)
 * @param {{blocage?:string, largeur?:number, profondeur?:number}} parcelle  réglage du projet
 * @returns {?{largeur:number, profondeur:number, blocage:string}}  null si la surface n'est pas > 0
 */
function dimensionsParcelle(surface, parcelle) {
  if (!(surface > 0)) return null;
  const blocage = parcelle?.blocage;
  if (blocage === "largeur" && parcelle.largeur > 0) return { largeur: parcelle.largeur, profondeur: surface / parcelle.largeur, blocage };
  if (blocage === "profondeur" && parcelle.profondeur > 0) return { largeur: surface / parcelle.profondeur, profondeur: parcelle.profondeur, blocage };
  const largeur = Math.max(PARCELLE_PAS_M, Math.round(Math.sqrt(surface * NOMBRE_OR) / PARCELLE_PAS_M) * PARCELLE_PAS_M);
  return { largeur, profondeur: surface / largeur, blocage: "auto" };
}

// ================= Plan (calcul pur, en mètres) =================
/**
 * Dispose les surfaces d'un scénario dans la parcelle.
 * @param {Array} lignes  lignes du projet ({ n, typologie, strates, surfaces })
 * @param {Map} typologies  index renvoyé par indexerTypologies
 * @param {string} scenario  clé du scénario
 * @param {{largeur:number, profondeur:number}} parcelle  dimensions en m
 * @returns {{largeur:number, profondeur:number, aire:number, somme:number, depasse:boolean, facteur:number, empriseLargeur:number,
 *            cellules:Array, groupes:Array, nonSaisie:?Object}}  coordonnées en m, origine en haut à gauche ; `cellules[].surface` = m² saisis
 */
function calculerPlan(lignes, typologies, scenario, parcelle) {
  const { largeur: L, profondeur: P } = parcelle;
  const aire = L * P;
  const items = [];
  for (const ligne of lignes) {
    const t = typologies.get(ligne.typologie);
    const surface = Number(ligne.surfaces?.[scenario] ?? 0);
    if (t && surface > 0) items.push({ n: ligne.n, ligne, t, surface, a: surface });
  }
  const somme = items.reduce((p, i) => p + i.surface, 0);
  const depasse = somme > aire + TOLERANCE_SURFACE;
  const facteur = somme > aire ? aire / somme : 1;              // Σ > parcelle : toutes les aires sont réduites pour tenir dans le plan
  for (const i of items) i.a = i.surface * facteur;

  const toitures = items.filter((i) => i.t.categorie === CAT_TOITURE);
  const voiries = items.filter((i) => i.t.categorie === CAT_VOIRIE);
  const verts = items.filter((i) => i.t.categorie !== CAT_TOITURE && i.t.categorie !== CAT_VOIRIE);   // espaces verts au sol et eau
  const aireDe = (l) => l.reduce((p, i) => p + i.a, 0);

  const empriseLargeur = Math.min(L, aireDe(toitures) / P);     // l'emprise bâtie occupe toute la profondeur
  const cellules = [];
  disposer(toitures, 0, 0, empriseLargeur, P, cellules);

  const horsSaisie = aire - somme * facteur;                    // part de la parcelle sans surface saisie
  const blocs = [{ id: "voirie", a: aireDe(voiries), items: voiries }, { id: "vert", a: aireDe(verts), items: verts }];
  if (horsSaisie > TOLERANCE_SURFACE) blocs.push({ id: "hors", a: horsSaisie, items: [] });
  const rects = [];
  disposer(blocs.map((b) => ({ ...b, n: blocs.indexOf(b) })), empriseLargeur, 0, L - empriseLargeur, P, rects);
  const groupes = [];
  let nonSaisie = null;
  for (const { item: bloc, x, y, w, h } of rects) {
    if (bloc.id === "hors") { nonSaisie = { x, y, w, h, surface: horsSaisie }; continue; }
    groupes.push({ id: bloc.id, x, y, w, h });
    disposer(bloc.items, x, y, w, h, cellules);
  }
  return { largeur: L, profondeur: P, aire, somme, depasse, facteur, empriseLargeur, cellules, groupes, nonSaisie };
}

// ================= Dessin (SVG en texte) =================
const motifs = () => `<defs>
<pattern id="vc-gravier" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".9" fill="#fff" opacity=".4"/><circle cx="4.5" cy="4.5" r=".9" fill="${JET}" opacity=".35"/></pattern>
<pattern id="vc-sedum" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="${JET}" opacity=".55"/><circle cx="6" cy="6" r="1.2" fill="${JET}" opacity=".55"/></pattern>
<pattern id="vc-herbe" width="10" height="9" patternUnits="userSpaceOnUse"><path d="M2 6 L3.5 2.5 L5 6 M6 8 L7.5 4.5 L9 8" fill="none" stroke="${JET}" stroke-width="1" opacity=".5"/></pattern>
<pattern id="vc-points" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".8" fill="#fff" opacity=".5"/><circle cx="4.5" cy="4.5" r=".8" fill="#fff" opacity=".5"/></pattern>
<pattern id="vc-paves" width="10" height="6" patternUnits="userSpaceOnUse"><path d="M0 0H10M0 3H10M0 0V3M5 3V6M0 6H10" fill="none" stroke="#fff" stroke-width=".9" opacity=".4"/></pattern>
<pattern id="vc-vague" width="12" height="6" patternUnits="userSpaceOnUse"><path d="M0 3 Q3 0 6 3 T12 3" fill="none" stroke="${JET}" stroke-width="1" opacity=".55"/></pattern>
<pattern id="vc-hors" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="${JET}" stroke-width="1" opacity=".22"/></pattern>
</defs>`;

/** Cote : trait avec repères obliques aux extrémités et valeur au milieu (horizontale ou verticale). */
function cote(x1, y1, x2, y2, texte, verticale = false) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, t = 4;
  const reperes = [[x1, y1], [x2, y2]].map(([x, y]) => `<line x1="${f1(x - t)}" y1="${f1(y + t)}" x2="${f1(x + t)}" y2="${f1(y - t)}"/>`).join("");
  const rotation = verticale ? ` transform="rotate(-90 ${f1(mx)} ${f1(my)})"` : "";
  return `<g class="vc-cote"><g stroke="${JET}" stroke-width="1"><line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}"/>${reperes}</g>`
    + `<text x="${f1(mx)}" y="${f1(my + 4.5)}" text-anchor="middle" font-size="13" font-weight="600" fill="${JET}" class="vc-halo" pointer-events="none"${rotation}>${texte}</text></g>`;
}

/** Arbre en élévation : ombre au sol, tronc, couronne (le pied du tronc est au point (x, y)). */
function arbre(x, y, r) {
  return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(r * 0.95)}" ry="${f1(r * 0.32)}" fill="${JET}" opacity=".25"/>`
    + `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x)}" y2="${f1(y - r * 1.3)}" stroke="${JET}" stroke-width="2.2"/>`
    + `<circle cx="${f1(x)}" cy="${f1(y - r * 2.1)}" r="${f1(r)}" fill="#b9d6a8" stroke="${JET}" stroke-width="1.5"/>`
    + `<path d="M${f1(x - r * 0.5)} ${f1(y - r * 2.3)} q${f1(r * 0.5)} ${f1(-r * 0.5)} ${f1(r)} 0" fill="none" stroke="${JET}" stroke-width="1" opacity=".6"/>`;
}

/** Massif d'arbustes en élévation : trois boules et une ombre. */
function arbuste(x, y, r) {
  return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(r * 1.5)}" ry="${f1(r * 0.5)}" fill="${JET}" opacity=".25"/>`
    + `<g fill="#8fb07a" stroke="${JET}" stroke-width="1.2"><circle cx="${f1(x - r * 0.9)}" cy="${f1(y - r)}" r="${f1(r)}"/><circle cx="${f1(x + r * 0.9)}" cy="${f1(y - r)}" r="${f1(r)}"/>`
    + `<circle cx="${f1(x)}" cy="${f1(y - r * 1.7)}" r="${f1(r * 1.1)}"/></g>`;
}

/**
 * Construit la vue du ciel d'un scénario.
 * @returns {{svg:string, hauteur:number, largeur:number, echelle:number, plan:Object, vide:boolean}}  `echelle` en u par mètre ; `svg` : contenu du <svg>
 *          (viewBox = `0 0 largeur hauteur`) ; `vide` : aucune surface saisie.
 */
function construireVue(lignes, typologies, scenario, parcelle) {
  const plan = calculerPlan(lignes, typologies, scenario, parcelle);
  const { largeur: L, profondeur: P } = plan;
  const dispo = VUE_LARGEUR - VUE_MARGES.gauche - VUE_MARGES.droite;
  const s = Math.min(dispo / L, VUE_HAUTEUR_PLAN_MAX / P);                  // échelle : u par mètre
  const X0 = VUE_MARGES.gauche + (dispo - L * s) / 2, Y0 = VUE_MARGES.haut;   // plan centré dans la largeur
  const hauteur = VUE_MARGES.haut + P * s + VUE_MARGES.bas;
  const X = (x) => X0 + x * s, Y = (y) => Y0 + y * s;
  const rayonArbre = borner(ARBRE_RAYON_M * s, ARBRE_RAYON_U), rayonArbuste = borner(ARBUSTE_RAYON_M * s, ARBUSTE_RAYON_U);
  const acrotere = borner(ACROTERE_M * s, ACROTERE_U);

  let svg = motifs();
  const vegetation = [], numeros = [];
  // 1. Surfaces
  for (const c of plan.cellules) {
    const { item } = c;
    const st = styleTypologie(item.t);
    const x = X(c.x), y = Y(c.y), w = c.w * s, h = c.h * s;
    const cadre = `x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"`;
    const eco = item.surface * item.t.coef;
    const libelle = `Ligne ${item.n} · ${item.t.libelle} (${item.t.condition}) : ${m2(item.surface)} m² × coef. ${coefTxt(item.t.coef)} = ${nbsp(nf1.format(eco))} m² éco`;
    svg += `<g class="vc-cellule" data-ligne="${item.n}" tabindex="0" role="button" aria-label="${esc(libelle)}"><title>${esc(libelle)}</title>`
      + `<rect ${cadre} fill="${st.fond}"/><rect ${cadre} fill="url(#vc-${st.motif})"/><rect class="vc-cadre" ${cadre} fill="none" stroke="${JET}" stroke-width="1.2"/></g>`;
    const veg = compterVegetation(item);
    const semer = (k, rayon, dessin, decalage) => repartir(k, x, y, w, h, decalage).forEach(([px, py]) => vegetation.push({ n: item.n, y: py, svg: dessin(px, py, rayon) }));
    semer(veg.arbres, rayonArbre, arbre, 0);
    semer(veg.arbustes, rayonArbuste, arbuste, veg.arbres ? 1 : 0);
    // numéro et surface : au centre, ou dans l'angle si la surface porte de la végétation
    if (w >= ETIQ_VUE_MIN_U[0] && h >= ETIQ_VUE_MIN_U[1]) {
      const ancre = veg.arbres || veg.arbustes;
      const tx = ancre ? x + 5 : x + w / 2, ty = ancre ? y + 14 : y + h / 2 + 4.5;
      const fg = st.clair ? "#fff" : JET;
      const aligne = ancre ? "start" : "middle";
      numeros.push(`<text x="${f1(tx)}" y="${f1(ty)}" text-anchor="${aligne}" font-size="13" font-weight="600" fill="${fg}" stroke="${st.fond}" stroke-width="3.5" paint-order="stroke" pointer-events="none">${item.n}</text>`);
      if (w >= M2_VUE_MIN_U[0] && h >= M2_VUE_MIN_U[1] && !ancre) {
        numeros.push(`<text x="${f1(tx)}" y="${f1(ty + 15)}" text-anchor="middle" font-size="12" fill="${fg}" stroke="${st.fond}" stroke-width="3.5" paint-order="stroke" pointer-events="none">${m2(item.surface)} m²</text>`);
      }
    }
  }
  // 2. Part non saisie (hors CBSh)
  if (plan.nonSaisie) {
    const z = plan.nonSaisie;
    const cadre = `x="${f1(X(z.x))}" y="${f1(Y(z.y))}" width="${f1(z.w * s)}" height="${f1(z.h * s)}"`;
    svg += `<g class="vc-hors"><title>Surface non saisie : ${m2(z.surface)} m² (compte pour 0 dans le CBSh)</title>`
      + `<rect ${cadre} fill="${HORS_SAISIE_COULEUR}"/><rect ${cadre} fill="url(#vc-hors)"/><rect ${cadre} fill="none" stroke="${JET}" stroke-width="1.2" stroke-dasharray="5 4"/></g>`;
    if (z.w * s >= 70 && z.h * s >= 22) {
      svg += `<text x="${f1(X(z.x + z.w / 2))}" y="${f1(Y(z.y + z.h / 2) + 4)}" text-anchor="middle" font-size="12" fill="${JET}" class="vc-halo" pointer-events="none">non saisie · ${m2(z.surface)} m²</text>`;
    }
  }
  // 3. Contours des groupes (voiries, espaces verts et eau), acrotère de l'emprise, contour de la parcelle
  for (const g of plan.groupes) {
    svg += `<rect x="${f1(X(g.x) + 1)}" y="${f1(Y(g.y) + 1)}" width="${f1(g.w * s - 2)}" height="${f1(g.h * s - 2)}" fill="none" stroke="${JET}" stroke-width="2.2" pointer-events="none"/>`;
  }
  if (plan.empriseLargeur > 0) {
    const ex = X(0), ey = Y(0), ew = plan.empriseLargeur * s, eh = P * s, a = Math.min(acrotere, ew / 3, eh / 3);
    svg += `<path fill-rule="evenodd" fill="${ACROTERE_COULEUR}" stroke="${JET}" stroke-width="1.5" stroke-linejoin="round" pointer-events="none"`
      + ` d="M${f1(ex)} ${f1(ey)}H${f1(ex + ew)}V${f1(ey + eh)}H${f1(ex)}Z M${f1(ex + a)} ${f1(ey + a)}V${f1(ey + eh - a)}H${f1(ex + ew - a)}V${f1(ey + a)}Z"><title>Acrotère</title></path>`;
  }
  svg += `<rect x="${f1(X0)}" y="${f1(Y0)}" width="${f1(L * s)}" height="${f1(P * s)}" fill="none" stroke="${JET}" stroke-width="2" pointer-events="none"/>`;
  // 4. Végétation (du fond vers l'avant), puis numéros par-dessus
  svg += vegetation.sort((a, b) => a.y - b.y).map((v) => `<g class="vc-veg" data-ligne="${v.n}">${v.svg}</g>`).join("");
  svg += numeros.join("");
  // 5. Cotes : largeur (haut), profondeur (droite), emprise et reste (bas)
  const droite = X0 + L * s, bas = Y0 + P * s;
  svg += `<g stroke="${JET}" stroke-width=".7" opacity=".6"><line x1="${f1(X0)}" y1="${f1(Y0 - 4)}" x2="${f1(X0)}" y2="${f1(Y0 - 36)}"/><line x1="${f1(droite)}" y1="${f1(Y0 - 4)}" x2="${f1(droite)}" y2="${f1(Y0 - 36)}"/>`
    + `<line x1="${f1(droite + 4)}" y1="${f1(Y0)}" x2="${f1(droite + 30)}" y2="${f1(Y0)}"/><line x1="${f1(droite + 4)}" y1="${f1(bas)}" x2="${f1(droite + 30)}" y2="${f1(bas)}"/></g>`;
  svg += cote(X0, Y0 - 24, droite, Y0 - 24, `${metres(L)} m`);
  svg += cote(droite + 22, Y0, droite + 22, bas, `${metres(P)} m`, true);
  if (plan.empriseLargeur > 0 && plan.empriseLargeur < L - 1e-9) {
    const xe = X(plan.empriseLargeur);
    svg += `<g stroke="${JET}" stroke-width=".7" opacity=".6"><line x1="${f1(xe)}" y1="${f1(bas + 4)}" x2="${f1(xe)}" y2="${f1(bas + 26)}"/><line x1="${f1(X0)}" y1="${f1(bas + 4)}" x2="${f1(X0)}" y2="${f1(bas + 26)}"/><line x1="${f1(droite)}" y1="${f1(bas + 4)}" x2="${f1(droite)}" y2="${f1(bas + 26)}"/></g>`;
    const libelleEmprise = (xe - X0) >= 120 ? `emprise ${metres(plan.empriseLargeur)} m` : `${metres(plan.empriseLargeur)} m`;   // libellé court si le segment est étroit
    svg += cote(X0, bas + 20, xe, bas + 20, libelleEmprise);
    svg += cote(xe, bas + 20, droite, bas + 20, `${metres(L - plan.empriseLargeur)} m`);
  }
  return { svg, largeur: VUE_LARGEUR, hauteur, echelle: s, plan, vide: plan.cellules.length === 0 };
}

globalThis.CBShVueCiel = Object.freeze({ dimensionsParcelle, calculerPlan, construireVue, compterVegetation, repartir, disposer, styleTypologie });
})();
