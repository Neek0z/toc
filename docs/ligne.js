// Lien avec le serveur : appels, signal temps réel et vérification régulière en secours.
import { SUPABASE_URL, SUPABASE_CLE } from './config.js';
import { VERSION } from './regles.js';
import { mettreAJour } from './maj.js';
export const disponible = /^https?:\/\/.+/.test(SUPABASE_URL) && SUPABASE_CLE.length > 20;
const lire = () => { try { return JSON.parse(localStorage.getItem('toc-ligne')); } catch { return null; } };
const garder = s => { L.session = s; try { s ? localStorage.setItem('toc-ligne', JSON.stringify(s)) : localStorage.removeItem('toc-ligne'); } catch {} };
export const L = { session: disponible ? lire() : null, vue: null, coups: [], perdu: false, surVue: () => {}, surLien: () => {}, surReaction: () => {} };
let attentes = [], canal = null, client = null, branche = false, dernier = 0, enCours = null;

async function appeler(action, d = {}) {
  let r, x;
  try {
    r = await fetch(SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/toc', { method: 'POST', headers: { apikey: SUPABASE_CLE, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, regles: VERSION, ...d }), signal: AbortSignal.timeout(12000) }); x = await r.json();
  } catch { lien(true); throw Object.assign(new Error('Pas de connexion, réessaie'), { reseau: true }); }
  lien(false); if (/mis à jour/.test(x.erreur || '')) recharger(); if (!r.ok || x.erreur) throw new Error(x.erreur || 'Le serveur ne répond pas correctement'); return x;
}
function recharger() { try { if (Date.now() - (+sessionStorage.getItem('toc-maj') || 0) < 60000) return; sessionStorage.setItem('toc-maj', Date.now()); mettreAJour().catch(() => {}); } catch {} } // nouvelles règles côté serveur
const lien = p => { if (L.perdu !== p) { L.perdu = p; L.surLien(p); } };
function recevoir(v) {
  if (!v || (L.vue && L.vue.code === v.code && v.version < L.vue.version)) return; // réponse en retard : on l'ignore
  if (L.vue?.code !== v.code) L.coups = [];
  const connus = new Set(L.coups.map(c => c.s)); L.coups = [...L.coups, ...v.coups.filter(c => !connus.has(c.s))].sort((a, b) => a.s - b.s).slice(-120);
  if (L.session?.code === v.code && !!L.session.fini !== (v.statut === 'fini')) garder({ ...L.session, fini: v.statut === 'fini' ? Date.now() : 0 }); // une partie finie ne se rouvre pas toute seule
  L.vue = v; dernier = Date.now(); attentes = attentes.filter(a => !(a.si(v) && (a.ok(v), true))); L.surVue(v);
}
const depuis = () => L.coups.at(-1)?.s ?? -1;
export const attendreQue = si => new Promise(ok => { if (L.vue && si(L.vue)) ok(L.vue); else attentes.push({ si, ok }); });
export const oublierAttentes = () => { attentes = []; };

async function entrer(action, d) { const r = await appeler(action, d); garder({ code: r.vue.code, jeton: r.jeton || d.jeton }); L.vue = null; L.coups = []; recevoir(r.vue); ecouter(); return r.vue; }
export const groupe = (action, d) => appeler(action, d), reagir = r => appeler('reagir', { ...L.session, r });
export const creer = d => entrer('creer', d);
export const rejoindre = (code, d) => entrer('rejoindre', { ...d, code, ...(L.session?.code === code ? { jeton: L.session.jeton } : {}) });
export async function agir(action, d = {}) { const r = await appeler(action, { ...L.session, ...d, depuis: depuis() }); recevoir(r.vue); return r.vue; }
export function rafraichir() { return enCours ??= (async () => { dernier = Date.now(); const r = await appeler('etat', { ...L.session, depuis: depuis() }); recevoir(r.vue); return r.vue; })().finally(() => { enCours = null; }); }
export async function reprendre() { L.vue = null; L.coups = []; const v = await rafraichir(); ecouter(); return v; }
export async function quitter() { const s = L.session; fermer(); garder(null); L.vue = null; if (s) await appeler('quitter', s).catch(() => {}); }
export function oublier() { fermer(); garder(null); L.vue = null; }
export function fermer() { if (canal) client.removeChannel(canal); canal = null; branche = false; oublierAttentes(); }

const charger = src => new Promise((ok, non) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = non; document.head.append(s); });
let rappel = 0;
async function ecouter() { // le signal dit seulement « ça a changé » ; les données passent toujours par le serveur
  const code = L.session.code; if (canal) client.removeChannel(canal); canal = null; branche = false;
  try { if (!self.supabase) await charger('vendor/supabase.js'); client ??= self.supabase.createClient(SUPABASE_URL, SUPABASE_CLE, { auth: { persistSession: false, autoRefreshToken: false } }); } catch { return; }
  if (L.session?.code !== code) return;
  canal = client.channel('toc-' + code).on('broadcast', { event: 'maj' }, ({ payload }) => { if (L.vue && !(payload?.v <= L.vue.version)) { clearTimeout(rappel); rappel = setTimeout(() => rafraichir().catch(() => {}), 60); } }).on('broadcast', { event: 'reac' }, ({ payload }) => { if (L.vue && Number.isInteger(payload?.j) && Number.isInteger(payload?.r)) L.surReaction(payload.j, payload.r); }).subscribe(s => { branche = s === 'SUBSCRIBED'; });
}
setInterval(() => { if (L.session && L.vue && !document.hidden && Date.now() - dernier > (!branche ? 3000 : L.vue.etat?.tour === L.vue.moi ? 20000 : 7000)) rafraichir().catch(() => {}); }, 1000);
const retour = () => { if (L.session && L.vue && !document.hidden) rafraichir().catch(() => {}); };
document.addEventListener('visibilitychange', retour); addEventListener('online', retour);
