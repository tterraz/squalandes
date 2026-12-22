// Fil de calcul : detourage, mesures et modele, sans bloquer la page.
import * as ort from "../lib/ort.wasm.min.mjs";
import {image} from "./image.js";
import {mesurer} from "./criteres.js";
import {alertes} from "./controle.js";
import {echelle} from "./echelle.js";
import {reduire, Reseaux} from "./reseaux.js";
import {CLASSEUR} from "./donnees.js";
ort.env.wasm.wasmPaths = new URL("../lib/", import.meta.url).href;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) : 1;
const R = new Reseaux(ort, async nom => { const r = await fetch(new URL("../modeles/" + nom, import.meta.url)); if (!r.ok) throw new Error("Modèle absent : " + nom); return new Uint8Array(await r.arrayBuffer()); });
// Avancement : chaque etape a un poids ; un reseau qui demarre ou finit fait avancer la barre a l'interieur de l'etape.
function etape(id, texte, debut, fin, passes = 1) { let n = 0; const dire = () => postMessage({id, etape: texte, part: debut + (fin - debut) * Math.min(1, n / (2 * passes))}); dire(); R.suivi = () => { n++; dire(); }; }

async function analyser({id, l, h, d, cadre, controle}) {
  const photo = image(l, h, 4, new Uint8ClampedArray(d)), t0 = performance.now();
  if (controle) { R.suivi = () => {}; const p = reduire(photo); return {id, alertes: alertes(p, await R.detourer(p))}; }
  etape(id, cadre ? "Détourage dans le cadre…" : "Détourage…", .02, .6, cadre ? 2 : 3);
  const petite = reduire(photo), dent = cadre ? await R.encadrer(photo, cadre) : await R.detourer(petite);
  if (!dent) return {id, erreur: "Dent non trouvée. Encadrez-la du doigt sur la photo."};
  if (cadre) { const o = dent.origine, q = petite.l / photo.l; dent.origine = {x: o.x * q, y: o.y * q, k: o.k / q}; }
  let taille = null; try { taille = echelle(petite, dent); } catch { /* pas de mesure */ }
  const avis = alertes(petite, dent);
  etape(id, "Denticules et stries…", .6, .75); const t1 = performance.now(), m = mesurer(dent);
  etape(id, "Reconnaissance…", .75, 1, 2); const t2 = performance.now(), logp = await R.classer(dent, CLASSEUR), t3 = performance.now();
  return {id, fini: true, logp, taille, alertes: avis, denticules: m.denticules, stries: m.stries, vue: {l: m.im.l, h: m.im.h, d: m.im.d.buffer}, temps: [t1 - t0, t2 - t1, t3 - t2].map(Math.round), fils: ort.env.wasm.numThreads};
}
let file = Promise.resolve();                       // une photo a la fois
onmessage = e => { file = file.then(() => analyser(e.data)).catch(x => ({id: e.data.id, erreur: "Échec du calcul : " + x.message})).then(r => postMessage(r, r.vue ? [r.vue.d] : [])); };
