"use strict";
// CBSh visuel — interface : onglets, aide, rendu des résultats (cartes, étiquettes, mosaïque, tableau), vue du ciel et pastille
// « Parcelle », bascule de scénario, saisie dans le tableau, démarrage. Chargé en dernier.
// Réglages, état et accès partagés : voir etat.js ; zones cliquables et popups : popups.js ; sauvegarde et menu « Projet » : sauvegarde.js.

// ================= Réglages propres à l'interface =================
const ONGLETS = ["accueil", "saisie", "aide"];             // identifiants : #onglet-<id> (bouton) et #panneau-<id> (contenu)
const ONGLET_PAR_DEFAUT = "accueil";
const PARAM_VUE = "vue", PARAM_SCENARIO = "scenario";     // paramètres d'URL : ?vue=ciel&scenario=B
const SEPARATEUR_COLONNES = '<div class="c-sep" role="presentation"></div>';   // entre les colonnes de deux scénarios du tableau

const boutonsOnglets = ONGLETS.map((id) => document.getElementById(`onglet-${id}`));
const panneauxOnglets = ONGLETS.map((id) => document.getElementById(`panneau-${id}`));

// ================= Onglets =================
/** Affiche l'onglet demandé ; `majUrl` met à jour le fragment d'URL (#accueil / #saisie / #aide). */
function afficher(id, majUrl = true) {
  if (!ONGLETS.includes(id)) id = ONGLET_PAR_DEFAUT;
  ONGLETS.forEach((nom, i) => {
    const actif = nom === id;
    boutonsOnglets[i].setAttribute("aria-selected", String(actif));
    boutonsOnglets[i].tabIndex = actif ? 0 : -1;
    panneauxOnglets[i].hidden = !actif;
  });
  if (majUrl) history.replaceState(null, "", `#${id}`);
}

/** Onglet désigné par un fragment d'URL : l'onglet lui-même (#aide) ou celui qui contient l'élément (#aide-calcul) ; null sinon
 *  (#contenu, le lien d'évitement, ou fragment inconnu : l'onglet ne change pas). */
function ongletDuFragment(id) {
  if (ONGLETS.includes(id)) return id;
  const panneau = id ? document.getElementById(id)?.closest(".panneau") : null;
  return panneau ? panneau.id.replace("panneau-", "") : null;
}

/** Suit le fragment de l'adresse : affiche son onglet et, pour une section (#aide-…), la fait défiler jusqu'en haut de l'écran. */
function suivreFragment() {
  const id = location.hash.slice(1);
  const onglet = ongletDuFragment(id);
  if (!onglet) return false;
  afficher(onglet, false);
  if (onglet !== id) document.getElementById(id).scrollIntoView({ block: "start" });
  return true;
}

function initialiserOnglets() {
  boutonsOnglets.forEach((bouton, i) => {
    bouton.addEventListener("click", () => afficher(ONGLETS[i]));
    // Navigation au clavier : flèches gauche/droite, début/fin
    bouton.addEventListener("keydown", (e) => {
      const n = ONGLETS.length;
      const cible = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
      if (cible === undefined) return;
      e.preventDefault();
      afficher(ONGLETS[cible]);
      boutonsOnglets[cible].focus();
    });
  });
  document.querySelector(".marque").addEventListener("click", (e) => { e.preventDefault(); afficher(ONGLET_PAR_DEFAUT); });
  // Lien d'évitement : focus sur <main> sans changer l'adresse (le fragment désigne l'onglet)
  document.querySelector(".lien-evitement").addEventListener("click", (e) => { e.preventDefault(); document.getElementById("contenu").focus(); });
  window.addEventListener("hashchange", suivreFragment);
  if (!suivreFragment()) afficher(ONGLET_PAR_DEFAUT, false);
}

// ================= Onglet Aide =================
/** Sommaire de l'aide : un clic fait défiler jusqu'à la section et met l'adresse à jour (Ctrl + clic ou clic du milieu : nouvel
 *  onglet, géré par le navigateur) ; la section courante (celle qui a franchi le haut de l'écran, ou la dernière quand on est en bas
 *  de page) est repérée dans le sommaire. */
function initialiserAide() {
  const panneau = document.getElementById("panneau-aide");
  const liens = [...document.querySelectorAll("[data-aide-section]")];
  const sections = liens.map((lien) => document.getElementById(lien.dataset.aideSection));
  const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)");
  const marquer = (indice) => liens.forEach((lien, i) => {
    lien.classList.toggle("actif", i === indice);
    if (i === indice) lien.setAttribute("aria-current", "true"); else lien.removeAttribute("aria-current");
  });
  sections.forEach((section) => { section.tabIndex = -1; });          // le focus suit le lien (lecteurs d'écran, clavier)
  liens.forEach((lien, i) => lien.addEventListener("click", (e) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.replaceState(null, "", `#${sections[i].id}`);
    sections[i].scrollIntoView({ behavior: mouvementReduit.matches ? "auto" : "smooth", block: "start" });
    sections[i].focus({ preventScroll: true });
  }));
  let attente = false;
  const majSommaire = () => {
    attente = false;
    if (panneau.hidden) return;
    const enBas = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    let courant = 0;
    sections.forEach((section, i) => { if (section.getBoundingClientRect().top <= window.innerHeight * AIDE_SEUIL_SECTION) courant = i; });
    marquer(enBas ? sections.length - 1 : courant);
  };
  window.addEventListener("scroll", () => { if (!attente) { attente = true; requestAnimationFrame(majSommaire); } }, { passive: true });
  window.addEventListener("hashchange", majSommaire);
}

