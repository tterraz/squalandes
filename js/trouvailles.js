// Mode terrain : une trouvaille (photos d'origine, lieu, date, position) s'enregistre en quelques secondes ; l'analyse et la fiche se font plus tard.
import {$, el} from "./dom.js";
import {TROUVAILLES} from "./base.js";
import {dates, jour} from "./fiche.js";
import {departement, dernier, nommer, proposer, retenir, texteLieu} from "./lieux.js";
const T = $("trouvaille"), FACES = {inconnue: "Face inconnue", linguale: "Linguale (bombée)", labiale: "Labiale (plate)", profil: "Profil", lieu: "Photo du lieu"};
let prises = [], gps = null, suivi = null, outils = null;

// ---- Saisie sur le terrain
async function vignette(fichier) {
  const b = await createImageBitmap(fichier, {imageOrientation: "from-image"}), k = 240 / Math.max(b.width, b.height), c = el("canvas", {width: Math.round(b.width * k), height: Math.round(b.height * k)});
  c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); b.close(); return c.toDataURL("image/jpeg", .8);
}
async function prendre(fichier) {
  const p = {fichier, face: "inconnue", avis: el("p", {role: "status", texte: "Contrôle…"}), image: el("img", {alt: ""})}, montrer = () => { const a = p.face === "lieu" ? [] : p.alertes; if (a) { p.avis.textContent = a.length ? a.join(" ") : p.face === "lieu" ? "" : p.controlee ? "✓ Photo correcte" : "Contrôle impossible."; p.avis.classList.toggle("err", a.length > 0); } };
  p.carte = el("div", {class: "photo"}, p.image, p.avis, el("select", {"aria-label": "Face photographiée", onchange: e => { p.face = e.target.value; montrer(); }}, ...Object.entries(FACES).map(([v, t]) => el("option", {value: v, texte: t}))),
    el("button", {type: "button", class: "btn", texte: "Retirer", onclick: () => { prises = prises.filter(q => q !== p); p.carte.remove(); pret(); }}));
  prises.push(p); $("trouvaillePhotos").append(p.carte); pret();
  try { p.vignette = p.image.src = await vignette(fichier); } catch { p.avis.textContent = "Photo illisible, reprenez-la."; p.avis.classList.add("err"); p.illisible = true; return pret(); }
  try { p.alertes = await outils.controler(fichier); p.controlee = true; } catch { p.alertes = []; } montrer();
}
const pret = () => { $("trouvailleOk").disabled = !prises.some(p => !p.illisible); };
function ouvrir() {
  prises = []; gps = null; $("trouvaillePhotos").textContent = ""; $("trouvailleErr").textContent = ""; T.reset(); const l = dernier(); T.commune.value = l.commune; T.departement.value = l.departement; T.date.value = jour(new Date()); T.position.checked = localStorage.getItem("gps") === "1";
  pret(); localiser(); $("dlgTrouvaille").showModal(); proposer(T, $("trouvailleLieux"));
}
function localiser() {
  if (suivi !== null) navigator.geolocation.clearWatch(suivi); suivi = null; const e = $("gpsEtat"); if (!T.position.checked) { gps = null; e.textContent = ""; return; }
  if (!navigator.geolocation) { e.textContent = "Position indisponible sur cet appareil."; return; } e.textContent = "Recherche de la position…";
  suivi = navigator.geolocation.watchPosition(({coords: c}) => { if (!gps || c.accuracy <= gps.precision) gps = {lat: c.latitude, lon: c.longitude, precision: Math.round(c.accuracy)}; e.textContent = `Position trouvée, à ${gps.precision} m près.`; },
    x => { if (!gps) e.textContent = x.code === 1 ? "Position refusée par le navigateur." : "Position non trouvée pour l'instant."; }, {enableHighAccuracy: true, maximumAge: 30000, timeout: 60000});
}
nommer(T.departement); T.position.onchange = () => { localStorage.setItem("gps", T.position.checked ? "1" : ""); localiser(); };
$("dlgTrouvaille").onclose = () => { if (suivi !== null) navigator.geolocation.clearWatch(suivi); suivi = null; prises = []; $("trouvaillePhotos").textContent = ""; };
$("trouvailleNon").onclick = () => { if (!prises.length || confirm("Abandonner cette trouvaille et ses photos ?")) $("dlgTrouvaille").close(); };
$("dlgTrouvaille").oncancel = e => { if (prises.length && !confirm("Abandonner cette trouvaille et ses photos ?")) e.preventDefault(); };
for (const [b, i] of [["prendrePhoto", "appareil"], ["galerie", "galerieFichiers"]]) { $(b).onclick = () => $(i).click(); $(i).onchange = e => { for (const f of [...e.target.files]) prendre(f); e.target.value = ""; }; }
T.onsubmit = async e => {
  e.preventDefault(); $("trouvailleOk").disabled = true;
  try {
    const bonnes = prises.filter(p => !p.illisible), t = {photos: bonnes.map(p => ({fichier: p.fichier, face: p.face})), vignette: (bonnes.find(p => p.face !== "lieu") || bonnes[0]).vignette || "", commune: T.commune.value.trim(), departement: departement(T.departement.value), date: T.date.value, note: T.note.value.trim(), gps, modifie: Date.now()};
    t.gisement = texteLieu(t); await TROUVAILLES.garder(t); retenir(t); navigator.storage?.persist?.(); $("dlgTrouvaille").close(); await compter(); $("trouvailleEtat").textContent = "Trouvaille enregistrée.";
  } catch (x) { $("trouvailleErr").textContent = "Trouvaille non enregistrée : " + (x.name === "QuotaExceededError" ? "plus assez de place sur l'appareil." : x.message); } finally { pret(); }
};

