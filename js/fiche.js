// Fiches A4 des dents : saisie, enregistrement sur l'appareil (IndexedDB), affichage et impression.
import {$, el, boutonsVider, garderSaisie} from "./dom.js";
import {rappeler} from "./sauvegarde.js";
import {FICHES} from "./base.js";
import {departement, dernier, lieu, nommer, proposer, retenir, texteLieu} from "./lieux.js";
import {SURE, completer, zoneValide} from "./extrapoler.js";
import {SP} from "./fiches.js";
import {imageFiche, partager} from "./partage.js";
import {etat as etatVues, lire as lireVues, poser, vider} from "./retouche.js";
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const AGE = "Miocène", DUREE = "env. 23 à 5 millions d'années";
const VUES = {labiale: "Face labiale", profil: "Profil", linguale: "Face linguale", inconnue: "Vue de la dent"};
// Ordre et famille par genre ; auteur par espece (dans fiches.js ; modifiable dans la saisie)
const L = "Lamniformes", C = "Carcharhiniformes", CLASSEMENT = {Carcharias: [L, "Odontaspididés"], Araloselachus: [L, "Odontaspididés"], Odontaspis: [L, "Odontaspididés"], Striatolamia: [L, "Famille discutée"], Mitsukurina: [L, "Mitsukurinidés"],
  Scapanorhynchus: [L, "Mitsukurinidés"], Isurus: [L, "Lamnidés"], Cosmopolitodus: [L, "Lamnidés"], Carcharodon: [L, "Lamnidés"], Otodus: [L, "Otodontidés"], Cretolamna: [L, "Otodontidés"], Parotodus: [L, "Otodontidés"], Cretoxyrhina: [L, "Cretoxyrhinidés"],
  Squalicorax: [L, "Anacoracidés"], Alopias: [L, "Alopiidés"], Hemipristis: [C, "Hémigaléidés"], Galeocerdo: [C, "Galeocerdonidés"], Carcharhinus: [C, "Carcharhinidés"], Notorynchus: ["Hexanchiformes", "Hexanchidés"], Hybodus: ["Hybodontiformes", "Hybodontidés"],
  Sphenodus: ["Synechodontiformes", "Orthacodontidés"], Squatina: ["Squatiniformes", "Squatinidés"], Ginglymostoma: ["Orectolobiformes", "Ginglymostomatidés"], Pristis: ["Rajiformes", "Pristidés"], Ptychodus: ["Ordre discuté", "Ptychodontidés"], Myliobatis: ["Myliobatiformes", "Myliobatidés, Aetobatidés"]};
// especes retirees de la liste, encore possibles dans d'anciennes fiches
const AUTEUR = {...Object.fromEntries(SP.map(s => [s.nom, s.auteur])), "Carcharias taurus": "Rafinesque, 1810", "Striatolamia macrota": "(Agassiz, 1843)", "Carcharodon carcharias": "(Linnaeus, 1758)", "Otodus obliquus": "Agassiz, 1838", "Cretoxyrhina mantelli": "(Agassiz, 1835)"};
const espece = nom => SP.find(s => s.nom === nom) || {com: "", crit: [], conf: []};

// ---- Dates « AAAA-MM-JJ » : jamais converties en heure universelle, qui changerait de jour
export const jour = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(v => String(v).padStart(2, "0")).join("-");
export function dates(s) { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return m ? {longue: `${+m[3] === 1 ? "1er" : +m[3]} ${MOIS[m[2] - 1]} ${m[1]}`, courte: `${m[3]}/${m[2]}/${m[1]}`} : {longue: "", courte: ""}; }

// ---- Enregistrement
export const {toutes, garder} = FICHES;
const {oter} = FICHES;

