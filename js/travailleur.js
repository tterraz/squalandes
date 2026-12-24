// Fil de calcul : detourage, mesures et modele, sans bloquer la page.
import * as ort from "../lib/ort.wasm.min.mjs";
import {image} from "./image.js";
import {mesurer} from "./criteres.js";
import {alertes} from "./controle.js";
import {echelle} from "./echelle.js";
import {derouler, note} from "./bords.js";
import {reduire, Reseaux} from "./reseaux.js";
import {CLASSEUR} from "./donnees.js";
ort.env.wasm.wasmPaths = new URL("../lib/", import.meta.url).href;
const FILS = Number(new URL(self.location.href).searchParams.get("fils"));   // impose par la page apres un demarrage bloque
ort.env.wasm.numThreads = FILS || !self.crossOriginIsolated ? FILS || 1 : Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
const lire = async nom => { const r = await fetch(new URL("../" + nom, import.meta.url)); if (!r.ok) throw new Error("Fichier absent : " + nom); return new Uint8Array(await r.arrayBuffer()); };
const R = new Reseaux(ort, nom => lire("modeles/" + nom));
// Avancement : chaque etape a un poids ; un reseau qui demarre ou finit fait avancer la barre a l'interieur de l'etape.
function etape(id, texte, debut, fin, passes = 1) { let n = 0; const dire = () => postMessage({id, etape: texte, part: debut + (fin - debut) * Math.min(1, n / (2 * passes))}); dire(); R.suivi = () => { n++; dire(); }; }

async function analyser({id, l, h, d, cadre, controle, seule}) {
  const photo = image(l, h, 4, new Uint8ClampedArray(d)), t0 = performance.now();
  if (controle) { R.suivi = () => {}; const p = reduire(photo); return {id, alertes: alertes(p, await R.detourer(p))}; }
  etape(id, cadre ? "Détourage dans le cadre…" : "Détourage…", .02, .6, cadre ? 2 : 3);
  const petite = reduire(photo), dent = cadre ? await R.encadrer(photo, cadre) : await R.detourer(petite);
  if (!dent) return {id, erreur: "Dent non trouvée. Encadrez-la du doigt sur la photo."};
  const agrandie = dent.origine.k;                   // pixels de la dent par pixel de la photo analysee
  if (cadre) { const o = dent.origine, q = petite.l / photo.l; dent.origine = {x: o.x * q, y: o.y * q, k: o.k / q}; }
  let taille = null; try { taille = echelle(petite, dent); } catch { /* pas de mesure */ }
  const avis = alertes(petite, dent); if (dent.pate) avis.push("Pâte jaune retirée : vérifiez le contour.");
  if (seule) { const {im} = mesurer(dent); return {id, alertes: avis, vue: {l: im.l, h: im.h, d: im.d.buffer}}; }   // photo d'une fiche : detourage seul
  etape(id, "Denticules, stries et bords…", .6, .75); const t1 = performance.now(), m = mesurer(dent); let bords = null;
  try { bords = {note: note(dent, agrandie), vues: derouler(photo, dent, photo.l / petite.l).map(v => ({l: v.l, h: v.h, d: v.d.buffer}))}; } catch { /* contour inutilisable : pas de vue des bords */ }
  etape(id, "Reconnaissance…", .75, 1, 2); const t2 = performance.now(), logp = await R.classer(dent, CLASSEUR), t3 = performance.now();
  return {id, fini: true, logp, taille, alertes: avis, denticules: m.denticules, stries: m.stries, bords, vue: {l: m.im.l, h: m.im.h, d: m.im.d.buffer}, temps: [t1 - t0, t2 - t1, t3 - t2].map(Math.round), fils: ort.env.wasm.numThreads};
}
/** Demarre le calcul avant la premiere photo. Dans Firefox, les fils d'ONNX Runtime se figent parfois a la creation (vu avec 2 coeurs) : la page surveille
    le temps entre `demarre` (tout est lu, donc sans compter le reseau) et `pret`, et relance ce fil de calcul s'il est trop long */
async function demarrer() {
  try { ort.env.wasm.wasmBinary = await lire("lib/ort-wasm-simd-threaded.wasm"); const m = await lire("modeles/u2netp.onnx"); postMessage({demarre: true}); await R.session("u2netp.onnx", m); } catch { /* l'analyse dira pourquoi */ } finally { postMessage({pret: true}); }
}
let file = demarrer();                              // une photo a la fois
onmessage = e => { file = file.then(() => analyser(e.data)).catch(x => ({id: e.data.id, erreur: "Échec du calcul : " + x.message})).then(r => postMessage(r, r.vue ? [r.vue.d, ...(r.bords?.vues ?? []).map(v => v.d)] : [])); };
