// Sauvegarde de toutes les fiches et du Squalodex dans un fichier, et restauration (fusion, sans rien effacer).
import {$, el} from "./dom.js";
import {dates, garder, jour, toutes} from "./fiche.js";
const FORMAT = "dents-requin", TEXTES = ["uid", "espece", "auteur", "position", "hauteur", "largeur", "etat", "gisement", "commune", "departement", "gps", "date", "observe", "remarques", "aide"], FACES = ["labiale", "profil", "linguale", "inconnue"];
const image = u => typeof u === "string" && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(u), liste = v => Array.isArray(v) ? v : [];
const marquees = () => { try { return liste(JSON.parse(localStorage.getItem("trouvees"))); } catch { return []; } };
const dire = (t, erreur) => { $("sauveEtat").textContent = t; $("sauveEtat").classList.toggle("err", !!erreur); };
const nombre = n => `${n} fiche${n > 1 ? "s" : ""}`;
export function rappeler() { const d = dates(localStorage.getItem("sauvegarde")).courte; dire(d ? `Dernière sauvegarde : ${d}.` : "Aucune sauvegarde pour l'instant."); }

async function sauver() {
  const F = await toutes(); for (const f of F) if (!f.uid) { f.uid = crypto.randomUUID(); await garder(f); }
  const j = jour(new Date()), b = new Blob([JSON.stringify({format: FORMAT, version: 1, date: j, fiches: F.map(({id, ...f}) => f), trouvees: marquees(), gisement: localStorage.getItem("gisement") || ""})], {type: "application/json"});
  const a = el("a", {href: URL.createObjectURL(b), download: `sauvegarde-dents-${j}.json`}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  localStorage.setItem("sauvegarde", j); dire(`${nombre(F.length)} dans sauvegarde-dents-${j}.json, dossier des téléchargements. Copiez-le ailleurs que sur ce téléphone.`);
}
/** Ne garde du fichier que les champs connus, du bon type */
function propre(f) {
  if (!f || typeof f !== "object" || typeof f.espece !== "string" || !f.espece) return null;
  const r = {cf: !!f.cf, modifie: Number(f.modifie) || 0, vues: liste(f.vues).filter(v => v && image(v.url)).slice(0, 3).map(v => ({face: FACES.includes(v.face) ? v.face : "inconnue", url: v.url}))};
  for (const k of TEXTES) r[k] = typeof f[k] === "string" ? f[k].slice(0, 1000) : ""; r.uid ||= crypto.randomUUID(); if (image(f.terrain)) r.terrain = f.terrain; return r;
}
async function restaurer(fichier) {
  let s; try { s = JSON.parse(await fichier.text()); } catch { s = null; } if (s?.format !== FORMAT || !Array.isArray(s.fiches)) return dire("Ce fichier n'est pas une sauvegarde de l'application. Rien n'a été changé.", true);
  const ici = new Map((await toutes()).filter(f => f.uid).map(f => [f.uid, f])); let neuves = 0, maj = 0;
  for (const f of s.fiches.map(propre).filter(Boolean)) { const a = ici.get(f.uid); if (a && (a.modifie || 0) >= f.modifie) continue; if (a) { f.id = a.id; maj++; } else neuves++; ici.set(f.uid, {...f, id: await garder(f)}); }
  localStorage.setItem("trouvees", JSON.stringify([...new Set([...marquees(), ...liste(s.trouvees).filter(v => typeof v === "string")])])); if (!localStorage.getItem("gisement") && typeof s.gisement === "string") localStorage.setItem("gisement", s.gisement.slice(0, 120));
  navigator.storage?.persist?.(); document.dispatchEvent(new Event("restauration")); dire(`Restauration terminée : ${nombre(neuves)} ajoutée${neuves > 1 ? "s" : ""}, ${maj} mise${maj > 1 ? "s" : ""} à jour. Rien n'a été effacé.`);
}
const essayer = f => f().catch(e => dire("Échec : " + e.message, true));
$("sauver").onclick = () => essayer(sauver); $("restaurer").onclick = () => $("fichierSauvegarde").click();
$("fichierSauvegarde").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) essayer(() => restaurer(f)); };
