"use strict";
// CBSh visuel — sauvegarde locale (localStorage), menu « Projet » (export / import JSON, retour à l'exemple) et export CSV.
// Le contenu de la sauvegarde, la validation d'un import et le CSV sont dans projet_io.js (pur, testé).
// Réglages, état et accès partagés : voir etat.js.

const BOM = "\ufeff";                                     // en tête du CSV : Excel reconnaît alors l'UTF-8

// ================= Sauvegarde locale =================
/** Écrit le projet dans le navigateur — seulement si une modification a déjà eu lieu ou si un projet a été restauré,
 *  pour que l'exemple, mis à jour d'une version à l'autre, ne soit pas figé dès la première visite. */
function sauvegarder(origine = "auto") {
  clearTimeout(minuteurSauvegarde);
  minuteurSauvegarde = null;
  if (!sauvegardeActive) return;
  try {
    localStorage.setItem(CLE_STOCKAGE, serialiser(projet, scenarioActif, origine));
    afficherEtatSauvegarde(TEXTES.sauvegardeFaite(new Date().toLocaleTimeString(LANGUE, { hour: "2-digit", minute: "2-digit" })));
  } catch (erreur) {                                       // stockage refusé (navigation privée stricte, quota, politique du navigateur)
    afficherEtatSauvegarde(TEXTES.sauvegardeImpossible);
    console.warn("Sauvegarde locale impossible :", erreur);
  }
}

/** À appeler après chaque modification faite par l'utilisateur : sauvegarde différée (une écriture par pause, pas par frappe). */
function projetModifie() {
  sauvegardeActive = true;
  clearTimeout(minuteurSauvegarde);
  minuteurSauvegarde = setTimeout(sauvegarder, DELAI_SAUVEGARDE_MS);
}

/** Abandonne toute sauvegarde en attente (avant un import ou un retour à l'exemple, qui rechargent la page : sinon elle écraserait le résultat). */
function abandonnerSauvegarde() {
  clearTimeout(minuteurSauvegarde);
  minuteurSauvegarde = null;
  sauvegardeActive = false;
}

const afficherEtatSauvegarde = (texte) => { document.getElementById("etat-sauvegarde").textContent = texte; };

/** Message en haut de page (information ou erreur), avec un bouton pour le fermer. */
function afficherMessage(texte, erreur = false) {
  const bloc = document.getElementById("message-projet");
  bloc.className = `message-projet${erreur ? " erreur-projet" : ""}`;
  bloc.setAttribute("role", erreur ? "alert" : "status");
  bloc.innerHTML = '<span></span><button type="button" data-fermer-message>Fermer</button>';
  bloc.firstChild.textContent = texte;
  bloc.hidden = false;
}

/** Remplace l'exemple par la sauvegarde du navigateur, si elle existe et reste valide. Renvoie le message à afficher (ou null). */
function restaurerSauvegarde() {
  let texte;
  try { texte = localStorage.getItem(CLE_STOCKAGE); } catch { return null; }          // stockage inaccessible : on reste sur l'exemple
  if (texte === null) return null;
  const sauvegarde = lireSauvegarde(texte);
  const { projet: propre, erreurs } = sauvegarde ? validerProjet(sauvegarde.projet, nomenclature, zonesDonnees) : { projet: null, erreurs: ["enveloppe illisible"] };
  if (!propre) {
    console.warn("Sauvegarde locale ignorée :", erreurs);
    return { texte: TEXTES.restaurationIllisible, erreur: true };
  }
  projet = propre;
  if (projet.scenarios.some((s) => s.cle === sauvegarde.scenarioActif)) scenarioActif = sauvegarde.scenarioActif;
  sauvegardeActive = true;
  const date = new Date(sauvegarde.enregistre).toLocaleString(LANGUE, { dateStyle: "short", timeStyle: "short" });
  const debut = sauvegarde.origine === "import" ? TEXTES.debutRestaurationImport : TEXTES.debutRestaurationAuto;
  return { texte: TEXTES.restaurationFaite(debut, date), erreur: false };
}

