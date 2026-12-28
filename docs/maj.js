// Mise à jour : compare le jeu ouvert à celui du site, puis retélécharge tout avant de recharger la page.
import { EDITION } from './version.js';
const rang = v => { const [a, b] = v.split('.').map(Number); return a * 10000 + b; };
export async function nouvelleVersion() { // numéro plus récent disponible, ou null
  try { const r = await fetch('version.js?' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(8000) }), v = r.ok && (await r.text()).match(/EDITION = '(\d+\.\d+)'/)?.[1]; return v && rang(v) > rang(EDITION) ? v : null; } catch { return null; }
}
export async function mettreAJour() { // sans cela, le navigateur peut resservir ses anciens fichiers pendant 10 minutes
  const ici = new URL('./', location.href).href, liste = new Set([ici, ...performance.getEntriesByType('resource').map(x => x.name.split('?')[0]).filter(x => x.startsWith(ici) && !x.includes('/vendor/') && /\.(js|webmanifest)$/.test(x))]);
  await Promise.all([...liste].map(async x => { const r = await fetch(x, { cache: 'reload', signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(x); await r.arrayBuffer(); }));
  location.reload();
}
