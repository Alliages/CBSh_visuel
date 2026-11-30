"use strict";
// CBSh visuel — zones cliquables de l'axonométrie, calques (zones à 0 m² grisées, zone ouverte en couleur) et popups de saisie.
// Une popup de zone travaille sur un brouillon : rien n'est appliqué au projet avant « Valider dans A / B ».
// Réglages, état et accès partagés : voir etat.js.

// ================= Calques de l'axonométrie =================
/** Copie de l'illustration découpée sur des contours, posée sur le fond du scénario (zones grisées, zone ouverte). */
function calqueDecoupe(id, chemins, classeImage = "") {
  const [x, y, largeur, hauteur] = zonesDonnees.viewBox.split(" ");
  const cadre = `x="${x}" y="${y}" width="${largeur}" height="${hauteur}" clip-path="url(#${id})" pointer-events="none"`;
  return `<defs><clipPath id="${id}">${chemins.map((d) => `<path d="${esc(d)}"/>`).join("")}</clipPath></defs>`
    + `<rect class="fond-scenario" ${cadre}/><image${classeImage ? ` class="${classeImage}"` : ""} href="${CHEMIN_AXO}" ${cadre}/>`;
}

/** Grise, dans le scénario actif, les zones de saisie dont toutes les lignes valent 0 m² : copie désaturée de l'illustration découpée
 *  sur leurs contours. Les zones restent cliquables (c'est ainsi qu'on y saisit une première surface). */
function majGrisage() {
  const calque = document.getElementById("calque-gris");
  const grises = zonesVides();
  const cle = grises.map((z) => z.id).join(",");
  if (cle === cleGrisage) return;                                       // mêmes zones grisées : l'image de l'axo n'est pas redécoupée à chaque frappe
  cleGrisage = cle;
  calque.innerHTML = grises.length ? calqueDecoupe("decoupe-gris", grises.map((z) => z.chemin), "axo-gris") : "";
}

/** Grise l'illustration et superpose une copie en couleur découpée sur le contour de la zone (fond du scénario compris). */
function focaliserZone(idZone) {
  retirerFocus();
  const zone = trouverZone(idZone);
  focaliserCiel(zone);
  if (!zone?.chemin) return;
  document.getElementById("calque-focus").innerHTML = calqueDecoupe("decoupe-focus", [zone.chemin]);
  document.querySelector(".plan-stage").classList.add("plan-stage--focus");
}

function retirerFocus() {
  document.querySelector(".plan-stage").classList.remove("plan-stage--focus");
  document.getElementById("calque-focus").innerHTML = "";
  const ciel = document.getElementById("vue-ciel");
  ciel.classList.remove("vue-ciel--focus");
  ciel.querySelectorAll(".vc-cellule--ouverte, .vc-veg--ouverte").forEach((el) => el.classList.remove("vc-cellule--ouverte", "vc-veg--ouverte"));
}