// ---- Images
const url = (c, type) => c.toDataURL(type, .88);
/** Au plus trois vues detourees : une par face, dans l'ordre labiale, profil, linguale, puis les autres */
export function vues(photos) {
  const prises = []; for (const face of ["labiale", "profil", "linguale"]) { const p = photos.find(q => q.face === face); if (p) prises.push(p); }
  for (const p of photos) if (prises.length < 3 && !prises.includes(p)) prises.push(p);
  return prises.map(p => { const {l, h, d} = p.r.vue, c = el("canvas", {width: l, height: h}); c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(d), l, h), 0, 0); return {face: p.face, url: url(c, "image/png")}; });
}
export async function reduite(fichier) {
  const b = await createImageBitmap(fichier, {imageOrientation: "from-image"}), k = Math.min(1, 1200 / Math.max(b.width, b.height)), c = el("canvas", {width: Math.round(b.width * k), height: Math.round(b.height * k)});
  c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); b.close(); return url(c, "image/jpeg");
}

// ---- Saisie
let courante = null, depart = ""; const S = $("saisie"), CHAMPS = ["espece", "auteur", "position", "hauteur", "largeur", "etat", "commune", "departement", "gps", "date", "observe", "remarques"];
S.espece.append(...SP.map(s => el("option", {value: s.nom, texte: s.nom})));
S.espece.onchange = () => { S.auteur.value = AUTEUR[S.espece.value] || ""; };
const etat = () => JSON.stringify([CHAMPS.map(k => S[k].value), S.cf.checked, S.terrain.files.length, !!courante.terrain, etatVues()]);
/** Ouvre la saisie ; `f` : valeurs de depart (fiche nouvelle ou enregistree) */
export function saisir(f) {
  if (f.espece && ![...S.espece.options].some(o => o.value === f.espece)) S.espece.append(el("option", {value: f.espece, texte: f.espece}));   // espece retiree de la liste depuis
  courante = {auteur: AUTEUR[f.espece] || "", ...f}; Object.assign(courante, "gisement" in f ? lieu(f) : dernier()); for (const k of CHAMPS) S[k].value = courante[k] ?? ""; S.cf.checked = !!courante.cf; S.terrain.value = ""; $("saisieErr").textContent = "";
  poser(courante.vues); montrerTerrain(); $("dlgSaisie").showModal(); proposer(S, $("lieux")); depart = etat();
}
function montrerTerrain() { const z = $("terrainActuel"); z.hidden = !courante.terrain; if (courante.terrain) z.querySelector("img").src = courante.terrain; }
$("terrainOter").onclick = () => { delete courante.terrain; montrerTerrain(); }; $("dlgSaisie").addEventListener("close", vider);
nommer(S.departement); boutonsVider(S); garderSaisie($("dlgSaisie"), $("saisieNon"), () => etat() !== depart, "Quitter sans enregistrer ? Ce que vous avez changé dans cette fiche sera perdu.");
S.onsubmit = async e => {
  e.preventDefault(); $("saisieOk").disabled = true;
  try {
    const f = {...courante, vues: lireVues(), cf: S.cf.checked, modifie: Date.now()}; f.uid ||= crypto.randomUUID(); for (const k of CHAMPS) f[k] = S[k].value.trim(); f.departement = departement(f.departement); f.gisement = texteLieu(f); if (S.terrain.files[0]) f.terrain = await reduite(S.terrain.files[0]);
    f.id = await garder(f); retenir(f); if (f.trouvaille) document.dispatchEvent(new CustomEvent("fichee", {detail: f.trouvaille})); navigator.storage?.persist?.(); montrer(f); compter();
  } catch (x) { $("saisieErr").textContent = "Fiche non enregistrée : " + x.message; } finally { $("saisieOk").disabled = false; }
};

