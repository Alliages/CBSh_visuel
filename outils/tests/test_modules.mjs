// Tests des modules purs de l'interface (formats, étiquettes, règles de saisie) et garde-fous de structure (scripts, politique de
// sécurité, palette) : `npm test` (ou `node --test outils/tests/test_modules.mjs`), Node ≥ 20.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
await import("../../js/config.js");
await import("../../js/formats.js");
await import("../../js/calcul.js");
await import("../../js/etiquettes.js");
await import("../../js/saisie.js");
const C = globalThis.CBShConfig;
const { entier, dec1, cbshTxt, coefTxt, metres, signe, esc } = globalThis.CBShFormats;
const { nomEtiquette, segmentsSeCroisent, disposerEtiquettes } = globalThis.CBShEtiquettes;
const { typologieDefaut, stratesParDefaut, classesToiture, stratesPossibles, typologieDeClasse, stratesPourClasse, lireNombre } = globalThis.CBShSaisie;
const { indexerTypologies, zoneDeLigne } = globalThis.CBShCalcul;

const texte = (chemin) => readFileSync(new URL(chemin, import.meta.url), "utf-8");
const lire = (chemin) => JSON.parse(texte(chemin));
const nomenclature = lire("../../data/nomenclature.json");
const projet = lire("../../data/projet_exemple.json");
const zones = lire("../../data/zones.json");
const typologies = indexerTypologies(nomenclature);
const NBSP = String.fromCharCode(0xa0);

// ================= Formats =================
test("formats : nombres en français, espace insécable, arrondi avant le signe, échappement", () => {
  assert.equal(entier(1000), `1${NBSP}000`);
  assert.equal(entier(12345.6), `12${NBSP}346`);
  assert.equal(dec1(274.66), "274,7");
  assert.equal(cbshTxt(0.2057), "0,21");
  assert.deepEqual([coefTxt(0.1), coefTxt(1), coefTxt(0.25)], ["0,1", "1,0", "0,25"]);
  assert.deepEqual([metres(150.4), metres(12.34)], ["150", "12,3"]);
  assert.deepEqual([signe(0.04, dec1, 10), signe(2.46, dec1, 10), signe(-2.5, dec1, 10)], ["0", "+2,5", "−2,5"]);
  assert.equal(esc(`<a href="x">L'été & co</a>`), "&lt;a href=&quot;x&quot;&gt;L&#39;été &amp; co&lt;/a&gt;");
});

// ================= Étiquettes du plan =================
const lignesEtiquettes = (p = projet) => p.lignes.map((l) => {
  const zone = zoneDeLigne(l, zones);
  return { n: l.n, zone: zone.id, ancre: zone.ancres?.[l.n] ?? zone.ancre };
});
const colonnes = (disposition) => {                                  // Object.groupBy n'existe qu'à partir de Node 21
  const parX = {};
  for (const e of disposition) (parX[e.xEtiq] ??= []).push(e);
  return parX;
};
const croisements = (colonne) => {
  let n = 0;
  for (let i = 0; i < colonne.length; i++) {
    for (let j = i + 1; j < colonne.length; j++) {
      const [a, b] = [colonne[i], colonne[j]];
      if (segmentsSeCroisent({ x: a.xCoude, y: a.yEtiq }, a, { x: b.xCoude, y: b.yEtiq }, b)) n++;
    }
  }
  return n;
};

test("étiquettes : une par ligne, deux colonnes empilées sans chevauchement, dans la scène", () => {
  const disposition = disposerEtiquettes(lignesEtiquettes(), zones.viewBox);
  assert.deepEqual(disposition.map((e) => e.n).sort((a, b) => a - b), projet.lignes.map((l) => l.n).sort((a, b) => a - b));
  const parColonne = Object.values(colonnes(disposition));
  assert.equal(parColonne.length, 2);
  for (const colonne of parColonne) {
    assert.ok(colonne.length <= C.ETIQ_MAX_PAR_COTE + 1, "une colonne ne déborde que si l'autre est pleine");
    const ys = colonne.map((e) => e.yEtiq);
    for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= C.ETIQ_HAUTEUR - 1e-9, "étiquettes empilées sans chevauchement");
    assert.ok(ys[0] >= C.ETIQ_HAUTEUR / 2 && ys.at(-1) <= C.PLAN_HAUTEUR - C.ETIQ_HAUTEUR / 2 + 1e-9);
  }
});

