// Photos d'une fiche, dans la saisie : un emplacement par face, a ajouter, changer ou retirer. La photo choisie est detouree et redressee par l'outil.
import {$, el} from "./dom.js";
import {SURE, completer, zoneValide} from "./extrapoler.js";
const FACES = {labiale: "Face labiale", profil: "Profil", linguale: "Face linguale", inconnue: "Face inconnue"}, ORDRE = Object.keys(FACES), MAX = 3;
let cartes = [], outils = null, suite = null;         // outils : {detourer, encadrer}, donnes par app.js ; suite : que faire du fichier choisi
export const brancher = o => { outils = o; };

/** Dent tournee (degres, sens horaire) et recadree au plus pres */
function tournee(img, degres, haut = Infinity) {
  const t = degres * Math.PI / 180, C = Math.abs(Math.cos(t)), S = Math.abs(Math.sin(t)), L = img.naturalWidth, H = img.naturalHeight, k = Math.min(1, haut / Math.max(L, H));
  const c = el("canvas", {width: Math.ceil(k * (L * C + H * S)), height: Math.ceil(k * (L * S + H * C))}), x = c.getContext("2d", {willReadFrequently: true});
  x.imageSmoothingQuality = "high"; x.translate(c.width / 2, c.height / 2); x.rotate(t); x.scale(k, k); x.drawImage(img, -L / 2, -H / 2);
  const {data} = x.getImageData(0, 0, c.width, c.height); let a = c.width, b = c.height, u = -1, v = -1;
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (data[4 * (j * c.width + i) + 3] > 128) { a = Math.min(a, i); u = Math.max(u, i); b = Math.min(b, j); v = j; }
  if (u < 0) return c; const r = el("canvas", {width: u - a + 1, height: v - b + 1}); r.getContext("2d").drawImage(c, -a, -b); return r;
}
const angle = v => v.quart * 90 + Number(v.curseur.value);
/** `rapide` : pendant qu'un curseur bouge, sans le calcul de la racine */
function dessiner(v, rapide) {
  const d = Number(v.curseur.value); v.degres.textContent = `Redresser : ${d > 0 ? "+" : ""}${d}°`; v.reglages.hidden = !v.img; if (!v.img) return;
  let c = tournee(v.img, angle(v), 440); const t = v.toile, p = cassee(v), z = zone(v); v.zone.hidden = v.choix.value === "profil"; v.niveau.hidden = !p; v.coin.hidden = !z; v.largeur.parentNode.hidden = z?.cote === "bas";
  if (p || z) { const r = completer(c, p, z, {guides: true, rapide}); c = r.toile; v.manque.textContent = avis(r.manque); if (!rapide) v.trouvee.textContent = r.racine ? "" : r.racine === null ? "Pas assez de bord intact : réduisez la zone." : "L'outil ne trouve rien à ajouter dans cette zone."; }
  t.width = c.width; t.height = c.height; t.getContext("2d").drawImage(c, 0, 0);
}
/** Hauteur du trait pose sous la cassure, en part de la hauteur de la dent ; 0 si la pointe est entiere. De profil, la methode n'a pas ete essayee. */
const cassee = v => v.casse.checked && v.choix.value !== "profil" ? Number(v.trait.value) / 100 : 0;
/** Racine cassee : cote et coin de la zone, en parts de la largeur et de la hauteur de la dent ; undefined si elle est entiere */
const zone = v => v.cote.value && v.choix.value !== "profil" ? {cote: v.cote.value, x: (v.cote.value === "droite" ? 100 - v.largeur.value : Number(v.largeur.value)) / 100, y: (100 - v.hauteur.value) / 100} : undefined;
function poserZone(v, z) { v.cote.value = z?.cote || ""; v.largeur.value = z ? 100 * (z.cote === "droite" ? 1 - z.x : z.x) : 30; v.hauteur.value = z ? 100 * (1 - z.y) : 35; }
const avis = m => m === null ? "Pas assez de bord intact : déplacez le trait." : m < .005 ? "Rien à ajouter avec ce trait : descendez-le juste sous la cassure." : m > SURE ? "Plus de 10 % de la dent manque : dessin indicatif, hauteur non estimée."
  : `Il manquerait environ ${Math.max(1, Math.round(100 * m))} % de la hauteur. Dans « Hauteur », gardez celle de la dent cassée.`;
