// Met une dent detouree pointe en haut (outils/redresser.py) : posee sur sa racine, sans supposer de symetrie.
import {boite, image, masqueAlpha, recadrer, redimensionner, tourner} from "./image.js";
const etendue = v => { let a = Infinity, b = -Infinity; for (const x of v) { if (x < a) a = x; if (x > b) b = x; } return b - a; };
function enveloppe(P) {
  const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), t = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const demi = q => { const r = []; for (const x of q) { while (r.length > 1 && t(r.at(-2), r.at(-1), x) <= 0) r.pop(); r.push(x); } r.pop(); return r; };
  return [...demi(p), ...demi(p.reverse())];
}
const versMonde = (x, y) => Math.atan2(-x, -y) * 180 / Math.PI;
export function angle(im) {
  let m = masqueAlpha(im); const b = boite(m), l = b[2] - b[0], h = b[3] - b[1], k = 120 / Math.max(l, h);
  let a = recadrer(image(m.l, m.h, 1, new Uint8ClampedArray(m.d.map(v => 255 * v))), ...b);
  a = redimensionner(a, Math.max(3, Math.round(l * k)), Math.max(3, Math.round(h * k)), "boite");
  const q = []; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.l; x++) if (a.d[y * a.l + x] > 128) q.push([x, y]);
  const s = enveloppe(q); let diam = 0;
  for (let d = 0; d < 180; d += 5) { const c = Math.cos(d * Math.PI / 180), e = Math.sin(d * Math.PI / 180); diam = Math.max(diam, etendue(s.map(p => p[0] * c + p[1] * e))); }
  // piece etroite (profil, couronne sans racine) : grand axe, bout fin en haut
  let mx = 0, my = 0; for (const p of q) { mx += p[0]; my += p[1]; } mx /= q.length; my /= q.length;
  let xx = 0, xy = 0, yy = 0; for (const p of q) { const u = p[0] - mx, v = p[1] - my; xx += u * u; xy += u * v; yy += v * v; }
  const t = .5 * Math.atan2(2 * xy, xx - yy); let w = [Math.cos(t), Math.sin(t)];
  let long = q.map(p => p[0] * w[0] + p[1] * w[1]); const larg = q.map(p => -p[0] * w[1] + p[1] * w[0]), e = etendue(long);
  if (e > 2.3 * etendue(larg)) {
    const m0 = Math.min(...long); long = long.map(v => (v - m0) / e);
    if (etendue(larg.filter((_, i) => long[i] < .2)) < etendue(larg.filter((_, i) => long[i] > .8))) w = [-w[0], -w[1]];
    return -versMonde(w[0], w[1]);
  }
  let mieux = -Infinity, r = 0; const n = s.length, x = new Float64Array(q.length), y = new Float64Array(q.length);
  for (let i = 0; i < n; i++) for (const pas of [1, 2, 3]) {
    const p = s[(i + pas) % n], d = [p[0] - s[i][0], p[1] - s[i][1]], l = Math.hypot(...d); if (l < .2 * diam) continue;
    const u = [d[0] / l, d[1] / l]; let v = [-u[1], u[0]], moy = 0, bas = Infinity, H = -Infinity;
    for (let j = 0; j < q.length; j++) { const X = q[j][0] - s[i][0], Y = q[j][1] - s[i][1]; x[j] = X * u[0] + Y * u[1]; y[j] = X * v[0] + Y * v[1]; moy += y[j]; }
    if (moy < 0) { v = [-v[0], -v[1]]; for (let j = 0; j < y.length; j++) y[j] = -y[j]; }
    for (const Y of y) { if (Y < bas) bas = Y; if (Y > H) H = Y; }
    if (bas < -.05 * diam) continue;
    moy = 0; let hx0 = Infinity, hx1 = -Infinity, px0 = Infinity, px1 = -Infinity;
    for (let j = 0; j < y.length; j++) { const Y = Math.max(0, y[j]); moy += Y; if (Y > .88 * H) { hx0 = Math.min(hx0, x[j]); hx1 = Math.max(hx1, x[j]); } if (Y < .25 * H) { px0 = Math.min(px0, x[j]); px1 = Math.max(px1, x[j]); } }
    moy /= y.length; const L = etendue(x);
    const note = 1.2 * (.5 - moy / H) + .5 * (px1 - px0) / L - 1.1 * (hx1 - hx0) / diam + .35 * Math.min(H / L, 1.6) + .3 * l / L;
    if (note > mieux) { mieux = note; r = -versMonde(v[0], v[1]); }
  }
  return r;
}
export function redresser(im, hauteur) {
  im = tourner(im, angle(im)); im = recadrer(im, ...boite(masqueAlpha(im)));
  return hauteur ? redimensionner(im, Math.max(1, Math.round(im.l * hauteur / im.h)), hauteur, "lanczos") : im;
}
