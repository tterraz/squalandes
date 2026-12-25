// Taille d'une dent posee sur une feuille a carreaux de 5 mm : le quadrillage est repere autour d'elle, la perspective corrigee.
import {angle} from "./orientation.js";
import {boucher, dilater, masqueAlpha, redimensionner} from "./image.js";
const N = 512, MM = 5;
function fft(re, im, n, inv) {                        // une ligne, sur place, n puissance de 2
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let L = 2; L <= n; L <<= 1) { const a = (inv ? 2 : -2) * Math.PI / L, d = L >> 1; for (let k = 0; k < d; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let i = k; i < n; i += L) { const j = i + d, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } } }
}
function fft2(re, im, inv) {
  for (let y = 0; y < N; y++) fft(re.subarray(y * N, (y + 1) * N), im.subarray(y * N, (y + 1) * N), N, inv);
  const a = new Float64Array(N), b = new Float64Array(N); for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) { a[y] = re[y * N + x]; b[y] = im[y * N + x]; } fft(a, b, N, inv); for (let y = 0; y < N; y++) { re[y * N + x] = a[y]; im[y * N + x] = b[y]; } }
}
/** Traits sombres et fins hors de la dent : ecart a la moyenne locale */
function traits(im, dent) {
  const {l, h, c, d} = im, W = l + 1, S = new Float64Array(W * (h + 1)), P = new Float64Array(W * (h + 1)), R = Math.max(4, Math.round(Math.max(l, h) / 160)), t = new Float32Array(l * h);
  for (let y = 0; y < h; y++) for (let x = 0, s = 0, p = 0; x < l; x++) { const i = y * l + x; if (!dent[i]) { s += d[c * i]; p++; } S[(y + 1) * W + x + 1] = S[y * W + x + 1] + s; P[(y + 1) * W + x + 1] = P[y * W + x + 1] + p; }
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = y * l + x; if (dent[i]) continue; const x0 = Math.max(0, x - R), x1 = Math.min(l, x + R + 1), y0 = Math.max(0, y - R) * W, y1 = Math.min(h, y + R + 1) * W, q = A => A[y1 + x1] - A[y1 + x0] - A[y0 + x1] + A[y0 + x0]; t[i] = Math.min(12, Math.max(0, q(S) / q(P) - d[c * i] - 1)); }
  return t;
}
/** Bases possibles du quadrillage pres de (cx, cy), par autocorrelation, de la plus nette a la moins nette */
function pas(t, l, h, cx, cy) {
  const re = new Float64Array(N * N), im = new Float64Array(N * N), w = Float64Array.from({length: N}, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * (i + .5) / N)); let s = 0, p = 0;
  const x0 = Math.round(cx - N / 2), y0 = Math.round(cy - N / 2), dans = (x, y) => x >= 0 && y >= 0 && x < l && y < h;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (dans(x + x0, y + y0)) { const v = w[x] * w[y]; s += v * t[(y + y0) * l + x + x0]; p += v; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (dans(x + x0, y + y0)) re[y * N + x] = w[x] * w[y] * (t[(y + y0) * l + x + x0] - s / p);
  fft2(re, im, false); for (let i = 0; i < re.length; i++) { re[i] = re[i] ** 2 + im[i] ** 2; im[i] = 0; } fft2(re, im, true);
  const a = (x, y) => re[((y + N) % N) * N + (x + N) % N] / re[0], M = 180, pics = [];
  for (let y = 0; y <= M; y++) for (let x = y ? -M : 1; x <= M; x++) { const r = Math.hypot(x, y), v = a(x, y); if (r < 14 || r > M || v < .08) continue; let max = true; for (let j = -4; j <= 4 && max; j++) for (let i = -4; i <= 4; i++) if (a(x + i, y + j) > v) { max = false; break; } if (max) pics.push({x, y, r, v}); }
  pics.sort((p, q) => q.v - p.v); const H = pics.slice(0, 24), B = [], choix = [];
  for (const u of H) for (const v of H) { const c = (u.x * v.x + u.y * v.y) / u.r / v.r, z = u.r / v.r; if (u === v || Math.abs(c) > .3 || z < .75 || z > 1.33) continue; B.push({n: Math.min(u.v, v.v), T: Math.sqrt(u.r * v.r), u: [u.x, u.y], v: [v.x, v.y]}); }
  B.sort((a, b) => b.n - a.n); for (const b of B) if (choix.length < 6 && choix.every(c => Math.abs(Math.log(c.T / b.T)) > .12)) choix.push(b);
  return choix;
}
/** Croisements du quadrillage, suivis de proche en proche depuis la dent : [{i, j, x, y}] */
function croisements(t, l, h, cx, cy, u0, v0) {
  const lire = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < l && y < h ? t[y * l + x] : 0; };
  const note = (x, y, u, v) => { let a = 0, b = 0; for (let k = -8; k <= 8; k++) { a += lire(x + u[0] * k / 20, y + u[1] * k / 20); b += lire(x + v[0] * k / 20, y + v[1] * k / 20); } return Math.min(a, b) / 17; };
  const caler = (x, y, u, v, r) => { let m = {s: -1}; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const s = note(x + a, y + b, u, v) - .002 * Math.hypot(a, b); if (s > m.s) m = {s, x: x + a, y: y + b}; }
    let X = 0, Y = 0, P = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const w = Math.max(0, note(m.x + a, m.y + b, u, v) - .5 * m.s); X += w * (m.x + a); Y += w * (m.y + b); P += w; } return P ? {s: m.s, x: X / P, y: Y / P} : m; };
  const T = Math.sqrt(Math.hypot(...u0) * Math.hypot(...v0)), r = Math.max(2, Math.round(.13 * T)); let g = null;
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const c = caler(cx + a * u0[0] + b * v0[0], cy + a * u0[1] + b * v0[1], u0, v0, Math.round(T / 2)); if (!g || c.s > g.s) g = c; }
  if (g.s < 1) return [];                             // pas de vrais traits : fond uni
  const seuil = .4 * g.s, vus = new Map([["0,0", {i: 0, j: 0, x: g.x, y: g.y, u: u0, v: v0}]]), file = [vus.get("0,0")];
  while (file.length) { const p = file.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const i = p.i + a, j = p.j + b, k = i + "," + j; if (vus.has(k) || Math.abs(i) > 9 || Math.abs(j) > 9) continue;
    const c = caler(p.x + a * p.u[0] + b * p.v[0], p.y + a * p.u[1] + b * p.v[1], p.u, p.v, r); if (c.s < seuil) continue;
    const m = (o, n) => [.7 * o[0] + .3 * n[0], .7 * o[1] + .3 * n[1]], e = [(c.x - p.x) * (a + b), (c.y - p.y) * (a + b)], q = {i, j, x: c.x, y: c.y, u: a ? m(p.u, e) : p.u, v: b ? m(p.v, e) : p.v}; vus.set(k, q); file.push(q); } }
  return Object.assign([...vus.values()], {contraste: g.s});
}
/** Homographie image -> carreaux (moindres carres, points aberrants ecartes) */
function homographie(P, cx, cy, T) {
  const resoudre = A => { for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; } } return A.map((r, i) => r[8] / r[i]); };
  let Q = P, f = null, e = [];
  for (let tour = 0; tour < 4; tour++) {
    if (Q.length < 12) return null; const A = Array.from({length: 8}, () => new Array(9).fill(0));
    for (const q of Q) { const x = (q.x - cx) / T, y = (q.y - cy) / T; for (const [r, z] of [[[x, y, 1, 0, 0, 0, -q.i * x, -q.i * y], q.i], [[0, 0, 0, x, y, 1, -q.j * x, -q.j * y], q.j]]) for (let a = 0; a < 8; a++) { for (let b = 0; b < 8; b++) A[a][b] += r[a] * r[b]; A[a][8] += r[a] * z; } }
    const s = resoudre(A); f = (X, Y) => { const x = (X - cx) / T, y = (Y - cy) / T, w = s[6] * x + s[7] * y + 1; return [(s[0] * x + s[1] * y + s[2]) / w, (s[3] * x + s[4] * y + s[5]) / w]; };
    const d = q => { const [a, b] = f(q.x, q.y); return Math.hypot(a - q.i, b - q.j); }; e = Q.map(d).sort((a, b) => a - b); const m = e[e.length >> 1]; Q = P.filter(q => d(q) < Math.max(.04, 3 * m));
  }
  return {f, ecart: e[e.length >> 1], n: Q.length};
}
/** Quadrillage cherche sur la photo reduite de `r` : {f, n, ecart, contraste, pas}, f et pas en pixels de la photo entiere, ou null */
function quadrillage(im, plein, cx, cy, r) {
  const p = r === 1 ? im : redimensionner(im, Math.round(im.l * r), Math.round(im.h * r)), rx = p.l / im.l, ry = p.h / im.h, q = {l: p.l, h: p.h, d: new Uint8Array(p.l * p.h)};
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.l; x++) if (plein.d[y * im.l + x]) q.d[Math.min(p.h - 1, Math.floor(y * ry)) * p.l + Math.min(p.l - 1, Math.floor(x * rx))] = 1;
  const X = (cx + .5) * rx - .5, Y = (cy + .5) * ry - .5, t = traits(p, dilater(q, Math.max(2, Math.round(8 * r))).d);
  // chaque base est verifiee sur les croisements ; la plus petite qui convient est la bonne (un multiple du pas convient aussi)
  for (const b of pas(t, p.l, p.h, X, Y).sort((a, c) => a.T - c.T)) {
    const P = croisements(t, p.l, p.h, X, Y, b.u, b.v), h = homographie(P, X, Y, b.T); if (!h || new Set(P.map(c => c.i)).size < 3 || new Set(P.map(c => c.j)).size < 3) continue;
    // grands carreaux : peu de croisements dans la photo, donc un accord plus strict
    if (h.n >= 30 ? h.ecart < .04 && h.n > .7 * P.length : h.ecart < .02 && h.n > .85 * P.length) return {f: (x, y) => h.f((x + .5) * rx - .5, (y + .5) * ry - .5), n: h.n, ecart: h.ecart, contraste: P.contraste, pas: b.T / r};
  }
  return null;
}
/** im : photo ; dent : detourage RGBA, place a dent.origine = {x, y, k} (pixel de la photo = x + pixel de la dent / k). Rend {hauteur, largeur} en mm, ou null sans quadrillage */
export function echelle(im, dent) {
  const o = dent.origine, m0 = boucher(masqueAlpha(dent)), plein = {l: im.l, h: im.h, d: new Uint8Array(im.l * im.h)}, bord = []; let cx = 0, cy = 0, n = 0;
  for (let y = 0; y < dent.h; y++) for (let x = 0; x < dent.l; x++) if (m0.d[y * dent.l + x]) {
    const X = o.x + (x + .5) / o.k - .5, Y = o.y + (y + .5) / o.k - .5, i = Math.round(Y) * im.l + Math.round(X); if (i >= 0 && i < plein.d.length) plein.d[i] = 1; cx += X; cy += Y; n++;
    if (!x || !y || x === dent.l - 1 || y === dent.h - 1 || !m0.d[y * dent.l + x - 1] || !m0.d[y * dent.l + x + 1] || !m0.d[(y - 1) * dent.l + x] || !m0.d[(y + 1) * dent.l + x]) bord.push([X, Y]);
  }
  cx /= n; cy /= n; let g = null;
  // photo reduite d'abord : le grain du papier s'efface et les grands carreaux (photo prise de pres) tiennent dans la fenetre de recherche
  for (const r of [.5, .25, 1]) if (g = quadrillage(im, plein, cx, cy, r)) break;
  if (!g) return null;
  const a = angle(dent) * Math.PI / 180, [x0, y0] = g.f(cx, cy), [x1, y1] = g.f(cx + 9 * Math.sin(a), cy - 9 * Math.cos(a)), q = Math.hypot(x1 - x0, y1 - y0), w = [(x1 - x0) / q, (y1 - y0) / q]; let h0 = 1e9, h1 = -1e9, l0 = 1e9, l1 = -1e9;
  for (const [X, Y] of bord) { const [x, y] = g.f(X, Y), h = x * w[0] + y * w[1], l = x * w[1] - y * w[0]; h0 = Math.min(h0, h); h1 = Math.max(h1, h); l0 = Math.min(l0, l); l1 = Math.max(l1, l); }
  const hauteur = MM * (h1 - h0); if (hauteur < 3 || hauteur > 200) return null;
  return {hauteur, largeur: MM * (l1 - l0), contraste: g.contraste, croisements: g.n, ecart: g.ecart, pas: g.pas};
}
