// Installation hors connexion : le service worker garde la page, cette partie telecharge les gros fichiers avec une jauge.
export const GROS = [["lib/ort-wasm-simd-threaded.wasm", 14848852], ["modeles/model_quantized.onnx", 24446700], ["modeles/u2netp.onnx", 4574861], ["modeles/mobile_sam_image_encoder.onnx", 28157093], ["modeles/sam_mask_decoder_single.onnx", 16501323]];
const CACHE = "dents-gros-1", TOTAL = GROS.reduce((s, g) => s + g[1], 0);
/** Active le service worker ; recharge une fois la page pour qu'il la controle (necessaire au calcul sur plusieurs coeurs). */
export async function activer() {
  if (!("serviceWorker" in navigator)) return false;
  await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready;
  if (!self.crossOriginIsolated && !sessionStorage.getItem("recharge")) { sessionStorage.setItem("recharge", "1"); location.reload(); return new Promise(() => {}); }
  return true;
}
export async function manquants() { const c = await caches.open(CACHE), r = []; for (const g of GROS) if (!await c.match(g[0])) r.push(g); return r; }
export async function telecharger(suivi) {
  const c = await caches.open(CACHE), m = await manquants(); let fait = TOTAL - m.reduce((s, g) => s + g[1], 0);
  navigator.storage?.persist?.();
  for (const [url, taille] of m) {
    const r = await fetch(url); if (!r.ok) throw new Error(`${url} : ${r.status}`);
    const morceaux = [], lecteur = r.body.getReader(); let n = 0;
    for (;;) { const {done, value} = await lecteur.read(); if (done) break; morceaux.push(value); n += value.length; suivi((fait + n) / TOTAL); }
    if (n !== taille) throw new Error(`${url} : fichier incomplet`);
    await c.put(url, new Response(new Blob(morceaux), {headers: {"Content-Type": url.endsWith(".wasm") ? "application/wasm" : "application/octet-stream", "Content-Length": n}})); fait += taille;
  }
}
