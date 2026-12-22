// Traitement d'image de base, sans navigateur : memes resultats que Pillow et SciPy (tests/comparer.mjs).
// Image = {l, h, c, d} : largeur, hauteur, nombre de canaux, donnees ligne par ligne.
export const image = (l, h, c, d) => ({l, h, c, d});

const sinc = x => x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
const FILTRES = {
  boite: [.5, x => x > -.5 && x <= .5 ? 1 : 0],
  bilineaire: [1, x => { x = Math.abs(x); return x < 1 ? 1 - x : 0; }],
  bicubique: [2, x => { x = Math.abs(x); return x < 1 ? (1.5 * x - 2.5) * x * x + 1 : x < 2 ? ((-.5 * x + 2.5) * x - 4) * x + 2 : 0; }],
  lanczos: [3, x => x > -3 && x < 3 ? sinc(x) * sinc(x / 3) : 0],
};
function poids(entree, sortie, nom) {
  const [support, f] = FILTRES[nom], k = entree / sortie, e = Math.max(k, 1), s = support * e, r = [];
  for (let i = 0; i < sortie; i++) {
    const c = (i + .5) * k, a = Math.max(0, Math.trunc(c - s + .5)), b = Math.min(entree, Math.trunc(c + s + .5)), p = new Float64Array(b - a);
    let t = 0;
    for (let j = a; j < b; j++) t += p[j - a] = f((j + .5 - c) / e);
    for (let j = 0; j < p.length; j++) p[j] /= t;
    r.push([a, p]);
  }
  return r;
}
const octet = v => v < 0 ? 0 : v > 255 ? 255 : Math.floor(v + .5);
/** Redimensionne ; octets arrondis entre les deux passes comme Pillow, reels gardes tels quels. */
export function redimensionner(im, l, h, filtre = "bicubique") {
  if (l === im.l && h === im.h) return im;
  if (im.c === 4) return depremultiplier(redim(premultiplier(im), l, h, filtre));
  return redim(im, l, h, filtre);
}
function redim(im, l, h, filtre) {
  const {c} = im, reel = im.d instanceof Float32Array, T = reel ? Float32Array : Uint8ClampedArray, fin = reel ? v => v : octet;
  let {d} = im, larg = im.l;
  if (l !== im.l) {
    const P = poids(im.l, l, filtre), n = new T(l * im.h * c);
    for (let y = 0; y < im.h; y++) for (let x = 0; x < l; x++) {
      const [a, p] = P[x];
      for (let k = 0; k < c; k++) { let s = 0, i = (y * im.l + a) * c + k; for (let j = 0; j < p.length; j++, i += c) s += p[j] * d[i]; n[(y * l + x) * c + k] = fin(s); }
    }
    d = n; larg = l;
  }
  if (h !== im.h) {
    const P = poids(im.h, h, filtre), n = new T(larg * h * c), pas = larg * c, s = new Float64Array(pas);
    for (let y = 0; y < h; y++) {
      const [a, p] = P[y]; s.fill(0);
      for (let j = 0; j < p.length; j++) { const o = (a + j) * pas, w = p[j]; for (let i = 0; i < pas; i++) s[i] += w * d[o + i]; }
      for (let i = 0; i < pas; i++) n[y * pas + i] = fin(s[i]);
    }
    d = n;
  }
  return image(l, h, c, d);
}
function premultiplier(im) {
  const d = new Uint8ClampedArray(im.d);
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { const t = d[i + k] * d[i + 3] + 128; d[i + k] = ((t >> 8) + t) >> 8; }
  return image(im.l, im.h, 4, d);
}
function depremultiplier(im) {
  const {d} = im;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a && a < 255) for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, Math.trunc(255 * d[i + k] / a)); }
  return im;
}
/** Taille reduite pour tenir dans un carre, comme Image.thumbnail. */
export function tailleMax(l, h, cote) {
  if (l <= cote && h <= cote) return [l, h];
  return l >= h ? [cote, Math.max(1, Math.round(h * cote / l))] : [Math.max(1, Math.round(l * cote / h)), cote];
}
export function recadrer(im, x0, y0, x1, y1) {
  const {c} = im, l = x1 - x0, h = y1 - y0, d = new im.d.constructor(l * h * c);
  for (let y = 0; y < h; y++) d.set(im.d.subarray(((y + y0) * im.l + x0) * c, ((y + y0) * im.l + x1) * c), y * l * c);
  return image(l, h, c, d);
}
/** Rotation (degres, sens direct) avec agrandissement du cadre, interpolation bicubique. */
export function tourner(im0, degres) {
  const im = premultiplier(im0), t = -((degres % 360 + 360) % 360) * Math.PI / 180, C = Math.cos(t), S = Math.sin(t), {l, h, d} = im;
  const f = (x, y) => [C * x + S * y + mx, -S * x + C * y + my], cx = l / 2, cy = h / 2; let mx = 0, my = 0;
  [mx, my] = f(-cx, -cy); mx += cx; my += cy;
  const X = [], Y = []; for (const [x, y] of [[0, 0], [l, 0], [l, h], [0, h]]) { const p = f(x, y); X.push(p[0]); Y.push(p[1]); }
  const L = Math.ceil(Math.max(...X)) - Math.floor(Math.min(...X)), H = Math.ceil(Math.max(...Y)) - Math.floor(Math.min(...Y));
  [mx, my] = f(-(L - l) / 2, -(H - h) / 2);
  const n = new Uint8ClampedArray(L * H * 4), cub = (a, b, c, e, t) => b + t * (c - a + t * (2 * (a - b) + c - e + t * (b - a - c + e))), v = new Float64Array(4);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    let [u, w] = f(x + .5, y + .5); if (u < 0 || u >= l || w < 0 || w >= h) continue;
    u -= .5; w -= .5; const i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, o = (y * L + x) * 4;
    const xs = [-1, 0, 1, 2].map(k => Math.min(l - 1, Math.max(0, i + k)) * 4);
    for (let k = 0; k < 4; k++) {
      for (let q = 0; q < 4; q++) { const r = Math.min(h - 1, Math.max(0, j - 1 + q)) * l * 4 + k; v[q] = cub(d[r + xs[0]], d[r + xs[1]], d[r + xs[2]], d[r + xs[3]], a); }
      n[o + k] = octet(cub(v[0], v[1], v[2], v[3], b));
    }
  }
  return depremultiplier(image(L, H, 4, n));
}
export function miroir(im) {
  const {l, h, c} = im, d = new im.d.constructor(im.d.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) for (let k = 0; k < c; k++) d[(y * l + x) * c + k] = im.d[(y * l + l - 1 - x) * c + k];
  return image(l, h, c, d);
}
export function versRGB(im) {                       // sans transparence (fond ignore)
  if (im.c === 3) return im; const n = im.l * im.h, d = new Uint8ClampedArray(n * 3);
  for (let i = 0; i < n; i++) { d[3 * i] = im.d[4 * i]; d[3 * i + 1] = im.d[4 * i + 1]; d[3 * i + 2] = im.d[4 * i + 2]; }
  return image(im.l, im.h, 3, d);
}
export function surBlanc(im) {
  const n = im.l * im.h, d = new Uint8ClampedArray(n * 3);
  for (let i = 0; i < n; i++) { const a = im.d[4 * i + 3]; for (let k = 0; k < 3; k++) d[3 * i + k] = octet((im.d[4 * i + k] * a + 255 * (255 - a)) / 255); }
  return image(im.l, im.h, 3, d);
}
export function avecAlpha(im, a) {
  const n = im.l * im.h, d = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) d[4 * i + k] = im.d[im.c * i + k]; d[4 * i + 3] = a[i]; }
  return image(im.l, im.h, 4, d);
}