// ================= Zones cliquables =================
function rendreZones() {
  const svg = document.getElementById("zones");
  svg.setAttribute("viewBox", zonesDonnees.viewBox);
  // Deux calques sous les zones cliquables : zones à 0 m² grisées, puis copie en couleur de la zone sélectionnée (au-dessus du gris)
  svg.innerHTML = '<g id="calque-gris"></g><g id="calque-focus"></g>' + zonesDonnees.zones.map((z) => {
    const attributs = `d="${esc(z.chemin)}" data-zone="${esc(z.id)}"`;
    if (z.type === "inerte") return `<path class="zone-axo zone-axo--inerte" ${attributs} aria-hidden="true"/>`;     // aucun événement, pas d'infobulle
    const classe = z.type === "saisie" ? classeCat(z.categorie) : "zone-axo--info";
    return `<path class="zone-axo ${classe}" ${attributs} tabindex="0" role="button" aria-label="${esc(z.libelle)}"><title>${esc(z.libelle)}</title></path>`;
  }).join("");
  svg.addEventListener("click", (e) => {
    const zone = e.target.closest(".zone-axo:not(.zone-axo--inerte)");
    if (zone) ouvrirPopup(zone.dataset.zone);
  });
  svg.addEventListener("keydown", (e) => {
    const zone = e.target.closest(".zone-axo:not(.zone-axo--inerte)");
    if (zone && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ouvrirPopup(zone.dataset.zone); }
  });
  // Survol (souris ou clavier) d'une zone : ses étiquettes se surlignent ; d'une étiquette : sa zone se surligne
  const etiquettes = document.getElementById("etiquettes");
  for (const [evenement, actif] of [["mouseover", true], ["mouseout", false], ["focusin", true], ["focusout", false]]) {
    svg.addEventListener(evenement, (e) => {
      const zone = e.target.closest(".zone-axo[data-zone]");
      if (zone) etiquettes.querySelectorAll(`.etiq[data-zone="${zone.dataset.zone}"]`).forEach((el) => el.classList.toggle("etiq--survol", actif));
    });
    etiquettes.addEventListener(evenement, (e) => {
      const etiq = e.target.closest(".etiq");
      if (etiq) svg.querySelector(`.zone-axo[data-zone="${etiq.dataset.zone}"]`)?.classList.toggle("zone-axo--survol", actif);
    });
  }
  // Clic sur une étiquette : popup de sa zone, focus sur la surface de la ligne
  etiquettes.addEventListener("click", (e) => {
    const etiq = e.target.closest(".etiq");
    if (etiq) ouvrirPopup(etiq.dataset.zone, { ligne: Number(etiq.dataset.ligne) });
  });
}

// ================= Brouillon de la popup =================
const classeDe = (libelle) => classesDeToiture.find((c) => c.libelle === libelle);

/** Typologie correspondant à une ligne du brouillon (null si la combinaison de strates n'existe pas dans la nomenclature). */
function typologieDe(d) {
  if (brouillon.categorie !== CAT_TOITURE) return typologies.get(d.typologie);
  if (d.inconnu) return typologieDefaut(nomenclature, CAT_TOITURE);
  return typologieDeClasse(classeDe(d.classe), d.strates);
}

function ligneBrouillon(ligne) {
  const t = typologies.get(ligne.typologie);
  return { ligne, typologie: t.id, classe: t.libelle, strates: [...(ligne.strates ?? [])], inconnu: false,
           surface: surfaceActive(ligne), surfaceValide: true, supprimee: false };
}
function nouvelleLigneBrouillon(cat) {
  const t = typologieDefaut(nomenclature, cat);
  return { ligne: null, typologie: t.id, classe: t.libelle, strates: [...(stratesParDefaut(t) ?? [])], inconnu: false,
           surface: 0, surfaceValide: true, supprimee: false };
}

/** Vrai si la saisie de la popup diffère de son état à l'ouverture. */
const brouillonModifie = () => brouillon !== null && JSON.stringify(brouillon.lignes) !== brouillon.initial;

// ================= Contenu des popups =================
function htmlBandeauPopup() {
  return `<header class="popup-bandeau"><span class="lettre lettre-${scenarioActif.toLowerCase()} lettre--l" aria-hidden="true">${scenarioActif}</span>
    <div><p class="popup-scen">Scénario ${scenarioActif}</p><p class="popup-nom">${esc(scenarioCourant().nom)}</p></div></header>`;
}

/** Pied d'une popup sans saisie : un seul bouton, qui la ferme. */
const piedPopup = (libelle, plein = false) => `<footer class="popup-pied"><span class="popup-pied-espace"></span>`
  + `<button type="button" class="btn${plein ? " btn--plein" : ""}" data-action="annuler">${libelle}</button></footer>`;