// ================= Fragments HTML =================
function htmlPictos(strates) {
  if (strates === null) return '<span class="tiret" aria-label="sans objet">—</span>';
  const actives = nomenclature.strates.filter((s) => strates.includes(s.cle)).map((s) => s.libelle.toLowerCase()).join(", ");
  const icones = nomenclature.strates.map((s) =>
    `<svg class="picto${strates.includes(s.cle) ? "" : " picto--off"}" width="20" height="24" aria-hidden="true"><use href="#p-${s.cle}"/></svg>`).join("");
  return `<span class="strates" role="img" aria-label="Strates : ${esc(actives)}">${icones}</span>`;
}

function htmlBandeau(cat) {
  const k = cat.cle;
  const colonnes = CLES_SCENARIOS.map((cle) => {
    const c = cle.toLowerCase();
    return `<div class="c-${c}-m2" role="cell" data-sortie="cat-m2-${cle}-${k}"></div><div class="c-${c}-eco" role="cell" data-sortie="cat-eco-${cle}-${k}"></div>`;
  }).join(SEPARATEUR_COLONNES);
  return `<div class="bandeau ${classeCat(k)}" role="row">
  <div class="c-typo" role="rowheader"><span class="pastille-cat"></span><span class="nom-cat">${esc(cat.libelle)}</span></div>
  <div class="c-strates" role="presentation"></div><div class="c-coef" role="presentation"></div>
  ${colonnes}<div class="c-ecart" role="presentation"></div>
</div>`;
}

/** Cellule « m² » d'un scénario : champ de saisie pour le scénario actif, texte (lecture seule) pour l'autre. */
function htmlCelluleM2(cle, l, t) {
  const classe = `c-${cle.toLowerCase()}-m2`;
  if (cle !== scenarioActif) return `<div class="${classe}" role="cell" data-sortie="m2-${cle}-${l.n}"></div>`;
  return `<div class="${classe}" role="cell"><input type="number" class="champ" min="0" step="any" inputmode="decimal" autocomplete="off" placeholder="—"
    data-ligne="${l.n}" aria-label="Surface en m², scénario ${cle}, ligne ${l.n} : ${esc(t.libelle)}"></div>`;
}

function htmlLigne(l) {
  const t = typologies.get(l.typologie);
  const defaut = t.defaut ? '<span class="defaut">défaut</span>' : "";
  const colonnes = CLES_SCENARIOS.map((cle) => htmlCelluleM2(cle, l, t)
    + `<div class="c-${cle.toLowerCase()}-eco" role="cell" data-sortie="eco-${cle}-${l.n}"></div>`).join(SEPARATEUR_COLONNES);
  return `<div class="ligne" role="row">
  <div class="c-typo" role="cell"><span class="n">${l.n}</span><div><div class="nom">${esc(t.libelle)}</div><div class="cond">${esc(l.precision ?? t.condition)}</div></div></div>
  <div class="c-strates" role="cell">${htmlPictos(l.strates)}</div>
  <div class="c-coef" role="cell"><b>${coefTxt(t.coef)}</b>${defaut}</div>
  ${colonnes}
  <div class="c-ecart" role="cell" data-sortie="ecart-${l.n}"></div>
  <div class="c-sup" role="cell"><button type="button" class="btn-retirer btn-retirer--tableau" data-supprimer="${l.n}" hidden
    title="Supprimer cette ligne (vide dans les deux scénarios)" aria-label="Supprimer la ligne ${l.n} (vide dans les deux scénarios)">✕</button></div>
</div>`;
}

function htmlMosaiqueLigne(cle, res) {
  const parcelle = res.surfaceParcelle;                 // Σ des surfaces, ou valeur forcée
  const blocs = [];
  const segmentsEco = [];
  for (const l of projet.lignes) {
    const { surface, eco } = res.parLigne.get(l.n);
    if (!surface) continue;
    const t = typologies.get(l.typologie);
    const part = surface / Math.max(parcelle, res.surfaceTotale);   // un dépassement de la parcelle forcée ne déborde pas de la barre
    let contenu = "";
    if (part > SEUIL_NUMERO_MOSAIQUE) contenu += `<span class="seg-n">${l.n}</span>`;
    if (part > SEUIL_M2_MOSAIQUE) contenu += `<span class="seg-m2">${entier(surface)}${NBSP}m²</span>`;
    blocs.push(`<span class="seg-bloc ${classeCat(t.categorie)}${t.coef === 0 ? " seg--zero" : ""}" data-css-part="${(part * 100).toFixed(3)}%"
      title="n° ${l.n} · ${esc(t.libelle)} · ${entier(surface)} m²">${contenu}</span>`);
    if (eco > 0) segmentsEco.push(`<span class="${classeCat(t.categorie)}" data-css-part="${(eco / res.ecoTotal * 100).toFixed(3)}%"></span>`);
  }
  const nom = scenarioDe(cle).nom;
  const lettre = `<span class="lettre lettre-${cle.toLowerCase()} lettre--l" aria-hidden="true">${cle}</span>`;
  const partEco = parcelle > 0 ? Math.min(res.ecoTotal / parcelle * 100, 100) : 0;
  return `<div class="mosa-ligne${cle === scenarioActif ? "" : " inactif"}">
  ${lettre}
  <div class="mosa-barres">
    <div class="barre-surf" role="img" aria-label="Scénario ${cle} (${esc(nom)}) : répartition des ${entier(parcelle)} m² de la parcelle">${blocs.join("")}</div>
    <div class="barre-eco" data-css-part-eco="${partEco.toFixed(3)}%">
      <div class="eco-remplissage">${segmentsEco.join("")}</div><span class="pastille-cbsh">CBSh ${cbshTxt(res.cbsh)}</span></div>
  </div>
  <span class="mosa-total">${entier(parcelle)}${NBSP}m²</span>
</div>`;
}