test("étiquettes : disposition stable, rangement qui ne crée pas de croisement", () => {
  const a = disposerEtiquettes(lignesEtiquettes(), zones.viewBox);
  assert.deepEqual(disposerEtiquettes(lignesEtiquettes(), zones.viewBox), a);
  for (const colonne of Object.values(colonnes(a))) {
    const parHauteur = [...colonne].sort((p, q) => p.y - q.y || p.n - q.n).map((e, i) => ({ ...e, yEtiq: colonne[i].yEtiq }));
    assert.ok(croisements(colonne) <= croisements(parHauteur));
  }
});

test("étiquettes : 400 lignes disposées en moins de 2 s (rangement borné à ETIQ_RANGEMENT_MAX par colonne)", () => {
  const ids = zones.zones.filter((z) => z.type === "saisie");
  const lignes = Array.from({ length: 400 }, (_, i) => ({ n: i + 1, zone: ids[i % ids.length].id, ancre: ids[i % ids.length].ancre }));
  const debut = performance.now();
  const disposition = disposerEtiquettes(lignes, zones.viewBox);
  assert.ok(performance.now() - debut < 2000, `${Math.round(performance.now() - debut)} ms`);
  assert.equal(disposition.length, 400);
});

test("étiquettes : nom court (strates de la typologie, sinon précision ou condition)", () => {
  assert.equal(nomEtiquette({ precision: null }, typologies.get(2)), "Toiture extensive − · sédum");
  assert.equal(nomEtiquette({ precision: null }, typologies.get(28)), "Pleine terre · 2 strates");
  assert.equal(nomEtiquette({ precision: null }, typologies.get(13)), `Minérale imperméable · ${typologies.get(13).condition}`);
  assert.equal(nomEtiquette({ precision: "Parking" }, typologies.get(13)), "Minérale imperméable · Parking");
});

// ================= Règles de saisie =================
test("saisie : classes de toiture (épaisseur de substrat) et strates possibles", () => {
  const classes = classesToiture(nomenclature);
  assert.equal(classes.length, 6);
  assert.deepEqual([classes[0].nom, classes[0].detail], ["Toiture classique", typologies.get(1).condition]);
  assert.deepEqual([classes[1].nom, classes[1].detail], ["Substrat < 8 cm", "Toiture extensive −"]);
  assert.deepEqual([...stratesPossibles(classes[1])], ["sedum"]);
  assert.equal(classes.flatMap((c) => c.typos).length, 12);
});

test("saisie : typologie d'une classe selon les strates, strates gardées ou remises par défaut au changement de classe", () => {
  const classes = Object.fromEntries(classesToiture(nomenclature).map((c) => [c.libelle, c]));
  assert.equal(typologieDeClasse(classes["Toiture intensive −"], ["herbacees", "arbres"]).id, 8);
  assert.equal(typologieDeClasse(classes["Toiture intensive −"], ["sedum"]), null);
  assert.equal(typologieDeClasse(classes["Toiture classique"], []).id, 1);
  assert.deepEqual(stratesPourClasse(classes["Toiture semi-intensive"], ["herbacees", "arbustes"]), ["herbacees", "arbustes"]);
  assert.deepEqual(stratesPourClasse(classes["Toiture intensive +"], ["sedum"]), ["herbacees"]);
  assert.equal(typologieDefaut(nomenclature, C.CAT_TOITURE).id, 2);
  assert.deepEqual(stratesParDefaut(typologies.get(29)), ["herbacees", "arbustes", "arbres"]);
  assert.equal(stratesParDefaut(typologies.get(13)), null);
});

