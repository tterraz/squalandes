// Pointe cassee : contour probable, en prolongeant les deux bords de la couronne. Aide au dessin seulement, jamais dans l'identification.
// Porte de outils/essais_2026-12-25/extrapolation/extrapoler.py (« pointe ») ; precision mesuree par mesurer_js.py, au meme endroit.
import {CONTOURS} from "./contours.js";
import {el} from "./dom.js";
import {preparer, racine} from "./racine.js";
const FENETRE = .22, ALPHA = .5, PENTE_MIN = .4, POINTS = 40;   // hauteur de bord suivie sous la cassure ; largeur en (1 - t/h)^ALPHA ; pente minimale : la pointe ajoutee ne depasse pas 1,25 fois la largeur a la cassure

/** Moindres carres : coefficients du polynome de degre `n`, du degre 0 au degre n */
function ajuster(X, Y, n) {
  const A = Array.from({length: n + 1}, (_, i) => Array.from({length: n + 2}, (_, j) => X.reduce((s, x, k) => s + x ** i * (j > n ? Y[k] : x ** j), 0)));
  for (let i = 0; i <= n; i++) {
    let p = i; for (let k = i + 1; k <= n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]];
    for (let k = 0; k <= n; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j <= n + 1; j++) A[k][j] -= f * A[i][j]; }
  }
  return A.map((r, i) => r[n + 1] / r[i]);
}
/** Bord de la dent autour de la couronne ; les trous du detourage sont ignores */
function bord(plein, l, h, haut, bas) {
  const D = [], F = [], P = []; for (let y = 0; y < h; y++) { let a = l, b = -1; for (let x = 0; x < l; x++) if (plein(x, y)) { a = Math.min(a, x); b = x; } D.push(a); F.push(b); }
  const dans = (x, y) => y >= 0 && y < h && x >= D[y] && x <= F[y];
  for (let y = Math.max(0, haut); y < Math.min(h, bas); y++) for (let x = D[y]; x <= F[y]; x++) if (!dans(x - 1, y) || !dans(x + 1, y) || !dans(x, y - 1) || !dans(x, y + 1)) P.push([x, y]);
  return {P, milieu: y => (D[y] + F[y]) / 2};
}
/** `plein(x, y)` : point dans la dent, pointe en haut, image de `l` sur `h` recadree au plus pres ; `y0` : ligne sous laquelle les deux bords sont intacts.
    Rend {trace, manque} : les deux bords prolonges, de la gauche a la droite en passant par le sommet, et la part de la hauteur totale qui manque ; null si les bords ne suffisent pas. */
export function pointe(plein, l, h, y0) {
  const n = Math.max(8, Math.round(FENETRE * h)); y0 = Math.round(y0); if (y0 + n >= h) return null;
  const {P, milieu} = bord(plein, l, h, y0 - n, y0 + 2 * n); let u = [0, -1], o = [milieu(y0 + 2), y0], S, G, D;
  for (let tour = 0; tour < 3; tour++) {                         // axe de la couronne : ligne des milieux
    const v = [-u[1], u[0]], g = Array(n).fill(-Infinity), d = Array(n).fill(Infinity); S = []; G = []; D = [];
    for (const [px, py] of P) {
      const x = px - o[0], y = py - o[1], t = -(x * u[0] + y * u[1]), e = x * v[0] + y * v[1];
      for (let s = Math.max(0, Math.ceil(t - .8)); s < n && s < t + .8; s++) if (e < 0) g[s] = Math.max(g[s], e); else if (e > 0) d[s] = Math.min(d[s], e);
    }
    for (let s = 0; s < n; s++) if (g[s] > -Infinity && d[s] < Infinity) { S.push(s); G.push(g[s]); D.push(d[s]); }
    if (S.length < n / 2) return null;
    const [c, a] = ajuster(S, S.map((_, i) => (G[i] + D[i]) / 2), 1), k = Math.hypot(u[0] - a * v[0], u[1] - a * v[1]); u = [(u[0] - a * v[0]) / k, (u[1] - a * v[1]) / k]; o = [o[0] + c * v[0], o[1] + c * v[1]];
  }
  const [w0, a] = ajuster(S, S.map((_, i) => D[i] - G[i]), 1), [c0, c1, c2] = ajuster(S, S.map((_, i) => (G[i] + D[i]) / 2), 2), haut = Math.min(ALPHA * w0 / Math.max(a, PENTE_MIN), .6 * h), v = [-u[1], u[0]];
  if (!(haut > 0)) return null;
  const cote = signe => Array.from({length: POINTS}, (_, i) => { const k = i / (POINTS - 1), t = haut * k, e = c0 - c1 * t + signe * w0 / 2 * (1 - k) ** ALPHA; return [o[0] + t * u[0] + e * v[0], o[1] + t * u[1] + e * v[1]]; });
  const trace = [...cote(-1), ...cote(1).reverse().slice(1)], plus = Math.max(0, -Math.min(...trace.map(p => p[1])));
  return {trace, manque: plus / (h + plus)};
}