// ================= Rendu initial (structure, textes fixes) =================
function rendreStructure() {
  document.querySelectorAll('[data-libelle="eco-amenageables"]').forEach((el) => { el.textContent = LIBELLE_ECO_AMENAGEABLES; });
  for (const { cle } of projet.scenarios) {
    for (const id of [`kpi-${cle}`, `saisie-${cle}`]) {
      const carte = document.getElementById(id);
      carte.querySelector(".scen-nom").textContent = `Scénario ${cle}`;
      // Le nom est un bouton : un clic le remplace par un champ de saisie (renommage sur place)
      carte.querySelector(".scen-sous").innerHTML = `<button type="button" class="nom-edit" data-renommer="${cle}" title="Renommer le scénario">`
        + `<span class="nom-texte"></span><svg class="nom-crayon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg></button>`;
    }
  }
  majNomsScenarios();
  majFacade();                                             // le tableau est rendu par definirScenarioActif (démarrage)
}

const nomCourt = (nom) => (nom.length > NOM_COURT_MAX ? `${nom.slice(0, NOM_COURT_MAX - 1).trimEnd()}…` : nom);

/** Affiche le nom de chaque scénario partout où il apparaît (sélecteurs, cartes, coupe) ; les lettres A et B restent fixes. */
function majNomsScenarios() {
  for (const { cle, nom } of projet.scenarios) {
    document.querySelectorAll(`[data-nom-scenario="${cle}"]`).forEach((el) => { el.textContent = nom; el.title = nom; });
    document.querySelectorAll(`[data-nom-court="${cle}"]`).forEach((el) => { el.textContent = nomCourt(nom); el.title = nom; });
    document.querySelectorAll(`[data-renommer="${cle}"]`).forEach((bouton) => {
      bouton.querySelector(".nom-texte").textContent = nom;
      bouton.setAttribute("aria-label", `Renommer le scénario ${cle} (nom actuel : ${nom})`);
    });
  }
}

/** Renommage sur place : Entrée ou sortie du champ valide (un nom vide est refusé), Échap annule. */
function demarrerRenommage(bouton) {
  const scenario = scenarioDe(bouton.dataset.renommer);
  const champ = document.createElement("input");
  champ.type = "text";
  champ.className = "nom-edit-champ";
  champ.maxLength = NOM_SCENARIO_MAX;
  champ.value = scenario.nom;
  champ.setAttribute("aria-label", `Nom du scénario ${scenario.cle}`);
  let termine = false;
  const terminer = (valider, rendreFocus) => {
    if (termine) return;                                   // le retrait du champ déclenche un « blur » : on ne traite qu'une fois
    termine = true;
    const nouveau = champ.value.trim();
    const change = valider && nouveau && nouveau !== scenario.nom;
    if (change) scenario.nom = nouveau;
    champ.replaceWith(bouton);
    majNomsScenarios();
    majMosaique();                                         // l'étiquette d'accessibilité des barres reprend le nom
    if (change) projetModifie();
    if (rendreFocus) bouton.focus();
  };
  champ.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); terminer(true, true); }
    else if (e.key === "Escape") { e.preventDefault(); terminer(false, true); }
  });
  champ.addEventListener("blur", () => terminer(true, false));
  bouton.replaceWith(champ);
  champ.focus();
  champ.select();
}

function initialiserRenommage() {
  document.addEventListener("click", (e) => {
    const bouton = e.target.closest("[data-renommer]");
    if (bouton) demarrerRenommage(bouton);
  });
}

/** Tableau : un bandeau par catégorie, puis ses lignes ; champs du scénario actif à leur valeur courante. */
function rendreTableau() {
  signalerChamp(null, "");                                          // les champs sont recréés : message d'erreur retiré
  document.getElementById("tableau-corps").innerHTML = nomenclature.categories.map((cat) => {
    const lignes = projet.lignes.filter((l) => typologies.get(l.typologie).categorie === cat.cle);
    return lignes.length ? htmlBandeau(cat) + lignes.map(htmlLigne).join("") : "";
  }).join("");
  document.querySelectorAll(".champ[data-ligne]").forEach((champ) => {
    const surface = ligneDe(Number(champ.dataset.ligne)).surfaces[scenarioActif];
    champ.value = surface ? String(surface) : "";                  // vide si 0 (le champ affiche alors « — »)
  });
}

/** Ligne « façade végétalisée » (hors CBSh) du tableau. */
function majFacade() {
  const facade = projet.facade_vegetalisee;
  document.querySelector('[data-facade="precision"]').textContent = facade.precision + (facade.mentionnee ? " · mentionnée au rapport" : "");
  document.querySelector('[data-facade="surface"]').textContent = entier(facade.surface);
}

// ================= Rendu des valeurs calculées =================
/** « Parcelle · 1 000 m² (Σ des surfaces) » ou « (forcée) » : rappel du dénominateur du CBSh. */
const texteParcelle = (res) =>
  `Parcelle · ${entier(res.surfaceParcelle)}${NBSP}m²${res.forcee ? " (forcée)" : " (Σ des surfaces)"}`;

