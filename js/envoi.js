// Fiches choisies, envoyees a un autre appareil par le menu de partage. Meme format que la sauvegarde : « Importer » les ajoute.
import {$, el} from "./dom.js";
import {jour, vignette} from "./fiche.js";
import {partager} from "./partage.js";
import {contenu, identifiees, nombre} from "./sauvegarde.js";
const LISTE = $("listeEnvoi"), GPS = $("envoiGps");
let fiches = [];
const cases = () => [...LISTE.querySelectorAll("input")], choisies = () => { const C = cases(); return fiches.filter((f, i) => C[i].checked); };
const dire = (t, erreur) => { $("envoiEtat").textContent = t; $("envoiEtat").classList.toggle("err", !!erreur); };

function compter() {
  const F = choisies(); $("envoyer").disabled = !F.length; $("envoyer").textContent = F.length ? `Envoyer ${nombre(F.length)}` : "Envoyer";
  $("envoiTout").textContent = F.length && F.length === fiches.length ? "Tout décocher" : "Tout cocher"; $("envoiTout").disabled = !fiches.length;
  GPS.hidden = !F.some(f => f.gps); dire(fiches.length ? "" : "Aucune fiche à envoyer pour l'instant.");
}
async function ouvrir() {
  fiches = (await identifiees()).reverse(); GPS.querySelector("input").checked = false;
  LISTE.replaceChildren(...fiches.map(f => el("label", {class: "card ligne"}, el("input", {type: "checkbox"}), ...vignette(f)))); compter(); $("dlgEnvoi").showModal();
}
async function envoyer() {
  // .txt : Chrome refuse les .json dans le menu de partage. Rien d'attendu avant ce menu, qui ne s'ouvre que juste apres un geste
  const avecGps = GPS.querySelector("input").checked, F = choisies().map(f => avecGps ? f : {...f, gps: ""}), nom = `fiches-squalandes-${jour(new Date())}.txt`;
  $("envoyer").disabled = true; dire("");
  try { if (await partager(new Blob([contenu(F)], {type: "text/plain"}), nom, "Fiches Squalandes") === "enregistre") dire(`Le menu de partage n'est pas disponible ici : ${nom} est dans les téléchargements, à envoyer vous-même.`); }
  catch (e) { dire("Envoi impossible : " + e.message, true); } finally { $("envoyer").disabled = false; }
}
LISTE.onchange = compter; $("envoyer").onclick = envoyer; $("envoiNon").onclick = () => $("dlgEnvoi").close();
$("envoiTout").onclick = () => { const tout = choisies().length < fiches.length; for (const c of cases()) c.checked = tout; compter(); };
$("envoi").onclick = () => ouvrir().catch(e => { $("sauveEtat").textContent = "Échec : " + e.message; $("sauveEtat").classList.add("err"); });
