// Les reseaux de neurones et ce qui les entoure : detourage (u2netp), cadre (MobileSAM), empreinte (DINOv2) et classeur.
// `ort` et `charger(nom)` -> octets du modele sont fournis par l'appelant (travailleur.js ou les essais).
import {avecAlpha, boite, boucher, compter, dilater, etiqueter, image, masque, masqueAlpha, miroir, plusGrand, recadrer, redimensionner, surBlanc, tailleMax, versRGB} from "./image.js";
import {redresser} from "./orientation.js";
import {logSomme} from "./fusion.js";
import {sansPate} from "./pate.js";
const COTE_MAX = 1600, MOY = [.485, .456, .406], ECT = [.229, .224, .225];
/** Recadre sur la dent ; `origine` : pixel de la photo = x + pixel de la dent / k */
const serrer = (im, x, y, k) => { const b = boite(masqueAlpha(im)); return Object.assign(recadrer(im, ...b), {origine: {x: x + b[0] / k, y: y + b[1] / k, k}}); };

export class Reseaux {
  constructor(ort, charger) { this.ort = ort; this.charger = charger; this.s = {}; this.suivi = () => {}; }
  async session(nom, octets) { return this.s[nom] ??= await this.ort.InferenceSession.create(octets ?? await this.charger(nom), {executionProviders: ["wasm"]}); }
  async lancer(nom, entrees) { const s = await this.session(nom); if (Array.isArray(entrees)) entrees = {[s.inputNames[0]]: entrees[0]}; this.suivi(); const r = await s.run(entrees); this.suivi(); return r[s.outputNames[0]]; }
  tenseur(d, dims) { return new this.ort.Tensor("float32", d, dims); }

