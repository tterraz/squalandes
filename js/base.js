// Rangement sur l'appareil (IndexedDB) : une base par sorte d'objet, cle `id` automatique.
const promesse = r => new Promise((ok, non) => { r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
function magasin(nom, table) {
  const base = async (mode, f) => {
    const o = indexedDB.open(nom, 1); o.onupgradeneeded = () => o.result.createObjectStore(table, {keyPath: "id", autoIncrement: true});
    const b = await promesse(o); try { return await promesse(f(b.transaction(table, mode).objectStore(table))); } finally { b.close(); }
  };
  return {toutes: () => base("readonly", m => m.getAll()), garder: v => base("readwrite", m => m.put(v)), oter: id => base("readwrite", m => m.delete(id))};
}
export const FICHES = magasin("dents-fiches", "fiches"), TROUVAILLES = magasin("dents-trouvailles", "trouvailles");
