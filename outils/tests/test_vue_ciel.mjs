// Tests de la vue du ciel (0.9.2) et des dimensions de la parcelle (0.9.3) : `node --test outils/tests/test_vue_ciel.mjs`, Node ≥ 20.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
await import("../../js/config.js");
await import("../../js/formats.js");
await import("../../js/calcul.js");
await import("../../js/projet_io.js");
await import("../../js/vue_ciel.js");
const { indexerTypologies } = globalThis.CBShCalcul;
const { validerProjet } = globalThis.CBShProjet;
const { calculerPlan, construireVue, compterVegetation, dimensionsParcelle } = globalThis.CBShVueCiel;
const { verifierDonnees, calculerScenario } = globalThis.CBShCalcul;

const lire = (c) => JSON.parse(readFileSync(new URL(c, import.meta.url), "utf-8"));
const texte = (c) => readFileSync(new URL(c, import.meta.url), "utf-8");
const typologies = indexerTypologies(lire("../../data/nomenclature.json"));
const projet = lire("../../data/projet_exemple.json");
const lignes = projet.lignes;
const proche = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const somme = (arr) => arr.reduce((s, x) => s + x, 0);

for (const sc of ["A", "B"]) {
  test(`plan ${sc} : surfaces proportionnelles, dans la parcelle, somme + non saisie = L×P`, () => {
    const p = calculerPlan(lignes, typologies, sc, { largeur: 40, profondeur: 25 });
    for (const c of p.cellules) {
      assert.ok(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= 40 + 1e-9 && c.y + c.h <= 25 + 1e-9);
      proche(c.w * c.h, c.item.surface, 1e-6);
    }
    proche(somme(p.cellules.map((c) => c.w * c.h)) + (p.nonSaisie?.surface ?? 0), 1000, 1e-6);
  });
}

test("emprise bâtie : largeur = Σ toitures / profondeur", () => {
  const p = calculerPlan(lignes, typologies, "B", { largeur: 40, profondeur: 25 });
  const toitures = somme(p.cellules.filter((c) => c.item.t.categorie === "bat").map((c) => c.item.surface));
  proche(p.empriseLargeur, toitures / 25);
});

test("somme > parcelle : réduction à l'échelle et avertissement", () => {
  const p = calculerPlan(lignes, typologies, "B", { largeur: 10, profondeur: 25 });
  assert.equal(p.depasse, true);
  proche(somme(p.cellules.map((c) => c.w * c.h)), 250, 1e-6);
  assert.ok(p.facteur < 1);
});

test("construireVue : SVG avec cellules cliquables et échelle selon la parcelle", () => {
  const v300 = construireVue(lignes, typologies, "B", { largeur: 300, profondeur: 25 });
  const v10 = construireVue(lignes, typologies, "B", { largeur: 10, profondeur: 25 });
  assert.match(v300.svg, /class="vc-cellule"/);
  assert.ok(v300.echelle < v10.echelle);
});

test("compterVegetation : plafonds respectés", () => {
  const { arbres, arbustes } = compterVegetation({ surface: 1e6, t: { categorie: "ev" }, ligne: { strates: ["arbres", "arbustes"] } });
  assert.ok(arbres <= globalThis.CBShConfig.ARBRES_MAX && arbustes <= globalThis.CBShConfig.ARBUSTES_MAX);
});

test("validerProjet : dimensions de parcelle > 0 exigées", () => {
  const p = structuredClone(projet);
  p.parcelle = { ...p.parcelle, largeur: 0 };
  assert.notEqual(validerProjet(p), null);
});

test("index.html : sélecteur de vue et ordre des scripts", () => {
  const h = texte("../../index.html");
  assert.match(h, /data-vue="axo"/);
  assert.match(h, /data-vue="ciel"/);
  assert.ok(h.indexOf("js/vue_ciel.js") > h.indexOf("js/projet_io.js") && h.indexOf("js/vue_ciel.js") < h.indexOf("js/app.js"));
});

