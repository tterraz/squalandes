// Page servie depuis l'appareil. Changer VERSION a chaque livraison, ici et dans js/horsligne.js ; les gros fichiers (cache dents-gros-1) restent.
// Petite correction sans changer de version : augmenter la revision, les appareils rechargent alors la page dans le meme cache. Revision : 16.1
const VERSION = "dents-page-16", GARDES = [VERSION, "dents-gros-1"];
const PAGE = ["./", "index.html", "css/style.css", "manifest.webmanifest", "icone-192.png", "icone-512.png", "lib/ort.wasm.min.mjs", "lib/ort-wasm-simd-threaded.mjs",
  ...["app", "dom", "dex", "base", "lieux", "trouvailles", "controle", "fiche", "retouche", "retour", "partage", "sauvegarde", "envoi", "extrapoler", "racine", "contours", "horsligne", "travailleur", "image", "exif", "orientation", "criteres", "bords", "echelle", "pate", "reseaux", "fusion", "donnees", "references", "fiches"].map(n => `js/${n}.js`),
  ...Object.entries({araloselachus: 1, isurus: 1, hastalis: 2, megalodon: 2, chubutensis: 1, hemipristis: 2, galeocerdo: 1, carcharhinus: 2, alopias: 2, hexanchides: 2, squatina: 1, raies: 2}).flatMap(([n, k]) => Array.from({length: k}, (_, i) => `references/${n}_${i + 1}.jpg`))];
const garder = () => caches.open(VERSION).then(c => c.addAll(PAGE.map(u => new Request(u, {cache: "reload"}))));
self.addEventListener("install", e => e.waitUntil(garder().then(() => self.skipWaiting())));
self.addEventListener("message", e => { if (e.data === "garder") e.waitUntil(garder().then(() => e.ports[0].postMessage(""), x => e.ports[0].postMessage(x.message))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("dents-") && !GARDES.includes(n)).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const r = await caches.match(e.request, {ignoreSearch: true}) || await fetch(e.request); if (r.type === "opaque" || r.status === 0) return r;
    const h = new Headers(r.headers);                 // page isolee : permet le calcul sur plusieurs coeurs
    h.set("Cross-Origin-Opener-Policy", "same-origin"); h.set("Cross-Origin-Embedder-Policy", "require-corp"); h.set("Cross-Origin-Resource-Policy", "same-origin");
    return new Response(r.body, {status: r.status, statusText: r.statusText, headers: h});
  })());
});