/** Choix de la typologie d'une ligne : épaisseur + strates pour les toitures, liste déroulante pour les autres catégories. */
function htmlChoixLigne(categorie) {
  if (categorie === CAT_TOITURE) {
    const classes = classesDeToiture.map((c) => `<option value="${esc(c.libelle)}">${esc(c.nom)} · ${esc(c.detail)}</option>`).join("");
    const strates = nomenclature.strates.map((s) => `<label class="choix choix--court"><input type="checkbox" name="strate" value="${s.cle}">
      <span class="choix-nom">${esc(s.libelle)}</span></label>`).join("");
    const defaut = typologieDefaut(nomenclature, CAT_TOITURE);
    return `<label class="champ-libelle">Épaisseur de substrat<select name="classe" class="select-popup">${classes}</select></label>
      <fieldset class="choix-groupe"><legend>Strates <span class="legende-note">arbustes et arbres : ≥ 20 % de la surface</span></legend>
        <div class="choix-ligne">${strates}</div></fieldset>
      <label class="choix choix--inconnu"><input type="checkbox" name="inconnu"><span class="choix-nom">Je ne sais pas</span>
      <span class="choix-cond">coefficient par défaut · ${esc(defaut.libelle)} · ${esc(defaut.condition)}</span></label>`;
  }
  const options = nomenclature.typologies.filter((t) => t.categorie === categorie)
    .map((t) => `<option value="${t.id}">${esc(t.libelle)} · ${esc(t.condition)} (coef. ${coefTxt(t.coef)})</option>`).join("");
  return `<label class="champ-libelle">Typologie · coefficient<select name="typo" class="select-popup">${options}</select></label>`;
}

/** Une ligne du brouillon, sur 2 colonnes : choix de typologie à gauche ; surface, rappel de l'autre scénario et résultat à droite. */
function htmlLignePopup(d, i) {
  const titre = d.ligne ? `Ligne n° ${d.ligne.n}` : "Nouvelle ligne";
  const autre = autreScenario();
  if (d.supprimee) {
    const surfaceAutre = d.ligne.surfaces[autre] ?? 0;
    const message = surfaceAutre > 0
      ? `${titre} : surface remise à 0 en « ${esc(scenarioCourant().nom)} » à la validation. `
        + `Elle reste dans « ${esc(scenarioDe(autre).nom)} » (${entier(surfaceAutre)}${NBSP}m²) : remettez-la à 0 là aussi pour retirer la ligne.`
      : `${titre} : supprimée à la validation (0${NBSP}m² dans les deux scénarios).`;
    return `<section class="ligne-popup ligne-popup--supprimee" data-i="${i}"><p>${message}</p>
      <button type="button" class="btn" data-action="retablir-ligne">Rétablir</button></section>`;
  }
  const ref = d.ligne ? `<span class="popup-ref">Scénario ${autre} (lecture seule) : ${entier(d.ligne.surfaces[autre] ?? 0)}${NBSP}m²</span>` : "";
  return `<section class="ligne-popup" data-i="${i}">
    <div class="ligne-popup-tete"><b>${titre}</b><button type="button" class="btn-retirer" data-action="supprimer-ligne"
      title="Mettre à 0 m² dans ce scénario. La ligne est supprimée quand elle vaut 0 dans les deux."
      aria-label="Mettre cette ligne à 0 m² dans ce scénario (supprimée si elle vaut 0 dans les deux)">✕</button></div>
    <div class="ligne-popup-g">${htmlChoixLigne(brouillon.categorie)}</div>
    <div class="ligne-popup-d">
      <div class="popup-surface"><label>Surface <input type="number" class="champ champ--popup" min="0" step="any" inputmode="decimal"
        value="${d.surface || ""}" placeholder="ex. 120"></label><span>m²</span>${ref}</div>
      <div class="popup-resultat"></div>
    </div>
  </section>`;
}