// ================= Export et import =================
/** Télécharge un texte comme fichier. */
function telecharger(texte, nom, type) {
  const url = URL.createObjectURL(new Blob([texte], { type }));
  const lien = Object.assign(document.createElement("a"), { href: url, download: nom });
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Importe un fichier .json : s'il est valide, il est enregistré dans le navigateur puis la page est rechargée (tout est redessiné proprement). */
async function importerProjet(fichier) {
  if (fichier.size > TAILLE_FICHIER_MAX) { afficherMessage(TEXTES.importRefuse(TEXTES.importTropGros), true); return; }   // avant de le lire en mémoire
  let texte;
  try { texte = await fichier.text(); } catch { afficherMessage(TEXTES.importIllisible, true); return; }
  const { projet: propre, erreurs } = lireFichierProjet(texte, nomenclature, zonesDonnees);
  if (!propre) {
    const motifs = erreurs.slice(0, ERREURS_AFFICHEES).join(" ") + (erreurs.length > ERREURS_AFFICHEES ? TEXTES.importAutres(erreurs.length - ERREURS_AFFICHEES) : "");
    afficherMessage(TEXTES.importRefuse(motifs), true);
    return;
  }
  abandonnerSauvegarde();
  try { localStorage.setItem(CLE_STOCKAGE, serialiser(propre, scenarioActif, "import")); }
  catch { afficherMessage(TEXTES.importStockage, true); return; }
  location.reload();
}

function initialiserMenuProjet() {
  const panneau = document.getElementById("menu-projet");
  const entree = document.getElementById("fichier-projet");
  let minuteur = null;

  /** Confirmation en deux clics (retour à l'exemple, import par-dessus des saisies) : le premier clic change le libellé du bouton,
   *  le second (dans le délai) confirme. `confirme` renvoie vrai si l'action est confirmée. */
  const annulerConfirmation = () => {
    clearTimeout(minuteur);
    panneau.querySelectorAll("[data-confirmer]").forEach((b) => { b.removeAttribute("data-confirmer"); b.textContent = b.dataset.libelle; });
  };
  const confirme = (bouton, texte) => {
    if (bouton.hasAttribute("data-confirmer")) { annulerConfirmation(); return true; }
    annulerConfirmation();
    bouton.dataset.libelle = bouton.textContent;
    bouton.setAttribute("data-confirmer", "");
    bouton.textContent = texte;
    minuteur = setTimeout(annulerConfirmation, DELAI_CONFIRMATION_MS);
    return false;
  };
  const ouvrir = menuDeroulant(document.getElementById("bouton-projet"), panneau, ".menu-projet", (ouvert) => { if (!ouvert) annulerConfirmation(); });

  panneau.addEventListener("click", (e) => {
    const bouton = e.target.closest("[data-projet]");
    const action = bouton?.dataset.projet;
    if (action === "exporter-json") { telecharger(JSON.stringify(projet, null, 2) + "\n", nomFichier(projet, "json"), "application/json"); ouvrir(false); }
    else if (action === "importer") {
      if (sauvegardeActive && !confirme(bouton, TEXTES.confirmerImport)) return;    // des saisies seraient remplacées : confirmation
      entree.click();
    }
    else if (action === "reinitialiser") {
      if (!confirme(bouton, TEXTES.confirmerReinitialisation)) return;            // premier clic : demande de confirmation (efface les saisies)
      abandonnerSauvegarde();
      try { localStorage.removeItem(CLE_STOCKAGE); } catch { /* stockage inaccessible : rien à effacer */ }
      location.reload();
    }
  });
  entree.addEventListener("change", () => {
    const fichier = entree.files[0];
    entree.value = "";                                              // permet de réimporter le même fichier
    ouvrir(false);
    if (fichier) importerProjet(fichier);
  });
  document.getElementById("bouton-csv").addEventListener("click", () => {
    telecharger(BOM + genererCsv(projet, nomenclature, resultats), nomFichier(projet, "csv"), "text/csv;charset=utf-8");
  });
  document.getElementById("message-projet").addEventListener("click", (e) => {
    if (e.target.closest("[data-fermer-message]")) document.getElementById("message-projet").hidden = true;
  });
}