  /** Probabilite d'avant-plan, a la taille de l'image */
  async carte(im) {
    const C = 320, r = redimensionner(im, C, C, "bilineaire"), t = new Float32Array(3 * C * C); let max = 1; for (const v of r.d) if (v > max) max = v;
    for (let i = 0; i < C * C; i++) for (let k = 0; k < 3; k++) t[k * C * C + i] = (r.d[3 * i + k] / max - MOY[k]) / ECT[k];
    const p = Float32Array.from((await this.lancer("u2netp.onnx", [this.tenseur(t, [1, 3, C, C])])).data.subarray(0, C * C)); let a = Infinity, b = -Infinity;
    for (const v of p) { if (v < a) a = v; if (v > b) b = v; } for (let i = 0; i < p.length; i++) p[i] = (p[i] - a) / (b - a + 1e-6);
    return redimensionner(image(C, C, 1, p), im.l, im.h, "bilineaire");
  }
  async chercher(im) {
    let m, papier;
    for (let f = 0; f < 3; f++) {
      ({m, papier} = principal(await this.carte(im))); const np = compter(papier);
      if (!np || m && compter(m) > .1 * np) break;
      const g = dilater(papier, 6).d, d = im.d.slice(), H = [0, 1, 2].map(() => new Uint32Array(256)); let n = 0;
      for (let i = 0; i < g.length; i++) if (!g[i]) { n++; for (let k = 0; k < 3; k++) H[k][d[3 * i + k]]++; }
      const med = H.map(h => { let s = 0, v = 0; while (v < 255 && (s += h[v]) < n / 2) v++; return v; });
      for (let i = 0; i < g.length; i++) if (g[i]) for (let k = 0; k < 3; k++) d[3 * i + k] = med[k]; im = image(im.l, im.h, 3, d);
    }
    return {m, im};
  }
  /** Detourage automatique : reperage sur la photo entiere puis affinage. Rend une image RGBA serree, ou null. */
  async detourer(photo) {
    let {m, im} = await this.chercher(versRGB(photo)), r, p, n, coin; if (!m) return null;
    for (let passe = 0; passe < 2; passe++) {
      const [x0, y0, x1, y1] = boite(m), g = Math.trunc(.12 * Math.max(x1 - 1 - x0, y1 - 1 - y0)) + 8;
      const b = [Math.max(x0 - g, 0), Math.max(y0 - g, 0), Math.min(x1 - 1 + g, im.l), Math.min(y1 - 1 + g, im.h)];
      if (passe && r.l * r.h < 1.6 * (b[2] - b[0]) * (b[3] - b[1])) break;
      coin = b; r = recadrer(im, ...b); p = await this.carte(r); n = principal(p).m; if (!n) return null;
      m = {l: im.l, h: im.h, d: new Uint8Array(im.l * im.h)}; for (let y = 0; y < r.h; y++) m.d.set(n.d.subarray(y * r.l, (y + 1) * r.l), (y + b[1]) * im.l + b[0]);
    }
    const {net, traits} = sansTraits(n), zone = dilater(net, 3), pres = dilater(traits, 4).d; zone.d = zone.d.map((v, i) => v && (net.d[i] || !pres[i]) ? 1 : 0);
    return this.finir(r, zone, i => p.d[i], coin[0], coin[1], 1);
  }
  finir(r, zone, f, x, y, k) {
    const a = new Uint8Array(r.l * r.h); for (let i = 0; i < a.length; i++) a[i] = zone.d[i] ? Math.trunc(Math.min(1, Math.max(0, f(i))) * 255) : 0;
    const v = avecAlpha(r, a); if (compter(masqueAlpha(v)) < 400) return null;
    const net = sansPate(v); return Object.assign(serrer(net, x, y, k), {pate: net !== v});
  }
  /** Detourage dans un cadre trace par l'utilisateur [x0, y0, x1, y1] en pixels (paume, doigts, plusieurs dents) */
  async encadrer(photo, b) {
    const im = versRGB(photo), g = .25 * Math.max(b[2] - b[0], b[3] - b[1]);
    const c = [Math.max(Math.trunc(b[0] - g), 0), Math.max(Math.trunc(b[1] - g), 0), Math.min(Math.trunc(b[2] + g), im.l), Math.min(Math.trunc(b[3] + g), im.h)];
    let v = recadrer(im, ...c); const k = 1024 / Math.max(v.l, v.h); v = redimensionner(v, Math.round(v.l * k), Math.round(v.h * k), "bilineaire");
    const e = await this.lancer("mobile_sam_image_encoder.onnx", {input_image: this.tenseur(Float32Array.from(v.d), [v.h, v.l, 3])});
    const o = (await this.lancer("sam_mask_decoder_single.onnx", {image_embeddings: e,
      point_coords: this.tenseur(Float32Array.from([(b[0] - c[0]) * k, (b[1] - c[1]) * k, (b[2] - c[0]) * k, (b[3] - c[1]) * k]), [1, 2, 2]),
      point_labels: this.tenseur(Float32Array.from([2, 3]), [1, 2]), mask_input: this.tenseur(new Float32Array(65536), [1, 1, 256, 256]),
      has_mask_input: this.tenseur(new Float32Array(1), [1]), orig_im_size: this.tenseur(Float32Array.from([v.h, v.l]), [2])})).data;
    const n = plusGrand(masque(v, i => o[i] > 0)); return n && this.finir(v, dilater(n, 3), i => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, o[i])))), c[0], c[1], k);
  }
  async empreinte(rgb) {
    const C = 224, t = new Float32Array(3 * C * C); for (let i = 0; i < C * C; i++) for (let k = 0; k < 3; k++) t[k * C * C + i] = (rgb.d[3 * i + k] / 255 - MOY[k]) / ECT[k];
    const {data, dims: [, n, d]} = await this.lancer("model_quantized.onnx", [this.tenseur(t, [1, 3, C, C])]), cls = Float64Array.from(data.subarray(0, d)), moy = new Float64Array(d);
    for (let j = 1; j < n; j++) for (let i = 0; i < d; i++) moy[i] += data[j * d + i];
    const norme = v => { const q = Math.hypot(...v); return Array.from(v, x => x / q); }; return [...norme(cls), ...norme(moy)];
  }
  /** log P(groupe) d'une dent detouree, moyenne de l'image redressee et de son miroir */
  async classer(dent, classeur) {
    const c = carre(redresser(dent)), r = [];
    for (const v of [c, miroir(c)]) { const e = await this.empreinte(v), z = classeur.W.map((w, i) => w.reduce((s, x, j) => s + x * e[j], classeur.b[i])), t = logSomme(z); r.push(z.map(x => x - t)); }
    return Object.fromEntries(classeur.classes.map((g, i) => [g, (r[0][i] + r[1][i]) / 2]));
  }
}
/** Dent sur fond blanc dans un carre de 224 px, sans rien couper */
export function carre(im, C = 224) {
  im = surBlanc(im); im = redimensionner(im, ...tailleMax(im.l, im.h, C)); const m = Math.max(im.l, im.h);
  if (m < C) im = redimensionner(im, Math.round(im.l * C / m), Math.round(im.h * C / m));
  const {l, h, d} = im, r = new Uint8ClampedArray(3 * C * C), bord = [0, 1, 2].map(k => { const v = []; for (let x = 0; x < l; x++) v.push(d[3 * x + k], d[3 * ((h - 1) * l + x) + k]); for (let y = 0; y < h; y++) v.push(d[3 * y * l + k], d[3 * (y * l + l - 1) + k]); v.sort((a, b) => a - b); return Math.trunc((v[v.length / 2 - 1] + v[v.length / 2]) / 2); });
  for (let i = 0; i < r.length; i++) r[i] = bord[i % 3]; const ox = Math.round((C - l) / 2), oy = Math.round((C - h) / 2);
  for (let y = 0; y < h; y++) r.set(d.subarray(3 * y * l, 3 * (y + 1) * l), 3 * ((y + oy) * C + ox)); return image(C, C, 3, r);
}
/** Separe la dent (`net`) des lignes de quadrillage qui y collent (`traits`) : morceaux de 4 px de large au plus qui s'en ecartent de plus de 8 px.
    Un morceau fin mais court (pointe, denticule) reste a la dent. */
