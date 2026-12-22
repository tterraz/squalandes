// Bords de la couronne : note de crenelure (outils/crenelures.py) et bords deroules, agrandis, pour juger a l'oeil.
import {boucher, image, masqueAlpha, plusGrand} from "./image.js";
import {angle} from "./orientation.js";
const HAUTEUR_MIN = 400;                              // px : en dessous, le grain de la photo ressemble a des crenelures
const MOYENNE = [-3.1784, .3052, -2.4792], ECART = [.8263, .0782, .7908], POIDS = [1.0415, .9892, .6058], BIAIS = .2441;   // outils/regler_crenelures.py
const V = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
/** Suite ordonnee des pixels du bord du plus grand objet (suivi de Moore) : {x, y} */
function contour(m0) {
  const {l, h, d} = boucher(plusGrand(m0)), plein = (y, x) => y >= 0 && x >= 0 && y < h && x < l && d[y * l + x], s = d.indexOf(1), y0 = Math.floor(s / l), x0 = s % l, X = [], Y = []; let y = y0, x = x0, r = 7;
  do {
    X.push(x); Y.push(y); let k = 0, q = 0; for (; k < 8; k++) { q = (r + 6 + k) % 8; if (plein(y + V[q][0], x + V[q][1])) break; }
    if (k === 8) break; y += V[q][0]; x += V[q][1]; r = q;
  } while (!(y === y0 && x === x0 && X.length > 1) && X.length < 40000);
  return {x: Float64Array.from(X), y: Float64Array.from(Y)};
}
/** Gaussienne le long d'une courbe fermee */
function lisser(v, sigma) {
  const r = Math.trunc(4 * sigma + .5), n = v.length, k = Float64Array.from({length: 2 * r + 1}, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), t = k.reduce((a, b) => a + b), o = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let q = -r; q <= r; q++) s += k[q + r] * v[(((i + q) % n) + n) % n]; o[i] = s / t; } return o;
}
/** Contour lisse, un point par pixel : {x, y, nx, ny (normale), haut (0 = pointe, 1 = base), n} */
function courbe(im, lissage) {
  const H = Math.max(im.l, im.h), c = contour(masqueAlpha(im)), a = lisser(c.x, lissage * H), b = lisser(c.y, lissage * H), N = a.length, L = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) L[i + 1] = L[i] + Math.hypot(a[(i + 1) % N] - a[i], b[(i + 1) % N] - b[i]);
  const n = Math.trunc(L[N]), x = new Float64Array(n), y = new Float64Array(n), nx = new Float64Array(n), ny = new Float64Array(n), haut = new Float64Array(n);
  for (let t = 0, i = 0; t < n; t++) { while (L[i + 1] <= t) i++; const f = (t - L[i]) / (L[i + 1] - L[i]), j = (i + 1) % N; x[t] = a[i] + f * (a[j] - a[i]); y[t] = b[i] + f * (b[j] - b[i]); }
  const th = angle(im) * Math.PI / 180; let bas = Infinity, max = -Infinity;
  for (let t = 0; t < n; t++) {
    const p = (t + 3) % n, q = (t - 3 + n) % n, gx = x[p] - x[q], gy = y[p] - y[q], g = Math.hypot(gx, gy) + 1e-9; nx[t] = gy / g; ny[t] = -gx / g;
    haut[t] = -Math.sin(th) * x[t] + Math.cos(th) * y[t]; bas = Math.min(bas, haut[t]); max = Math.max(max, haut[t]);
  }
  for (let t = 0; t < n; t++) haut[t] = (haut[t] - bas) / (max - bas);
  // normale vers l'exterieur
  let s = 0; for (let t = 0; t < n; t++) for (const u of [3, 6]) s += alpha(im, x[t] + u * nx[t], y[t] + u * ny[t]) - alpha(im, x[t] - u * nx[t], y[t] - u * ny[t]);
  if (s > 0) for (let t = 0; t < n; t++) { nx[t] = -nx[t]; ny[t] = -ny[t]; }
  return {x, y, nx, ny, haut, n, H, th};
}
const alpha = (im, x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= im.l || y >= im.h ? 0 : im.d[4 * (y * im.l + x) + 3]; };
/** Couleur en un point (bilineaire, bord prolonge) */
function lire(im, x, y, o) {
  const {l, h, c, d} = im; x = Math.min(l - 1, Math.max(0, x)); y = Math.min(h - 1, Math.max(0, y));
  const i = Math.min(l - 2, Math.floor(x)), j = Math.min(h - 2, Math.floor(y)), f = x - i, g = y - j, p = (j * l + i) * c, q = p + l * c;
  for (let k = 0; k < 3; k++) o[k] = (d[p + k] * (1 - f) + d[p + c + k] * f) * (1 - g) + (d[q + k] * (1 - f) + d[q + c + k] * f) * g;
}
/** Ecart du vrai bord au contour lisse, en pixels, et contraste entre la dent et le fond */
function ecarts(im, lissage, portee) {
  const C = courbe(im, lissage), {n, H} = C, R = Math.max(6, Math.round(portee * H)), M = 4 * R + 1, k = M >> 2, P = new Float32Array(n * M * 3), o = [0, 0, 0], ded = [0, 1, 2].map(() => new Float64Array(n)), deh = [0, 1, 2].map(() => new Float64Array(n));
  for (let t = 0; t < n; t++) for (let j = 0; j < M; j++) {
    const u = j / 2 - R; lire(im, C.x[t] + C.nx[t] * u, C.y[t] + C.ny[t] * u, o); P.set(o, (t * M + j) * 3);
    if (j < k) for (let z = 0; z < 3; z++) ded[z][t] += o[z] / k; else if (j >= M - k) for (let z = 0; z < 3; z++) deh[z][t] += o[z] / k;
  }
  const a = ded.map(v => lisser(v, .012 * H)), b = deh.map(v => lisser(v, .012 * H)), e = new Float64Array(n), q = new Float64Array(n);
  for (let t = 0; t < n; t++) {
    const w = [0, 1, 2].map(z => a[z][t] - b[z][t]), c = w[0] * w[0] + w[1] * w[1] + w[2] * w[2]; let s = 0;
    for (let j = 0; j < M; j++) { const p = (t * M + j) * 3, f = ((P[p] - b[0][t]) * w[0] + (P[p + 1] - b[1][t]) * w[1] + (P[p + 2] - b[2][t]) * w[2]) / (c + 1e-9); s += f < 0 ? 0 : f > 1 ? 1 : f; }
    e[t] = s / 2 - R; q[t] = Math.sqrt(c);
  }
  return {e, q, haut: C.haut, H};
}
const centile = (v, p) => { v = Float64Array.from(v).sort(); const i = (v.length - 1) * p / 100, j = Math.floor(i); return v[j] + (i - j) * ((v[j + 1] ?? v[j]) - v[j]); };
/** [regularite, relief x regularite] des troncons de couronne ou le bord se voit */
function troncons({e, q, haut, H}, base, part, lissage, periode) {
  const n = e.length, a = lisser(e, .7), b = lisser(e, lissage * H), T = Math.trunc(part * H), max = Math.max(Math.trunc(periode * H), 8), r = [];
  for (let i = 0; i < n; i += Math.floor(T / 3)) {
    const v = new Float64Array(T); let bons = 0, m = 0; for (let j = 0; j < T; j++) { const t = (i + j) % n; if (haut[t] < base && haut[t] > .05 && q[t] > 20) bons++; m += v[j] = a[t] - b[t]; }
    if (bons / T < .95) continue; for (let j = 0; j < T; j++) v[j] -= m / T;
    let zero = 0, p = 0, neg = false; for (let g = 0; g < Math.min(max, T); g++) { let s = 0; for (let j = 0; j < T - g; j++) s += v[j] * v[j + g]; if (!g) { zero = s + 1e-9; continue; } s *= T / (T - g) / zero; if (!neg && s < 0) { neg = true; p = s; } if (neg && s > p) p = s; }
    r.push([p, 100 * centile(v.map(Math.abs), 75) / H * Math.max(p, 0)]);
  }
  return r;
}
/** Note de crenelure : > 1,1 probables, 0 a 1,1 possibles, < 0 non visibles ; null si la dent est trop petite. k : agrandissement deja subi par la dent */
export function note(dent, k = 1) {
  if (Math.max(dent.l, dent.h) / Math.max(1, k) < HAUTEUR_MIN) return null;
  const a = troncons(ecarts(dent, .006, .02), .75, .15, .012, .05); if (!a.length) return null; const b = troncons(ecarts(dent, .022, .045), .6, .25, .03, .12);
  const m = [Math.log(centile(a.map(v => v[1]), 75) + .004), centile(a.map(v => v[0]), 50), Math.log((b.length ? centile(b.map(v => v[1]), 75) : 0) + .01)];
  return m.reduce((s, v, i) => s + (v - MOYENNE[i]) / ECART[i] * POIDS[i], BIAIS);
}
/** Les deux bords de la couronne mis a plat, pointe a gauche, dent en bas : [gauche, droit], images RGBA de `h` px de haut.
    photo : image ou lire les couleurs ; q : pixels de la photo par pixel de la photo reduite ou la dent est placee */