function majKpi(cle) {
  const res = resultats[cle];
  const carte = document.getElementById(`kpi-${cle}`);
  carte.querySelector(".grand").textContent = cbshTxt(res.cbsh);
  carte.querySelector(".kpi-parcelle").textContent = texteParcelle(res);
  const cats = carte.querySelector(".kpi-cats");
  cats.innerHTML = nomenclature.categories.map((cat) => {
    const eco = res.parCategorie[cat.cle]?.eco ?? 0;
    return `<li class="${classeCat(cat.cle)}"><span class="cat-nom">${esc(cat.court)}</span>`
      + `<span class="cat-barre"><span class="cat-remplissage" data-css-part="${Math.min(eco / ECHELLE_BARRE_KPI * 100, 100).toFixed(1)}%"></span></span>`
      + `<span class="cat-val">${entier(eco)}</span></li>`;
  }).join("");
  poserVariablesCss(cats);
}

function majCarteSaisie(cle) {
  const res = resultats[cle];
  const carte = document.getElementById(`saisie-${cle}`);
  carte.querySelector(".grand").textContent = cbshTxt(res.cbsh);
  carte.querySelector(".kpi-detail").textContent = `CBSh · ${dec1(res.ecoTotal)}${NBSP}m² éco`;
  carte.querySelector(".kpi-parcelle").textContent = texteParcelle(res);
  carte.querySelector(".liste-cats").innerHTML = nomenclature.categories.map((cat) =>
    `<li class="${classeCat(cat.cle)}"><span class="pastille-cat"></span><span>${esc(cat.libelle)}</span>`
    + `<strong>${entier(res.parCategorie[cat.cle]?.eco ?? 0)}${NBSP}m²</strong></li>`).join("");
  // Contrôle Σ surfaces ≤ surface de la parcelle (toujours vrai quand la parcelle = Σ)
  const controle = carte.querySelector(".controle");
  const { conforme, ecart } = res.controle;
  controle.classList.toggle("controle--alerte", !conforme);
  if (!conforme) controle.textContent = `⚠ Σ surfaces = ${dec1(res.surfaceTotale)} > parcelle ${entier(res.surfaceParcelle)}${NBSP}m² (${signe(ecart, dec1, 10)})`;
  else if (res.forcee) controle.textContent = `✓ Σ surfaces = ${dec1(res.surfaceTotale)} / ${entier(res.surfaceParcelle)}${NBSP}m² · ${dec1(res.nonComptee)}${NBSP}m² non comptés`;
  else controle.textContent = `✓ Parcelle = Σ surfaces = ${entier(res.surfaceTotale)}${NBSP}m²`;
}

/** Texte de chaque cellule du tableau (clé = data-sortie). */
function valeursTableau() {
  const v = {};
  const m2 = (x) => (x ? entier(x) : "—");
  const eco = (ligne) => (ligne.surface ? dec1(ligne.eco) : "—");     // « — » seulement sans surface (0 si coefficient nul)
  for (const cle of CLES_SCENARIOS) {
    const r = resultats[cle];
    for (const l of projet.lignes) {
      const res = r.parLigne.get(l.n);
      v[`m2-${cle}-${l.n}`] = m2(res.surface);
      v[`eco-${cle}-${l.n}`] = eco(res);
    }
    for (const { cle: k } of nomenclature.categories) {
      v[`cat-m2-${cle}-${k}`] = entier(r.parCategorie[k]?.surface ?? 0);
      v[`cat-eco-${cle}-${k}`] = entier(r.parCategorie[k]?.eco ?? 0);
    }
    v[`total-m2-${cle}`] = entier(r.surfaceTotale);
    v[`total-eco-${cle}`] = dec1(r.ecoTotal);
    v[`parcelle-${cle}`] = entier(r.surfaceParcelle);
    v[`parcelle-mode-${cle}`] = r.forcee ? "forcée" : "= Σ";
  }
  const [base, variante] = [resultats[SCENARIO_BASE], resultats[SCENARIO_VARIANTE]];     // écart = variante − base
  for (const l of projet.lignes) {
    const d = variante.parLigne.get(l.n).eco - base.parLigne.get(l.n).eco;
    v[`ecart-${l.n}`] = Math.abs(d) < SEUIL_ECART_AFFICHE ? "" : signe(d, dec1, 10);
  }
  v["total-ecart"] = signe(variante.ecoTotal - base.ecoTotal, dec1, 10);
  return v;
}

function majTableau() {
  const valeurs = valeursTableau();
  document.querySelectorAll("[data-supprimer]").forEach((bouton) => {       // ✕ visible seulement si la ligne vaut 0 dans les deux scénarios
    bouton.hidden = !ligneVide(ligneDe(Number(bouton.dataset.supprimer)));
  });
  document.querySelectorAll("[data-sortie]").forEach((el) => {
    const cle = el.dataset.sortie;
    const texte = valeurs[cle] ?? "";
    if (cle.startsWith("parcelle-mode-")) {                                       // pastille « forcée » / « = Σ »
      el.replaceChildren(Object.assign(document.createElement("span"), { className: `mode-parcelle${texte === "forcée" ? " forcee" : ""}`, textContent: texte }));
      return;
    }
    el.textContent = texte;
    if (/^(m2|eco)-/.test(cle)) el.classList.toggle("vide", texte === "—");          // cellules sans surface : grisées
    if (cle.startsWith("ecart-")) {
      el.classList.toggle("plus", texte.startsWith("+"));
      el.classList.toggle("moins", texte.startsWith("−"));
    }
  });
}

/** Étiquettes et traits de repère du plan (disposition : etiquettes.js, refaite seulement si les lignes ou leurs zones changent).
 *  Les lignes sans surface dans le scénario actif restent affichées, atténuées (0 m²). Chaque étiquette est un bouton : un clic
 *  ouvre la popup de sa zone. */
