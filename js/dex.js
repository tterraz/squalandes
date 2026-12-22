// Squalodex : avancement des trouvailles, espece par espece (Miocene des Landes).
// Trouvee : une fiche sans « cf. », ou une espece cochee a la main. A confirmer : seulement des fiches « cf. ».
import {$, el} from "./dom.js";
import {DRAW, SP} from "./fiches.js";
import {dates, montrer, toutes} from "./fiche.js";
const lues = () => { try { const v = JSON.parse(localStorage.getItem("trouvees")); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); } };
function etats(fiches) {
  const main = lues();
  return SP.map((sp, i) => { const f = fiches.filter(x => x.espece === sp.nom), sure = f.some(x => !x.cf) || main.has(sp.nom); return {sp, n: i + 1, f, main: main.has(sp.nom), etat: sure ? "trouvee" : f.length ? "confirmer" : "manque"}; });
}
const pluriel = (n, un, des) => `${n} ${n > 1 ? des : un}`;
function legende(e) {
  const jours = e.f.map(x => x.date).filter(Boolean).sort(), suite = [e.f.length && pluriel(e.f.length, "fiche", "fiches"), jours[0] && "depuis le " + dates(jours[0]).courte].filter(Boolean).join(", ");
  return {trouvee: "Trouvée", confirmer: "À confirmer", manque: "À trouver"}[e.etat] + (suite ? " · " + suite : "");
}
let ouvrir = null;
export function brancher(f) { ouvrir = f; actualiser(); }
async function actualiser() {
  const E = etats(await toutes().catch(() => [])), oui = E.filter(e => e.etat === "trouvee").length, cf = E.filter(e => e.etat === "confirmer").length, dents = E.reduce((s, e) => s + e.f.length, 0), part = v => `width:${100 * v / E.length}%`;
  $("dex").textContent = `Squalodex ${oui}/${E.length}${cf ? `, ${cf} à confirmer` : ""}`;
  $("dexBilan").replaceChildren(el("p", {class: "pc", texte: `${pluriel(oui, "trouvée", "trouvées")}, ${cf} à confirmer`}), el("span", {class: "barre double"}, el("i", {style: part(oui)}), el("i", {class: "cf", style: part(cf)})),
    el("p", {class: "aide", texte: `${E.length - oui - cf} à trouver sur ${E.length} espèces · ${pluriel(dents, "dent", "dents")} en fiche`}));
  const vignette = e => { const d = el("span", {class: "pic", "aria-hidden": "true"}); d.innerHTML = DRAW(e.sp);
    return el("button", {type: "button", class: "card " + e.etat, onclick: () => ouvrir(e.sp)}, el("span", {class: "num", texte: "N° " + String(e.n).padStart(2, "0")}), d, el("span", {class: "nm", texte: (e.etat === "confirmer" ? "cf. " : "") + e.sp.nom}), el("span", {class: "cm", texte: e.sp.com}), el("span", {class: "etat", texte: legende(e)})); };
  $("dexGrille").replaceChildren(...[["trouvee", "Trouvées"], ["confirmer", "À confirmer"], ["manque", "À trouver"]].flatMap(([etat, titre]) => { const L = E.filter(e => e.etat === etat); return L.length || etat !== "manque" ? [el("h3", {texte: `${titre} (${L.length})`}), L.length ? el("div", {class: "grid dex"}, ...L.map(vignette)) : el("p", {class: "aide", texte: etat === "trouvee" ? "Aucune pour l'instant." : "Aucune."})] : []; }));
}
/** Bloc « Squalodex » de la fiche d'une espece : etat, fiches de l'utilisateur, case a cocher a la main */
export function statut(sp) {
  const z = el("div", {class: "statut"});
  const dessiner = async () => { const e = etats(await toutes().catch(() => []))[SP.indexOf(sp)];
    z.replaceChildren(el("strong", {texte: legende(e)}), el("div", {class: "rang"}, ...[...e.f].sort((a, b) => (b.date || "").localeCompare(a.date || "")).map(f => el("button", {type: "button", class: "btn mini", onclick: () => montrer(f)}, f.vues[0] && el("img", {src: f.vues[0].url, alt: ""}), el("span", {texte: [f.cf && "cf.", dates(f.date).courte || "sans date", f.hauteur && String(f.hauteur).replace(".", ",") + " mm"].filter(Boolean).join(" · ")}))),
      (e.main || e.etat !== "trouvee") && el("button", {type: "button", class: "btn", texte: e.main ? "Ne plus marquer comme trouvée" : "Marquer comme trouvée", onclick: () => { const s = lues(); if (!s.delete(sp.nom)) s.add(sp.nom); localStorage.setItem("trouvees", JSON.stringify([...s])); dessiner(); actualiser(); }}))); };
  dessiner(); return z;
}
$("dex").onclick = () => $("dlgDex").showModal(); $("dexNon").onclick = () => $("dlgDex").close();
document.addEventListener("fiches", actualiser);
