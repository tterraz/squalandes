// Racine cassee : contour probable, moyenne des dents de musees (js/contours.js) dont la forme epouse le mieux ce qui reste. Aide au dessin seulement, jamais dans l'identification.
// Porte de outils/essais_2026-12-25/extrapolation/extrapoler.py (« moyenne ») ; precision mesuree par mesurer_racine.py, au meme endroit.
const H = 200, POINTS = 60, VOISINES = 9, RAIDEUR = [0, 0, 1, 10, 10, 10], TOURS = 12;      // hauteur de travail ; bords compares ; dents moyennees ; deplacement libre, echelle, etirement, cisaillement et rotation retenus
const PAS = .02, MARGE = .5;                                                               // grille des distances d'un modele, en hauteurs de dent

/** Distance signee au contour d'un modele (negative dedans), tabulee ; `contour` : [x, y, x, y...], hauteur 1, x compte depuis le milieu, y depuis le haut */
function table(contour) {
  const n = contour.length / 2; let demi = 0; for (let i = 0; i < n; i++) demi = Math.max(demi, Math.abs(contour[2 * i]));
  const x0 = -demi - MARGE, y0 = -MARGE, L = Math.ceil(2 * (demi + MARGE) / PAS) + 1, N = Math.ceil((1 + 2 * MARGE) / PAS) + 1, T = new Float32Array(L * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < L; i++) {
    const x = x0 + i * PAS, y = y0 + j * PAS; let d = Infinity, dedans = false;
    for (let k = 0, m = n - 1; k < n; m = k++) {
      const ax = contour[2 * m], ay = contour[2 * m + 1], bx = contour[2 * k], by = contour[2 * k + 1], ux = bx - ax, uy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))), ex = x - ax - t * ux, ey = y - ay - t * uy;
      d = Math.min(d, ex * ex + ey * ey); if ((ay > y) !== (by > y) && x < ux * (y - ay) / uy + ax) dedans = !dedans;
    }
    T[j * L + i] = Math.sqrt(d) * (dedans ? -1 : 1);
  }
  return (x, y) => {
    const u = Math.min(L - 1.001, Math.max(0, (x - x0) / PAS)), v = Math.min(N - 1.001, Math.max(0, (y - y0) / PAS)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * L + i;
    return (T[k] * (1 - a) + T[k + 1] * a) * (1 - b) + (T[k + L] * (1 - a) + T[k + L + 1] * a) * b;
  };
}
/** Tables des modeles, chacun avec son miroir */
export const preparer = contours => contours.flatMap(c => { const t = table(c); return [t, (x, y) => t(-x, y)]; });

/** Place d'un point de la dent dans le repere d'un modele ; p : decalages, echelle, etirement, cisaillement, rotation */
function placer(p, haut) {
  const s = Math.exp(p[2]), c = s * Math.cos(p[5]), n = s * Math.sin(p[5]), a = Math.exp(p[3]), b = 1 / a;
  return (x, y) => { const u = x * a + p[4] * y, v = y * b; return [p[0] + c * u - n * v, haut + p[1] + n * u + c * v]; };
}
function resoudre(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; for (let k = i + 1; k < n; k++) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
  const x = Array(n); for (let i = n - 1; i >= 0; i--) { x[i] = M[i][n]; for (let j = i + 1; j < n; j++) x[i] -= M[i][j] * x[j]; x[i] /= M[i][i]; } return x;
}
/** Ajuste un modele sur les bords restants (Levenberg-Marquardt) ; rend {cout, p} */
function ajuster(modele, bords, haut, depart) {
  const k = 100 / Math.sqrt(bords.length), ecarts = p => { const f = placer(p, haut), r = new Float64Array(bords.length + 6); bords.forEach(([x, y], i) => { r[i] = k * modele(...f(x, y)); }); for (let i = 0; i < 6; i++) r[bords.length + i] = RAIDEUR[i] * p[i]; return r; };
  const somme = r => { let s = 0; for (const v of r) s += v * v; return s / 2; };
  let p = depart, r = ecarts(p), cout = somme(r), frein = 1e-2;
  for (let tour = 0; tour < TOURS; tour++) {
    const J = p.map((_, i) => { const q = [...p]; q[i] += 1e-3; const s = ecarts(q); for (let j = 0; j < s.length; j++) s[j] = (s[j] - r[j]) / 1e-3; return s; });
    const A = J.map(a => J.map(b => { let s = 0; for (let j = 0; j < a.length; j++) s += a[j] * b[j]; return s; })), g = J.map(a => { let s = 0; for (let j = 0; j < a.length; j++) s -= a[j] * r[j]; return s; });
    let mieux = false; for (let e = 0; e < 4 && !mieux; e++) {
      const d = resoudre(A.map((l, i) => l.map((v, j) => i === j ? v * (1 + frein) + 1e-9 : v)), g), q = p.map((v, i) => v + d[i]), s = ecarts(q), c = somme(s);
      if (c < cout) { mieux = cout - c > 1e-4 * cout; p = q; r = s; cout = c; frein /= 5; if (!mieux) return {cout, p}; } else frein *= 5;
    }
    if (!mieux) break;
  }
  return {cout, p};
}
/** Bord exterieur de la dent, reduite a H points de haut ; les trous du detourage sont ignores */
function bord(plein, l, h) {
  const e = h / H, L = Math.max(1, Math.round(l / e)), dent = (x, y) => x >= 0 && y >= 0 && x < L && y < H && plein(Math.min(l - 1, Math.floor((x + .5) * e)), Math.min(h - 1, Math.floor((y + .5) * e))), B = [];
  const vu = new Uint8Array((L + 2) * (H + 2)), pile = [[-1, -1]]; vu[0] = 1;
  while (pile.length) { const [x, y] = pile.pop(); for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const k = (v + 1) * (L + 2) + u + 1; if (u < -1 || v < -1 || u > L || v > H || vu[k]) continue; vu[k] = 1; if (dent(u, v)) B.push([u, v]); else pile.push([u, v]); } }
  return B.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
