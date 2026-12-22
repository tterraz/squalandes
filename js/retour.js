// Bouton « precedent » du telephone ou du navigateur : ferme la fenetre du dessus au lieu de quitter l'application.
// Une etape d'historique par fenetre ouverte ; `profondeur` = etapes ajoutees jusqu'a la page courante de l'historique.
import {$} from "./dom.js";
const PAGE = $("impression"), ouverte = f => f === PAGE ? !f.hidden : f.open, etape = () => history.state?.fenetres || 0;
let pile = [], profondeur = etape(), attente = false, fermerPage = () => {};   // attente : retour demande par l'application, `popstate` pas encore recu

/** Accorde l'historique au nombre de fenetres ouvertes */
function accorder() {
  if (attente) return; const n = pile.length;
  while (profondeur < n) history.pushState({fenetres: ++profondeur}, "");
  if (profondeur > n) { attente = true; history.go(n - profondeur); }
}
function relever() { const F = [...document.querySelectorAll("dialog"), PAGE].filter(ouverte); pile = [...pile.filter(f => F.includes(f)), ...F.filter(f => !pile.includes(f))]; }
/** Comme le bouton « Fermer » ; `cancel` laisse une fenetre demander confirmation (trouvaille en cours) */
function fermer(f) { if (f === PAGE) fermerPage(); else if (f.dispatchEvent(new Event("cancel", {cancelable: true}))) f.close(); return !ouverte(f); }

addEventListener("popstate", () => {
  profondeur = etape(); relever(); if (!attente) while (pile.length > profondeur && fermer(pile.at(-1))) pile.pop();
  attente = false; accorder();
});
/** `fermerFiche` : ferme la fiche A4 affichee */
export function brancher(fermerFiche) {
  fermerPage = fermerFiche; const o = new MutationObserver(() => { relever(); accorder(); });
  for (const f of document.querySelectorAll("dialog")) o.observe(f, {attributeFilter: ["open"]}); o.observe(PAGE, {attributeFilter: ["hidden"]});
  accorder();                                        // page rechargee avec une fenetre ouverte : etapes restantes retirees
}
