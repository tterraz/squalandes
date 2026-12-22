// Compare l'application aux programmes Python. Usage : node comparer.mjs DOSSIER   (dossier ecrit par outils/exporter_app.py --essais)
import fs from "node:fs"; import path from "node:path"; import {fileURLToPath} from "node:url";
import * as ort from "../lib/ort.wasm.min.mjs";
import {image, compter, masqueAlpha} from "../js/image.js"; import {angle} from "../js/orientation.js"; import {mesurer} from "../js/criteres.js"; import {Reseaux} from "../js/reseaux.js"; import {CLASSEUR} from "../js/donnees.js"; import {note} from "../js/bords.js";
const ici = path.dirname(fileURLToPath(import.meta.url)), D = process.argv[2], R = new Reseaux(ort, async n => new Uint8Array(fs.readFileSync(path.join(ici, "../modeles", n)))); ort.env.wasm.numThreads = 1;
const lire = (f, l, h, c) => image(l, h, c, new Uint8ClampedArray(fs.readFileSync(path.join(D, f)))); let faux = 0;
const chrono = async f => { const t = performance.now(), r = await f(); return [r, Math.round(performance.now() - t)]; };
for (const [i, r] of JSON.parse(fs.readFileSync(path.join(D, "essais.json"))).entries()) {
  let dent = lire(`${i}.rgba`, ...r.dent, 4), texte = "";
  if (r.photo) { const [d, t] = await chrono(() => R.detourer(lire(`${i}.rgb`, ...r.photo, 3))); const a = compter(masqueAlpha(dent)), b = d ? compter(masqueAlpha(d)) : 0; texte = `detourage ${d?.l}x${d?.h} contre ${r.dent.join("x")}, surface ${(100 * b / a).toFixed(1)} % (${t} ms) `; if (Math.abs(b / a - 1) > .02) faux++; }
  const da = Math.abs((angle(dent) - r.angle + 540) % 360 - 180), [m, tm] = await chrono(() => mesurer(dent)), b = note(dent), [lp, tc] = await chrono(() => R.classer(dent, CLASSEUR));
  const noms = CLASSEUR.classes, p = noms.map(n => Math.exp(lp[n])), q = r.logp.map(Math.exp), ecart = Math.max(...p.map((v, k) => Math.abs(v - q[k]))), bien = r.bords === undefined || (b === null ? r.bords === null : r.bords !== null && Math.abs(b - r.bords) < .01), ok = bien && da < 2 && m.denticules.length === r.denticules && Math.abs(m.stries.part - r.stries) < .03 && ecart < .1 && noms[p.indexOf(Math.max(...p))] === noms[q.indexOf(Math.max(...q))];
  if (!ok) faux++; console.log(ok ? "ok  " : "FAUX", `angle ${da.toFixed(2)} deg, denticules ${m.denticules.length}/${r.denticules}, stries ${m.stries.part.toFixed(2)}/${r.stries}, bords ${b?.toFixed(2)}/${r.bords?.toFixed(2)}, ecart de probabilite ${ecart.toFixed(3)} (criteres ${tm} ms, modele ${tc} ms) ${texte}`);
}
console.log(faux ? `${faux} ecart(s)` : "tout concorde"); process.exit(faux ? 1 : 0);
