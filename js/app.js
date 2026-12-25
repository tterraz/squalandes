// Interface : photos, observations, candidats, fiches.
import {$, el} from "./dom.js";
import {fermer, jour, reduite, saisir, vues} from "./fiche.js";
import {brancher as brancherRetour} from "./retour.js";
import {brancher, statut} from "./dex.js";
import {brancher as brancherTrouvailles, texteGps} from "./trouvailles.js";
import {DRAW, SP} from "./fiches.js";
import {TAXONS} from "./donnees.js";
import {brancher as brancherRetouche} from "./retouche.js";
import "./envoi.js";
import {REFERENCES} from "./references.js";
import {classer, parGenre, poids, preuves} from "./fusion.js";
import {jourExif} from "./exif.js";
import {activer, chercher, GROS, manquants, nouvelle, telecharger, VERSION} from "./horsligne.js";
const form = $("filtres"), COTE = 3200;
const FACES = {inconnue: "Face inconnue", linguale: "Linguale (bombée)", labiale: "Labiale (plate)", profil: "Profil"};
const LBL = {forme: {aiguille: "en aiguille", triangle: "triangulaire", lame: "oblique", peigne: "en peigne", pave: "en pavé"}, bords: {lisse: "bords lisses", fin: "finement crénelés", gros: "dentelés"},
  den: {aucun: "sans denticules", une: "1 paire de denticules", plusieurs: "2+ paires"}, ling: {lisse: "face linguale lisse", striee: "face linguale striée"}};