function htmlPopup() {
  const { zone, categorie } = brouillon;
  return `${htmlBandeauPopup()}
  <div class="popup-corps">
    <div class="popup-entete">
      <h2 id="popup-titre" class="popup-titre"><span class="pastille-cat ${classeCat(categorie)}"></span>${esc(libelleCategorie(categorie))}</h2>
      <p class="popup-sous">${esc(zone.libelle)}</p>
    </div>
    ${zone.note ? `<p class="popup-note">${esc(zone.note)}</p>` : ""}
    <div id="popup-lignes" class="popup-lignes"></div>
    <button type="button" class="btn btn--ajout" data-action="ajouter-ligne">+ Ajouter une typologie</button>
  </div>
  <footer class="popup-pied">
    <p class="popup-avertissement" role="alert"></p>
    <button type="button" class="btn" data-action="annuler">Annuler</button>
    <button type="button" class="btn btn--plein" data-action="valider">Valider dans ${scenarioActif}</button>
  </footer>`;
}

function htmlPopupInfo(zone) {
  return `${htmlBandeauPopup()}
  <div class="popup-corps">
    <h2 id="popup-titre" class="popup-titre"><span class="info" aria-hidden="true">i</span>${esc(zone.info.titre)}</h2>
    <p class="popup-texte">${esc(zone.info.texte)}</p>
  </div>
  ${piedPopup("Fermer", true)}`;
}

function htmlPopupFacade() {
  const f = projet.facade_vegetalisee;
  return `${htmlBandeauPopup()}
  <div class="popup-corps">
    <h2 id="popup-titre" class="popup-titre"><span class="info" aria-hidden="true">i</span>Façade végétalisée</h2>
    <p class="popup-sous">${esc(f.precision)}</p>
    <p class="popup-alerte">Non comptabilisée dans le CBSh</p>
    <p class="popup-note">Le CBSh repose sur les surfaces en projection horizontale (sol et toitures) : une façade n’entre pas dans le calcul.
      Elle peut toutefois être mentionnée dans le rapport.</p>
    <div class="popup-surface"><label for="popup-facade-surface">Surface indicative</label>
      <input type="number" class="champ champ--popup" id="popup-facade-surface" min="0" step="any" inputmode="decimal" value="${f.surface || ""}" placeholder="ex. 12"><span>m²</span></div>
    <label class="choix choix--inconnu"><input type="checkbox" id="popup-facade-mention"${f.mentionnee ? " checked" : ""}>
      <span class="choix-nom">Mentionner dans le rapport (hors CBSh)</span></label>
    <div class="popup-resultat"><p class="res-calc">Contribution au CBSh : <b>0${NBSP}m² éco</b></p></div>
  </div>
  ${piedPopup("Fermer", true)}`;
}

/** Choix de la catégorie d'une surface à ajouter (bouton « + Ajouter une surface » du tableau). */
function htmlPopupCategorie() {
  const boutons = nomenclature.categories.map((c) => `<button type="button" class="btn btn--categorie" data-categorie="${c.cle}">
    <span class="pastille-cat ${classeCat(c.cle)}"></span>${esc(c.libelle)}</button>`).join("");
  return `${htmlBandeauPopup()}
  <div class="popup-corps">
    <h2 id="popup-titre" class="popup-titre">Ajouter une surface</h2>
    <p class="popup-sous">Catégorie de la surface</p>
    <div class="choix-categories">${boutons}</div>
  </div>
  ${piedPopup("Annuler")}`;
}

/** Choix de la zone de l'illustration qui recevra la nouvelle surface (toute ligne appartient à une zone). */
function htmlPopupZones(categorie) {
  const boutons = zonesDeSaisie(categorie).map((z) => `<button type="button" class="btn btn--categorie" data-zone-choix="${esc(z.id)}">
    <span class="pastille-cat ${classeCat(categorie)}"></span>${esc(z.libelle)}</button>`).join("");
  return `${htmlBandeauPopup()}
  <div class="popup-corps">
    <h2 id="popup-titre" class="popup-titre"><span class="pastille-cat ${classeCat(categorie)}"></span>${esc(libelleCategorie(categorie))}</h2>
    <p class="popup-sous">Zone de l’illustration qui recevra la surface</p>
    <div class="choix-categories">${boutons}</div>
  </div>
  ${piedPopup("Annuler")}`;
}

