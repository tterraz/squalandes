// Mesure sur feuille a carreaux. Usage : node carreaux.mjs FICHIER.rgb:LARGEUR:HAUTEUR...   (convert PHOTO -auto-orient -resize 3200x3200 -depth 8 rgb:FICHIER.rgb)
import fs from "node:fs"; import path from "node:path"; import {fileURLToPath} from "node:url"; import * as ort from "../lib/ort.wasm.min.mjs";
import {image} from "../js/image.js"; import {reduire, Reseaux} from "../js/reseaux.js"; import {echelle} from "../js/echelle.js";
const ici = path.dirname(fileURLToPath(import.meta.url)), R = new Reseaux(ort, async n => new Uint8Array(fs.readFileSync(path.join(ici, "../modeles", n)))); ort.env.wasm.numThreads = 1;
for (const a of process.argv.slice(2)) { const [f, l, h] = a.split(":"), im = reduire(image(+l, +h, 3, new Uint8ClampedArray(fs.readFileSync(f)))), d = await R.detourer(im), t = performance.now(), e = d && echelle(im, d);
  if (d && process.env.SORTIE) fs.writeFileSync(path.join(process.env.SORTIE, path.basename(f) + `.${d.l}x${d.h}.rgba`), d.d);
  console.log(path.basename(f), e ? `${e.hauteur.toFixed(1)} x ${e.largeur.toFixed(1)} mm, ${e.croisements} croisements, ecart ${e.ecart.toFixed(3)} carreau, pas ${e.pas.toFixed(1)} px, contraste ${e.contraste.toFixed(1)}` : d ? "pas de quadrillage" : "pas de dent", Math.round(performance.now() - t) + " ms"); }
process.exit(0);
