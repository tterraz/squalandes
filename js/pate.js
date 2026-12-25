// Pate adhesive jaune (Patafix) qui tient la dent : reperee par sa couleur dans le detourage, puis retiree.
// Les racines dorees sont presque du meme jaune. Ce qui distingue la pate : une teinte uniforme, et un saut de teinte net avec la dent voisine
// (18 a 21 degres sur les photos de reglage, 9 au plus pour les taches jaunes et uniformes des dents de musees).
import {avecAlpha, compter, dilater, etiqueter, masque, masqueAlpha, plusGrand} from "./image.js";
const TEINTE = [43, 80], SATURATION = .2, CLARTE = .6;       // jaune, meme pali par une photo trop claire ; couleurs corrigees de la lumiere
const TEINTE_MIN = 44.5, ETENDUE = 2.5, SAUT = 11;           // teinte mediane, ecart entre quartiles et saut avec la dent, en degres
const PART_MIN = .01, RESTE_MIN = .3;                        // tache plus petite : ignoree ; dent restante plus petite : on ne touche a rien
// Grosse pastille (photos de pres) : plus du tiers du detourage, d'une teinte encore plus uniforme ; le saut et le reste demandes sont alors plus faibles
const GROSSE = {part: .35, etendue: 1.6, saut: 8, reste: .05};
const quantile = (v, q) => v.sort((a, b) => a - b)[Math.floor(q * (v.length - 1))], ecart = (a, b) => Math.abs((a - b + 540) % 360 - 180);
const et = (m, f) => masque(m, i => m.d[i] && f(i)), inverse = m => masque(m, i => !m.d[i]);
const eroder = (m, n) => inverse(dilater(inverse(m), n)), ouvrir = (m, n) => dilater(eroder(m, n), n);

/** Couleur du papier autour de la dent ; blanc si le fond est sombre ou colore (main, table) */
function papier(im, m) {
  const pres = dilater(m, 4).d, v = [[], [], []], pas = 1 + (pres.length >> 15);
  for (let i = 0; i < pres.length; i += pas) if (!pres[i]) for (let k = 0; k < 3; k++) v[k].push(im.d[4 * i + k]);
  if (v[0].length < 50) return [255, 255, 255];
  const b = v.map(x => quantile(x, .5)), M = Math.max(...b); return M > 90 && Math.min(...b) > .6 * M ? b : [255, 255, 255];
}
/** Teinte (degres), saturation et clarte des pixels de la dent, lumiere corrigee */
function couleurs(im, m) {
  const b = papier(im, m), n = m.d.length, t = new Float32Array(n), s = new Float32Array(n), c = new Float32Array(n);
  for (let i = 0; i < n; i++) if (m.d[i]) {
    const r = im.d[4 * i] / b[0], v = im.d[4 * i + 1] / b[1], u = im.d[4 * i + 2] / b[2], M = Math.max(r, v, u), e = M - Math.min(r, v, u); c[i] = M;
    if (e > 0) { s[i] = e / M; t[i] = M === r ? 60 * (v - u) / e : M === v ? 120 + 60 * (u - r) / e : 240 + 60 * (r - v) / e; }
  }
  return {t, s, c};
}
/** Masque de la pate dans la dent detouree `im` (RGBA), ou null. Une pastille jaune collee au milieu de la dent reste : elle ne touche pas le contour. */
export function pate(im, m = masqueAlpha(im)) {
  const total = compter(m), n = Math.max(1, Math.round(Math.sqrt(total) / 110)), {t, s, c} = couleurs(im, m);
  const jaune = et(m, i => t[i] > TEINTE[0] && t[i] < TEINTE[1] && s[i] > SATURATION && c[i] > CLARTE); if (compter(jaune) < PART_MIN * total) return null;
  const q = etiqueter(ouvrir(jaune, n)), dedans = eroder(m, 2 * n).d; let trouvee = null, grosse = false;
  for (let k = 1; k <= q.n; k++) {
    if (q.tailles[k] < PART_MIN * total) continue;
    const tache = masque(m, i => q.e[i] === k); if (compter(et(tache, i => !dedans[i])) < .5 * Math.sqrt(q.tailles[k])) continue;
    const teintes = v => v.d.reduce((r, x, i) => { if (x) r.push(t[i]); return r; }, []), coeur = teintes(eroder(tache, n)), pres = dilater(tache, 2 * n).d, loin = dilater(tache, 5 * n);
    const autour = teintes(et(loin, i => m.d[i] && !pres[i])); if (coeur.length < 20 || autour.length < 20) continue;
    const milieu = quantile(coeur, .5), dent = quantile(autour, .5), etendue = quantile(coeur, .75) - quantile(coeur, .25), pastille = q.tailles[k] > GROSSE.part * total && etendue < GROSSE.etendue;
    if (milieu < TEINTE_MIN || etendue > ETENDUE || ecart(milieu, dent) < (pastille ? GROSSE.saut : SAUT)) continue; grosse ||= pastille;
    // la tache s'etend a ses ombres et a ses bords, tant que la teinte est plus proche de la sienne que de celle de la dent
    const large = etiqueter(ouvrir(masque(m, i => m.d[i] && (tache.d[i] || s[i] > .08 && c[i] > .3 && ecart(t[i], milieu) < Math.min(12, ecart(t[i], dent)))), 1)), liees = new Set(); tache.d.forEach((v, i) => v && liees.add(large.e[i])); liees.delete(0);
    trouvee = masque(m, i => tache.d[i] || liees.has(large.e[i]) || trouvee?.d[i]);
  }
  if (!trouvee) return null;
  // liseres laisses entre la pate et le papier : trop fins pour etre de la dent
  const reste = et(m, i => !trouvee.d[i]), epais = ouvrir(reste, n + 1).d, pres = dilater(trouvee, 2 * n + 2).d, dent = plusGrand(et(reste, i => epais[i] || !pres[i]));
  return dent && compter(dent) > (grosse ? GROSSE.reste : RESTE_MIN) * total ? et(m, i => !dent.d[i]) : null;
}
/** Dent sans la pate, contour lisse a la coupe ; rend `im` elle-meme s'il n'y a pas de pate */
export function sansPate(im) {
  const m = masqueAlpha(im), p = pate(im, m); if (!p) return im;
  const {l, h} = im, dent = et(m, i => !p.d[i]), R = Math.max(2, Math.round(Math.sqrt(compter(dent)) / 70)), coupe = dilater(p, 2 * R).d, garde = dilater(dent, 3).d, a = new Uint8Array(l * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const i = y * l + x; if (!garde[i]) continue; a[i] = im.d[4 * i + 3]; if (!coupe[i]) continue; let s = 0, n = 0;
    for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const X = x + u, Y = y + v; if (u * u + v * v > R * R + 1 || X < 0 || Y < 0 || X >= l || Y >= h) continue; n++; s += dent.d[Y * l + X]; }
    a[i] = Math.min(a[i], 255 * Math.min(1, Math.max(0, 3 * s / n - 1.2)));   // coupe a 57 % : environ un demi-pixel vers la dent, sans le lisere jaune
  }
  return avecAlpha(im, a);
}