// ================= Synchronisation des contrôles =================
/** Met à jour les contrôles d'une ligne du brouillon et son résultat. */
function majLignePopup(i) {
  const d = brouillon.lignes[i];
  const carte = popup.querySelector(`.ligne-popup[data-i="${i}"]`);
  if (d.supprimee) return;
  if (brouillon.categorie === CAT_TOITURE) {
    const possibles = stratesPossibles(classeDe(d.classe));
    const select = carte.querySelector('select[name="classe"]');
    select.value = d.classe; select.disabled = d.inconnu;
    carte.querySelectorAll('input[name="strate"]').forEach((el) => {
      el.checked = d.strates.includes(el.value);
      el.disabled = d.inconnu || !possibles.has(el.value);              // ex. sédum seulement en extensive −
    });
    carte.querySelector('input[name="inconnu"]').checked = d.inconnu;
  } else {
    carte.querySelector('select[name="typo"]').value = String(d.typologie);
  }
  const t = typologieDe(d);
  const resultat = carte.querySelector(".popup-resultat");
  resultat.classList.toggle("popup-resultat--alerte", !t);
  resultat.innerHTML = t
    ? `<p class="res-typo"><b>${esc(t.libelle)}</b> · ${esc(t.condition)}</p>
       <p class="res-calc">Coef. <b>${coefTxt(t.coef)}</b>${d.inconnu ? " (par défaut)" : ""} × ${entier(d.surface)}${NBSP}m²
         = <b>${dec1(t.coef * d.surface)}${NBSP}m² éco</b></p>`
    : `<p class="res-typo">Combinaison de strates absente de la nomenclature pour cette épaisseur.</p>`;
}

/** Met à jour toutes les lignes et l'état du bouton « Valider ». */
function majPopup() {
  brouillon.lignes.forEach((_, i) => majLignePopup(i));
  const valide = brouillon.lignes.every((d) => d.supprimee || (typologieDe(d) && d.surfaceValide));
  popup.querySelector('[data-action="valider"]').disabled = !valide;
}

/** (Re)dessine les lignes du brouillon puis synchronise les contrôles. */
function rendreLignesPopup() {
  popup.querySelector("#popup-lignes").innerHTML = brouillon.lignes.length
    ? brouillon.lignes.map(htmlLignePopup).join("")
    : `<p class="popup-note">Aucune surface dans cette zone.</p>`;
  majPopup();
}

// ================= Ouverture, fermeture, validation =================
function montrerPopup() {
  if (!popup.open) popup.showModal();
  avertiFermeture = false;
  popup.querySelector("input:checked")?.scrollIntoView({ block: "nearest" });
  if (pointeurFin.matches) popup.querySelector(".champ--popup")?.focus();   // focus sur une surface (plutôt que sur le 1er choix) ; pas sur écran tactile
}

/** Fermeture sans « Valider » demandée par Échap ou un clic sur le fond : avec une saisie en cours, le premier essai avertit
 *  seulement (le second ferme). « Annuler » ferme toujours. Renvoie vrai si la popup peut se fermer. */
function fermetureAutorisee() {
  if (!brouillonModifie() || avertiFermeture) return true;
  avertiFermeture = true;
  popup.querySelector(".popup-avertissement").textContent = TEXTES.brouillonNonValide(scenarioActif);
  return false;
}

/** Une modification après l'avertissement le retire (le prochain Échap avertira de nouveau). */
function retirerAvertissement() {
  if (!avertiFermeture) return;
  avertiFermeture = false;
  const message = popup.querySelector(".popup-avertissement");
  if (message) message.textContent = "";
}

/** Ouvre la popup d'une zone ; `ajouter` ajoute d'emblée une nouvelle ligne (bouton « + Ajouter une surface ») ;
 *  `ligne` : numéro de la ligne dont le champ de surface reçoit le focus (clic sur une étiquette). */
