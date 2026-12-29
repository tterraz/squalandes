// Sauvegarde de toutes les fiches et du Squalodex dans un fichier, et importation (fusion, sans rien effacer).
import {$, el} from "./dom.js";
import {zoneValide} from "./extrapoler.js";
import {dates, garder, jour, toutes} from "./fiche.js";
import {partager} from "./partage.js";
const FORMAT = "dents-requin", TEXTES = ["uid", "espece", "auteur", "position", "hauteur", "largeur", "etat", "gisement", "commune", "departement", "gps", "date", "observe", "remarques", "aide"], FACES = ["labiale", "profil", "linguale", "inconnue"];
const image = u => typeof u === "string" && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(u), liste = v => Array.isArray(v) ? v : [];
const marquees = () => { try { return liste(JSON.parse(localStorage.getItem("trouvees"))); } catch { return []; } };
const dire = (t, erreur) => { $("sauveEtat").textContent = t; $("sauveEtat").classList.toggle("err", !!erreur); };
export const nombre = n => `${n} fiche${n > 1 ? "s" : ""}`;
// iPhone et iPad (qui se dit Mac) : un telechargement y marche mal depuis l'ecran d'accueil, la sauvegarde passe par le menu de partage
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
// Fiches lues d'avance : ce menu ne s'ouvre que juste apres un geste
let pretes = null; const preparer = () => { pretes = iphone() ? identifiees() : null; pretes?.catch(() => { pretes = null; }); };
/** A l'ouverture de « Mes fiches » */
export function rappeler() { preparer(); const d = dates(localStorage.getItem("sauvegarde")).courte; dire(d ? `Dernière sauvegarde : ${d}.` : "Aucune sauvegarde pour l'instant."); }

/** Toutes les fiches ; chacune recoit un `uid`, qui la fait reconnaitre d'un appareil a l'autre */
export async function identifiees() { const F = await toutes(); for (const f of F) if (!f.uid) { f.uid = crypto.randomUUID(); await garder(f); } return F; }
/** Texte du fichier ; `autres` : ce que la sauvegarde complete ajoute aux fiches */
export const contenu = (F, autres = {}) => JSON.stringify({format: FORMAT, version: 1, date: jour(new Date()), fiches: F.map(({id, ...f}) => f), ...autres});

async function sauver() {
  const F = await (pretes ?? identifiees()), j = jour(new Date()), t = contenu(F, {trouvees: marquees(), gisement: localStorage.getItem("gisement") || ""});
  if (iphone()) {
    const nom = `sauvegarde-dents-${j}.txt`, r = await partager(new Blob([t], {type: "text/plain"}), nom, "Sauvegarde Squalandes"); if (r === "abandon") return dire("Sauvegarde abandonnée.");
    localStorage.setItem("sauvegarde", j); return dire(`${nombre(F.length)} dans ${nom}${r === "enregistre" ? ", dossier des téléchargements" : ""}. Gardez ce fichier ailleurs que sur cet appareil.`);
  }
  const b = new Blob([t], {type: "application/json"});
  const a = el("a", {href: URL.createObjectURL(b), download: `sauvegarde-dents-${j}.json`}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  localStorage.setItem("sauvegarde", j); dire(`${nombre(F.length)} dans sauvegarde-dents-${j}.json, dossier des téléchargements. Copiez-le ailleurs que sur ce téléphone.`);
}
/** Ne garde du fichier que les champs connus, du bon type */
function propre(f) {
  if (!f || typeof f !== "object" || typeof f.espece !== "string" || !f.espece) return null;
  const r = {cf: !!f.cf, modifie: Number(f.modifie) || 0, vues: liste(f.vues).filter(v => v && image(v.url)).slice(0, 3).map(v => ({face: FACES.includes(v.face) ? v.face : "inconnue", url: v.url, ...(v.pointe > 0 && v.pointe <= .5 && {pointe: Number(v.pointe)}), ...(zoneValide(v.racine) && {racine: zoneValide(v.racine)})}))};
  for (const k of TEXTES) r[k] = typeof f[k] === "string" ? f[k].slice(0, 1000) : ""; r.uid ||= crypto.randomUUID(); if (image(f.terrain)) r.terrain = f.terrain; return r;
}
async function importer(fichier) {
  let s; try { s = JSON.parse(await fichier.text()); } catch { s = null; } if (s?.format !== FORMAT || !Array.isArray(s.fiches)) return dire("Ce fichier n'est pas une sauvegarde de l'application. Rien n'a été changé.", true);
  // position GPS absente du fichier (envoi sans GPS) : celle d'ici est gardee
  const ici = new Map((await toutes()).filter(f => f.uid).map(f => [f.uid, f])); let neuves = 0, maj = 0;
  for (const f of s.fiches.map(propre).filter(Boolean)) { const a = ici.get(f.uid); if (a && (a.modifie || 0) >= f.modifie) continue; if (a) { f.id = a.id; f.gps ||= a.gps || ""; maj++; } else neuves++; ici.set(f.uid, {...f, id: await garder(f)}); }
  localStorage.setItem("trouvees", JSON.stringify([...new Set([...marquees(), ...liste(s.trouvees).filter(v => typeof v === "string")])])); if (!localStorage.getItem("gisement") && typeof s.gisement === "string") localStorage.setItem("gisement", s.gisement.slice(0, 120));
  navigator.storage?.persist?.(); document.dispatchEvent(new Event("importation")); preparer(); dire(`Importation terminée : ${nombre(neuves)} ajoutée${neuves > 1 ? "s" : ""}, ${maj} mise${maj > 1 ? "s" : ""} à jour. Rien n'a été effacé.`);
}
const essayer = f => f().catch(e => dire("Échec : " + e.message, true));
$("sauver").onclick = () => essayer(sauver); $("importer").onclick = () => $("fichierSauvegarde").click();
$("fichierSauvegarde").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) essayer(() => importer(f)); };