function rendreEtiquettes() {
  const res = resultats[scenarioActif];
  const lignes = [];
  for (const l of projet.lignes) {
    const zone = zoneDeLigne(l);
    if (zone) lignes.push({ n: l.n, zone: zone.id, ancre: zone.ancres?.[l.n] ?? zone.ancre });
  }
  const cle = lignes.map((x) => `${x.n}@${x.zone}`).join(",");
  if (cle !== disposition.cle) disposition = { cle, etiquettes: disposerEtiquettes(lignes, zonesDonnees.viewBox) };

  let etiquettes = "", liens = "";
  for (const { n, zone: idZone, x, y, xEtiq, yEtiq, xBord, xCoude } of disposition.etiquettes) {
    const l = ligneDe(n), t = typologies.get(l.typologie);
    const { surface, coef, eco } = res.parLigne.get(n);
    const zero = surface === 0 ? " etiq--zero" : "";
    const ye = yEtiq.toFixed(1), nom = esc(nomEtiquette(l, t));
    etiquettes += `<button type="button" class="etiq ${classeCat(t.categorie)}${zero}" data-ligne="${n}" data-zone="${esc(idZone)}" data-css-y="${ye}" data-css-x="${xEtiq}" `
      + `title="n° ${n} · ${esc(t.libelle)} · ${esc(l.precision ?? t.condition)} — cliquez pour saisir les surfaces" `
      + `aria-label="Saisir les surfaces, ligne ${n} : ${nom} (${esc(trouverZone(idZone).libelle)})">`
      + `<span class="etiq-n">${n}</span><span class="etiq-nom">${nom}</span>`
      + `<span class="etiq-calc">${entier(surface)}${NBSP}m² × ${coefTxt(coef)}</span><span class="etiq-eco">${dec1(eco)}${NBSP}éco</span></button>`;
    liens += `<g class="${zero ? "lien--zero" : ""}"><polyline points="${xBord},${ye} ${xCoude},${ye} ${x.toFixed(1)},${y.toFixed(1)}"/>`
      + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${ETIQ_RAYON_REPERE}"/></g>`;
  }
  const conteneur = document.getElementById("etiquettes");
  conteneur.innerHTML = etiquettes;
  poserVariablesCss(conteneur);
  document.getElementById("liens").innerHTML = liens;
}

function majGain() {
  const g = ecartScenarios(resultats[SCENARIO_BASE], resultats[SCENARIO_VARIANTE]);
  document.getElementById("gain-valeur").textContent = signe(g.cbsh, cbshTxt, 100);
  document.getElementById("gain-m2").textContent = `${signe(g.eco, dec1, 10)}${NBSP}m² ${LIBELLE_ECO_AMENAGEABLES}`;
}

function majMosaique() {
  const conteneur = document.getElementById("mosaique-lignes");
  conteneur.innerHTML = projet.scenarios.map(({ cle }) => htmlMosaiqueLigne(cle, resultats[cle])).join("");
  poserVariablesCss(conteneur);
}

/** Recalcule les deux scénarios puis met à jour tout l'affichage (sans toucher aux champs de saisie). */
function recalculer() {
  for (const { cle } of projet.scenarios) {
    resultats[cle] = calculerScenario(projet.lignes, typologies, cle, surfaceForcee(cle));
  }
  // Le champ de la parcelle propose la somme des surfaces du scénario actif tant qu'il est vide
  document.getElementById("champ-parcelle").placeholder = entier(resultats[scenarioActif].surfaceTotale);
  for (const { cle } of projet.scenarios) { majKpi(cle); majCarteSaisie(cle); }
  majGain();
  majGrisage();
  rendreEtiquettes();
  majParcelle();                                           // dimensions déduites de la surface du scénario affiché
  rendreVueCiel();
  majMosaique();
  majTableau();
}

// ================= Vue du ciel et dimensions de la parcelle =================
/** Dessine la vue du ciel du scénario actif (seulement si elle est affichée) : plan à l'échelle de la parcelle, message d'état,
 *  boutons des zones qui n'ont encore aucune surface (invisibles sur le plan, donc à ajouter par ces boutons). */
function rendreVueCiel() {
  if (vueActive !== "ciel") return;
  const svg = document.getElementById("vue-ciel");
  const message = document.getElementById("vc-message");
  const dims = dimensionsActives();                             // null : aucune surface (parcelle = Σ = 0)
  let texte = "";
  if (dims) {
    const vue = construireVue(projet.lignes, typologies, scenarioActif, dims);
    svg.setAttribute("viewBox", `0 0 ${vue.largeur} ${vue.hauteur.toFixed(1)}`);
    svg.innerHTML = vue.svg;
    if (vue.vide) texte = TEXTES.planVide;
    else if (vue.plan.depasse) texte = TEXTES.planDepasse(entier(vue.plan.somme), entier(vue.plan.aire));   // parcelle forcée < Σ
  } else {
    svg.innerHTML = "";
    texte = TEXTES.planVide;
  }
  message.hidden = texte === "";
  message.textContent = texte;
  const vides = zonesVides();
  document.getElementById("vc-vides").innerHTML = vides.length
    ? `<span>Sans surface dans ${esc(scenarioCourant().nom)} :</span>`
      + vides.map((z) => `<button type="button" class="vc-vide" data-zone="${esc(z.id)}">+ ${esc(z.libelle)}</button>`).join("")
    : "";
}

/** Grise la vue du ciel hors des surfaces de la zone ouverte dans la popup (comme l'axonométrie). */
function focaliserCiel(zone) {
  if (vueActive !== "ciel" || zone?.type !== "saisie") return;
  const svg = document.getElementById("vue-ciel");
  const lignes = new Set(lignesDeZone(zone).map((l) => String(l.n)));
  svg.classList.add("vue-ciel--focus");
  svg.querySelectorAll("[data-ligne]").forEach((el) => {
    el.classList.toggle(el.classList.contains("vc-cellule") ? "vc-cellule--ouverte" : "vc-veg--ouverte", lignes.has(el.dataset.ligne));
  });
}