/** Lignes ou `f` s'annule sur une grille (marching squares), en suites de points */
function niveau(f, x0, y0, x1, y1, pas) {
  const nx = Math.ceil((x1 - x0) / pas), ny = Math.ceil((y1 - y0) / pas), V = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) V.push(f(x0 + i * pas, y0 + j * pas));
  const v = (i, j) => V[j * (nx + 1) + i], S = new Map(), P = new Map(), lier = (a, b) => { for (const [m, n] of [[a, b], [b, a]]) S.set(m, [...(S.get(m) || []), n]); };
  const coupe = (i, j, bas) => { const a = v(i, j), b = bas ? v(i, j + 1) : v(i + 1, j); if (a < 0 === b < 0) return null; const t = a / (a - b), c = `${i},${j},${bas ? 1 : 0}`; P.set(c, [x0 + (i + (bas ? 0 : t)) * pas, y0 + (j + (bas ? t : 0)) * pas]); return c; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = [coupe(i, j, false), coupe(i + 1, j, true), coupe(i, j + 1, false), coupe(i, j, true)].filter(Boolean); for (let k = 0; k + 1 < c.length; k += 2) lier(c[k], c[k + 1]); }
  const lignes = [], faits = new Set(); for (const d of [...[...S.keys()].filter(c => S.get(c).length === 1), ...S.keys()]) { if (faits.has(d)) continue; const l = []; let c = d; while (c) { faits.add(c); l.push(P.get(c)); c = S.get(c).find(n => !faits.has(n)); } if (l.length > 2) lignes.push(l); }
  return lignes;
}
/** `plein(x, y)` : point dans la dent, pointe en haut, image de `l` sur `h` recadree au plus pres. `zone` : {cote : "gauche", "droite" ou "bas" (toute la racine), x, y : coin de la zone cassee, en parts de la largeur et de la hauteur}.
    `pointe` : trait sous une pointe cassee, en part de la hauteur (0 : entiere). Rend {traces, dedans} : lignes du contour probable dans la zone, et la dent completee (x, y en points de l'image) ; null si trop peu de bord reste. */
export function racine(plein, l, h, zone, modeles, pointe = 0) {
  const e = h / H, L = l / e, zx = zone.x * L, zy = zone.y * H, dansZone = (x, y, marge = 0) => y > zy - marge && (zone.cote === "bas" || (zone.cote === "gauche" ? x < zx + marge : x > zx - marge));
  let B = bord(plein, l, h).filter(([x, y]) => !dansZone(x, y, 2) && y >= pointe * H); if (B.length < POINTS) return null;
  const X = B.map(b => b[0]), Y = B.map(b => b[1]), haut = Math.min(...Y), bas = Math.max(...Y), cx = (Math.min(...X) + Math.max(...X)) / 2, cy = (haut + bas) / 2, taille = bas - haut; if (taille < .3 * H) return null;
  B = Array.from({length: POINTS}, (_, i) => B[Math.floor(i * B.length / POINTS)]).map(([x, y]) => [(x - cx) / taille, (y - cy) / taille]);
  const y0 = cy / taille, departs = zone.cote === "bas" ? [[0, 0, 0, 0, 0, 0], [0, -.15, -.4, 0, 0, 0]] : [[0, 0, 0, 0, 0, 0]];
  const R = modeles.map(m => ({m, ...departs.map(d => ajuster(m, B, y0, d)).reduce((a, b) => a.cout < b.cout ? a : b)})).sort((a, b) => a.cout - b.cout).slice(0, VOISINES).map(r => ({...r, f: placer(r.p, y0), poids: 1 / (r.cout + .3)}));
  const total = R.reduce((s, r) => s + r.poids, 0), moyenne = (x, y) => { const u = (x - cx) / taille, v = (y - cy) / taille; let s = 0; for (const r of R) s += r.poids * r.m(...r.f(u, v)); return s / total; };
  const D = .8 * H, traces = niveau(moyenne, zone.cote === "droite" ? zx : -D, zy, zone.cote === "gauche" ? zx : L + D, H + D, 2);
  return {traces: traces.map(t => t.map(([x, y]) => [(x + .5) * e, (y + .5) * e])), dedans: (x, y) => dansZone(x / e, y / e) && moyenne(x / e - .5, y / e - .5) < 0, cout: R[0].cout};
}