// ---- Photos
let fil = null, numero = 0, relances = 0, garde = 0; const photos = new Map(), DEMARRAGE = 10000;
function travailleur() {
  if (fil) return fil; fil = new Worker("js/travailleur.js" + (relances < 2 ? "" : "?fils=1"), {type: "module"});
  fil.onmessage = ({data: m}) => { if (m.demarre) garde = relances < 2 ? setTimeout(relancer, DEMARRAGE) : 0; else if (m.pret) clearTimeout(garde); else recevoir(m); };
  fil.onerror = e => { for (const p of photos.values()) if (p.enCours) dire(p, "Le calcul n'a pas pu démarrer. " + (e.message || ""), true); for (const a of attentes.values()) a.non(new Error("calcul impossible")); attentes.clear(); }; return fil;
}
/** Le calcul ne demarre pas : nouveau fil de calcul (un seul coeur au troisieme essai), et tout ce qui attendait est renvoye */
function relancer() { fil.terminate(); fil = null; relances++; for (const p of photos.values()) if (p.enCours) analyser(p, p.cadre); for (const a of attentes.values()) a.envoyer(); }
async function pixels(fichier, cote = COTE) {
  const b = await createImageBitmap(fichier, {imageOrientation: "from-image"}), k = Math.min(1, cote / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext("2d", {willReadFrequently: true}); x.imageSmoothingQuality = "high"; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close(); return c;
}
function dire(p, texte, erreur) { p.etat.textContent = texte; p.etat.classList.toggle("err", !!erreur); if (erreur) p.enCours = false; p.barre.hidden = !p.enCours; avertir(); }
async function analyser(p, cadre) {
  const tour = p.tour = (p.tour || 0) + 1; p.cadre = cadre; p.enCours = true; p.r = null; montrerBords(p); direTaille(p); p.avis.textContent = ""; p.barre.value = 0; resultat(); dire(p, "En attente…");
  try {
    const c = await pixels(p.fichier), d = c.getContext("2d").getImageData(0, 0, c.width, c.height);
    if (p.tour !== tour) return;                       // relance entre-temps
    if (!cadre) { p.toile.width = Math.round(c.width * 440 / c.height); p.toile.height = 440; p.toile.getContext("2d").drawImage(c, 0, 0, p.toile.width, 440); }
    travailleur().postMessage({id: p.id, l: c.width, h: c.height, d: d.data.buffer, cadre: cadre && cadre.map((v, i) => v * (i % 2 ? c.height : c.width))}, [d.data.buffer]);
  } catch (e) { dire(p, "Photo illisible : " + e.message, true); }
}
function ajouter(fichier, face = "inconnue") {
  const p = {id: ++numero, fichier, face, avis: el("p", {class: "err"}), toile: el("canvas"), etat: el("p", {role: "status"}), mesure: el("p", {class: "aide"}), barre: el("progress", {max: 1, value: 0, "aria-label": "Avancement de l'analyse"}), bords: el("div", {class: "bords", hidden: ""})};
  const choix = el("select", {"aria-label": "Face photographiée", onchange: e => { p.face = e.target.value; montrerBords(p); direTaille(p); mesureAuto(); resultat(); }}, ...Object.entries(FACES).map(([v, t]) => el("option", {value: v, texte: t})));
  choix.value = face; p.carte = el("div", {class: "photo"}, p.toile, p.barre, p.etat, p.mesure, p.avis, p.bords, choix, el("div", {class: "rang"}, el("button", {type: "button", class: "btn", texte: "Encadrer", onclick: () => encadrer(p.fichier, b => analyser(p, b))}),
    el("button", {type: "button", class: "btn", texte: "Retirer", onclick: () => { photos.delete(p.id); p.carte.remove(); mesureAuto(); resultat(); }})));
  photos.set(p.id, p); $("photos").append(p.carte); analyser(p);
}
function recevoir(m) {
  if (attentes.has(m.id)) { const a = attentes.get(m.id); if (m.etape) return a.suivre?.(m); attentes.delete(m.id); return m.erreur ? a.non(new Error(m.erreur)) : a.ok(m); }
  const p = photos.get(m.id); if (!p) return; if (m.etape) { p.barre.value = m.part; return dire(p, m.etape); } if (m.erreur) { dire(p, m.erreur, true); return resultat(); }
  p.enCours = false; p.r = m; const {l, h, d} = m.vue, t = p.toile, x = t.getContext("2d"); t.width = l; t.height = h; x.putImageData(new ImageData(new Uint8ClampedArray(d), l, h), 0, 0);
  x.strokeStyle = "#C2187A"; x.lineWidth = 7; for (const q of m.denticules) { x.beginPath(); x.arc(q.x, q.y + 10, 26, 0, 7); x.stroke(); }
  const n = m.denticules.length, s = m.stries.part; dire(p, `${n ? n + (n > 1 ? " denticules entourés" : " denticule entouré") : "Aucun denticule vu"}, stries ${s < .4 ? "non visibles" : s < .57 ? "possibles" : "probables"}`); direTaille(p); mesureAuto();
  p.avis.textContent = m.alertes.join(" "); p.carte.dataset.temps = m.temps.join(" "); p.carte.dataset.fils = m.fils; montrerBords(p); resultat();
}
/** Hauteur et largeur lues sur les carreaux ; de profil, ce serait l'epaisseur : pas de largeur */
function direTaille(p) {
  const t = p.r?.taille; p.mesure.textContent = !t ? "" : `Sur les carreaux : ${mmTexte(t.hauteur)} mm de haut` + (p.face === "profil" ? ". Pour la largeur, photographiez une face." : `, ${mmTexte(t.largeur)} mm de large.`);
}
/** Bords de la couronne mis a plat, pour repondre a « Bords tranchants » ; rien sur un profil. N'entre pas dans le classement */
function montrerBords(p) {
  const b = p.r?.bords, z = p.bords; z.hidden = !b || p.face === "profil"; if (z.hidden) return z.replaceChildren(); const floue = p.r.alertes.some(t => t.includes("floue")), n = floue ? null : b.note;
  z.replaceChildren(el("p", {}, el("strong", {texte: "Crénelures " + (n === null ? `: ${floue ? "photo trop floue" : "dent trop petite sur la photo"} pour juger` : n > 1.1 ? "probables" : n > 0 ? "possibles" : "non visibles")}), n === null ? "" : ", à vérifier ci-dessous"),
    ...b.vues.map((v, i) => { const c = el("canvas", {width: v.l, height: v.h, role: "img", "aria-label": `Bord ${i ? "droit" : "gauche"} mis à plat, pointe à gauche`}); c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(v.d), v.l, v.h), 0, 0); return el("div", {class: "defile", tabindex: "0"}, c); }),
    el("p", {class: "aide", texte: "Bords gauche et droit mis à plat, de la pointe à la base. Faites glisser."}));
}
/** Demandes au fil de calcul hors de la page d'accueil : promesse du resultat */
const attentes = new Map();
function demander(c, options, suivre) {
  const id = "demande" + ++numero;
  return new Promise((ok, non) => { const envoyer = () => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height); travailleur().postMessage({id, ...options, l: c.width, h: c.height, d: d.data.buffer}, [d.data.buffer]); }; attentes.set(id, {ok, non, envoyer, suivre}); envoyer(); });
}
/** Controle rapide d'une photo de trouvaille : liste des alertes */
const controler = async fichier => (await demander(await pixels(fichier, 1600), {controle: true})).alertes;
/** Dent detouree et redressee, pour une fiche : {vue, alertes} */
async function detourer(fichier, cadre, suivre) {
  const c = await pixels(fichier).catch(e => { throw new Error("Photo illisible : " + e.message); });
  return demander(c, {seule: true, cadre: cadre && cadre.map((v, i) => v * (i % 2 ? c.height : c.width))}, suivre);
}
/** Charge une trouvaille : ses photos remplacent celles de la page */
let trouvaille = null;
function analyserTrouvaille(t) {
  if (photos.size && !confirm("Remplacer les photos en cours ?")) return false; vider(); trouvaille = t; $("trouvailleEtat").textContent = "Trouvaille" + [t.date && " du " + t.date.split("-").reverse().join("/"), t.gisement && ", " + t.gisement].filter(Boolean).join("") + (t.note ? " : " + t.note : "");
  for (const p of t.photos) if (p.face !== "lieu") ajouter(p.fichier, p.face); return true;
}
function vider() { photos.clear(); $("photos").textContent = ""; $("trouvailleEtat").textContent = ""; trouvaille = null; explique = ""; effacer(); }
$("ajouter").onclick = () => $("fichiers").click();
$("fichiers").onchange = e => { for (const f of e.target.files) ajouter(f); e.target.value = ""; };
$("aide").onclick = () => $("dlgAide").showModal(); $("aideNon").onclick = () => $("dlgAide").close();
$("nouvelle").onclick = () => { if (confirm("Effacer les photos et les réponses en cours ? Les fiches enregistrées sont gardées.")) vider(); };