// ---- Parties cassees : le pointille est refait a chaque affichage, la photo enregistree reste intacte
async function pointes(f) {
  const M = [], V = await Promise.all(f.vues.map(async v => { const z = zoneValide(v.racine); if (!v.pointe && !z) return v; const i = new Image(); i.src = v.url; await i.decode(); const {toile, manque, racine} = completer(i, v.pointe, z); if (!manque && !racine) return v; if (manque) M.push(manque); return {...v, url: url(toile, "image/png"), reconstituee: true}; }));
  const m = M.reduce((s, x) => s + x, 0) / M.length, h = Number(String(f.hauteur).replace(",", ".")); return {vues: V, entiere: !M.length || !h ? "" : m > SURE ? "non estimée, trop de dent manque" : `env. ${Math.round(h / (1 - m))} mm (hypothèse)`};
}

// ---- Mise en page
function nomEspece(f) { const i = f.espece.endsWith(" sp.") ? f.espece.slice(0, -4) : f.espece; return [f.cf ? "cf. " : "", el("em", {texte: i}), i === f.espece ? "" : " sp."]; }
function page(f, {vues, entiere}) {
  const sp = espece(f.espece), [ordre, famille] = CLASSEMENT[f.espece.split(/[ ,]/)[0]] || ["", ""], d = dates(f.date), mm = v => v ? String(v).replace(".", ",") + " mm" : "";
  const ligne = (a, ...b) => b.some(Boolean) && el("tr", {}, el("th", {scope: "row", texte: a}), el("td", {}, ...b)), titre = t => el("h2", {texte: t}), liste = v => el("ol", {}, ...v.map(t => el("li", {texte: t}))), observe = f.observe.split("\n").map(t => t.trim()).filter(Boolean);
  return el("article", {class: "a4"},
    el("header", {}, el("div", {class: "g"}, el("p", {class: "k", texte: "Fiche d'identification · Dent de requin fossile"}), el("h1", {}, ...nomEspece(f)), el("p", {class: "s", texte: [f.auteur, sp.com, f.position].filter(Boolean).join(" · ")})),
      el("div", {class: "d"}, el("strong", {texte: AGE}), el("span", {texte: DUREE}), f.gisement && el("span", {class: "lieu", texte: f.gisement}), d.longue && el("span", {class: "date", texte: d.longue}))),
    vues.length ? el("section", {class: "vues"}, ...vues.map(v => el("figure", {}, el("img", {src: v.url, alt: VUES[v.face]}), el("figcaption", {texte: VUES[v.face] + (v.reconstituee ? " · pointillé : reconstitution hypothétique" : "")})))) : null,
    el("section", {class: "corps"},
      el("div", {}, observe.length && titre("Observé sur cette dent"), observe.length && liste(observe), sp.crit.length ? titre("Critères de l'espèce") : null, sp.crit.length ? liste(sp.crit) : null, f.terrain && el("figure", {class: "terrain"}, el("img", {src: f.terrain, alt: "Photo de terrain"}))),
      el("div", {}, titre("Fiche signalétique"), el("table", {}, el("tbody", {}, ligne("Classe", "Chondrichthyens"), ligne("Ordre", ordre), ligne("Famille", famille), ligne("Espèce", ...nomEspece(f)), ligne("Position", f.position), ligne("Hauteur", mm(f.hauteur)), ligne("Avec la pointe", entiere), ligne("Largeur (racine)", mm(f.largeur)),
        ligne("État", f.etat), ligne("Gisement", f.gisement), ligne("Récolte", d.longue), ligne("Aide photo", f.aide))), sp.conf.length ? titre("À ne pas confondre") : null, sp.conf.length ? el("ul", {}, ...sp.conf.map(t => el("li", {texte: t}))) : null,
        (f.remarques || f.cf) && el("div", {class: "rem"}, el("strong", {texte: "Remarques"}), f.remarques && el("p", {texte: f.remarques}), f.cf && el("p", {texte: "« cf. » : détermination à confirmer."})))),
    el("footer", {}, el("span", {}, ...nomEspece(f), f.auteur && " " + f.auteur), el("span", {class: "ld", texte: [AGE, f.gisement, d.courte].filter(Boolean).join(" · ")})));
}
/** Choisit la plus grande taille de texte, puis de photo de terrain, qui tienne : le bas de page (lieu et date) ne sort jamais de la feuille */
function ajuster(a) {
  const pied = a.querySelector("footer"), tient = (k, photo) => { a.style.setProperty("--k", k); a.style.setProperty("--photo", photo + "px"); return a.scrollHeight <= a.clientHeight && pied.offsetTop + pied.offsetHeight <= a.clientHeight - 38; };
  for (let k = 1; k >= .6; k -= .02) if (tient(k, 200 * k)) { for (let h = 340; h > 200 * k; h -= 10) if (tient(k, h)) return true; return tient(k, 200 * k); }
  return false;
}
const echelle = () => { const a = document.querySelector("#impression .a4"); if (a) a.style.zoom = Math.min(1, (innerWidth - 16) / 794); };
export async function montrer(f) {
  const a = page(f, await pointes(f)), z = $("impression"), b = (t, onclick, fort) => el("button", {type: "button", class: "btn" + (fort ? " fort" : ""), texte: t, onclick}), avis = el("p", {class: "aide", role: "status"});
  // l'image est prete avant l'appui : le menu de partage ne s'ouvre que juste apres un geste
  let image = null; const partage = b("Partager", async () => {
    partage.disabled = true; try { image ??= imageFiche(a); avis.textContent = await partager(await image, nomFichier(f), document.title) === "enregistre" ? "Image de la fiche enregistrée dans les téléchargements." : ""; } catch (e) { image = null; avis.textContent = "Partage impossible : " + e.message; } finally { partage.disabled = false; }
  }, true);
  z.replaceChildren(el("div", {class: "rang outils"}, b("Imprimer ou enregistrer en PDF", () => print(), true), partage, b("Modifier", () => { fermer(); saisir(f); }), b("Supprimer", async () => { if (confirm("Supprimer cette fiche ?")) { await oter(f.id); fermer(); compter(); } }), b("Fermer", fermer)), avis, a);
  for (const d of document.querySelectorAll("dialog[open]")) d.close(); z.hidden = false; document.body.classList.add("lecture"); scrollTo(0, 0); await Promise.all([...a.querySelectorAll("img")].map(i => i.decode().catch(() => {})));
  document.title = ["Fiche", f.espece, f.date].filter(Boolean).join(" "); if (!ajuster(a)) avis.textContent = "Le texte dépasse la page : raccourcissez les observations ou les remarques."; echelle(); image = imageFiche(a); image.catch(() => { image = null; });
}
const nomFichier = f => ["fiche", f.cf && "cf", f.espece, f.date].filter(Boolean).join(" ").normalize("NFD").replace(/[^A-Za-z0-9-]+/g, "_").replace(/_+$/, "") + ".jpg";
const TITRE = document.title; export function fermer() { $("impression").hidden = true; $("impression").textContent = ""; document.body.classList.remove("lecture"); document.title = TITRE; }
addEventListener("resize", echelle);

// ---- Fiches enregistrees
async function compter() { document.dispatchEvent(new Event("fiches")); try { const n = (await toutes()).length; $("mesFiches").textContent = `Mes fiches (${n})`; } catch { $("mesFiches").textContent = "Mes fiches"; } }
/** Photo, nom, lieu et date d'une fiche dans une liste */
export const vignette = f => [f.vues[0] && el("img", {src: f.vues[0].url, alt: ""}), el("span", {}, el("span", {class: "nm", texte: (f.cf ? "cf. " : "") + f.espece}), el("span", {class: "cm", texte: [f.gisement, dates(f.date).courte].filter(Boolean).join(" · ")}))];
async function lister() {
  $("listeFiches").replaceChildren(...(await toutes()).reverse().map(f => el("button", {type: "button", class: "card ligne", onclick: () => montrer(f)}, ...vignette(f))));
}
$("mesFiches").onclick = async () => { await lister(); rappeler(); $("dlgFiches").showModal(); };
document.addEventListener("importation", () => { lister(); compter(); });
$("fichesNon").onclick = () => $("dlgFiches").close();
compter();