/** Bascule entre l'axonométrie et la vue du ciel. */
function definirVue(vue) {
  vueActive = vue;
  document.querySelector(".plan-stage").hidden = vue !== "axo";
  document.getElementById("plan-ciel").hidden = vue !== "ciel";
  document.querySelectorAll(".bouton-aff[data-vue]").forEach((bouton) => {
    const actif = bouton.dataset.vue === vue;
    bouton.classList.toggle("actif", actif);
    bouton.setAttribute("aria-pressed", String(actif));
  });
  document.getElementById("sous-plan").textContent = TEXTES.sousPlan[vue];
  document.getElementById("aide-plan").textContent = TEXTES.aidePlan[vue];
  rendreVueCiel();
  majParametresUrl();
}

/** Reflète la vue du plan et le scénario affiché dans l'adresse (?vue=ciel&scenario=B ; valeurs par défaut omises), sans toucher au
 *  fragment (onglet) : un lien copié rouvre la même vue. */
function majParametresUrl() {
  const url = new URL(location.href);
  const regler = (nom, valeur, defaut) => { if (valeur === defaut) url.searchParams.delete(nom); else url.searchParams.set(nom, valeur); };
  regler(PARAM_VUE, vueActive, "axo");
  regler(PARAM_SCENARIO, scenarioActif, SCENARIO_PAR_DEFAUT);
  if (url.href !== location.href) history.replaceState(null, "", url);
}

function initialiserVue() {
  document.querySelectorAll(".bouton-aff[data-vue]").forEach((bouton) => {
    bouton.addEventListener("click", () => definirVue(bouton.dataset.vue));
  });
  const svg = document.getElementById("vue-ciel");
  const ouvrirSurface = (el) => {                                     // clic sur une surface ou un arbre : popup de la zone de la ligne
    const ligne = ligneDe(Number(el.closest("[data-ligne]")?.dataset.ligne));
    const zone = ligne && zoneDeLigne(ligne);
    if (zone) ouvrirPopup(zone.id, { ligne: ligne.n });
  };
  svg.addEventListener("click", (e) => { if (e.target.closest(".vc-cellule, .vc-veg")) ouvrirSurface(e.target); });
  svg.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches(".vc-cellule")) { e.preventDefault(); ouvrirSurface(e.target); }
  });
  document.getElementById("vc-vides").addEventListener("click", (e) => {
    const bouton = e.target.closest(".vc-vide");
    if (bouton) ouvrirPopup(bouton.dataset.zone);
  });
}

/** Dimensions de la parcelle du scénario affiché : déduites de sa surface (forcée, sinon Σ des surfaces) et de la dimension figée
 *  du projet ; null si la surface est nulle. Voir dimensionsParcelle (vue_ciel.js). */
function dimensionsActives() {
  return dimensionsParcelle(resultats[scenarioActif]?.surfaceParcelle ?? 0, projet.parcelle);
}

/** Pastille « Parcelle L × P m » de l'en-tête (dimensions du scénario affiché) et, si son menu est ouvert, ses champs. */
function majParcelle() {
  const dims = dimensionsActives();
  document.getElementById("texte-parcelle").textContent = dims ? `${dec1(dims.largeur)} × ${dec1(dims.profondeur)}${NBSP}m` : "—";
  afficherMenuParcelle?.();
}

/** Menu de la pastille : la surface est celle du scénario affiché ; largeur × profondeur = surface.
 *  Mode auto (aucun cadenas) : rectangle d'or. Saisir une dimension la fige (cadenas fermé), l'autre est calculée et passe en
 *  lecture seule ; un clic sur un cadenas fige la dimension (valeur affichée) ou la libère (retour au mode auto).
 *  Une saisie invalide est signalée et ne change rien ; la fermeture du menu remet les champs aux valeurs retenues. */
