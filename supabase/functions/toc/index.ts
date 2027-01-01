// Arbitre des parties en ligne : lui seul mélange, distribue, valide les coups et fait jouer les places automatiques.
// Appel : POST { action, code?, jeton?, ... }  ->  { vue } ou { erreur }
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { analyser, attendus, choisir, choisirDon, choisirPouvoir, donner, executer, fouPropre, jouer, nouvelle, planifier, pouvoir } from './moteur.js';
import { FOU_DEPART, MODES, NIVEAUX, REGLES, reglesPropres, VERSION } from './regles.js';
import { butPropre, clore, enCours, ouvrir, tirerMode } from './soiree.js';
import { classement, memeNom, resultat } from './classement.js';

const ENTETES = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const LETTRES = 'ABCDEFGHJKLMNPRSTUVWXYZ', PRENOMS = ['Jean', 'Paul', 'Léa', 'Zoé', 'Hugo', 'Nina', 'Max', 'Lina'];
const ATTENTE = Number(Deno.env.get('TOC_ATTENTE') ?? 40), GARDES = 80; // secondes avant de pouvoir jouer pour un absent ; coups conservés
class Refus extends Error {}
type Siege = { nom: string; formes: Record<string, string>; cle: string | null; absent?: boolean; hote?: boolean };
// deno-lint-ignore no-explicit-any
type Partie = { code: string; statut: string; n: number; equipe: boolean; fou: any; mode: string; options: any; soiree: any; grand: boolean; groupe: { code: string; nom: string } | null; sieges: Siege[]; etat: any; coups: any[]; seq: number; version: number; maj: string };