// Masques : {l, h, d: Uint8Array de 0 et 1}
export function masque(im, test) { const n = im.l * im.h, d = new Uint8Array(n); for (let i = 0; i < n; i++) d[i] = test(i) ? 1 : 0; return {l: im.l, h: im.h, d}; }
export const masqueAlpha = im => masque(im, i => im.d[4 * i + 3] > 128);
export const compter = m => { let s = 0; for (const v of m.d) s += v; return s; };
export function boite(m) {
  let x0 = m.l, x1 = -1, y0 = -1, y1 = -1;
  for (let y = 0; y < m.h; y++) for (let x = 0, o = y * m.l; x < m.l; x++) if (m.d[o + x]) { if (y0 < 0) y0 = y; y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}
/** Objets separes (voisins par un cote) : {e: numero par pixel, tailles, boites}, numeros a partir de 1. */
export function etiqueter(m) {
  const {l, h, d} = m, e = new Int32Array(l * h), pile = new Int32Array(l * h), tailles = [0], boites = [null]; let n = 0;
  for (let s = 0; s < e.length; s++) {
    if (!d[s] || e[s]) continue;
    n++; let p = 0, t = 0, x0 = l, x1 = 0, y0 = h, y1 = 0; pile[p++] = s; e[s] = n;
    while (p) {
      const i = pile[--p], x = i % l, y = (i - x) / l; t++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x && d[i - 1] && !e[i - 1]) { e[i - 1] = n; pile[p++] = i - 1; }
      if (x < l - 1 && d[i + 1] && !e[i + 1]) { e[i + 1] = n; pile[p++] = i + 1; }
      if (y && d[i - l] && !e[i - l]) { e[i - l] = n; pile[p++] = i - l; }
      if (y < h - 1 && d[i + l] && !e[i + l]) { e[i + l] = n; pile[p++] = i + l; }
    }
    tailles.push(t); boites.push([x0, y0, x1 + 1, y1 + 1]);
  }
  return {e, n, tailles, boites, l, h};
}
export function plusGrand(m) {
  const q = etiqueter(m); if (!q.n) return null; let k = 1; for (let i = 2; i <= q.n; i++) if (q.tailles[i] > q.tailles[k]) k = i;
  return masque(m, i => q.e[i] === k);
}
export function boucher(m) {                        // trous remplis : ce qui n'est pas relie au bord par le fond
  const {l, h, d} = m, vu = new Uint8Array(l * h), pile = []; const aller = i => { if (!d[i] && !vu[i]) { vu[i] = 1; pile.push(i); } };
  for (let x = 0; x < l; x++) { aller(x); aller((h - 1) * l + x); } for (let y = 0; y < h; y++) { aller(y * l); aller(y * l + l - 1); }
  while (pile.length) { const i = pile.pop(), x = i % l; if (x) aller(i - 1); if (x < l - 1) aller(i + 1); if (i >= l) aller(i - l); if (i < (h - 1) * l) aller(i + l); }
  return {l, h, d: vu.map(v => 1 - v)};
}
export function dilater(m, fois) {
  let {l, h, d} = m;
  for (let f = 0; f < fois; f++) { const n = d.slice(); for (let i = 0; i < d.length; i++) if (d[i]) { const x = i % l; if (x) n[i - 1] = 1; if (x < l - 1) n[i + 1] = 1; if (i >= l) n[i - l] = 1; if (i < (h - 1) * l) n[i + l] = 1; } d = n; }
  return {l, h, d};
}
/** Carre de la distance euclidienne au fond (Felzenszwalb et Huttenlocher) ; le bord de l'image ne compte pas comme fond. */
export function distance2(m) {
  const {l, h} = m, INF = 1e12, D = new Float64Array(l * h), N = Math.max(l, h), f = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  for (let i = 0; i < D.length; i++) D[i] = m.d[i] ? INF : 0;
  const ligne = (o, pas, n) => {
    for (let q = 0; q < n; q++) f[q] = D[o + q * pas];
    let k = 0; v[0] = 0; z[0] = -INF * INF; z[1] = INF * INF;
    for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * (q - r)); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF * INF; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; D[o + q * pas] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < l; x++) ligne(x, l, h); for (let y = 0; y < h; y++) ligne(y * l, 1, l);
  return D;
}