function initialiserParcelle() {
  const panneau = document.getElementById("menu-parcelle");
  const champs = { largeur: document.getElementById("champ-largeur"), profondeur: document.getElementById("champ-profondeur") };
  const cadenas = Object.fromEntries([...panneau.querySelectorAll(".cadenas")].map((b) => [b.dataset.blocage, b]));
  const surface = document.getElementById("parcelle-surface");
  const message = document.getElementById("parcelle-message");
  const valide = (v) => Number.isFinite(v) && v > 0 && v <= DIMENSION_MAX;
  const arrondi1 = (x) => Math.round(x * 10) / 10;

  /** Affiche les valeurs retenues ; le champ `sauf` (en cours de frappe) garde son texte. */
  const afficherValeurs = (sauf = null) => {
    const dims = dimensionsActives();
    const blocage = dims?.blocage ?? projet.parcelle.blocage ?? "auto";
    const res = resultats[scenarioActif];
    surface.textContent = dims ? TEXTES.parcelleSurface(scenarioActif, entier(res.surfaceParcelle), res.forcee) : TEXTES.parcelleSansSurface(scenarioActif);
    for (const [cle, champ] of Object.entries(champs)) {
      if (champ !== sauf) { champ.value = dims ? arrondi1(dims[cle]) : ""; champ.setAttribute("aria-invalid", "false"); }
      champ.readOnly = blocage !== "auto" && blocage !== cle;          // dimension calculée à partir de la dimension figée
      const fige = blocage === cle;
      cadenas[cle].setAttribute("aria-pressed", String(fige));
      const action = `${fige ? "Libérer" : "Figer"} la ${cle}`;
      cadenas[cle].setAttribute("aria-label", action);
      cadenas[cle].title = action;
    }
    if (sauf === null || !("erreur" in message.dataset)) { delete message.dataset.erreur; message.textContent = TEXTES.parcelleMode[blocage]; }
  };
  afficherMenuParcelle = () => { if (!panneau.hidden) afficherValeurs(panneau.contains(document.activeElement) ? document.activeElement : null); };

  /** Applique un nouveau réglage de la parcelle (dimension figée et sa valeur) puis met à jour pastille, plan et sauvegarde. */
  const appliquer = (blocage, valeur, sauf = null) => {
    projet.parcelle = { ...projet.parcelle, blocage, ...(blocage !== "auto" ? { [blocage]: valeur } : {}) };
    afficherValeurs(sauf);
    majParcelle();
    rendreVueCiel();
    projetModifie();
  };
  const saisir = (cle) => {
    const champ = champs[cle];
    if (champ.readOnly) return;
    const v = champ.valueAsNumber;
    champ.setAttribute("aria-invalid", String(!valide(v)));
    if (!valide(v)) {
      message.dataset.erreur = "";
      message.textContent = TEXTES.parcelleInvalide(entier(DIMENSION_MAX));
      return;
    }
    delete message.dataset.erreur;
    appliquer(cle, v, champ);                                      // saisir une dimension la fige
  };
  const basculerCadenas = (cle) => {
    if (projet.parcelle.blocage === cle) { appliquer("auto"); return; }      // libérer : retour au nombre d'or
    const dims = dimensionsActives();
    const valeur = dims ? dims[cle] : projet.parcelle[cle];        // figer la valeur affichée (exacte : le plan ne bouge pas)
    if (!valide(valeur)) return;
    appliquer(cle, valeur);
  };

  menuDeroulant(document.getElementById("bouton-parcelle"), panneau, ".menu-parcelle", (ouvert) => {
    afficherValeurs();
    if (ouvert && pointeurFin.matches) (champs.largeur.readOnly ? champs.profondeur : champs.largeur).focus();
  });
  for (const cle of Object.keys(champs)) {
    champs[cle].addEventListener("input", () => saisir(cle));
    cadenas[cle].addEventListener("click", () => basculerCadenas(cle));
  }
}

// ================= Bascule de scénario =================
/** Place le champ « surface de la parcelle » dans la colonne du scénario actif (texte en lecture seule dans l'autre). */
function placerChampParcelle() {
  const champ = document.getElementById("champ-parcelle");
  for (const { cle } of projet.scenarios) {
    const cellule = document.querySelector(`[data-cellule-parcelle="${cle}"]`);
    cellule.querySelector("[data-sortie]").hidden = cle === scenarioActif;
    if (cle === scenarioActif) cellule.append(champ);
  }
  champ.value = scenarioCourant().surface_parcelle ?? "";
  champ.setAttribute("aria-label", `Surface de la parcelle en m², scénario ${scenarioActif} (vide = somme des surfaces)`);
  champ.setAttribute("aria-invalid", "false");
}

/** Change le scénario modifiable et met à jour les repères : sélecteurs, cartes, fonds, filigrane, colonnes du tableau, mosaïque. */
function definirScenarioActif(cle) {
  scenarioActif = cle;
  document.body.dataset.scenario = cle;                    // fond de l'illustration et de la coupe (variable CSS --fond-scenario)
  document.getElementById("tableau-saisie").dataset.actif = cle;
  for (const { cle: k } of projet.scenarios) {
    for (const id of [`kpi-${k}`, `saisie-${k}`]) {
      document.getElementById(id).classList.toggle("carte--actif", k === cle);
      document.getElementById(id).classList.toggle("inactif", k !== cle);
    }
  }
  document.querySelectorAll("button[data-scenario]").forEach((bouton) => {      // sélecteurs (.seg) et cartes de résultat (.carte-bascule)
    const actif = bouton.dataset.scenario === cle;
    bouton.classList.toggle("actif", actif);
    bouton.setAttribute("aria-pressed", String(actif));
  });
  document.querySelector(".filigrane").textContent = cle;
  rendreTableau();                                         // champs de saisie dans la colonne du scénario actif
  placerChampParcelle();
  recalculer();
  majParametresUrl();
}

function initialiserBascule() {
  document.querySelectorAll("button[data-scenario]").forEach((bouton) => {      // sélecteurs du plan et de la coupe, cartes de résultat
    bouton.addEventListener("click", () => {
      if (bouton.dataset.scenario === scenarioActif) return;
      definirScenarioActif(bouton.dataset.scenario);
      sauvegarder();                                       // le scénario affiché fait partie de la sauvegarde
    });
  });
}

// ================= Saisie dans le tableau =================
/** Message d'erreur d'un champ du tableau : affiché sous le champ et relié à lui par aria-describedby ; `texte` vide le retire
 *  (champ null : retiré quel que soit le champ). */
function signalerChamp(champ, texte) {
  const message = document.getElementById("message-saisie");
  const relie = document.querySelector(`[aria-describedby="${message.id}"]`);
  if (!texte) {
    if (champ === null || champ === relie) { relie?.removeAttribute("aria-describedby"); message.hidden = true; }
    return;
  }
  relie?.removeAttribute("aria-describedby");
  champ.setAttribute("aria-describedby", message.id);
  message.textContent = texte;
  message.hidden = false;
  const cadre = message.parentElement;                     // .tableau-defil (défilement horizontal possible)
  const c = champ.getBoundingClientRect(), r = cadre.getBoundingClientRect();
  message.style.left = `${c.right - r.left + cadre.scrollLeft}px`;
  message.style.top = `${c.bottom - r.top + 6}px`;
}

