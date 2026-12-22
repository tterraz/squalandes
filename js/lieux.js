// Commune et departement : dernier lieu saisi, lieux deja saisis proposes dans les formulaires.
import {$, el} from "./dom.js";
import {FICHES, TROUVAILLES} from "./base.js";
const CLES = ["gisement", "commune", "departement"];
/** Commune et departement ; les fiches d'avant n'ont que « gisement » : « Commune, Departement » */
export function lieu(f) {
  if (f.commune || f.departement) return {commune: f.commune || "", departement: f.departement || ""};
  const g = f.gisement || "", i = g.lastIndexOf(","); return i < 0 ? {commune: g.trim(), departement: ""} : {commune: g.slice(0, i).trim(), departement: g.slice(i + 1).trim()};
}
const DEPARTEMENTS = "Ain|Aisne|Allier|Alpes-de-Haute-Provence|Hautes-Alpes|Alpes-Maritimes|Ardèche|Ardennes|Ariège|Aube|Aude|Aveyron|Bouches-du-Rhône|Calvados|Cantal|Charente|Charente-Maritime|Cher|Corrèze|Corse|Côte-d'Or|Côtes-d'Armor|Creuse|Dordogne|Doubs|Drôme|Eure|Eure-et-Loir|Finistère|Gard|Haute-Garonne|Gers|Gironde|Hérault|Ille-et-Vilaine|Indre|Indre-et-Loire|Isère|Jura|Landes|Loir-et-Cher|Loire|Haute-Loire|Loire-Atlantique|Loiret|Lot|Lot-et-Garonne|Lozère|Maine-et-Loire|Manche|Marne|Haute-Marne|Mayenne|Meurthe-et-Moselle|Meuse|Morbihan|Moselle|Nièvre|Nord|Oise|Orne|Pas-de-Calais|Puy-de-Dôme|Pyrénées-Atlantiques|Hautes-Pyrénées|Pyrénées-Orientales|Bas-Rhin|Haut-Rhin|Rhône|Haute-Saône|Saône-et-Loire|Sarthe|Savoie|Haute-Savoie|Paris|Seine-Maritime|Seine-et-Marne|Yvelines|Deux-Sèvres|Somme|Tarn|Tarn-et-Garonne|Var|Vaucluse|Vendée|Vienne|Haute-Vienne|Vosges|Yonne|Territoire de Belfort|Essonne|Hauts-de-Seine|Seine-Saint-Denis|Val-de-Marne|Val-d'Oise".split("|"), AUTRES = {"2A": "Corse-du-Sud", "2B": "Haute-Corse", 971: "Guadeloupe", 972: "Martinique", 973: "Guyane", 974: "La Réunion", 976: "Mayotte"};
/** Numero de departement remplace par son nom (« 40 » : Landes) ; tout autre texte est rendu tel quel */
export function departement(t) { t = t.trim(); return AUTRES[t.toUpperCase()] || /^\d{1,2}$/.test(t) && DEPARTEMENTS[t - 1] || t; }
/** Champ departement d'un formulaire : remplacement des que la saisie est finie */
export const nommer = champ => champ.addEventListener("change", () => { champ.value = departement(champ.value); });
export const texteLieu = l => [l.commune, l.departement].filter(Boolean).join(", ");
export const dernier = () => lieu(Object.fromEntries(CLES.map(k => [k, localStorage.getItem(k)])));
export const retenir = f => { for (const k of CLES) localStorage.setItem(k, f[k] || ""); };
/** Du plus recent au plus ancien : boutons dans `zone` (les deux champs d'un coup) et listes de saisie */
export async function proposer(form, zone) {
  try {
    const L = [...await FICHES.toutes(), ...await TROUVAILLES.toutes()].sort((a, b) => (b.modifie || 0) - (a.modifie || 0)).map(lieu);
    const uniques = (v, cle = t => t) => { const vus = new Set(); return v.filter(t => { const k = cle(t).toLocaleLowerCase("fr"); return k && !vus.has(k) && vus.add(k); }); }, options = (id, v) => $(id).replaceChildren(...uniques(v).map(t => el("option", {value: t})));
    options("communes", L.map(l => l.commune)); options("departements", L.map(l => l.departement));
    const B = uniques(L, texteLieu).slice(0, 6); zone.hidden = !B.length;
    zone.lastElementChild.replaceChildren(...B.map(l => el("button", {type: "button", class: "btn lieu", texte: texteLieu(l), onclick: () => { form.commune.value = l.commune; form.departement.value = l.departement; }})));
  } catch { zone.hidden = true; }
}