test("saisie : lecture d'un nombre (vide, négatif, nul, illisible)", () => {
  assert.equal(lireNombre("", 0), 0);
  assert.equal(lireNombre("  ", null, true), null);
  assert.equal(lireNombre("12.5", 0), 12.5);
  assert.equal(lireNombre("1e3", 0), 1000);
  assert.equal(lireNombre("0", 0), 0);
  for (const [brut, strict] of [["0", true], ["-1", false], ["12,5", false], ["abc", false], ["Infinity", false]]) {
    assert.equal(lireNombre(brut, 0, strict), undefined, brut);
  }
});

// ================= Nomenclature : champs explicites =================
test("nomenclature : substrat et végétation explicites (condition = substrat · végétation)", () => {
  for (const t of nomenclature.typologies) {
    if (t.strates) assert.equal(t.condition, [t.substrat, t.vegetation].filter(Boolean).join(" · "), `typologie ${t.id}`);
    else assert.equal(t.vegetation, undefined, `typologie ${t.id}`);
  }
  assert.ok(nomenclature.typologies.filter((t) => t.categorie === C.CAT_TOITURE && t.strates).every((t) => t.substrat));
});

// ================= Structure de la page =================
const html = texte("../../index.html");
const scriptsInterface = ["etat.js", "popups.js", "sauvegarde.js", "app.js"];

test("index.html : tous les scripts de js/ chargés, dans l'ordre des dépendances", () => {
  const ordre = ["config", "formats", "calcul", "projet_io", "vue_ciel", "etiquettes", "saisie", "etat", "popups", "sauvegarde", "app"];
  const charges = [...html.matchAll(/<script src="js\/(\w+)\.js"><\/script>/g)].map((m) => m[1]);
  assert.deepEqual(charges, ordre);
  assert.deepEqual(readdirSync(new URL("../../js/", import.meta.url)).map((f) => f.replace(".js", "")).sort(), [...ordre].sort());
});

test("scripts d'interface : aucune déclaration de premier niveau en double (elles sont communes à toute la page)", () => {
  const vus = new Map();
  for (const f of scriptsInterface) {
    const src = texte(`../../js/${f}`);
    const noms = [...src.matchAll(/^(?:const|let|(?:async )?function) (\w+)/gm)].map((m) => m[1]);
    for (const bloc of src.matchAll(/^const \{([^}]+)\} =/gm)) {
      noms.push(...bloc[1].split(",").map((x) => x.split(":").at(-1).trim()).filter(Boolean));
    }
    for (const nom of noms) {
      assert.ok(!vus.has(nom), `${nom} déclaré dans ${vus.get(nom)} et ${f}`);
      vus.set(nom, f);
    }
  }
});

test("sécurité : politique sans 'unsafe-inline', aucun attribut style dans la page ni dans le HTML généré", () => {
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.doesNotMatch(csp, /unsafe-inline/);
  assert.match(csp, /style-src 'self'/);
  assert.doesNotMatch(html, /\sstyle="/);
  for (const f of readdirSync(new URL("../../js/", import.meta.url))) assert.doesNotMatch(texte(`../../js/${f}`), /\sstyle="/, f);
});

// ================= Palette =================
test("palette : config.js, outils/constantes.py et les variables de style.css concordent", () => {
  const css = texte("../../css/style.css");
  const variable = (nom) => css.match(new RegExp(`--${nom}: ([^;]+);`))[1].trim();
  const py = texte("../constantes.py").match(/FERN, CELADON, JET, GOLD, BRONZE = (.+)/)[1].match(/#[0-9a-f]{6}/g);
  assert.deepEqual(py, ["fern", "celadon", "jet", "or", "bronze"].map(variable));
  const style = new Map(C.VUE_STYLES.flatMap(([ids, s]) => ids.map((id) => [id, s.fond])));
  assert.equal(C.VUE_COULEURS.trait, variable("jet"));
  assert.equal(style.get(27), variable("fern"));
  assert.deepEqual([style.get(1), style.get(5), style.get(13), style.get(37), C.VUE_COULEURS.acrotere, C.VUE_COULEURS.arbre],
                   ["vc-bitume", "vc-toiture-veg", "vc-voirie", "vc-eau", "vc-acrotere", "vc-arbre"].map(variable));
  assert.equal(new Set(C.VUE_STYLES.flatMap(([ids]) => ids)).size, nomenclature.typologies.length, "un style par typologie, sans doublon");
});
