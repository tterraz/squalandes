// Petits outils de page.
export const $ = id => document.getElementById(id);
/** Cree un element : attributs, `texte`, gestionnaires `onclick`..., puis enfants (les valeurs fausses sont ignorees) */
export function el(tag, attrs = {}, ...fils) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (k === "texte") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  e.append(...fils.filter(Boolean)); return e;
}
/** Boutons « Effacer » d'un formulaire (`data-vide` : nom du champ) : sur telephone, le calendrier ne permet pas toujours de vider une date */
export function boutonsVider(form) { for (const b of form.querySelectorAll("[data-vide]")) b.onclick = () => { form[b.dataset.vide].value = ""; }; }
/** Fenetre de saisie quittee par son bouton, Echap ou « precedent » : demande confirmation si `modifiee()`. `target` : le choix de fichier annule remonte aussi un `cancel`. */
export function garderSaisie(fenetre, bouton, modifiee, question) {
  const accord = () => !fenetre.open || !modifiee() || confirm(question);
  bouton.onclick = () => { if (accord()) fenetre.close(); };
  fenetre.oncancel = e => { if (e.target === fenetre && !accord()) e.preventDefault(); };
}
