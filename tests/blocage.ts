// Blocage du calcul : recharge la page en boucle et analyse deux vraies photos envoyees ensemble. Usage : APP=dossier DUREE=50 DEBUT=1 node tests/blocage.ts   (DEBUT : s'arrete des que le calcul a demarre)
import {createServer} from 'node:http'; import {readFile} from 'node:fs/promises'; import {extname, join, normalize} from 'node:path';
import {Page} from './firefox.ts';
const APP = process.env.APP ?? join(import.meta.dirname, '..'), DUREE = Number(process.env.DUREE ?? 50), T: Record<string, string> = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};
const serveur = createServer(async (q, r) => { const u = normalize(decodeURIComponent(new URL(q.url!, 'http://x').pathname)); try { const d = await readFile(join(APP, u === '/' ? 'index.html' : u)); r.writeHead(200, {'Content-Type': T[extname(u)] ?? (u === '/' ? 'text/html' : 'application/octet-stream')}); r.end(d); } catch { r.writeHead(404); r.end(); } });
await new Promise<void>(f => serveur.listen(0, '127.0.0.1', f)); const page = await Page.open(`http://127.0.0.1:${(serveur.address() as {port: number}).port}/`, 900, 900), pause = (ms: number) => new Promise(f => setTimeout(f, ms));
const js = (s: string) => page.eval<any>(`(async () => { ${s} })()`), t0 = Date.now(); let n = 0, bloques = 0;
const E = JSON.parse(await readFile(join(import.meta.dirname, '../../photos/essais.json'), 'utf8')), P = await Promise.all(E.carreaux.map(async (f: string) => (await readFile(join(import.meta.dirname, '../../photos', f))).toString('base64')));
const etats = () => js(`return [...document.querySelectorAll('.photo')].map(p => p.querySelector('p[role=status]').textContent + ' ' + Math.round(100 * p.querySelector('progress').value) + ' %');`);
try {
  await pause(1500); await js(`const c = await caches.open('essai'); let k = 0; for (const p of ${JSON.stringify(P)}) await c.put('/p' + k++, new Response(Uint8Array.from(atob(p), c => c.charCodeAt(0)))); return null;`);
  while (Date.now() - t0 < 1000 * DUREE) {
    await page.reload(); while (!await js(`return crossOriginIsolated && !!document.getElementById('version').textContent;`).catch(() => false)) await pause(50);
    await js(`const t = new DataTransfer(); for (const k of [0, 1]) t.items.add(new File([await (await caches.match('/p' + k)).blob()], k + '.jpg', {type: 'image/jpeg'})); const i = document.getElementById('fichiers'); i.files = t.files; i.dispatchEvent(new Event('change')); return null;`); n++;
    const d = Date.now(); let vu = '', quand = d; while (Date.now() - quand < 45000) { const e = await etats(); if (JSON.stringify(e) !== vu) { vu = JSON.stringify(e); quand = Date.now(); } if (process.env.DEBUT ? await js(`return document.querySelector('.photo progress').value > .03;`) : await js(`return [...document.querySelectorAll('.photo progress')].every(p => p.hidden);`)) break; await pause(150); }
    if (Date.now() - quand >= 45000) { bloques++; console.log('BLOQUE apres', ((quand - d) / 1000).toFixed(1), 's :', vu); }
  }
  console.log(APP.slice(-12), n, 'analyses de deux photos,', bloques, 'blocages'); process.exitCode = bloques ? 1 : 0;
} finally { await page.close(); serveur.close(); }
