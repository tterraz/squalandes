// Fusion modele + criteres + cle -> chances par taxon du Miocene (outils/fusion.py). Log-probabilites additionnees.
const TEMPERATURE = 1.5, VU = {aucun: .02, une: .6, plusieurs: .7}, BORNES = [.25, .4, .57], CONTRADICTION = Math.log(.05);
const STRIEE = [.05, .15, .22, .58], LISSE = [.55, .24, .13, .08], moy = v => v.reduce((a, b) => a + b, 0) / v.length;
export const logSomme = v => { const m = Math.max(...v); return m + Math.log(v.reduce((s, x) => s + Math.exp(x - m), 0)); };
/** Genre d'un taxon ; les taxons qui reunissent deux genres (« Notorynchus, Hexanchus ») restent ensemble */
export const genre = nom => nom.includes(",") ? nom : nom.split(" ")[0];
/** Chances par genre : somme de celles de ses especes */
export function parGenre(n) { const g = {}; for (const v of n) g[genre(v.nom)] = (g[genre(v.nom)] || 0) + v.p; return Object.entries(g).map(([nom, p]) => ({nom, p})).sort((a, b) => b.p - a.p); }
/** Ce que chaque methode apporte a chaque taxon, en log-probabilite : [{id, v}], `v` dans l'ordre de TAXONS.
    logp : {groupe: log P} ; den : true, false ou null ; stries : [[part, face]] ; cle : {forme, bords, den, ling, epoque} ; taille en mm */
export function preuves(TAXONS, logp, den, stries, cle = {}, taille = null) {
  const par = {}, r = [], ajouter = (id, f) => r.push({id, v: TAXONS.map(f)}); for (const t of TAXONS) if (!t.substitut) par[t.groupe[0]] = (par[t.groupe[0]] || 0) + 1;
  ajouter("modele", t => Math.log(moy(t.groupe.map(g => Math.exp((logp[g] ?? -9) / TEMPERATURE)))) - Math.log(t.substitut ? 3 : par[t.groupe[0]]));
  // raies (ni denticules ni stries dans la cle) : comme « aucun » et « lisse »
  if (den !== null) ajouter("denticules", t => { const p = moy((t.den.length ? t.den : ["aucun"]).map(d => VU[d])); return Math.log(den ? p : 1 - p); });
  if (stries.length) ajouter("stries", t => [...new Set(stries.map(s => s[1]))].reduce((n, f) => {
    let a = t.ling.join() === "striee" ? STRIEE : LISSE;
    a = f === "linguale" ? a : f === "labiale" ? LISSE : a.map((v, i) => (v + LISSE[i]) / 2);
    return n + moy(stries.filter(s => s[1] === f).map(s => Math.log(a[BORNES.filter(b => s[0] >= b).length])));
  }, 0));
  for (const k in cle) if (cle[k]) ajouter(k, t => t[k].includes(cle[k]) ? 0 : CONTRADICTION);
  if (taille) ajouter("taille", t => -.5 * (Math.log(Math.max(t.taille[0] / taille, taille / t.taille[1], 1)) / .2) ** 2);
  return r;
}
/** Chance de chaque taxon, preuves additionnees ; sans preuve, tous a egalite */
function chances(P, n) { const r = Array.from({length: n}, (_, i) => P.reduce((s, p) => s + p.v[i], 0)), z = logSomme(r); return r.map(x => Math.exp(x - z)); }
export const classer = (TAXONS, P) => chances(P, TAXONS.length).map((p, i) => ({nom: TAXONS[i].nom, p})).sort((a, b) => b.p - a.p);
export const notes = (TAXONS, ...observations) => classer(TAXONS, preuves(TAXONS, ...observations));
/** Poids de chaque methode dans le pourcentage de `nom` (genre ou espece) : {depart, poids: [{id, p}]}. `depart` (toutes les especes a egalite) plus
    les poids donne exactement le pourcentage final. Poids : effet moyen de la methode sur tous les ordres possibles (valeur de Shapley). */
export function poids(TAXONS, P, nom) {
  const n = P.length, dans = TAXONS.map(t => t.nom === nom || genre(t.nom) === nom), fact = k => k < 2 ? 1 : k * fact(k - 1);
  const part = Array.from({length: 2 ** n}, (_, m) => chances(P.filter((_, j) => m >> j & 1), TAXONS.length).reduce((s, p, i) => s + (dans[i] ? p : 0), 0));
  return {depart: part[0], poids: P.map(({id}, j) => ({id, p: part.reduce((s, x, m) => { if (m >> j & 1) return s; const k = m.toString(2).replaceAll("0", "").length; return s + fact(k) * fact(n - 1 - k) / fact(n) * (part[m | 1 << j] - x); }, 0)}))};
}
