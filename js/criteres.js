// Criteres mesures sur la dent redressee, 900 px de haut (outils/criteres.py) : denticules, stries.
import {boucher, distance2, masque, masqueAlpha, plusGrand} from "./image.js";
import {redresser} from "./orientation.js";
const H = 900, SEUIL_DENTICULE = .6;
/** Sommets secondaires de la silhouette vue d'en haut, separes de la pointe par un creux : [{relief %, x, y}] */
export function denticules(m0) {
  const m = plusGrand(m0), L = m.l, h = new Float64Array(L + 2);
  for (let x = 0; x < L; x++) for (let y = 0; y < H; y++) if (m.d[y * L + x]) { h[x + 1] = H - y; break; }
  let g = 0; for (let i = 0; i < h.length; i++) if (h[i] > h[g]) g = i;
  const s = [];
  for (let i = 1; i < h.length - 1; i++) {
    if (h[i - 1] >= h[i]) continue; let j = i; while (j < h.length - 1 && h[j + 1] === h[i]) j++;
    if (j === h.length - 1 || h[j + 1] > h[i]) { i = j; continue; }
    const p = (i + j) >> 1; i = j; let a = p, b = p, ga = p, gb = p;
    while (a >= 0 && h[a] <= h[p]) { if (h[a] < h[ga]) ga = a; a--; } while (b < h.length && h[b] <= h[p]) { if (h[b] < h[gb]) gb = b; b++; }
    const relief = h[p] - Math.max(h[ga], h[gb]); if (relief < SEUIL_DENTICULE / 100 * H) continue;
    const bas = h[p] - relief; a = p; while (ga < a && bas < h[a]) a--; let xa = a; if (h[a] < bas) xa += (bas - h[a]) / (h[a + 1] - h[a]);
    b = p; while (b < gb && bas < h[b]) b++; let xb = b; if (h[b] < bas) xb -= (bas - h[b]) / (h[b - 1] - h[b]);
    if (xb - xa >= .008 * H) s.push([relief, p]);
  }
  s.sort((u, v) => v[0] - u[0] || v[1] - u[1]); const r = [];
  for (const [a, x] of s) if (Math.abs(x - g) > .05 * H && 1 - h[x] / H > .2 && 1 - h[x] / H < .85 && r.every(v => Math.abs(x - v.x) > .04 * H)) r.push({relief: 100 * a / H, x, y: H - h[x]});
  return r.map(v => ({...v, x: v.x - 1}));
}
function flou(g, L, h, sigma) {                      // gaussienne, bords reflechis
  const r = Math.trunc(4 * sigma + .5), k = Array.from({length: 2 * r + 1}, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), t = k.reduce((a, b) => a + b);
  const refl = (i, n) => { i = ((i % (2 * n)) + 2 * n) % (2 * n); return i < n ? i : 2 * n - 1 - i; };
  const passe = (d, n, m, pn, pm) => { const o = new Float32Array(d.length), v = new Float64Array(n + 2 * r); for (let j = 0; j < m; j++) { for (let i = 0; i < v.length; i++) v[i] = d[j * pm + refl(i - r, n) * pn]; for (let i = 0; i < n; i++) { let s = 0; for (let q = 0; q <= 2 * r; q++) s += k[q] * v[i + q]; o[j * pm + i * pn] = s / t; } } return o; };
  return passe(passe(g, h, L, L, 1), L, h, 1, L);
}
function convoluer(d, L, h, kx, ky) {                // separable, zero hors de l'image
  const r = (kx.length - 1) / 2, a = new Float32Array(d.length), b = new Float32Array(d.length);
  for (let y = 0; y < h; y++) for (let q = -r; q <= r; q++) { const w = kx[q + r], o = y * L; for (let x = Math.max(0, q); x < Math.min(L, L + q); x++) a[o + x] += w * d[o + x - q]; }
  for (let y = 0; y < h; y++) for (let q = -r; q <= r; q++) { const s = y - q; if (s < 0 || s >= h) continue; const w = ky[q + r], o = y * L, p = s * L; for (let x = 0; x < L; x++) b[o + x] += w * a[p + x]; }
  return b;
}
/** Part de la couronne couverte de lignes paralleles a l'axe, dans la meilleure bande : {part, y0, y1} */
export function stries(im, m) {
  const L = im.l, D = distance2(m), g0 = new Float32Array(L * H), A = 285, N = 375, SIG = 6, R = 18;
  for (let i = 0; i < g0.length; i++) g0[i] = (im.d[4 * i] * 19595 + im.d[4 * i + 1] * 38470 + im.d[4 * i + 2] * 7471 + 32768) >> 16;
  const f = flou(g0, L, H, 12), g = new Float32Array(L * N); for (let i = 0; i < g.length; i++) g[i] = g0[A * L + i] / (f[A * L + i] + 8);
  const G = Float64Array.from({length: 2 * R + 1}, (_, i) => Math.exp(-((i - R) ** 2) / (2 * SIG * SIG))), gg = convoluer(g, L, N, G, G), sG = G.reduce((a, b) => a + b) ** 2;
  const relief = angles => {                         // Gabor = partie reelle d'un produit de deux filtres 1D
    const r = new Float32Array(g.length);
    for (const t of angles) for (const p of [7, 11]) {
      const a = 2 * Math.PI * Math.sin(t * Math.PI / 180) / p, b = -2 * Math.PI * Math.cos(t * Math.PI / 180) / p, onde = (w, f) => G.map((v, i) => v * f(w * (i - R)));
      const cx = onde(a, Math.cos), sx = onde(a, Math.sin), cy = onde(b, Math.cos), sy = onde(b, Math.sin); let somme = 0, abs = 0;
      const K = (i, j) => cx[i] * cy[j] - sx[i] * sy[j]; for (let j = 0; j <= 2 * R; j++) for (let i = 0; i <= 2 * R; i++) somme += K(i, j);
      const c0 = somme / sG; for (let j = 0; j <= 2 * R; j++) for (let i = 0; i <= 2 * R; i++) abs += Math.abs(K(i, j) - G[i] * G[j] * c0);
      const u = convoluer(g, L, N, cx, cy), v = convoluer(g, L, N, sx, sy);
      for (let i = 0; i < r.length; i++) { const z = Math.abs(u[i] - v[i] - c0 * gg[i]) / abs; if (z > r[i]) r[i] = z; }
    }
    return r;
  };
  const lon = relief([75, 90, 105]), tra = relief([-15, 0, 15]), parts = [];
  for (let y = 315; y < 630; y += 45) { let n = 0, s = 0; for (let i = y * L; i < (y + 45) * L; i++) if (D[i] > 324) { n++; const j = i - A * L; if (100 * (lon[j] - tra[j]) > 1) s++; } parts.push(n > 200 ? s / n : 0); }
  let k = 0, max = -1; for (let i = 0; i < 5; i++) { const s = parts[i] + parts[i + 1] + parts[i + 2]; if (s > max) { max = s; k = i; } }
  return {part: max / 3, y0: 315 + 45 * k, y1: 450 + 45 * k};
}
export function mesurer(im0) {
  const im = redresser(im0, H), m = boucher(masqueAlpha(im));
  return {im, denticules: denticules(m), stries: stries(im, m)};
}
