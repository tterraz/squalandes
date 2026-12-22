// Controle d'une photo, pendant que la dent est encore en main : nettete, lumiere, cadrage. Aucune alerte n'empeche d'enregistrer.
const lum = (im, i) => .299 * im.d[im.c * i] + .587 * im.d[im.c * i + 1] + .114 * im.d[im.c * i + 2];
const quantile = (v, q) => { v = [...v].sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(q * v.length))] : NaN; };

/** Mesures. im : photo reduite a 1600 px ; dent : detourage RGBA avec `origine` {x, y, k}, ou null */
export function mesures(im, dent) {
  const tout = []; for (let i = 0, n = im.l * im.h, p = 1 + (n >> 14); i < n; i += p) tout.push(lum(im, i)); const m = {lumiere: quantile(tout, .5), claire: quantile(tout, .95)}; if (!dent) return m;
  const {l, h, d} = dent, {x: ox, y: oy, k} = dent.origine, plein = (x, y) => x >= 0 && y >= 0 && x < l && y < h && d[4 * (y * l + x) + 3] > 127, L = [], R = 10, largeurs = [];
  const g = (x, y) => { const u = Math.min(im.l - 1.001, Math.max(0, x)), v = Math.min(im.h - 1.001, Math.max(0, y)), a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b, i = b * im.l + a; return (1 - t) * ((1 - s) * lum(im, i) + s * lum(im, i + 1)) + t * ((1 - s) * lum(im, i + im.l) + s * lum(im, i + im.l + 1)); };
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { if (!plein(x, y)) continue; if ((x + y) % 5 === 0) L.push(lum(dent, y * l + x));
    if ((3 * x + y) % 4 || plein(x - 1, y) && plein(x + 1, y) && plein(x, y - 1) && plein(x, y + 1)) continue;
    let nx = 0, ny = 0; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) if (plein(x + u, y + v)) { nx -= u; ny -= v; } const q = Math.hypot(nx, ny); if (!q) continue;
    const X = ox + x / k, Y = oy + y / k, p = []; for (let t = -R; t <= R; t += .5) p.push(g(X + t * nx / q, Y + t * ny / q));   // profil de luminosite a travers le bord
    let pente = 0; for (let i = 2; i < p.length; i++) pente = Math.max(pente, Math.abs(p[i] - p[i - 2])); const e = Math.max(...p) - Math.min(...p); if (e > 40) largeurs.push(e / pente); }
  return Object.assign(m, {dent: quantile(L, .5), hauteur: Math.max(l, h) / k, taille: Math.max(im.l, im.h), bord: largeurs.length > 30 ? quantile(largeurs, .25) : null, bord50: quantile(largeurs, .5), n: largeurs.length});
}
/** Alertes en clair, liste vide si la photo convient. Seuil de nettete regle sur 24 photos : bord de 1,6 a 3,2 px, 6 px et plus une fois floutees. */
export function alertes(im, dent) {
  const m = mesures(im, dent), r = [], bord = dent && (() => { const {x, y, k} = dent.origine; return x < 3 || y < 3 || x + dent.l / k > im.l - 3 || y + dent.h / k > im.h - 3; })();
  if (m.claire < 110) r.push("Photo sombre : cherchez plus de lumière.");
  if (!dent) r.push("Dent non repérée : essayez un fond uni, ou encadrez-la plus tard.");
  else if (bord || m.hauteur > .9 * m.taille) r.push("Dent au bord de l'image, ou main prise avec elle : reculez un peu.");
  else if (m.hauteur < .14 * m.taille) r.push("Dent petite dans l'image : zoomez.");
  if (m.bord > 5) r.push("Photo floue : touchez la dent sur l'écran pour la mise au point, puis reprenez.");
  return r;
}