/** `url` est retenue avant l'affichage : une fiche enregistree aussitot garde ses photos */
async function charger(v, url, pointe, racine) { const i = new Image(); v.url = url; v.img = null; v.quart = 0; v.curseur.value = 0; v.casse.checked = !!pointe; v.trait.value = 100 * (pointe || .04); poserZone(v, zoneValide(racine)); i.src = url; await i.decode(); if (v.url === url) { v.img = i; dessiner(v); } }
function compter() {
  const n = cartes.length; $("saisieVues").textContent = n ? `${n} photo${n > 1 ? "s détourées" : " détourée"} dans la fiche.` : "Aucune photo : la fiche n'aura que le texte.";
  // un emplacement par face, vide ou non ; a la suite, les photos de face inconnue ou en double (fiches d'avant)
  const prises = ORDRE.slice(0, MAX).map(k => cartes.find(v => v.choix.value === k)), reste = cartes.filter(v => !prises.includes(v));
  $("vuesFiche").replaceChildren(...prises.map((v, i) => v ? v.carte : n < MAX && el("div", {class: "photo vide"}, el("p", {texte: FACES[ORDRE[i]]}), el("button", {type: "button", class: "btn", texte: "Ajouter la photo", onclick: () => choisir(f => detourer(carte(ORDRE[i]), f))}))).filter(Boolean), ...reste.map(v => v.carte));
}
/** Change la face d'une photo ; si cette face est deja prise, les deux photos echangent leurs places */
function changerFace(v) { const autre = cartes.find(w => w !== v && w.choix.value === v.choix.value); if (autre) autre.choix.value = autre.face = v.face; v.face = v.choix.value; compter(); dessiner(v); if (autre) dessiner(autre); }
function choisir(f) { suite = f; $("vueFichier").click(); }
async function detourer(v, fichier, cadre) {
  const tour = v.tour = (v.tour || 0) + 1, dire = (t, erreur) => { v.etat.textContent = t; v.etat.classList.toggle("err", !!erreur); };
  v.fichier = fichier; v.enCours = true; v.echec = false; v.encadrer.hidden = false; v.barre.hidden = false; v.barre.value = 0; dire("En attente…");
  try {
    const m = await outils.detourer(fichier, cadre, e => { if (v.tour === tour) { v.barre.value = e.part; dire(e.etape); } }); if (v.tour !== tour) return;
    const c = el("canvas", {width: m.vue.l, height: m.vue.h}); c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(m.vue.d), m.vue.l, m.vue.h), 0, 0);
    await charger(v, c.toDataURL("image/png")); dire(m.alertes.join(" "), m.alertes.length);
  } catch (x) { if (v.tour === tour) { v.echec = true; dire(x.message, true); } }
  if (v.tour === tour) { v.enCours = false; v.barre.hidden = true; }
}
function carte(face) {
  const bouger = {oninput: () => dessiner(v, true), onchange: () => dessiner(v)}, v = {quart: 0, toile: el("canvas"), etat: el("p", {role: "status"}), barre: el("progress", {max: 1, value: 0, hidden: "", "aria-label": "Avancement du détourage"}), degres: el("span"), curseur: el("input", {type: "range", min: -45, max: 45, step: 1, value: 0, ...bouger}),
    casse: el("input", {type: "checkbox", onchange: () => dessiner(v)}), trait: el("input", {type: "range", min: 1, max: 40, step: .5, value: 4, ...bouger}), manque: el("p", {class: "aide", role: "status"}),
    cote: el("select", {"aria-label": "Racine cassée", onchange: () => dessiner(v)}, ...Object.entries({"": "Racine entière", gauche: "Racine cassée à gauche", droite: "Racine cassée à droite", bas: "Toute la racine perdue ou usée"}).map(([k, t]) => el("option", {value: k, texte: t}))),
    largeur: el("input", {type: "range", min: 5, max: 70, step: 1, value: 30, ...bouger}), hauteur: el("input", {type: "range", min: 5, max: 70, step: 1, value: 35, ...bouger}), trouvee: el("p", {class: "aide", role: "status"})};
  const b = (texte, onclick) => el("button", {type: "button", class: "btn", texte, onclick});
  v.choix = el("select", {"aria-label": "Face photographiée", onchange: () => changerFace(v)}, ...ORDRE.map(k => el("option", {value: k, texte: FACES[k]}))); v.face = v.choix.value = face in FACES ? face : "inconnue";
  v.encadrer = b("Encadrer", () => outils.encadrer(v.fichier, c => detourer(v, v.fichier, c))); v.encadrer.hidden = true;
  v.niveau = el("div", {class: "pointe", hidden: ""}, el("label", {}, el("span", {texte: "Trait juste sous la cassure"}), v.trait), v.manque); v.zone = el("div", {class: "pointe"}, el("label", {class: "case"}, v.casse, " Pointe cassée"), v.niveau);
  v.coin = el("div", {class: "pointe", hidden: ""}, el("p", {class: "aide", texte: "La zone jaune doit couvrir toute la cassure, au plus juste."}), el("label", {}, el("span", {texte: "Largeur de la zone"}), v.largeur), el("label", {}, el("span", {texte: "Hauteur de la zone"}), v.hauteur), v.trouvee); v.zone.append(v.cote, v.coin);
  v.reglages = el("div", {class: "reglages", hidden: ""}, el("label", {}, v.degres, v.curseur), b("Quart de tour", () => { v.quart = (v.quart + 1) % 4; dessiner(v); }), v.zone);
  v.carte = el("div", {class: "photo"}, v.choix, v.toile, v.barre, v.etat, v.reglages, el("div", {class: "rang"}, b("Changer", () => choisir(f => detourer(v, f))), v.encadrer, b("Retirer", () => { v.tour = -1; cartes = cartes.filter(w => w !== v); compter(); })));
  cartes.push(v); compter(); return v;
}
/** Affiche les photos d'une fiche dans la saisie */
export function poser(vues) {
  vider(); for (const {face, url, pointe, racine} of vues) { const v = carte(face); charger(v, url, pointe, racine).catch(() => { v.echec = true; v.etat.textContent = "Photo illisible."; }); } compter();
}
export function vider() { for (const v of cartes) v.tour = -1; cartes = []; $("vuesFiche").textContent = ""; }
/** Etat des photos, pour savoir si la saisie a change depuis son ouverture */
export const etat = () => cartes.map(v => [v.choix.value, v.url, angle(v), !!v.enCours, cassee(v), zone(v)]);
/** Photos a enregistrer, dans l'ordre labiale, profil, linguale ; l'image n'est recalculee que si elle a ete tournee */
export function lire() {
  if (cartes.some(v => v.enCours)) throw new Error("une photo est encore en cours de détourage.");
  if (cartes.some(v => v.echec || !v.url)) throw new Error("une photo n'est pas détourée. Encadrez la dent, changez la photo ou retirez-la.");
  return cartes.map(v => ({face: v.choix.value, url: v.img && angle(v) ? tournee(v.img, angle(v)).toDataURL("image/png") : v.url, ...(cassee(v) && {pointe: cassee(v)}), ...(zone(v) && {racine: zone(v)})})).sort((a, b) => ORDRE.indexOf(a.face) - ORDRE.indexOf(b.face));
}
$("vueFichier").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f && suite) suite(f); suite = null; };