export function derouler(photo, dent, q = 1, h = 132, demi = .03) {
  const C = courbe(dent, .014), {n, H} = C, {x: ox, y: oy, k} = dent.origine, pas = 2 * demi * H / h; let s = 0; for (let t = 0; t < n; t++) if (C.haut[t] < C.haut[s]) s = t;
  const cote = t => Math.cos(C.th) * C.x[t] + Math.sin(C.th) * C.y[t], r = [];
  for (const sens of [1, -1]) {
    let fin = 0; while (fin < n && C.haut[(s + sens * fin + n) % n] < .75) fin++;
    const l = Math.max(1, Math.floor(fin / pas)), d = new Uint8ClampedArray(4 * l * h), o = [0, 0, 0]; let moy = 0;
    for (let i = 0; i < l; i++) {
      const u = i * pas, j = Math.floor(u), f = u - j, a = (s + sens * j + n) % n, b = (a + sens + n) % n, m = v => v[a] + f * (v[b] - v[a]), x = m(C.x), y = m(C.y), nx = m(C.nx), ny = m(C.ny); moy += cote(a) / l;
      for (let g = 0; g < h; g++) { const w = (h / 2 - g) * pas; lire(photo, (ox + (x + nx * w) / k + .5) * q - .5, (oy + (y + ny * w) / k + .5) * q - .5, o); const p = 4 * (g * l + i); d[p] = o[0]; d[p + 1] = o[1]; d[p + 2] = o[2]; d[p + 3] = 255; }
    }
    r.push({moy, im: image(l, h, 4, d)});
  }
  return r.sort((a, b) => a.moy - b.moy).map(v => v.im);
}
