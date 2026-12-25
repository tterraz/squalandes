// Date de prise de vue inscrite dans une photo (EXIF, JPEG surtout). Absente des captures d'ecran et des photos passees par certaines messageries.
const DEBUT = 256 * 1024, SOUS_IFD = 0x8769, PRISE = 0x9003, ENTETE = [0x45, 0x78, 0x69, 0x66, 0, 0];   // « Exif », puis deux zeros

/** Position de la valeur d'une balise dans un repertoire EXIF, ou -1 */
function balise(v, ifd, code, petit) {
  for (let i = 0, n = v.getUint16(ifd, petit); i < n; i++) if (v.getUint16(ifd + 2 + 12 * i, petit) === code) return ifd + 10 + 12 * i;
  return -1;
}
/** Jour de prise de vue « AAAA-MM-JJ », dans l'heure de l'appareil photo ; "" s'il manque ou est illisible */
export async function jourExif(fichier) {
  try {
    const o = new Uint8Array(await fichier.slice(0, DEBUT).arrayBuffer()), e = o.findIndex((_, i) => ENTETE.every((c, j) => o[i + j] === c)); if (e < 0) return "";
    const v = new DataView(o.buffer, e + ENTETE.length), petit = v.getUint16(0) === 0x4949, sous = balise(v, v.getUint32(4, petit), SOUS_IFD, petit); if (sous < 0) return "";
    const prise = balise(v, v.getUint32(sous, petit), PRISE, petit); if (prise < 0) return "";
    const p = v.byteOffset + v.getUint32(prise, petit), m = /^(\d{4}):(\d\d):(\d\d) /.exec(String.fromCharCode(...o.subarray(p, p + 11)));
    return m && +m[1] && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? `${m[1]}-${m[2]}-${m[3]}` : "";
  } catch { return ""; }
}