// ---- Cadre trace autour de la dent
let cadre = null;
/** Fait tracer un cadre sur la photo, puis appelle `suite` avec ce cadre (fractions 0-1) */
async function encadrer(fichier, suite) {
  const c = await pixels(fichier), t = $("toile"), x = t.getContext("2d"); t.width = c.width; t.height = c.height; cadre = {suite, c, b: null}; $("cadreOk").disabled = true; x.drawImage(c, 0, 0); $("dlgCadre").showModal();
}
const point = e => { const r = $("toile").getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
$("toile").onpointerdown = e => { cadre.a = point(e); $("toile").setPointerCapture(e.pointerId); };
$("toile").onpointermove = e => {
  if (!cadre?.a) return; const [u, v] = point(e), [a, b] = cadre.a, t = $("toile"), x = t.getContext("2d"); cadre.b = [Math.min(a, u), Math.min(b, v), Math.max(a, u), Math.max(b, v)];
  x.drawImage(cadre.c, 0, 0); x.strokeStyle = "#FF2E9A"; x.lineWidth = t.width / 160; x.strokeRect(cadre.b[0] * t.width, cadre.b[1] * t.height, (cadre.b[2] - cadre.b[0]) * t.width, (cadre.b[3] - cadre.b[1]) * t.height);
};
$("toile").onpointerup = () => { if (cadre) { cadre.a = null; $("cadreOk").disabled = !cadre.b || cadre.b[2] - cadre.b[0] < .02 || cadre.b[3] - cadre.b[1] < .02; } };
$("cadreOk").onclick = () => { const {suite, b} = cadre; $("dlgCadre").close(); suite(b); };
$("cadreNon").onclick = () => $("dlgCadre").close();

// ---- Observations et resultat
const CLES = ["forme", "bords", "den", "ling"];
const reponses = () => Object.fromEntries(CLES.map(k => [k, form.querySelector(`input[name="${k}"]:checked`)?.value || ""]));
const tailleMm = () => { const v = parseFloat($("taille").value); return v > 0 ? v : null; };
let premier = null;                                  // espece en tete et son pourcentage, pour la fiche
const mmTexte = v => String(Math.round(v)), mediane = v => { v = [...v].sort((a, b) => a - b); const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
/** Mediane des mesures sur carreaux ; les profils ne servent qu'a defaut de face */
function mesuree(cote) { const m = [...photos.values()].filter(p => p.r?.taille), f = m.filter(p => p.face !== "profil"), v = (f.length ? f : cote === "hauteur" ? m : []).map(p => p.r.taille[cote]); return v.length ? mediane(v) : null; }
/** Remplit la hauteur tant que l'utilisateur ne l'a pas saisie lui-meme */
function mesureAuto() { const t = $("taille"), v = mesuree("hauteur"); if (t.value && !t.dataset.auto) return; t.value = v ? mmTexte(v) : ""; if (v) t.dataset.auto = 1; else delete t.dataset.auto; $("tailleAuto").hidden = !v; }
$("taille").addEventListener("input", () => { delete $("taille").dataset.auto; $("tailleAuto").hidden = true; });
/** Du depart (toutes les especes a egalite) au pourcentage final, ce que chaque methode ajoute ou retire */
const METHODES = {modele: "Reconnaissance de l'image", denticules: "Denticules sur les photos", stries: "Stries sur les photos", forme: "Votre réponse : forme", bords: "Votre réponse : bords", den: "Votre réponse : denticules", ling: "Votre réponse : face linguale", taille: "Hauteur de la dent"};
let explique = "";                                   // genre ou espece dont on detaille le pourcentage ; vide : le genre en tete
function detail(P, G, n) {
  const groupe = (label, v) => el("optgroup", {label}, ...v.map(x => el("option", {value: x.nom, texte: `${x.nom} (${Math.round(100 * x.p)} %)`}))), lignes = el("ul", {class: "poids"});
  const choix = el("select", {id: "poidsDe", "aria-label": "Genre ou espèce expliqué", onchange: e => { explique = e.target.value; remplir(); }}, groupe("Genre", G), groupe("Espèce", n.filter(v => !G.some(g => g.nom === v.nom))));
  const remplir = () => {
    const {depart, poids: Q} = poids(TAXONS, P, choix.value), ligne = (nom, texte, ...barre) => el("li", {}, el("span", {texte: nom}), el("strong", {texte}), ...barre); let total = 100 * depart;
    // arrondis faits sur les totaux : les nombres affiches s'additionnent ; barre vers la droite : ajoute, vers la gauche : retire
    lignes.replaceChildren(ligne(`Départ : ${TAXONS.length} espèces à égalité`, Math.round(total) + " %"), ...Q.map(({id, p}) => {
      const a = Math.round(total), d = Math.round(total += 100 * p) - a, l = Math.min(50, 50 * Math.abs(p));
      return ligne(METHODES[id], d > 0 ? "+" + d : d < 0 ? "−" + -d : "0", el("span", {class: "barre axe", "aria-hidden": "true"}, el("i", {class: p < 0 ? "moins" : "", style: `margin-left:${p < 0 ? 50 - l : 50}%;width:${l}%`})));
    }), ligne("Résultat", Math.round(total) + " %"));
  };
  if ([...choix.options].some(o => o.value === explique)) choix.value = explique; else explique = ""; remplir();
  return [el("h3", {class: "rubrique", texte: "Poids de chaque méthode"}), choix, lignes, el("p", {class: "aide", texte: "En points de pourcentage, pour le nom choisi. 0 : la méthode ne l'a ni aidé ni pénalisé."})];
}
/** Des que les stries mesurees favorisent les especes striees (.4 : BORNES de fusion.js) : stries ou fissures ? La reponse remplit la cle et remplace la mesure */
function questionStries(nets) {
  if (reponses().ling || !nets.some(p => p.face !== "labiale" && p.r.stries.part >= .4)) return null;
  const repondre = (v, texte) => el("button", {type: "button", class: "btn", texte, onclick: () => { const i = form.querySelector(`input[name="ling"][value="${v}"]`); i.checked = true; resultat(); $("resultats").focus({preventScroll: true}); }});
  return el("div", {class: "question", id: "questionStries"}, el("p", {}, el("strong", {texte: "Stries ou fissures ? "}), "L'outil croit voir des lignes sur la face linguale (bombée). Regardez à la loupe, en lumière rasante. Stries : plis fins en relief, nombreux et parallèles. Fissures : lignes sans relief, peu nombreuses, irrégulières, souvent plus sombres ou plus claires."),
    el("div", {class: "rang"}, repondre("striee", "Vraies stries"), repondre("lisse", "Fissures, ou rien")), el("p", {class: "aide", texte: "Vous hésitez ? Ne répondez pas. Pour changer d'avis : « Face linguale », dans les questions."}));
}
const classe = mm => mm < 10 ? "xs" : mm < 30 ? "s" : mm < 60 ? "m" : "l";
function resultat() {
  const c = reponses(), mm = tailleMm(), zone = $("candidats"), faits = [...photos.values()].filter(p => p.r); zone.textContent = ""; premier = null; $("nouvelle").hidden = !photos.size;
  if (faits.length) {
    const groupes = Object.keys(faits[0].r.logp), logp = Object.fromEntries(groupes.map(g => [g, faits.reduce((s, p) => s + p.r.logp[g], 0) / faits.length])), nets = faits.filter(p => p.face !== "profil");
    let den = nets.length ? nets.some(p => p.r.denticules.length) : null; if (c.den || $("cassee").checked && !den) den = null;
    const P = preuves(TAXONS, logp, den, c.ling ? [] : nets.map(p => [p.r.stries.part, p.face]), c, mm), n = classer(TAXONS, P);
    premier = n[0]; const G = parGenre(n), aide = " Ajoutez une photo d'une autre face ou répondez à d'autres questions.";
    if (G[0].p < .4) zone.append(el("p", {class: "avis", texte: "Incertain : aucun genre ne se détache." + aide}));
    else if (n[0].p < .4) zone.append(el("p", {class: "avis", texte: `Genre probable : ${G[0].nom}. L'espèce reste incertaine.` + aide}));
    const q = questionStries(nets); if (q) zone.append(q);
    zone.append(el("h3", {class: "rubrique", texte: "Genre"}), el("div", {class: "genres"}, ...G.slice(0, 3).map(g =>
      el("div", {class: "genre"}, el("span", {class: "pc", texte: Math.round(100 * g.p) + " %"}), el("span", {class: "nm", texte: g.nom}), el("span", {class: "barre"}, el("i", {style: `width:${100 * g.p}%`}))))), el("h3", {class: "rubrique", texte: "Espèce"}));
    zone.append(el("div", {class: "cand"}, ...n.slice(0, 3).map(v => { const sp = SP.find(s => s.nom === v.nom), b = carte(sp); b.prepend(el("span", {class: "pc", texte: Math.round(100 * v.p) + " %"}), el("span", {class: "barre"}, el("i", {style: `width:${100 * v.p}%`}))); return b; })), ...detail(P, G, n));
  }
  if (faits.length) zone.append(el("p", {class: "rang"}, el("button", {type: "button", class: "btn fort", id: "creerFiche", texte: "Créer la fiche de cette dent", onclick: () => nouvelleFiche(premier?.nom || liste[0]?.nom)})));
  if ([...photos.values()].some(p => p.enCours)) zone.append(el("p", {class: "aide", texte: "Analyse des photos en cours…"}));
  const liste = SP.filter(sp => CLES.every(k => !c[k] || sp[k].includes(c[k])) && (!mm || sp.taille.includes(classe(mm))));
  $("count").replaceChildren(el("strong", {texte: liste.length + (liste.length > 1 ? " espèces compatibles" : " espèce compatible")}), ` avec vos réponses, sur ${SP.length}`);
  $("grid").replaceChildren(...(liste.length ? liste.map(carte) : [el("p", {class: "empty", texte: "Aucune espèce ne correspond. Un critère est peut-être faussé par l'usure ou une cassure : repassez-en un sur « Je ne sais pas »."})]));
}
function carte(sp) {
  const dessin = el("span", {class: "pic", "aria-hidden": "true"}); dessin.innerHTML = DRAW(sp);
  return el("button", {type: "button", class: "card", onclick: () => ouvrir(sp)}, dessin, el("span", {class: "nm", texte: sp.nom}), el("span", {class: "cm", texte: sp.com}),
    el("span", {class: "tags"}, el("span", {class: "tag", texte: sp.taille_txt})));
}
/** Photos de musees : nom d'origine, epoque et credit sous chacune ; rien pour les especes sans photo libre */
function references(sp) {
  const v = REFERENCES[sp.id] || []; if (!v.length) return el("p", {class: "aide", texte: "Pas de photo de musée libre de droits pour cette espèce."});
  return el("div", {class: "refs"}, ...v.map(r => el("figure", {}, el("img", {src: "references/" + r.f, width: r.l, height: r.h, alt: `${r.lot ? "Dents" : "Dent"} de musée : ${r.nom}`, loading: "lazy"}),
    el("figcaption", {}, el("em", {texte: r.nom}), r.epoque ? ", " + r.epoque : "", el("a", {href: r.url, target: "_blank", rel: "noopener", texte: `${r.auteur} (${r.musee}), ${r.licence}, ${r.lot ? "recadrée" : "détourée"}`})))));
}
const PREUVE = {landes: "Citée dans les Landes", aquitaine: "Citée en Aquitaine, pas dans les Landes", non: "Non citée en Aquitaine"};
function ouvrir(sp) {
  const ligne = (a, b) => el("tr", {}, el("th", {scope: "row", texte: a}), el("td", {texte: b})), liste = v => el("ul", {}, ...v.map(t => el("li", {texte: t}))), dessin = el("div", {class: "dessin"});
  dessin.innerHTML = DRAW(sp); dessin.append(el("p", {texte: "Dessin schématique, pas à l'échelle"})); const car = ["forme", "bords", "den", "ling"].flatMap(k => sp[k].map(v => LBL[k][v]).filter(Boolean));
  $("fiche").replaceChildren(el("div", {class: "top"}, el("div", {}, el("h2", {id: "dlgTitle", texte: sp.nom}), el("p", {class: "cm", texte: sp.com})), el("button", {type: "button", class: "btn close", texte: "Fermer", onclick: () => $("dlg").close()})), dessin, el("h3", {texte: "Photos de musées"}), references(sp), statut(sp),
    el("table", {}, el("tbody", {}, sp.auteur ? ligne("Auteur", sp.auteur) : ligne(sp.genre.includes(";") ? "Auteurs des genres" : "Auteur du genre", sp.genre), ligne("Taille", sp.taille_txt), ligne("En France", sp.ou), ligne(PREUVE[sp.preuve[0]], `${sp.preuve[1]} (${sp.preuve[2]})`), car.length && ligne("Caractères", car.join(" · ")))),
    el("h3", {texte: "Critères clés"}), liste(sp.crit), el("h3", {texte: "À ne pas confondre"}), liste(sp.conf), el("p", {class: "rang"}, el("button", {type: "button", class: "btn fort", texte: "Créer une fiche avec cette espèce", onclick: () => nouvelleFiche(sp.nom)}))); $("dlg").showModal();
}
$("dlg").onclick = e => { if (e.target === $("dlg")) $("dlg").close(); };
function effacer() { form.reset(); delete $("taille").dataset.auto; mesureAuto(); for (const k of CLES) form.querySelector(`input[name="${k}"][value=""]`).checked = true; resultat(); }
form.addEventListener("input", resultat); form.addEventListener("submit", e => e.preventDefault()); $("effacer").onclick = effacer;

// ---- Fiche de la dent : tout est prerempli, puis corrige par l'utilisateur
const OBS = {forme: {aiguille: "Couronne fine, en aiguille", triangle: "Couronne triangulaire, large", lame: "Couronne oblique, avec une encoche", peigne: "Plusieurs pointes en rangée", pave: "Dent plate, en pavé"}, bords: {lisse: "Bords lisses", fin: "Bords finement crénelés", gros: "Bords grossièrement dentelés"},
  den: {aucun: "Pas de denticules latéraux", une: "Une paire de denticules latéraux", plusieurs: "Deux paires de denticules latéraux ou plus"}, ling: {lisse: "Face linguale lisse", striee: "Face linguale striée ou plissée"}};
async function nouvelleFiche(nom) {
  const t = trouvaille, vueLieu = t?.photos.find(p => p.face === "lieu"), origine = t ? {trouvaille: t.id, commune: t.commune, departement: t.departement, gisement: t.gisement, gps: texteGps(t.gps), remarques: t.note, terrain: vueLieu && await reduite(vueLieu.fichier).catch(() => undefined)} : {};
  const c = reponses(), faits = [...photos.values()].filter(p => p.r), nets = faits.filter(p => p.face !== "profil"), n = Math.max(0, ...nets.map(p => p.r.denticules.length)), obs = ["forme", "bords", "den", "ling"].map(k => OBS[k][c[k]]).filter(Boolean);
  if (!c.den && n) obs.push(`${n} denticule${n > 1 ? "s repérés" : " repéré"} sur la photo`); if (!c.ling && nets.some(p => p.face === "linguale" && p.r.stries.part >= .57)) obs.push("Stries repérées sur la face linguale");
  const prises = t ? [] : (await Promise.all(faits.map(p => jourExif(p.fichier)))).filter(Boolean).sort();   // la date du fichier serait souvent celle d'une copie
  const large = mesuree("largeur"); enSaisie = new Set(faits); avertir();
  saisir({espece: nom || SP[0].nom, cf: true, hauteur: $("taille").value, largeur: large ? mmTexte(large) : "", etat: $("cassee").checked ? "Base ou racine cassée" + (large ? " (largeur conservée)" : "") : "", observe: obs.join("\n"), date: prises[0] || jour(new Date()), vues: vues(faits),
    aide: premier && premier.nom === nom ? `1er choix de l'application (${Math.round(100 * premier.p)} %)` : "", ...origine, ...(t && {date: t.date})});
}

/** Previent, dans la saisie d'une fiche nouvelle, des photos qui n'y sont pas : analyse en cours, en echec, ou finie depuis */
let enSaisie = null;
function avertir() {
  const z = $("saisiePhotos"); if (!enSaisie) return z.replaceChildren();
  const P = [...photos.values()].filter(p => !enSaisie.has(p)), n = (v, un, des) => v.length && `${v.length} photo${v.length > 1 ? "s" : ""} ${v.length > 1 ? des : un}`, cours = P.filter(p => p.enCours), finies = P.filter(p => p.r), echec = P.filter(p => !p.enCours && !p.r);
  const t = [n(cours, "est encore en cours d'analyse", "sont encore en cours d'analyse"), n(finies, "vient d'être analysée", "viennent d'être analysées"), n(echec, "n'a pas pu être analysée (encadrez la dent sur la photo)", "n'ont pas pu être analysées (encadrez la dent sur ces photos)")].filter(Boolean);
  z.replaceChildren(...(t.length ? [el("strong", {texte: t.join(", ") + "."}), ` ${P.length > 1 ? "Elles ne seront" : "Elle ne sera"} pas dans la fiche : pour ${P.length > 1 ? "les y" : "l'y"} mettre, annulez${cours.length ? ", attendez la fin de l'analyse" : ""} et recréez la fiche.`] : []));
}
$("dlgSaisie").addEventListener("close", () => { enSaisie = null; avertir(); });

// ---- Installation hors connexion
let telechargement = false;
async function installation() {
  const z = $("installer"), dit = t => z.replaceChildren(el("span", {texte: t}));
  try { if (!await activer()) return dit("Ce navigateur ne permet pas l'usage hors connexion."); } catch (e) { return dit("Usage hors connexion impossible ici : " + e.message); }
  await etatInstallation();
}
/** Regarde ce qui est vraiment garde sur l'appareil : « Pret » ou bouton d'installation */
async function etatInstallation() {
  const z = $("installer"), m = await manquants(); if (telechargement) return; if (!m.length) return z.replaceChildren(el("span", {texte: "✓ Prêt hors connexion"}));
  const mo = Math.round(m.reduce((s, g) => s + g[1], 0) / 1e6), b = el("button", {type: "button", class: "btn", texte: mo ? `Installer pour le terrain (${mo} Mo)` : "Installer pour le terrain", onclick: async () => {
    const j = el("progress", {max: 1, value: 0, "aria-label": "Téléchargement"}); telechargement = true; z.replaceChildren(el("span", {texte: "Téléchargement…"}), j); let erreur;
    try { await activer(); await telecharger(v => { j.value = v; }); } catch (e) { erreur = e; } finally { telechargement = false; }
    if (erreur) z.replaceChildren(el("span", {texte: "Interrompu : " + erreur.message}), b); else await etatInstallation();
  }}); z.replaceChildren(b, el("span", {texte: "À faire une fois, avec du réseau."}));
}
// au retour dans l'application : les donnees du site ont pu etre effacees entre-temps
document.addEventListener("visibilitychange", () => { if (document.hidden) return; if ($("installer").textContent.includes("Prêt")) etatInstallation().catch(() => {}); chercher().catch(() => {}); signaler(); });
/** Bandeau « Nouvelle version prete » ; la page ne se recharge jamais seule, pour ne pas perdre des photos en cours */
const signaler = () => nouvelle().then(v => { $("maj").hidden = !v; }, () => {});
$("version").textContent = "Version " + VERSION; $("recharger").onclick = () => location.reload();
// le service worker change avant d'avoir retire l'ancienne version : attendre la fin de son activation
navigator.serviceWorker?.addEventListener("controllerchange", () => { const w = navigator.serviceWorker.controller; w?.addEventListener("statechange", signaler); signaler(); });
brancher(ouvrir); brancherRetouche({detourer, encadrer}); brancherRetour(fermer); brancherTrouvailles({controler, analyser: analyserTrouvaille}); effacer(); installation();
