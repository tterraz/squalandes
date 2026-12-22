// Petits outils de page.
export const $ = id => document.getElementById(id);
/** Cree un element : attributs, `texte`, gestionnaires `onclick`..., puis enfants (les valeurs fausses sont ignorees) */
export function el(tag, attrs = {}, ...fils) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (k === "texte") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  e.append(...fils.filter(Boolean)); return e;
}