// ================= Dimensions de la parcelle (0.9.3) =================
test("dimensionsParcelle auto : rectangle d'or, largeur arrondie à 5 m, aire exacte", () => {
  for (const [surface, largeur, profondeur] of [[1000, 40, 25], [966, 40, 24.15], [1200, 45, 1200 / 45], [10, 5, 2]]) {
    const d = dimensionsParcelle(surface, { blocage: "auto" });
    assert.equal(d.blocage, "auto");
    proche(d.largeur, largeur);
    proche(d.profondeur, profondeur);
    proche(d.largeur * d.profondeur, surface);
  }
  assert.equal(dimensionsParcelle(0, { blocage: "auto" }), null);
  assert.equal(dimensionsParcelle(1000, undefined).largeur, 40);          // réglage absent = auto
});

test("dimensionsParcelle : largeur ou profondeur figée, l'autre = surface / dimension figée", () => {
  const l = dimensionsParcelle(966, { blocage: "largeur", largeur: 30, profondeur: 99 });
  proche(l.largeur, 30); proche(l.profondeur, 966 / 30);
  const p = dimensionsParcelle(1050, { blocage: "profondeur", largeur: 99, profondeur: 25 });
  proche(p.profondeur, 25); proche(p.largeur, 42);
  assert.equal(dimensionsParcelle(1000, { blocage: "largeur", largeur: null }).blocage, "auto");   // valeur figée absente : auto
});

test("surface modifiée : le plan suit (aucun dépassement, aucune part non saisie quand la parcelle = Σ)", () => {
  const p = structuredClone(projet);
  p.lignes.find((l) => l.surfaces.B > 0).surfaces.B += 84;                // Σ B : 966 → 1 050 m²
  const res = calculerScenario(p.lignes, typologies, "B", null);
  const plan = calculerPlan(p.lignes, typologies, "B", dimensionsParcelle(res.surfaceParcelle, p.parcelle));
  proche(plan.aire, 1050, 1e-6);
  assert.equal(plan.depasse, false);
  assert.equal(plan.nonSaisie, null);
});

test("parcelle forcée > Σ : plan à la surface forcée, part non saisie hachurée", () => {
  const res = calculerScenario(lignes, typologies, "B", 1000);
  const plan = calculerPlan(lignes, typologies, "B", dimensionsParcelle(res.surfaceParcelle, projet.parcelle));
  proche(plan.aire, 1000, 1e-6);
  proche(plan.nonSaisie.surface, 34, 1e-6);
});

test("import : fichier d'avant 0.9.3 (largeur, profondeur, surface) accepté en mode auto ; réglage invalide refusé", () => {
  const nomenclature = lire("../../data/nomenclature.json"), zones = lire("../../data/zones.json");
  const ancien = structuredClone(projet);
  ancien.parcelle = { largeur: 40, profondeur: 25, surface: 1000 };
  const r = validerProjet(ancien, nomenclature, zones);
  assert.deepEqual(r.erreurs, []);
  assert.deepEqual(r.projet.parcelle, { blocage: "auto", largeur: 40, profondeur: 25 });
  for (const parcelle of [{ blocage: "diagonale" }, { blocage: "largeur" }, { blocage: "profondeur", profondeur: -3 }, { largeur: "40" }]) {
    const p = structuredClone(projet);
    p.parcelle = parcelle;
    assert.equal(validerProjet(p, nomenclature, zones).projet, null, JSON.stringify(parcelle));
  }
  const p = structuredClone(projet);
  p.parcelle = { blocage: "largeur", largeur: 0 };
  assert.match(verifierDonnees(nomenclature, p).join(" "), /largeur figée invalide/);
});

test("index.html : un cadenas par dimension", () => {
  const h = texte("../../index.html");
  assert.match(h, /class="cadenas" data-blocage="largeur"/);
  assert.match(h, /class="cadenas" data-blocage="profondeur"/);
  assert.match(h, /id="parcelle-surface"/);
});
