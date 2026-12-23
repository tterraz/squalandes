// Installation hors connexion : le service worker garde la page, cette partie telecharge les gros fichiers avec une jauge.
export const GROS = [["lib/ort-wasm-simd-threaded.wasm", 14848852], ["modeles/model_quantized.onnx", 24446700], ["modeles/u2netp.onnx", 4574861], ["modeles/mobile_sam_image_encoder.onnx", 28157093], ["modeles/sam_mask_decoder_single.onnx", 16501323]];
/** Version de la page affichee : la meme que dans sw.js */
export const VERSION = 13;
const CACHE = "dents-gros-1", TOTAL = GROS.reduce((s, g) => s + g[1], 0);
/** Active le service worker ; recharge une fois la page pour qu'il la controle (necessaire au calcul sur plusieurs coeurs). */
export async function activer() {
  if (!("serviceWorker" in navigator)) return false;
  await navigator.serviceWorker.register("sw.js", {updateViaCache: "none"}); await navigator.serviceWorker.ready;
  if (!self.crossOriginIsolated && !sessionStorage.getItem("recharge")) { sessionStorage.setItem("recharge", "1"); location.reload(); return new Promise(() => {}); }
  return true;
}
/** Demande au service worker de remettre la page elle-meme sur l'appareil (donnees du site effacees page ouverte) */
async function garderPage() {
  const reg = await navigator.serviceWorker.register("sw.js", {updateViaCache: "none"}); for (let i = 0; !(reg.active && navigator.serviceWorker.controller === reg.active) && i < 100; i++) await new Promise(f => setTimeout(f, 100));
  if (await caches.match("index.html")) return; if (!reg.active) throw new Error("la page n'est pas gardée, rechargez-la avec du réseau");
  const c = new MessageChannel(), e = await new Promise(f => { c.port1.onmessage = m => f(m.data); reg.active.postMessage("garder", [c.port2]); }); if (e) throw new Error(e);
}
/** Vrai si une autre version que celle affichee est prete sur l'appareil */
export async function nouvelle() { const v = (await caches.keys()).filter(n => n.startsWith("dents-page-")); return v.length > 0 && !v.includes("dents-page-" + VERSION); }
/** Cherche une mise a jour (sans effet hors connexion) */
export async function chercher() { await (await navigator.serviceWorker?.getRegistration())?.update(); }
export async function manquants() { const c = await caches.open(CACHE), r = []; for (const g of GROS) if (!await c.match(g[0])) r.push(g); if (!await caches.match("index.html")) r.push(["index.html", 0]); return r; }
/** L'application s'appelait dents_requin : reprend ses gros fichiers deja sur l'appareil, au lieu de les retelecharger, et retire son service worker */
async function reprendre() {
  const ancien = new URL("../dents_requin/", location.href), c = await caches.open(CACHE);
  for (const [url, taille] of GROS) { const a = new URL(url, ancien).href, r = await c.match(a); if (!r) continue; if (!await c.match(url) && (await r.clone().blob()).size === taille) await c.put(url, r); await c.delete(a); }
  for (const r of await navigator.serviceWorker.getRegistrations()) if (r.scope === ancien.href) await r.unregister();
}
/** Telecharge ce qui manque ; reprend une fois si la connexion est coupee (les fichiers deja complets sont gardes) */
export async function telecharger(suivi) { await garderPage(); await reprendre().catch(() => {}); try { await gros(suivi); } catch { await new Promise(f => setTimeout(f, 1500)); await gros(suivi); } }
async function gros(suivi) {
  const c = await caches.open(CACHE), m = await manquants(); let fait = TOTAL - m.reduce((s, g) => s + g[1], 0);
  navigator.storage?.persist?.();
  for (const [url, taille] of m.filter(g => g[1])) {
    const r = await fetch(url); if (!r.ok) throw new Error(`${url} : ${r.status}`);
    const morceaux = [], lecteur = r.body.getReader(); let n = 0;
    for (;;) { const {done, value} = await lecteur.read(); if (done) break; morceaux.push(value); n += value.length; suivi((fait + n) / TOTAL); }
    if (n !== taille) throw new Error(`${url} : fichier incomplet`);
    await c.put(url, new Response(new Blob(morceaux), {headers: {"Content-Type": url.endsWith(".wasm") ? "application/wasm" : "application/octet-stream", "Content-Length": n}})); fait += taille;
  }
}