function ouvrirPopup(idZone, { ajouter = false, ligne = null } = {}) {
  const zone = trouverZone(idZone);
  if (!popup.open) declencheur = document.activeElement?.closest?.(".etiq, .vc-cellule") ?? null;       // pour lui rendre le focus à la fermeture
  document.querySelectorAll(".zone-axo").forEach((el) => el.classList.toggle("zone-axo--ouverte", el.dataset.zone === idZone));
  focaliserZone(idZone);
  brouillon = null;
  popup.classList.toggle("popup--large", zone.type === "saisie");
  if (zone.type === "facade") popup.innerHTML = htmlPopupFacade();
  else if (zone.type === "info") popup.innerHTML = htmlPopupInfo(zone);
  else {
    brouillon = { zone, categorie: zone.categorie, lignes: lignesDeZone(zone).map(ligneBrouillon) };
    if (ajouter || brouillon.lignes.length === 0) brouillon.lignes.push(nouvelleLigneBrouillon(zone.categorie));
    brouillon.initial = JSON.stringify(brouillon.lignes);              // état de référence : fermer sans rien changer ne demande rien
    popup.innerHTML = htmlPopup();
    rendreLignesPopup();
  }
  montrerPopup();
  const i = brouillon?.lignes.findIndex((d) => d.ligne?.n === ligne) ?? -1;
  if (ligne !== null && i >= 0 && pointeurFin.matches) popup.querySelector(`.ligne-popup[data-i="${i}"] .champ--popup`)?.focus();
}

/** Retire une ligne du projet (pas de renumérotation : les numéros des autres lignes ne changent pas). */
function supprimerLigne(ligne) {
  projet.lignes.splice(projet.lignes.indexOf(ligne), 1);
}

/** Applique le brouillon au scénario actif, puis met tout à jour. Une ligne qui vaut 0 m² dans les deux scénarios est supprimée. */
function validerPopup() {
  const { zone } = brouillon;
  for (const d of brouillon.lignes) {
    const t = typologieDe(d);
    const ligne = d.ligne;
    if (d.supprimee) {
      if (ligne) ligne.surfaces[scenarioActif] = 0;                      // la surface repart à 0 dans ce scénario seulement
      continue;
    }
    const stratesChoisies = brouillon.categorie === CAT_TOITURE && !d.inconnu && t.strates ? [...d.strates] : stratesParDefaut(t);
    if (ligne) {
      if (t.id !== ligne.typologie) { ligne.precision = null; ligne.strates = stratesChoisies; }   // l'intitulé du tableau reprend la condition
      else if (brouillon.categorie === CAT_TOITURE) ligne.strates = stratesChoisies;
      ligne.typologie = t.id;
      ligne.surfaces[scenarioActif] = d.surface;
    } else if (d.surface > 0) {                                           // nouvelle ligne : créée seulement si elle a une surface
      const surfaces = Object.fromEntries(projet.scenarios.map((s) => [s.cle, 0]));
      surfaces[scenarioActif] = d.surface;
      projet.lignes.push({ n: Math.max(0, ...projet.lignes.map((l) => l.n)) + 1, typologie: t.id, precision: null,
                           strates: stratesChoisies, surfaces, zone: zone.id, creee: true });
    }
  }
  for (const d of brouillon.lignes) if (d.ligne && ligneVide(d.ligne)) supprimerLigne(d.ligne);    // vide dans A et B : la ligne disparaît
  rendreTableau();
  recalculer();
  projetModifie();
}

