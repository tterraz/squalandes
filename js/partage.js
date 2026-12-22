// Fiche partagee en image : la page A4 est dessinee telle quelle (SVG contenant le HTML), puis donnee au menu de partage du telephone.
import {el} from "./dom.js";
const L = 794, H = 1122, ZOOM = 2;
let css = null;
/** Image JPEG de la page A4 affichee, sans rien demander au reseau (feuille de style et photos incluses) */
export async function imageFiche(a4) {
  css ??= await (await fetch("css/style.css")).text();
  const c = a4.cloneNode(true); c.style.zoom = 1; c.style.margin = 0; c.style.boxShadow = "none";
  // :root et body n'existent pas dans le SVG : variables et police posees sur un bloc
  const style = getComputedStyle(document.documentElement), vars = ["--ink", "--muted", "--line", "--accent", "--bg", "--soft", "--chip"].map(v => `${v}:${style.getPropertyValue(v)}`).join(";"), b = getComputedStyle(document.body);
  const boite = el("div", {style: `${vars};width:${L}px;height:${H}px;background:#fff;color:${b.color};font-family:${b.fontFamily.replaceAll('"', "'")};font-size:16px;line-height:1.5`}, el("style", {texte: css}), c);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L * ZOOM}" height="${H * ZOOM}" viewBox="0 0 ${L} ${H}"><foreignObject width="${L}" height="${H}">${new XMLSerializer().serializeToString(boite)}</foreignObject></svg>`;
  const i = new Image(); i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await i.decode();
  const t = el("canvas", {width: L * ZOOM, height: H * ZOOM}), x = t.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, t.width, t.height); x.drawImage(i, 0, 0, t.width, t.height);
  return new Promise((ok, non) => t.toBlob(v => v ? ok(v) : non(new Error("image impossible")), "image/jpeg", .9));
}
/** Ouvre le menu de partage ; a defaut, enregistre l'image. Rend ce qui a ete fait, ou "" si l'utilisateur a renonce */
export async function partager(blob, nom, titre) {
  const f = new File([blob], nom, {type: "image/jpeg"});
  if (navigator.canShare?.({files: [f]})) try { await navigator.share({files: [f], title: titre}); return ""; } catch (e) { if (e.name === "AbortError") return ""; if (e.name !== "NotAllowedError") throw e; }
  const u = URL.createObjectURL(f); el("a", {href: u, download: nom}).click(); setTimeout(() => URL.revokeObjectURL(u), 60000); return "Image de la fiche enregistrée dans les téléchargements.";
}