/** Tableau plus large que son cadre (écran étroit) : fondu sur le bord qui cache des colonnes et mention « Faites défiler ». */
function initialiserDefilementTableau() {
  const cadre = document.querySelector(".tableau-defil");
  const indice = document.getElementById("indice-defil");
  const mettreAJour = () => {
    const reste = cadre.scrollWidth - cadre.clientWidth;
    cadre.classList.toggle("defil--gauche", cadre.scrollLeft > 1);
    cadre.classList.toggle("defil--droite", cadre.scrollLeft < reste - 1);
    indice.hidden = reste <= 1;
  };
  cadre.addEventListener("scroll", mettreAJour, { passive: true });
  new ResizeObserver(mettreAJour).observe(cadre);          // aussi à l'ouverture de l'onglet Saisie (cadre masqué au chargement)
}

function initialiserSaisie() {
  const champParcelle = document.getElementById("champ-parcelle");
  const parcelleSaisie = () => nombreDuChamp(champParcelle, null, true);   // vide : somme des surfaces ; sinon > 0
  champParcelle.addEventListener("input", () => {
    const v = parcelleSaisie();
    champParcelle.setAttribute("aria-invalid", String(v === undefined));
    signalerChamp(champParcelle, v === undefined ? TEXTES.parcelleForceeInvalide : "");
    if (v === undefined) return;                           // valeur invalide : le calcul garde la dernière valeur valide
    scenarioCourant().surface_parcelle = v;
    recalculer();
    projetModifie();
  });
  champParcelle.addEventListener("focusout", () => {
    if (parcelleSaisie() !== undefined) return;
    champParcelle.value = scenarioCourant().surface_parcelle ?? "";
    champParcelle.setAttribute("aria-invalid", "false");
    signalerChamp(champParcelle, "");
  });
  const corps = document.getElementById("tableau-corps");
  corps.addEventListener("click", (e) => {                 // ✕ d'une ligne vide dans les deux scénarios : suppression immédiate
    const bouton = e.target.closest("[data-supprimer]");
    if (!bouton) return;
    const ligne = ligneDe(Number(bouton.dataset.supprimer));
    if (!ligne || !ligneVide(ligne)) return;
    supprimerLigne(ligne);
    rendreTableau();
    recalculer();
    projetModifie();
    document.querySelector(".bouton-ajout").focus();       // le bouton cliqué n'existe plus : le focus reste dans la carte du tableau
  });
  corps.addEventListener("input", (e) => {
    const champ = e.target.closest(".champ");
    if (!champ) return;
    const surface = nombreDuChamp(champ, 0);
    champ.setAttribute("aria-invalid", String(surface === undefined));
    signalerChamp(champ, surface === undefined ? TEXTES.surfaceInvalide(champ.dataset.ligne) : "");
    if (surface === undefined) return;                     // valeur invalide : le calcul garde la dernière valeur valide
    ligneDe(Number(champ.dataset.ligne)).surfaces[scenarioActif] = surface;
    recalculer();
    projetModifie();
  });
  corps.addEventListener("focusout", (e) => {              // à la sortie du champ, on revient à la dernière valeur valide
    const champ = e.target.closest(".champ");
    if (!champ || nombreDuChamp(champ, 0) !== undefined) return;
    const surface = ligneDe(Number(champ.dataset.ligne)).surfaces[scenarioActif];
    champ.value = surface ? String(surface) : "";
    champ.setAttribute("aria-invalid", "false");
    signalerChamp(champ, "");
  });
}

// ================= Démarrage =================
async function charger(chemin) {
  const reponse = await fetch(chemin);
  if (!reponse.ok) throw new Error(`${chemin} : HTTP ${reponse.status}`);
  return reponse.json();
}

async function demarrer() {
  initialiserOnglets();
  try {
    [nomenclature, projet, zonesDonnees] = await Promise.all([charger(CHEMIN_NOMENCLATURE), charger(CHEMIN_PROJET), charger(CHEMIN_ZONES)]);
  } catch (erreur) {
    const bloc = document.getElementById("erreur-donnees");
    bloc.hidden = false;
    bloc.textContent = location.protocol === "file:" ? TEXTES.erreurFichier : TEXTES.erreurDonnees;
    console.error(erreur);
    return;
  }
  const anomalies = verifierDonnees(nomenclature, projet, zonesDonnees);
  if (anomalies.length) console.warn("Données incohérentes :", anomalies);
  const restauration = restaurerSauvegarde();            // remplace `projet` et `scenarioActif` si une sauvegarde valide existe
  typologies = indexerTypologies(nomenclature);
  classesDeToiture = classesToiture(nomenclature);
  rendreStructure();
  rendreZones();
  initialiserSaisie();
  initialiserDefilementTableau();
  initialiserPopup();
  initialiserBascule();
  initialiserRenommage();
  initialiserAide();
  initialiserMenuProjet();
  initialiserVue();
  initialiserParcelle();
  window.addEventListener("pagehide", () => { if (minuteurSauvegarde !== null) sauvegarder(); });      // écrit la saisie en attente avant de quitter
  const parametres = new URLSearchParams(location.search);          // ?scenario=B&vue=ciel : priment sur la sauvegarde (lien partagé)
  if (projet.scenarios.some((s) => s.cle === parametres.get(PARAM_SCENARIO))) scenarioActif = parametres.get(PARAM_SCENARIO);
  definirScenarioActif(scenarioActif);                     // rend le tableau, place le champ de la parcelle et calcule
  definirVue(parametres.get(PARAM_VUE) === "ciel" ? "ciel" : "axo");
  if (restauration) afficherMessage(restauration.texte, restauration.erreur);
}

demarrer();