// ---- Liste, analyse, suppression
export async function compter() {
  const L = await TROUVAILLES.toutes().catch(() => []), n = L.filter(t => !t.faite).length; $("trouvailles").hidden = !L.length; $("trouvailles").textContent = `À analyser (${n})`; return L;
}
async function lister() {
  const L = (await compter()).sort((a, b) => !!a.faite - !!b.faite || b.modifie - a.modifie); $("purger").hidden = !L.some(t => t.faite); if (!L.length) $("dlgTrouvailles").close();
  $("listeTrouvailles").replaceChildren(...L.map(t => el("div", {class: "card ligne" + (t.faite ? " faite" : "")}, t.vignette && el("img", {src: t.vignette, alt: ""}), el("div", {}, el("strong", {texte: [dates(t.date).courte, t.gisement].filter(Boolean).join(" · ") || "Sans lieu ni date"}),
    el("p", {class: "cm", texte: [`${t.photos.length} photo${t.photos.length > 1 ? "s" : ""}`, t.gps && `GPS à ${t.gps.precision} m près`, t.faite && "fiche faite"].filter(Boolean).join(" · ")}), t.note && el("p", {class: "cm", texte: t.note}),
    el("div", {class: "rang"}, el("button", {type: "button", class: "btn" + (t.faite ? "" : " fort"), texte: "Analyser", onclick: () => { if (outils.analyser(t)) $("dlgTrouvailles").close(); }}),
      el("button", {type: "button", class: "btn", texte: "Supprimer", onclick: async () => { if (confirm("Supprimer cette trouvaille et ses photos d'origine ?")) { await TROUVAILLES.oter(t.id); lister(); } }}))))));
}
$("purger").onclick = async () => { if (!confirm("Supprimer les trouvailles déjà en fiche, avec leurs photos d'origine ? Les fiches restent.")) return; for (const t of await TROUVAILLES.toutes()) if (t.faite) await TROUVAILLES.oter(t.id); lister(); };
$("trouvailles").onclick = async () => { $("dlgTrouvailles").showModal(); await lister(); }; $("trouvaillesNon").onclick = () => $("dlgTrouvailles").close();
$("nouvelleTrouvaille").onclick = ouvrir;
/** Une fiche faite depuis une trouvaille vient d'etre enregistree */
document.addEventListener("fichee", async e => { const t = (await TROUVAILLES.toutes()).find(t => t.id === e.detail); if (t && !t.faite) { t.faite = true; await TROUVAILLES.garder(t); } compter(); });
/** Coordonnees en texte pour la fiche */
export const texteGps = g => g ? `${g.lat.toFixed(5)}, ${g.lon.toFixed(5)} (± ${g.precision} m)` : "";
/** `controler(fichier)` : promesse des alertes ; `analyser(trouvaille)` : charge les photos dans la page, faux si l'utilisateur renonce */
export function brancher(o) { outils = o; compter(); }