function cleSecrete() { // nouvelles clés d'abord, ancienne clé service_role en secours
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'); const v = k.default ?? Object.values(k)[0]; if (v) return v as string; } catch { /* format inattendu */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}
const base = createClient(Deno.env.get('SUPABASE_URL')!, cleSecrete(), { auth: { persistSession: false, autoRefreshToken: false } });
const table = () => base.from('toc_parties');

const hasard = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const empreinte = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const nomPropre = (x: unknown, max = 12, vide = 'Il faut un prénom') => { const t = String(x ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max).trim(); if (!t) throw new Refus(vide); return t; };
const formesPropres = (x: unknown) => Object.fromEntries(Object.entries(x && typeof x === 'object' ? x : {}).filter(([k, v]) => /^[a-z]{1,16}$/.test(k) && typeof v === 'string' && /^[a-z]{1,16}$/.test(v)).slice(0, 12)) as Record<string, string>;
const modePropre = (x: unknown) => (typeof x === 'string' && Object.keys(MODES).includes(x) ? x : 'classique');
const choixMode = (x: unknown) => (x === 'hasard' ? 'hasard' : modePropre(x)); // mode demandé ; « hasard » est tiré au début de chaque partie
const fouPour = (mode: string, x: unknown) => (mode === 'fou' || mode === 'hasard' ? fouPropre(x) : null);
// Réglages de la table : règles changées, force des joueurs automatiques, victoires à atteindre pour une soirée
// deno-lint-ignore no-explicit-any
const optionsPropres = (x: any) => ({ regles: reglesPropres(x?.regles), niveau: typeof x?.niveau === 'string' && Object.hasOwn(NIVEAUX, x.niveau) ? x.niveau : 'normal', but: butPropre(x?.but) });
const vide = (): Siege => ({ nom: '', formes: {}, cle: null }), presents = (p: Partie) => p.sieges.filter((s) => s.cle).length;
const hoteDe = (p: Partie) => { const j = p.sieges.findIndex((s) => s.cle && s.hote); return j >= 0 ? j : p.sieges.findIndex((s) => s.cle); };
const nomLibre = (p: Partie, nom: string, moi = -1) => { if (p.sieges.some((s, j) => j !== moi && s.cle && memeNom(s.nom) === memeNom(nom))) throw new Refus(`Il y a déjà ${nom} dans la partie : ajoute une lettre`); return nom; };
const automatique = (p: Partie, j: number) => !p.sieges[j]?.cle || !!p.sieges[j].absent;

// Ce qu'un joueur a le droit de voir : sa main, et seulement le nombre de cartes des autres
function vue(p: Partie, moi: number, depuis = -1) {
  const e = p.etat;
  return {
    code: p.code, statut: p.statut, n: p.n, equipe: p.equipe, fou: p.fou ?? null, mode: choixMode(p.mode), options: optionsPropres(p.options), soiree: p.soiree ?? null, grand: p.grand !== false, groupe: p.groupe ?? null, version: p.version, seq: p.seq, moi, hote: hoteDe(p),
    sieges: p.sieges.map((s) => ({ nom: s.nom, formes: s.formes, humain: !!s.cle, absent: !!s.absent })),
    etat: e && { v: e.v, n: e.n, L: e.L, tour: e.tour, manche: e.manche, donneur: e.donneur ?? null, donne: e.donne ?? null, fou: e.fou ?? null, mode: e.mode ?? 'classique', regles: e.regles ?? null, tombes: e.tombes ?? [], tremble: e.tremble ?? [], plans: e.plans?.map((x: unknown) => !!x) ?? null, evt: e.evt ?? null, pieges: e.pieges ?? [], jokers: e.jokers ?? null, perdus: e.perdus ?? null, bis: e.bis ?? -1, gagnant: e.gagnant, equipe: !!e.equipe, phase: e.phase ?? null, dons: e.dons?.map((x: unknown) => !!x) ?? null, monDon: e.dons?.[moi] ?? null, recu: e.recu?.[moi] ?? null, pioche: e.pioche.length, bilan: p.statut === 'fini' ? e.bilan ?? null : null, main: e.j[moi].main, j: e.j.map((x: any) => ({ billes: x.billes, abris: x.abris ?? null, cartes: x.main.length, ...(e.evt === 'table' ? { main: x.main } : {}) })) }, // « Cartes sur table » : seul cas où les mains sont montrées
    coups: p.coups.filter((c) => c.s > depuis),
  };
}
// Joue un tour et l'enregistre pour que chaque téléphone puisse l'animer
// deno-lint-ignore no-explicit-any
function tour(p: Partie, j: number, i: number | 'toutes', c: any, auto: boolean) {
  const e = p.etat, manche = e.manche, dernier = e.dernier, par = c ? null : analyser(e, j).par, cartes = jouer(e, j, i, c);
  p.coups.push({ s: ++p.seq, j, c, cartes, par, auto, donne: e.manche > manche && e.gagnant < 0 ? Math.max(...e.j.map((x: any) => x.main.length)) : 0, donneur: e.donneur, num: e.donne, ...(e.manche > manche ? { evt: e.evt ?? null, pieges: e.pieges ?? [] } : {}), ...(e.mode === 'chute' && e.dernier !== dernier ? { chute: { dernier: e.dernier, tombes: e.tombes, tremble: e.tremble } } : {}) });
  p.coups = p.coups.slice(-GARDES); if (e.gagnant >= 0) p.statut = 'fini';
}
// Mode « Tous ensemble » : les cartes sont retournées, puis chaque plan est joué ou perdu
function derouler(p: Partie) {
  const e = p.etat; p.coups.push({ s: ++p.seq, plans: e.file.map((x: any) => ({ j: x.j, carte: x.carte })) });
  while (e.phase === 'file' && e.gagnant < 0) {
    const manche = e.manche, f = e.file[0], par = f.c ? null : analyser(e, f.j).par, x = executer(e), donne = e.manche > manche && e.gagnant < 0;
    p.coups.push({ s: ++p.seq, j: x.j, c: x.c, cartes: [x.carte], par, rate: !!x.voulu, donne: donne ? Math.max(...e.j.map((y: any) => y.main.length)) : 0, donneur: e.donneur, num: e.donne, ...(donne ? { evt: null, pieges: [] } : {}) }); if (donne) break;
  }
  p.coups = p.coups.slice(-GARDES); if (e.gagnant >= 0) p.statut = 'fini';
}
const deposer = (p: Partie, j: number) => { const r = choisir(p.etat, j)!; planifier(p.etat, j, r.i === 'toutes' ? 0 : r.i as number, r.c); };
function avancer(p: Partie) { // fait jouer les places automatiques jusqu'à ce qu'on attende une personne présente
  if (p.statut !== 'jeu' || p.sieges.every((_, j) => automatique(p, j))) return;
  while (p.statut === 'jeu') {
    const e = p.etat;
    if (e.phase === 'echange') {
      for (let j = 0; j < p.n && e.phase; j++) if (!e.dons[j] && automatique(p, j)) donner(e, j, choisirDon(e, j));
      if (e.phase) return; signalerEchange(p); continue;
    }
    if (e.phase === 'file') { derouler(p); continue; }
    if (e.phase === 'plans') { for (const j of attendus(e)) if (automatique(p, j)) deposer(p, j); if (e.phase === 'plans') return; continue; }
    if (!automatique(p, e.tour)) return; const j = e.tour, w = choisirPouvoir(e, j); if (w) { utiliser(p, j, w); continue; } const r = choisir(e, j)!; tour(p, j, r.i as number, r.c, true);
  }
}
const utiliser = (p: Partie, j: number, x: { t: string; k?: number }) => { pouvoir(p.etat, j, x); p.coups.push({ s: ++p.seq, j, pouvoir: x }); p.coups = p.coups.slice(-GARDES); };
const signalerEchange = (p: Partie) => { p.coups.push({ s: ++p.seq, troc: true }); p.coups = p.coups.slice(-GARDES); };
// deno-lint-ignore no-explicit-any
function commencer(p: Partie) {
  const pris = new Set(p.sieges.map((s) => s.nom)), libres = PRENOMS.filter((x) => !pris.has(x));
  p.sieges.forEach((s, j) => { delete s.absent; if (!s.nom) s.nom = libres.shift() ?? 'Auto ' + (j + 1); }); 
  const o = optionsPropres(p.options), vus = p.soiree ? p.soiree.manches.map((m: { mode: string }) => m.mode) : p.etat ? [p.etat.mode] : [], mode = p.mode === 'hasard' ? tirerMode(vus) : modePropre(p.mode);
  if (!o.but) p.soiree = null; else if (!enCours(p.soiree) || p.soiree.but !== o.but || p.soiree.victoires.length !== p.n) p.soiree = ouvrir(o.but, p.n, p.equipe);
  p.etat = nouvelle(p.n, REGLES.departLance, p.equipe, mode !== 'fou' ? null : p.mode === 'hasard' ? p.fou ?? FOU_DEPART : p.fou, p.grand !== false, mode, { regles: o.regles, niveau: o.niveau }); p.etat.qui = p.sieges.map((s) => (s.cle ? s.nom : null)); p.coups = [{ s: ++p.seq, debut: true, tirage: p.etat.tirage, donneur: p.etat.donneur, num: p.etat.donne, evt: p.etat.evt, pieges: p.etat.pieges, tremble: p.etat.tremble, billes: p.etat.j.map((x: any) => [...x.billes]), donne: Math.max(...p.etat.j.map((x: any) => x.main.length)) }]; p.statut = 'jeu'; avancer(p);
}

function taille(p: Partie, n: number) { // change le nombre de places sans perdre personne ; en équipe, toujours 4, 6 ou 8
  const min = Math.max(p.equipe ? 4 : 2, presents(p)); n = Math.min(8, Math.max(min, n)); if (p.equipe && n % 2) n += 1;
  const trop = p.sieges.slice(n).filter((s) => s.cle); p.sieges = p.sieges.slice(0, n); while (p.sieges.length < n) p.sieges.push(vide());
  for (const s of trop) p.sieges[p.sieges.findIndex((x) => !x.cle)] = s; p.n = n;
}
async function diffuser(p: Partie, event: string, payload: unknown) { // message bref à tous les téléphones de la partie
  const cle = cleSecrete(), entetes: Record<string, string> = { apikey: cle, 'Content-Type': 'application/json' }; if (cle.startsWith('ey')) entetes.Authorization = 'Bearer ' + cle;
  try {
    const x = await fetch(Deno.env.get('SUPABASE_URL') + '/realtime/v1/api/broadcast', { method: 'POST', headers: entetes, signal: AbortSignal.timeout(1500), body: JSON.stringify({ messages: [{ topic: 'toc-' + p.code, event, payload, private: false }] }) });
    if (!x.ok) console.warn('signal refusé', x.status, await x.text());
  } catch (x) { console.warn('signal non envoyé', String(x)); } // sans gravité : les téléphones vérifient aussi d'eux-mêmes
}
const prevenir = (p: Partie) => diffuser(p, 'maj', { v: p.version }); // simple signal « ça a changé », sans aucune donnée de jeu
async function lire(code: unknown) {
  if (typeof code !== 'string' || !/^[A-Z]{5}$/.test(code)) throw new Refus('Ce code ne correspond à aucune partie');
  const { data, error } = await table().select('*').eq('code', code).maybeSingle(); if (error) throw error;
  if (!data) throw new Refus('Ce code ne correspond à aucune partie'); return data as Partie;
}
// Partie finie : son résultat rejoint le classement du groupe, si au moins deux personnes jouaient
async function enregistrer(p: Partie) {
  const qui = p.etat.qui; if (!p.groupe || !p.etat.bilan || !qui || qui.filter(Boolean).length < 2) return;
  const { error } = await base.from('toc_resultats').insert({ groupe: p.groupe.code, equipe: !!p.etat.equipe, fou: !!p.etat.fou, mode: modePropre(p.etat.mode), joueurs: resultat(p.etat, qui) }); if (error) console.error('résultat non enregistré', error);
}
async function lireGroupe(code: unknown) {
  const { data, error } = typeof code === 'string' && /^[A-Z]{6}$/.test(code) ? await base.from('toc_groupes').select('code,nom').eq('code', code).maybeSingle() : { data: null, error: null };
  if (error) throw error; if (!data) throw new Refus("Ce groupe n'existe pas"); return data as { code: string; nom: string };
}
const tirer = (k: number) => Array.from({ length: k }, () => LETTRES[hasard(LETTRES.length)]).join('');
const derniers = new Map<string, number>(); // dernière réaction de chaque joueur, pour éviter les rafales
// Lit, modifie, réécrit ; recommence si quelqu'un a écrit entre-temps
async function modifier(code: unknown, f: (p: Partie) => unknown) {
  for (let essai = 0; essai < 6; essai++) {
    const p = await lire(code), avant = p.version, statut = p.statut; if ((await f(p)) === false) return p; p.version++; if (statut === 'jeu' && p.statut === 'fini' && p.soiree) clore(p.soiree, p.etat);
    const { data, error } = await table().update({ statut: p.statut, n: p.n, equipe: p.equipe, fou: p.fou ?? null, mode: choixMode(p.mode), options: optionsPropres(p.options), soiree: p.soiree ?? null, grand: p.grand !== false, groupe: p.groupe ?? null, sieges: p.sieges, etat: p.etat, coups: p.coups, seq: p.seq, version: p.version, maj: new Date().toISOString() }).eq('code', p.code).eq('version', avant).select('code');
    if (error) throw error; if (data.length) { if (statut === 'jeu' && p.statut === 'fini') await enregistrer(p); await prevenir(p); return p; }
    await new Promise((ok) => setTimeout(ok, 30 + hasard(120)));
  }
  throw new Refus('Trop de monde en même temps, réessaie');
}

// deno-lint-ignore no-explicit-any
async function traiter(d: any) {
  if (d.regles !== VERSION) throw new Refus('Le jeu a été mis à jour : recharge la page');
  const cle = typeof d.jeton === 'string' && d.jeton.length > 20 && d.jeton.length < 100 ? await empreinte(d.jeton) : null;
  const place = (p: Partie) => { const j = cle ? p.sieges.findIndex((s) => s.cle === cle) : -1; if (j < 0) throw new Refus('Tu ne fais pas partie de cette partie'); return j; };
  const depuis = Number.isInteger(d.depuis) ? d.depuis : -1;
  const agir = async (f: (p: Partie, j: number) => unknown) => { const p = await modifier(d.code, (q) => f(q, place(q))); return { vue: vue(p, place(p), depuis) }; };
  const hoteSeul = (p: Partie, j: number) => { if (j !== hoteDe(p)) throw new Refus("Seul l'hôte peut faire ça"); }, enMain = (p: Partie, j: number) => { if (p.statut !== 'jeu') throw new Refus('La partie est finie'); delete p.sieges[j].absent; }, dansSalon = (p: Partie) => { if (p.statut !== 'salon') throw new Refus('La partie a déjà commencé'); };

  switch (d.action) {
    case 'creer': {
      const nom = nomPropre(d.nom), n = Math.min(8, Math.max(2, Number(d.n) | 0 || 4)), jeton = crypto.randomUUID() + crypto.randomUUID();
      await table().delete().lt('maj', new Date(Date.now() - 14 * 864e5).toISOString());
      const { count } = await table().select('code', { count: 'exact', head: true }).gt('cree', new Date(Date.now() - 36e5).toISOString()); if ((count ?? 0) > 300) throw new Refus('Trop de parties créées, réessaie dans une heure');
      const groupe = d.groupe ? await lireGroupe(d.groupe).catch((x) => { if (x instanceof Refus) return null; throw x; }) : null;
      const sieges: Siege[] = Array.from({ length: n }, vide); sieges[0] = { nom, formes: formesPropres(d.formes), cle: await empreinte(jeton), hote: true };
      for (let k = 0; k < 8; k++) {
        const code = tirer(5), { data, error } = await table().insert({ code, n, sieges, groupe, fou: fouPour(d.mode, d.fou), mode: choixMode(d.mode), options: optionsPropres(d.options), grand: d.grand !== false }).select().single();
        if (!error) return { jeton, vue: vue(data as Partie, 0) }; if (error.code !== '23505') throw error;
      }
      throw new Refus('Réessaie');
    }
    case 'rejoindre': {
      const nom = nomPropre(d.nom), jeton = crypto.randomUUID() + crypto.randomUUID(), neuve = await empreinte(jeton); let deja = false;
      const p = await modifier(d.code, (q) => {
        if (cle && q.sieges.some((s) => s.cle === cle)) { deja = true; return false; }
        dansSalon(q); nomLibre(q, nom); let k = q.sieges.findIndex((s) => !s.cle);
        if (k < 0) { if (q.n + (q.equipe ? 2 : 1) > 8) throw new Refus('La partie est complète'); k = q.n; taille(q, q.n + (q.equipe ? 2 : 1)); }
        q.sieges[k] = { nom, formes: formesPropres(d.formes), cle: neuve };
      });
      return deja ? { vue: vue(p, place(p)) } : { jeton, vue: vue(p, p.sieges.findIndex((s) => s.cle === neuve)) };
    }
    case 'etat': { const p = await lire(d.code); return { vue: vue(p, place(p), depuis) }; }
    case 'profil': return agir((p, j) => { dansSalon(p); p.sieges[j].nom = nomLibre(p, nomPropre(d.nom), j); p.sieges[j].formes = formesPropres(d.formes); });
    case 'nombre': return agir((p, j) => { hoteSeul(p, j); dansSalon(p); taille(p, Number(d.n) | 0); });
    case 'format': return agir((p, j) => { hoteSeul(p, j); dansSalon(p); p.equipe = !!d.equipe; taille(p, p.n); });
    case 'mode': return agir((p, j) => { hoteSeul(p, j); dansSalon(p); p.mode = choixMode(d.mode); p.fou = fouPour(p.mode, d.fou); if (d.options) p.options = optionsPropres(d.options); });
    case 'plateau': return agir((p, j) => { hoteSeul(p, j); dansSalon(p); p.grand = !!d.grand; }); // compte seulement à 2 ou 3 joueurs
    case 'grouper': { const g = d.groupe ? await lireGroupe(d.groupe) : null; return agir((p, j) => { hoteSeul(p, j); dansSalon(p); p.groupe = g; }); }
    case 'reagir': { // un numéro de réaction, jamais de texte libre ; rien n'est gardé
      const r = Number(d.r); if (!Number.isInteger(r) || r < 0 || r > 31) throw new Refus('Réaction inconnue'); const p = await lire(d.code), j = place(p), t = Date.now();
      if (t - (derniers.get(cle!) ?? 0) < 1200) return { ok: false }; if (derniers.size > 2000) derniers.clear(); derniers.set(cle!, t); await diffuser(p, 'reac', { j, r }); return { ok: true };
    }
    case 'groupe-creer': {
      const nom = nomPropre(d.nom, 24, 'Donne un nom au groupe'), { count } = await base.from('toc_groupes').select('code', { count: 'exact', head: true }).gt('cree', new Date(Date.now() - 36e5).toISOString()); if ((count ?? 0) > 100) throw new Refus('Trop de groupes créés, réessaie dans une heure');
      for (let k = 0; k < 8; k++) { const code = tirer(6), { error } = await base.from('toc_groupes').insert({ code, nom }); if (!error) return { groupe: { code, nom } }; if (error.code !== '23505') throw error; }
      throw new Refus('Réessaie');
    }
    case 'groupe-voir': {
      const groupe = await lireGroupe(d.groupe), { data, error } = await base.from('toc_resultats').select('joueurs,mode').eq('groupe', groupe.code).order('id', { ascending: false }).limit(1000); if (error) throw error;
      const R = data as { joueurs: any[]; mode: string }[], de = (m: string) => classement(R.filter((x) => (x.mode ?? 'classique') === m)); return { groupe, classement: de('classique'), fou: de('fou'), chute: de('chute'), ensemble: de('ensemble') };
    }
    case 'place': return agir((p, j) => { // prend une autre place ; si elle est occupée, les deux joueurs permutent
      dansSalon(p); const k = Number(d.k); if (!Number.isInteger(k) || !p.sieges[k] || k === j) return false; [p.sieges[j], p.sieges[k]] = [p.sieges[k], p.sieges[j]]; });
    case 'demarrer': return agir((p, j) => { hoteSeul(p, j); dansSalon(p); commencer(p); });
    case 'rejouer': return agir((p, j) => { hoteSeul(p, j); if (p.statut !== 'fini') throw new Refus("La partie n'est pas finie"); commencer(p); });
    case 'jouer': return agir((p, j) => {
      if (p.statut !== 'jeu' || p.etat.phase || p.etat.tour !== j) throw new Refus("Ce n'est pas ton tour"); if (d.seq !== p.seq) throw new Refus('Le plateau a changé');
      const a = analyser(p.etat, j); delete p.sieges[j].absent;
      if (a.aucun) { const i = a.jette === 'toutes' ? 'toutes' : Number(d.i); if (i !== 'toutes' && !p.etat.j[j].main[i]) throw new Refus('Carte inconnue'); tour(p, j, i, null, false); }
      else { const c = a.possibles[Number(d.i)]?.[Number(d.k)]; if (!c) throw new Refus("Ce coup n'est pas possible"); tour(p, j, Number(d.i), c, false); }
      avancer(p);
    });
    case 'pouvoir': return agir((p, j) => {
      enMain(p, j); if (p.etat.phase || p.etat.tour !== j) throw new Refus("Ce n'est pas ton tour"); if (d.seq !== p.seq) throw new Refus('Le plateau a changé');
      const x = { t: String(d.t), ...(d.t === 'voler' ? { k: Number(d.k) } : {}) }; try { utiliser(p, j, x); } catch { throw new Refus("Ce joker n'est pas possible"); }
    });
    case 'donner': return agir((p, j) => {
      enMain(p, j); const e = p.etat; if (e.phase !== 'echange' || e.manche !== d.manche || e.dons[j]) throw new Refus("Il n'y a rien à donner maintenant");
      let fini; try { fini = donner(e, j, d.cartes); } catch { throw new Refus('Choisis les cartes à donner'); } if (fini) signalerEchange(p); avancer(p);
    });
    case 'planifier': return agir((p, j) => { // un coup préparé en secret ; personne ne le voit avant que tout le monde ait choisi
      enMain(p, j); const e = p.etat; if (!attendus(e).includes(j) || e.manche !== d.manche || e.j[j].main.length !== d.cartes) throw new Refus('Ton coup est déjà parti');
      const a = analyser(e, j), i = Number(d.i), c = a.aucun ? null : a.possibles[i]?.[Number(d.k)]; if (!e.j[j].main[i] || (!a.aucun && !c)) throw new Refus("Ce coup n'est pas possible"); planifier(e, j, i, c); avancer(p);
    });
    case 'remplacer': return agir((p, j) => { // quelqu'un ne répond plus : sa place devient automatique jusqu'à son retour
      const e = p.etat; if (p.statut !== 'jeu') return false;
      const L = (e.phase === 'echange' ? p.sieges.map((_, k) => k).filter((k) => !e.dons[k]) : e.phase === 'plans' ? attendus(e) : [e.tour]).filter((k) => k !== j && !automatique(p, k)); if (!L.length) return false;
      if (Date.now() - Date.parse(p.maj) < ATTENTE * 1000) throw new Refus('Laisse-lui encore un peu de temps'); for (const k of L) p.sieges[k].absent = true; avancer(p);
    });
    case 'revenir': return agir((p, j) => { if (!p.sieges[j].absent) return false; delete p.sieges[j].absent; avancer(p); });
    case 'quitter': { await modifier(d.code, (p) => { const j = place(p); delete p.sieges[j].hote; if (p.statut === 'salon') p.sieges[j] = vide(); else { p.sieges[j].cle = null; delete p.sieges[j].absent; avancer(p); } }); return { ok: true }; }
    default: throw new Refus('Action inconnue');
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: ENTETES });
  const repondre = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...ENTETES, 'Content-Type': 'application/json' } });
  try {
    const t = await req.text(); if (t.length > 4000) return repondre({ erreur: 'Demande trop longue' }, 400);
    return repondre(await traiter(JSON.parse(t || '{}')));
  } catch (x) {
    if (x instanceof Refus) return repondre({ erreur: x.message }, 400);
    console.error(x); return repondre({ erreur: 'Le serveur a eu un problème, réessaie' }, 500);
  }
});
