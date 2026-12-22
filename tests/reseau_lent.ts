// Installation sur reseau lent ou coupe : serveur bride, qui peut couper chaque reponse au bout de COUPE octets.
// Usage : DEBIT=150000 COUPE=0 LIMITE=900 node tests/reseau_lent.ts    (octets par seconde, octets, secondes)
import {createServer} from 'node:http'; import {readFile} from 'node:fs/promises'; import {extname, join, normalize} from 'node:path';
import {Page} from './firefox.ts';
const APP = process.env.APP ?? join(import.meta.dirname, '..'), DEBIT = Number(process.env.DEBIT ?? 150e3), COUPE = Number(process.env.COUPE ?? 0), LIMITE = Number(process.env.LIMITE ?? 900);
const TYPES: Record<string, string> = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};
const pause = (ms: number) => new Promise(f => setTimeout(f, ms)), debut = Date.now(), dit = (...t: unknown[]) => console.log(((Date.now() - debut) / 1000).toFixed(1).padStart(6), 's', ...t);
let coupures = 0, envoyes = 0;
const serveur = createServer(async (q, r) => {
  const u = normalize(decodeURIComponent(new URL(q.url!, 'http://x').pathname)), f = join(APP, u === '/' ? 'index.html' : u); let d: Buffer; try { d = await readFile(f); } catch { r.writeHead(404); r.end(); return; }
  const type = {'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes'}, gros = d.length > 1e6, p = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? '');
  if (p) { const a = Number(p[1]), b = Math.min(p[2] ? Number(p[2]) : Infinity, d.length - 1); r.writeHead(206, {...type, 'Content-Range': `bytes ${a}-${b}/${d.length}`, 'Content-Length': b - a + 1}); d = d.subarray(a, b + 1); } else r.writeHead(200, {...type, 'Content-Length': d.length});
  if (!gros) { r.end(d); return; }
  if (!p) dit('demande', u);
  let ferme = false; r.on('close', () => { ferme = true; if (!r.writableFinished) dit('reponse interrompue :', u, q.headers.range ?? '', envoi, 'octets envoyes'); }); let envoi = 0; const bloc = Math.ceil(DEBIT / 10);
  while (envoi < d.length && !ferme) { if (COUPE && envoi >= COUPE) { coupures++; r.destroy(); return; } r.write(d.subarray(envoi, envoi + bloc)); envoi += bloc; envoyes += bloc; await pause(100); }
  r.end();
});
await new Promise<void>(f => serveur.listen(0, '127.0.0.1', f)); const page = await Page.open(`http://127.0.0.1:${(serveur.address() as {port: number}).port}/`, 1280, 900);
const etat = () => page.eval<string>(`document.getElementById('installer').textContent + ' ' + Math.round(100 * (document.querySelector('#installer progress')?.value ?? 0)) + ' %'`).catch(e => 'page occupee : ' + e.message);
let code = 1;
try {
  while (!(await etat()).includes('Installer')) await pause(300);
  await page.eval(`(() => { document.querySelector('#installer button').click(); return null; })()`); dit('installation demandee'); let vu = '', t = Date.now();
  while (Date.now() - t < 1000 * LIMITE) { const e = await etat(); if (e !== vu && (!vu || !/ %$/.test(e) || Date.now() % 5 === 0 || /Prêt|Interrompu/.test(e))) dit(vu = e); if (/Prêt|Interrompu/.test(e)) { code = e.includes('Prêt') ? 0 : 1; break; } await pause(500); }
  dit(code ? 'ECHEC' : 'tout est bon', ';', coupures, 'coupures ;', Math.round(envoyes / 1e6), 'Mo envoyes');
} finally { await page.close(); serveur.closeAllConnections(); serveur.close(); } process.exit(code);