export const SURE = .1;                                          // au-dela, la hauteur n'est plus estimee : l'outil sous-estime alors nettement ce qui manque
const COULEUR = "#C2185B";
const COTES = ["gauche", "droite", "bas"];
let modeles = null;
/** Reglage de racine cassee venu d'une fiche ou d'un fichier : champs verifies, ou undefined */
export const zoneValide = z => z && COTES.includes(z.cote) && [z.x, z.y].every(v => typeof v === "number" && v >= 0 && v <= 1) ? {cote: z.cote, x: z.x, y: z.y} : undefined;
/** Dessine en pointille les parties cassees probables d'une dent detouree (image ou canvas). `part` : hauteur du trait pose sous la pointe cassee, en part de la hauteur de la dent (0 : pointe entiere) ;
    `zone` : racine cassee, voir `racine`. `guides` : montrer le trait et la zone ; `rapide` : sans le calcul de la racine, pendant qu'un curseur bouge.
    Rend {toile, manque, racine} ; manque : part de la hauteur perdue, null si les bords ne permettent pas de prolonger ; racine : vrai si un contour est ajoute, faux si rien ne manque dans la zone, null si trop peu de bord reste. */
export function completer(image, part, zone, {guides = false, rapide = false} = {}) {
  const L = image.naturalWidth || image.width, H = image.naturalHeight || image.height, c = el("canvas", {width: L, height: H}), x = c.getContext("2d", {willReadFrequently: true}); x.drawImage(image, 0, 0);
  const {data} = x.getImageData(0, 0, L, H), plein = (i, j) => i >= 0 && j >= 0 && i < L && j < H && data[4 * (j * L + i) + 3] > 128; let a = L, b = H, u = -1, v = -1;
  for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) if (plein(i, j)) { a = Math.min(a, i); u = Math.max(u, i); b = Math.min(b, j); v = j; }
  if (u < 0) return {toile: c, manque: null, racine: null};
  const l = u - a + 1, h = v - b + 1, ep = Math.max(2, h / 180), dent = (i, j) => plein(i + a, j + b), place = t => t.map(([i, j]) => [i + a, j + b]);
  const p = part ? pointe(dent, l, h, part * h) : null, r = zone && !rapide ? racine(dent, l, h, zone, modeles ??= preparer(CONTOURS.map(t => t.map(n => n / 200))), part) : null, proche = .015 * h, autour = Array.from({length: 8}, (_, i) => [proche * Math.cos(i * Math.PI / 4), proche * Math.sin(i * Math.PI / 4)]);
  // seulement ce qui sort de la dent ; pour la racine, pas non plus ce qui longe un bord encore la
  const cache = (i, j) => plein(Math.round(i), Math.round(j)), visibles = (t, dedans) => { const S = [[]]; for (const q of t) if (dedans(...q)) S.push([]); else S.at(-1).push(q); return S.filter(s => s.length > 1); };
  const base = (r?.traces || []).flatMap(t => visibles(place(t), (i, j) => cache(i, j) || autour.some(([m, n]) => cache(i + m, j + n)))), T = [...visibles(place(p?.trace || []), cache), ...base];
  const zx = zone && a + zone.x * l, Z = zone && {x: zone.cote === "droite" ? zx : a - .15 * l, y: b + zone.y * h, X: zone.cote === "gauche" ? zx : u + .15 * l, Y: v + .1 * h}, P = [...T.flat(), ...(guides && Z ? [[Z.x, Z.y], [Z.X, Z.Y]] : [])];
  const marge = (i, k) => { const V = P.map(q => q[i]); return V.length ? [Math.ceil(Math.max(0, ep - Math.min(...V))), Math.ceil(Math.max(0, Math.max(...V) + ep - k))] : [0, 0]; }, [gauche, droite] = marge(0, L), [haut, dessous] = marge(1, H);
  const t = el("canvas", {width: gauche + L + droite, height: haut + H + dessous}), d = t.getContext("2d"); d.translate(gauche, haut); d.drawImage(c, 0, 0);
  if (guides && Z) { d.fillStyle = "rgba(255,200,40,.3)"; d.fillRect(Z.x, Z.y, Z.X - Z.x, Z.Y - Z.y); }
  d.strokeStyle = COULEUR; d.lineWidth = ep; d.lineCap = "round"; d.lineJoin = "round"; d.setLineDash([3 * ep, 2.5 * ep]); for (const s of T) { d.beginPath(); s.forEach((q, i) => i ? d.lineTo(...q) : d.moveTo(...q)); d.stroke(); }
  if (guides && part) { d.setLineDash([]); d.lineWidth = ep / 2; d.beginPath(); d.moveTo(-gauche, b + part * h); d.lineTo(L + droite, b + part * h); d.stroke(); }
  return {toile: t, manque: p && p.manque, racine: r && base.length > 0};
}