export function sansTraits(m) {
  const forme = d => ({l: m.l, h: m.h, d}), rien = {net: m, traits: forme(new Uint8Array(m.d.length))};
  const e = dilater(forme(m.d.map(v => 1 - v)), 2), coeur = plusGrand(forme(e.d.map(v => 1 - v))); if (!coeur) return rien;
  const o = dilater(coeur, 2).d, g = dilater(coeur, 10).d, q = etiqueter(forme(m.d.map((v, i) => v && !o[i] ? 1 : 0))), loin = new Set();
  for (let i = 0; i < g.length; i++) if (q.e[i] && !g[i]) loin.add(q.e[i]);
  const traits = m.d.map((v, i) => loin.has(q.e[i]) ? 1 : 0); return {net: forme(m.d.map((v, i) => v && !traits[i] ? 1 : 0)), traits: forme(traits)};
}
/** Part du plus petit rectangle englobant occupee par l'objet : pres de 1 pour une etiquette */
export function rectangle(m) {
  const n = compter(m), pas = 1 + Math.floor(n / 3000), q = []; let j = 0; for (let i = 0; i < m.d.length; i++) if (m.d[i] && j++ % pas === 0) q.push([(i - i % m.l) / m.l, i % m.l]);
  let aire = Infinity; for (let d = 0; d < 90; d += 3) { const c = Math.cos(d * Math.PI / 180), s = Math.sin(d * Math.PI / 180); let a = Infinity, b = -Infinity, e = Infinity, f = -Infinity; for (const [y, x] of q) { const u = y * c + x * s, v = x * c - y * s; if (u < a) a = u; if (u > b) b = u; if (v < e) e = v; if (v > f) f = v; } aire = Math.min(aire, (b - a + 1) * (f - e + 1)); }
  return n / aire;
}
/** (plus grand objet, etiquettes) ; un objet coupe par le bord de la photo compte peu */
function principal(p) {
  const q = etiqueter(masque(p, i => p.d[i] > .5)), papier = {l: p.l, h: p.h, d: new Uint8Array(p.l * p.h)}; let mieux = 0, note = 0;
  for (let i = 1; i <= q.n; i++) {
    const [x0, y0, x1, y1] = q.boites[i], l = x1 - x0, m = boucher(masque({l, h: y1 - y0}, j => q.e[(y0 + Math.floor(j / l)) * p.l + x0 + j % l] === i)); let t = compter(m);
    if (t > 400 && rectangle(m) > .85) { for (let j = 0; j < m.d.length; j++) if (m.d[j]) papier.d[(y0 + Math.floor(j / l)) * p.l + x0 + j % l] = 1; continue; }
    if (!x0 || !y0 || x1 === p.l || y1 === p.h) t *= .1; if (t > note) { note = t; mieux = i; }
  }
  return {m: mieux ? masque(p, i => q.e[i] === mieux) : null, papier};
}
export const reduire = im => redimensionner(im, ...tailleMax(im.l, im.h, COTE_MAX), "lanczos");
