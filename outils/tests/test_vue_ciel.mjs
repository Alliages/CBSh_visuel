// Tests de la vue du ciel (0.9.2) : `node --test outils/tests/test_vue_ciel.mjs`, Node ≥ 20.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
await import("../../js/config.js");
await import("../../js/calcul.js");
await import("../../js/projet_io.js");
await import("../../js/vue_ciel.js");
const { indexerTypologies } = globalThis.CBShCalcul;
const { validerProjet } = globalThis.CBShProjet;
const { calculerPlan, construireVue, compterVegetation } = globalThis.CBShVueCiel;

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