function initialiserPopup() {
  const indexCarte = (el) => Number(el.closest("[data-i]")?.dataset.i);

  popup.addEventListener("change", (e) => {
    const el = e.target;
    if (el.id === "popup-facade-mention") { projet.facade_vegetalisee.mentionnee = el.checked; majFacade(); projetModifie(); return; }
    if (!brouillon) return;
    const d = brouillon.lignes[indexCarte(el)];
    if (!d) return;
    if (el.name === "classe") {
      d.strates = stratesPourClasse(classeDe(el.value), d.strates);
      d.classe = el.value;
    } else if (el.name === "strate") {
      d.strates = [...el.closest(".ligne-popup").querySelectorAll('input[name="strate"]:checked')].map((x) => x.value);
    } else if (el.name === "inconnu") {
      d.inconnu = el.checked;
    } else if (el.name === "typo") {
      d.typologie = Number(el.value);
    }
    retirerAvertissement();
    majPopup();
  });

  popup.addEventListener("input", (e) => {
    const el = e.target;
    if (el.id === "popup-facade-surface") {
      const v = nombreDuChamp(el, 0);
      el.setAttribute("aria-invalid", String(v === undefined));
      if (v !== undefined) { projet.facade_vegetalisee.surface = v; majFacade(); projetModifie(); }
    } else if (brouillon && el.classList.contains("champ--popup")) {
      const d = brouillon.lignes[indexCarte(el)];
      const v = nombreDuChamp(el, 0);
      el.setAttribute("aria-invalid", String(v === undefined));
      d.surfaceValide = v !== undefined;
      if (v !== undefined) d.surface = v;
      retirerAvertissement();
      majPopup();
    }
  });

  popup.addEventListener("click", (e) => {
    if (e.target === popup) { if (fermetureAutorisee()) popup.close(); return; }     // clic sur le fond (saisie en cours : avertit d'abord)
    const categorie = e.target.closest("[data-categorie]")?.dataset.categorie;
    if (categorie) {                                                      // 2e étape : zone (directement si la catégorie n'en a qu'une)
      const zones = zonesDeSaisie(categorie);
      if (zones.length === 1) ouvrirPopup(zones[0].id, { ajouter: true });
      else { popup.classList.remove("popup--large"); popup.innerHTML = htmlPopupZones(categorie); }
      return;
    }
    const idZone = e.target.closest("[data-zone-choix]")?.dataset.zoneChoix;
    if (idZone) { ouvrirPopup(idZone, { ajouter: true }); return; }
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    if (action === "annuler") { popup.close(); return; }
    if (!brouillon) return;
    const i = indexCarte(e.target);
    retirerAvertissement();
    if (action === "ajouter-ligne") {
      brouillon.lignes.push(nouvelleLigneBrouillon(brouillon.categorie));
      rendreLignesPopup();
      popup.querySelector(".ligne-popup:last-of-type .champ--popup")?.focus();
    }
    else if (action === "supprimer-ligne") {
      if (brouillon.lignes[i].ligne) brouillon.lignes[i].supprimee = true; else brouillon.lignes.splice(i, 1);
      rendreLignesPopup();
    }
    else if (action === "retablir-ligne") { brouillon.lignes[i].supprimee = false; rendreLignesPopup(); }
    else if (action === "valider") { validerPopup(); popup.close(); }
  });

  popup.addEventListener("cancel", (e) => { if (!fermetureAutorisee()) e.preventDefault(); });   // Échap (saisie en cours : avertit d'abord)

  popup.addEventListener("close", () => {
    if (popup.open) return;               // « close » est asynchrone : une nouvelle popup est déjà ouverte, on ne touche à rien
    brouillon = null;
    avertiFermeture = false;
    document.querySelectorAll(".zone-axo--ouverte").forEach((el) => el.classList.remove("zone-axo--ouverte"));
    retirerFocus();
    if (declencheur) document.querySelector(`${declencheur.matches(".vc-cellule") ? ".vc-cellule" : ".etiq"}[data-ligne="${declencheur.dataset.ligne}"]`)?.focus();
    declencheur = null;
  });

  // Ajout d'une surface : choix de la catégorie, puis de la zone (liste), puis popup de la zone avec une nouvelle ligne
  document.querySelector(".bouton-ajout").addEventListener("click", () => {
    brouillon = null;
    popup.classList.remove("popup--large");
    popup.innerHTML = htmlPopupCategorie();
    montrerPopup();
  });
}
