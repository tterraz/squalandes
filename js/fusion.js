// Fusion modele + criteres + cle -> chances par taxon du Miocene (outils/fusion.py). Log-probabilites additionnees.
const TEMPERATURE = 1.5, VU = {aucun: .02, une: .6, plusieurs: .7}, BORNES = [.25, .4, .57], CONTRADICTION = Math.log(.05);
const STRIEE = [.05, .15, .22, .58], LISSE = [.55, .24, .13, .08], moy = v => v.reduce((a, b) => a + b, 0) / v.length;
export const logSomme = v => { const m = Math.max(...v); return m + Math.log(v.reduce((s, x) => s + Math.exp(x - m), 0)); };
/** Genre d'un taxon ; les taxons qui reunissent deux genres (« Notorynchus, Hexanchus ») restent ensemble */
export const genre = nom => nom.includes(",") ? nom : nom.split(" ")[0];
/** Chances par genre : somme de celles de ses especes */
export function parGenre(n) { const g = {}; for (const v of n) g[genre(v.nom)] = (g[genre(v.nom)] || 0) + v.p; return Object.entries(g).map(([nom, p]) => ({nom, p})).sort((a, b) => b.p - a.p); }
/** logp : {groupe: log P} ; den : true, false ou null ; stries : [[part, face]] ; cle : {forme, bords, den, ling, epoque} ; taille en mm */
export function notes(TAXONS, logp, den, stries, cle = {}, taille = null) {
  const par = {}; for (const t of TAXONS) if (!t.substitut) par[t.groupe[0]] = (par[t.groupe[0]] || 0) + 1;
  const r = TAXONS.map(t => {
    let n = Math.log(moy(t.groupe.map(g => Math.exp((logp[g] ?? -9) / TEMPERATURE)))) - Math.log(t.substitut ? 3 : par[t.groupe[0]]);
    // raies (ni denticules ni stries dans la cle) : comme « aucun » et « lisse »
    if (den !== null) { const p = moy((t.den.length ? t.den : ["aucun"]).map(d => VU[d])); n += Math.log(den ? p : 1 - p); }
    for (const f of new Set(stries.map(s => s[1]))) {
      let a = t.ling.join() === "striee" ? STRIEE : LISSE;
      a = f === "linguale" ? a : f === "labiale" ? LISSE : a.map((v, i) => (v + LISSE[i]) / 2);
      n += moy(stries.filter(s => s[1] === f).map(s => Math.log(a[BORNES.filter(b => s[0] >= b).length])));
    }
    for (const k in cle) if (cle[k] && !t[k].includes(cle[k])) n += CONTRADICTION;
    if (taille) n -= .5 * (Math.log(Math.max(t.taille[0] / taille, taille / t.taille[1], 1)) / .2) ** 2;
    return n;
  }), z = logSomme(r);
  return TAXONS.map((t, i) => ({nom: t.nom, p: Math.exp(r[i] - z)})).sort((a, b) => b.p - a.p);
}
