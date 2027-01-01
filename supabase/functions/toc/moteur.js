// Moteur pur : aucun affichage. Position d'un pion, vue de son joueur :
// -1 = réserve ; 0 = trou de sortie, au départ ; 1..L-1 = piste ; L = même trou, après un tour ; L+1..L+4 = couloir d'arrivée.
// Pieu = un pion dans son propre trou de sortie (0 ou L) : on ne peut ni le prendre, ni le dépasser ; seul son joueur peut l'échanger avec un Valet.
// Un coup : { type: 'avance' | 'sort', parts: [{ q, b, n, chemin, prise }] } ou { type: 'echange', de, cible, vers, retour }.
// q = propriétaire du pion déplacé (son partenaire peut le jouer à sa place, et un 5 peut bouger celui de n'importe qui), b = numéro du pion, n = cases.
import { REGLES as R, FOU, CHUTE, MODES, NIVEAUX, opt, carte, reglesPropres } from './regles.js';
const RANGS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'], C = R.casesParJoueur;

export function melanger(t) { for (let i = t.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [t[i], t[k]] = [t[k], t[i]]; } return t; }
export const equipePossible = n => n >= 4 && n % 2 === 0;
// Places autour du plateau. À deux sur un plateau de quatre, on se met face à face ; à trois, une branche reste vide
export const siege = (n, bras, j) => n === 2 && bras === 4 ? j * 2 : j;
const entree = (e, j) => e.mode === 'chute' ? j * e.L / e.n : siege(e.n, e.L / C, j) * C; // sans couloir, chacun part à égale distance
// grand : plateau normal à 2 ou 3 joueurs (sinon, une branche par joueur)
export function nouvelle(n, lancee = false, equipe = false, fou = null, grand = false, mode = 'classique', plus = {}) { // plus : { regles, niveau } choisis par les joueurs
  if (!(mode in MODES)) mode = 'classique'; if (mode === 'classique' && fouPropre(fou)) mode = 'fou'; const L = mode === 'chute' ? CHUTE.trous(n) : (grand ? Math.max(n, R.brasMin) : n) * C, e = { v: 3, n, L, mode, regles: reglesPropres(plus?.regles), niveau: Object.hasOwn(NIVEAUX, plus?.niveau ?? '') ? plus.niveau : 'normal', tour: 0, manche: 0, pioche: [], donneur: 0, donne: 0, tirage: null, gagnant: -1, equipe: equipe && equipePossible(n), phase: null, dons: null, recu: null, fou: mode === 'fou' ? fouPropre(fou) : null, tombes: [], tremble: [], dernier: null, plans: null, file: null, evt: null, pieges: [], jokers: Array(n).fill(0), perdus: Array(n).fill(null), bis: -1, j: Array.from({ length: n }, () => ({ billes: Array(R.billes).fill(-1), abris: Array(R.billes).fill(false), main: [] })) };
  if (mode === 'chute') e.j.forEach((x, j) => { x.billes = CHUTE.depart.map(d => relative(e, j, (entree(e, j) + d + L) % L)); });
  else if (opt(e, 'depart') === 'un' && !lancee) e.j.forEach(x => { x.billes[0] = 0; }); else if (lancee) for (let j = 0; j < n; j++) {
    e.j[j].billes[0] = 0;
    let p; do p = 3 + Math.random() * (L - 8) | 0; while (globale(e, j, p) % C === 0 || occupant(e, globale(e, j, p)));
    e.j[j].billes[1] = p;
  }
  e.tirage = tirer(n); e.donneur = e.tirage.at(-1).gagnant;
  distribuer(e); return e;
}
// Tirage au sort : chacun prend une carte, la plus petite l'emporte ; à égalité, les ex æquo retirent.
// Renvoie les tours successifs : [{ cartes: { joueur: carte }, gagnant }], gagnant = -1 s'il faut retirer
export const valeur = c => RANGS.indexOf(c.r) + 1;
export function tirer(n) {
  const T = [], paquet = melanger(RANGS.flatMap(r => [0, 1, 2, 3].map(s => ({ r, s })))); let en = Array.from({ length: n }, (_, j) => j);
  while (en.length > 1) { const cartes = {}; for (const j of en) cartes[j] = paquet.pop(); const m = Math.min(...en.map(j => valeur(cartes[j]))); en = en.filter(j => valeur(cartes[j]) === m); T.push({ cartes, gagnant: en.length === 1 ? en[0] : -1 }); }
  return T;
}
export const nbDonnes = n => 1 + Math.floor((52 * R.paquets(n) / n - R.premiereMain) / R.autresMains); // mains jouées avec un paquet
export function distribuer(e) {
  if (e.mode === 'chute') { effondrer(e); if (e.gagnant >= 0) return; } const joue = j => e.mode !== 'chute' || enVie(e, j) || (e.equipe && enVie(e, partenaire(e, j)));
  const main = e.mode === 'chute' ? CHUTE.cartes : R.autresMains, neuf = !e.manche || e.pioche.length < main * e.n;
  if (neuf) { if (e.manche) do e.donneur = ((e.donneur ?? e.n - 1) + 1) % e.n; while (!joue(e.donneur)); e.donne = 0; e.pioche = []; for (let p = 0; p < R.paquets(e.n); p++) for (let s = 0; s < 4; s++) for (const r of RANGS) e.pioche.push({ r, s }); melanger(e.pioche); }
  e.j.forEach((x, j) => { x.main = joue(j) ? e.pioche.splice(0, neuf && e.mode !== 'chute' ? R.premiereMain : main) : []; });
  e.manche++; e.donne = (e.donne ?? 1) + 1; e.donneur ??= e.n - 1; e.tour = (e.donneur + 1) % e.n; while (!joue(e.tour)) e.tour = (e.tour + 1) % e.n; e.recu = null; e.bis = -1; if (e.fou) { e.evt = evenement(e); if (neuf) e.pieges = poserPieges(e); }
  if (echangeDu(e)) { e.phase = 'echange'; e.dons = Array(e.n).fill(null); } else if (e.mode === 'ensemble') ouvrirPlans(e);
}

// --- Tout s'effondre : e.tremble = trous qui vont tomber, e.tombes = trous disparus, e.dernier = ce qui vient de tomber (pour l'écran)
export const enVie = (e, j) => e.j[j].billes.some(p => p >= 0);
function survivant(e) { const V = e.j.map((_, j) => j).filter(j => enVie(e, j)), camps = new Set(V.map(j => e.equipe ? j % (e.n / 2) : j)); return camps.size === 1 ? V[0] : -1; }
function effondrer(e) {
  const debout = () => Array.from({ length: e.L }, (_, g) => g).filter(g => !e.tombes.includes(g)); e.dernier = null;
  if (e.tremble.length) {
    const morts = e.j.flatMap((x, j) => x.billes.flatMap((p, b) => p >= 0 && e.tremble.includes(globale(e, j, p)) ? [{ j, b, p }] : [])), reste = e.j.reduce((t, x) => t + x.billes.filter(p => p >= 0).length, 0) - morts.length;
    if (reste) { e.tombes = [...e.tombes, ...e.tremble]; e.dernier = { trous: e.tremble, morts }; const b = e.bilan ??= bilanVide(e.n); for (const m of morts) { e.j[m.j].billes[m.b] = -1; b.chutes[m.j]++; } } else e.dernier = { trous: [], morts: [] }; // si tout le monde devait tomber, le plateau tient bon
    e.tremble = []; const g = survivant(e); if (g >= 0) { e.gagnant = g; return; }
  }
  const D = debout(), dessus = D.filter(g => occupant(e, g)); let k = Math.min(D.length - CHUTE.reste, Math.max(CHUTE.min, Math.round(e.L * CHUTE.part))); const T = new Set(); // par blocs de voisins
  while (k > 0) { const t = Math.min(k, 2 + (Math.random() * 3 | 0)), i = Math.random() < CHUTE.vise && dessus.length ? D.indexOf(auHasard(dessus)) - (Math.random() * t | 0) + D.length : Math.random() * D.length | 0; for (let a = 0; a < t; a++) { const g = D[(i + a) % D.length]; if (!T.has(g)) { T.add(g); k--; } } }
  e.tremble = [...T].sort((a, b) => a - b);
}

// --- Tous ensemble : chacun dépose un plan { i, c } (c = null pour jeter), puis tout se joue dans l'ordre des cartes
export const attendus = e => e.phase === 'plans' ? e.j.flatMap((x, j) => x.main.length && !e.plans[j] ? [j] : []) : [];
function ouvrirPlans(e) { e.phase = 'plans'; e.plans = Array(e.n).fill(null); e.file = null; e.tour = attendus(e)[0]; }
export function planifier(e, j, i, c) { // renvoie true quand tout le monde a choisi
  if (!attendus(e).includes(j) || !e.j[j].main[i]) throw new Error('Plan impossible'); e.plans[j] = { i, c, carte: e.j[j].main[i] }; if (attendus(e).length) { e.tour = attendus(e)[0]; return false; }
  const rang = j => (j - e.donneur - 1 + e.n) % e.n; e.file = e.plans.flatMap((p, j) => p ? [{ j, ...p }] : []).sort((a, b) => valeur(a.carte) - valeur(b.carte) || rang(a.j) - rang(b.j)); e.phase = 'file'; e.plans = null; e.tour = e.file[0].j; return true;
}
// Le plateau a pu changer depuis : on cherche le même coup, ou il est perdu
function retrouver(e, j, { carte, c }) {
  const L = coups(e, j, carte); if (c.type === 'echange') return L.find(x => x.type === 'echange' && [x.de, x.cible].map(y => y.j + '-' + y.b).sort().join() === [c.de, c.cible].map(y => y.j + '-' + y.b).sort().join()) || null;
  const M = L.filter(x => x.type === c.type && x.parts.length === c.parts.length && x.parts.every((a, k) => a.q === c.parts[k].q && a.b === c.parts[k].b && a.n === c.parts[k].n)), rentre = (x, k) => x.parts[k].chemin.at(-1) > e.L;
  return M.find(x => x.parts.every((_, k) => rentre(x, k) === rentre(c, k))) || null;
}
export function executer(e) { // joue le plan suivant : { j, carte, c, voulu } ; c = null si la carte est jetée, voulu = coup prévu et perdu
  const p = e.file.shift(), { j, carte } = p, m = e.j[j].main, c = p.c && retrouver(e, j, p); m.splice(p.i, 1); compter(e, j, [carte], c); if (p.c && !c && e.bilan.rates) e.bilan.rates[j]++;
  if (c) { bouger(e, j, c); if (gagne(e, j)) e.gagnant = j; } if (e.gagnant < 0) { if (e.file.length) e.tour = e.file[0].j; else if (e.j.every(x => !x.main.length)) distribuer(e); else ouvrirPlans(e); } return { j, carte, c: c || null, voulu: c ? null : p.c };
}

// --- Toc fou : réglages vérifiés, événement de la main, trous piégés
export function fouPropre(x) {
  if (!x || typeof x !== 'object') return null; const parmi = (L, T) => Object.keys(T).filter(k => Array.isArray(L) && L.includes(k));
  const f = { evenements: parmi(x.evenements, FOU.evenements), pieges: parmi(x.pieges, FOU.pieges), frequence: x.frequence in FOU.frequences ? x.frequence : 'toujours', quantite: x.quantite in FOU.quantites ? x.quantite : 'normal', vengeance: !!x.vengeance };
  return f.evenements.length || f.pieges.length || f.vengeance ? f : null;
}
const auHasard = L => L[Math.random() * L.length | 0];
// Jamais deux fois de suite le même : une « Double dose » permanente, par exemple, rendrait le couloir impossible à remplir
function evenement(e) { const L = e.fou.evenements.filter(x => x !== e.evt); return L.length && Math.random() < FOU.frequences[e.fou.frequence] ? auHasard(L) : null; }
function poserPieges(e) { // jamais sur une entrée, ni sous un pion, ni côte à côte ; les portails vont par deux
  const types = e.fou.pieges; if (!types.length) return []; const P = [], libres = melanger(Array.from({ length: e.L }, (_, g) => g).filter(g => g % C && !occupant(e, g)));
  const prendre = () => { const i = libres.findIndex(g => P.every(x => { const d = Math.abs(x.g - g); return Math.min(d, e.L - d) > 1; })); return i < 0 ? -1 : libres.splice(i, 1)[0]; }, k = Math.max(2, Math.round(e.L / C * FOU.quantites[e.fou.quantite])), ordre = melanger([...types]);
  for (let i = 0; i < k; i++) { const t = ordre[i % ordre.length], g = prendre(); if (g < 0) break; if (t !== 'portail') { P.push({ g, t }); continue; } P.push({ g, t }); const h = prendre(); if (h < 0) { P.pop(); break; } P.at(-1).vers = h; P.push({ g: h, t, vers: g }); }
  return P;
}
// Cases parcourues par une carte, selon l'événement en cours ; pour le 7, valeur d'une unité partagée
export const facteur = e => (e.evt === 'double' ? 2 : 1) * (e.evt === 'arriere' ? -1 : 1);
export const portee = (e, r) => (carte(e, r).avance || 0) * facteur(e);
// Ce que déclenche le trou où un pion s'arrête : { t, p (arrivée, -1 = réserve), prise }, ou null. Un piège n'en déclenche jamais un autre
function declencher(e, q, b, p) {
  if (!e.pieges?.length || p < 1 || p >= e.L) return null; const x = e.pieges.find(y => y.g === globale(e, q, p)); if (!x) return null;
  if (x.t === 'bouclier') return { t: x.t, p, prise: null }; if (x.t === 'trappe') return { t: x.t, p: -1, prise: null };
  const v = x.t === 'tremplin' ? Math.min(p + FOU.rebond, e.L) : relative(e, q, x.vers), o = occupant(e, globale(e, q, v)), autre = o && !(o.j === q && o.b === b);
  if (autre && (o.j === q || estPieu(e, o.j, o.b))) return null; return { t: x.t, p: v, prise: autre ? o : null }; // sortie bouchée : rien ne se passe
}
export const arrivee = a => a.effet ? a.effet.p : a.chemin.at(-1);
// Vengeance : se faire manger donne un joker. À son tour, avant de poser une carte, on peut en dépenser un
export function pouvoirs(e, j) {
  if (!e.fou?.vengeance || e.phase || e.tour !== j || e.gagnant >= 0 || !(e.jokers[j] > 0) || !e.j[j].main.length) return []; const L = [], x = e.perdus[j];
  if (e.bis !== j && e.j[j].main.length > 1) L.push({ t: 'rejouer' }); e.j.forEach((y, k) => { if (k !== j && k !== partenaire(e, j) && y.main.length) L.push({ t: 'voler', k }); });
  if (x && e.j[j].billes[x.b] === -1 && !occupant(e, globale(e, j, x.p))) L.push({ t: 'retour' }); return L;
}
export function pouvoir(e, j, x) {
  if (!pouvoirs(e, j).some(y => y.t === x.t && y.k === x.k)) throw new Error('Pouvoir impossible'); e.jokers[j]--;
  if (x.t === 'rejouer') e.bis = j; else if (x.t === 'voler') { const m = e.j[x.k].main; e.j[j].main.push(m.splice(Math.random() * m.length | 0, 1)[0]); } else { const { b, p } = e.perdus[j]; e.j[j].billes[b] = p; e.perdus[j] = null; }
}
export function choisirPouvoir(e, j) {
  const L = pouvoirs(e, j); if (!L.length) return null; const r = L.find(x => x.t === 'retour'); if (r && (e.perdus[j].p > e.L * .25 || e.j[j].billes.every(p => p < 0 || p > e.L))) return r;
  if (Math.random() > .4) return null; const v = L.filter(x => x.t === 'voler').sort((a, b) => e.j[b.k].billes.filter(p => p > e.L).length - e.j[a.k].billes.filter(p => p > e.L).length)[0]; return (e.j[j].main.length > 2 && L.find(x => x.t === 'rejouer')) || v || null;
}

// --- équipes : le partenaire est assis en face
export const partenaire = (e, j) => e.equipe ? (j + e.n / 2) % e.n : -1;
export const rentre = (e, j) => e.j[j].billes.every(p => p > e.L);
export const echangeDu = e => (e.equipe && e.mode !== 'chute' && opt(e, 'echange') === 'oui') || e.evt === 'cadeau'; // y a-t-il un échange au début de la main ?
const gagne = (e, j) => e.mode === 'chute' ? survivant(e) >= 0 : rentre(e, j) && (!e.equipe || rentre(e, partenaire(e, j))); // tous mes pions, et ceux de mon partenaire en équipe
export const proprio = (e, j) => e.equipe && (e.mode === 'chute' ? !enVie(e, j) : R.aiderPartenaire && rentre(e, j)) ? partenaire(e, j) : j;
export const nbDons = e => e.evt === 'cadeau' ? 1 : R.dons[e.j[0].main.length] || 0;
export const receveur = (e, j) => e.evt === 'cadeau' ? (j + 1) % e.n : partenaire(e, j), offrant = (e, j) => e.evt === 'cadeau' ? (j + e.n - 1) % e.n : partenaire(e, j); // qui reçoit mes cartes, qui m'en donne
// Donne des cartes à son partenaire. L'échange se fait quand tout le monde a choisi ; renvoie alors true
export function donner(e, j, cartes) {
  const m = e.j[j].main; if (e.phase !== 'echange' || e.dons[j] || !Array.isArray(cartes) || cartes.length !== nbDons(e) || new Set(cartes).size !== cartes.length || !cartes.every(i => Number.isInteger(i) && m[i])) throw new Error('Don impossible');
  e.dons[j] = [...cartes]; if (e.dons.some(d => !d)) return false;
  const paquets = e.dons.map((d, k) => d.map(i => e.j[k].main[i]));
  e.j.forEach((x, k) => { x.main = x.main.filter((_, i) => !e.dons[k].includes(i)); }); e.recu = paquets.map((_, k) => paquets[offrant(e, k)]);
  e.j.forEach((x, k) => x.main.push(...e.recu[k])); e.phase = null; e.dons = null; if (e.mode === 'ensemble') ouvrirPlans(e); return true;
}

// --- plateau
export const globale = (e, j, p) => (entree(e, j) + p) % e.L;
const relative = (e, j, g) => ((g - entree(e, j) + e.L) % e.L) || e.L;
export const auTrone = (e, p) => opt(e, 'pieu') !== 'aucun' && (p === 0 || (p === e.L && opt(e, 'pieu') === 'toujours')); // 0 = vient de sortir ; L = revenu sur son trou de départ
export const estPieu = (e, j, b) => { const p = e.j[j].billes[b]; return e.evt !== 'fragile' && (auTrone(e, p) || !!e.j[j].abris?.[b]); };
export function occupant(e, g) {
  for (let j = 0; j < e.n; j++) for (let b = 0; b < R.billes; b++) { const p = e.j[j].billes[b]; if (p >= 0 && p <= e.L && globale(e, j, p) === g) return { j, b }; }
  return null;
}
// Tous les trajets d'un pion pour un nombre de cases (négatif = recule). Devant son couloir, il y en a parfois deux : rentrer ou continuer, en avançant comme en reculant.
function trajets(e, q, b, cases, blocages) {
  const L = e.L, moi = e.j[q].billes, sens = Math.sign(cases), n = Math.abs(cases), out = [], doubler = opt(e, 'doubler'), recule = opt(e, 'reculons') === 'oui', tours = opt(e, 'tours') === 'oui'; if (moi[b] < 0 || (sens < 0 && moi[b] > L)) return out;
  const pas = p => { let g = globale(e, q, p); do g = (g + sens + L) % L; while (e.tombes.includes(g)); return relative(e, q, g); }; // dans un plateau troué, on saute par-dessus le vide
  const suivants = p => e.mode === 'chute' ? [pas(p)] : p > L ? [p + 1] : sens < 0 ? [p - 1 < 1 ? p - 1 + L : p - 1, ...(p === L && recule ? [L + 1] : [])] : p === L ? (tours ? [L + 1, 1] : [L + 1]) : [p + 1];
  (function aller(p, k, chemin) {
    for (const s of suivants(p)) {
      let prise = null;
      if (s > L) { if (s > L + R.billes || (moi.includes(s) && !(k < n && e.evt === 'saute'))) continue; } else {
        const o = occupant(e, globale(e, q, s));
        if (o && !(o.j === q && o.b === b)) {
          const pieu = estPieu(e, o.j, o.b), a = o.j === q, passe = k < n && !pieu && (e.evt === 'saute' || e.mode === 'chute' || (a ? doubler !== 'non' : doubler === 'tous'));
          if (k === n && !pieu && !a) prise = o; else if (!passe) { blocages?.push({ ...o, pieu }); continue; }
        }
      }
      if (k === n) { const effet = declencher(e, q, b, s); out.push({ chemin: [...chemin, s], prise, ...(effet && { effet }) }); } else aller(s, k + 1, [...chemin, s]);
    }
  })(moi[b], 1, []);
  return out;
}
const copie = e => ({ ...e, j: e.j.map(x => ({ ...x, billes: [...x.billes], abris: [...x.abris || []] })) });
function poser(e, a) {
  const abri = (j, b, v) => { (e.j[j].abris ??= Array(R.billes).fill(false))[b] = v; };
  for (const x of [a.prise, a.effet?.prise]) if (x) { e.j[x.j].billes[x.b] = -1; abri(x.j, x.b, false); } e.j[a.q].billes[a.b] = arrivee(a); abri(a.q, a.b, a.effet?.t === 'bouclier'); return e;
}
// Le 7 se partage entre plusieurs pions, chacun bougeant une seule fois ; l'ordre compte, car un pion peut en libérer un autre
function partager(e, j, reste, parts, out, blocages) {
  const q = proprio(e, j), f = facteur(e);
  for (let b = 0; b < R.billes; b++) if (!parts.some(a => a.q === q && a.b === b)) for (let n = 1; n <= reste; n++) for (const t of trajets(e, q, b, n * f, parts.length ? null : blocages)) {
    const a = { q, b, n: n * f, ...t }; if (n === reste) { out.push({ type: 'avance', parts: [...parts, a] }); continue; }
    const x = poser(copie(e), a); if (opt(e, 'finir') === 'libre' && gagne(x, j)) out.push({ type: 'avance', parts: [...parts, a], reste: reste - n }); else partager(x, j, reste - n, [...parts, a], out);
  }
}
// blocages (facultatif) reçoit les pions qui empêchent un coup
export function coups(e, j, x, blocages) {
  const d = carte(e, x.r), out = [], L = e.L, q = proprio(e, j), moi = e.j[q].billes;
  if (d.sort && e.mode !== 'chute') { const b = moi.indexOf(-1), o = occupant(e, globale(e, q, 0)); if (b >= 0 && (!o || (o.j !== q && !estPieu(e, o.j, o.b)))) out.push({ type: 'sort', parts: [{ q, b, n: 0, chemin: [0], prise: o }] }); }
  if (d.partage) partager(e, j, d.avance, [], out, blocages);
  else if (d.avance && !(d.autres && opt(e, 'cinq') === 'autres')) moi.forEach((_, b) => { for (const t of trajets(e, q, b, d.avance * facteur(e), blocages)) out.push({ type: 'avance', parts: [{ q, b, n: d.avance * facteur(e), ...t }] }); });
  // Le pion d'un autre : jamais un pieu, et jamais rentrer celui d'un adversaire dans son couloir
  if (d.autres) e.j.forEach((x, a) => { if (a !== q) x.billes.forEach((p, b) => { if (p < 0 || p > L || estPieu(e, a, b)) return; for (const t of trajets(e, a, b, d.avance * facteur(e))) if (a === partenaire(e, j) || t.chemin.at(-1) <= L) out.push({ type: 'avance', parts: [{ q: a, b, n: d.avance * facteur(e), ...t }] }); }); });
  if (d.echange) { // tout pion sur la piste, y compris mon pieu, mais jamais le pieu d'un autre
    const P = []; e.j.forEach((x, a) => x.billes.forEach((p, b) => { if (p >= 0 && p <= L && (a === q || !estPieu(e, a, b))) P.push({ j: a, b, g: globale(e, a, p) }); }));
    P.sort((x, y) => (y.j === q) - (x.j === q));
    P.forEach((x, i) => P.slice(i + 1).forEach(y => { if (opt(e, 'valet') === 'tous' || (x.j === q && y.j !== q)) out.push({ type: 'echange', de: { j: x.j, b: x.b }, cible: { j: y.j, b: y.b }, vers: relative(e, x.j, y.g), retour: relative(e, y.j, x.g) }); }));
  }
  return out;
}
// Que peut faire le joueur ? Sans coup possible, dit s'il jette une carte ou toute sa main, et quel pion le bloque
export function analyser(e, j) {
  const bl = [], possibles = e.j[j].main.map(c => coups(e, j, c, bl)), aucun = possibles.every(l => !l.length);
  const pieu = bl.find(b => b.pieu), par = aucun ? pieu || bl[0] || null : null;
  return { possibles, aucun, par, jette: aucun ? (e.mode === 'chute' || e.mode === 'ensemble' ? 'une' : opt(e, 'bloque') === 'mixte' ? (pieu ? 'une' : 'toutes') : opt(e, 'bloque') === 'une' ? 'une' : 'toutes') : null };
}
// Déplace les pions d'un coup déjà validé, sans toucher aux cartes
export function bouger(e, j, c) {
  if (c.type === 'echange') { e.j[c.cible.j].billes[c.cible.b] = c.retour; e.j[c.de.j].billes[c.de.b] = c.vers; for (const x of [c.cible, c.de]) if (e.j[x.j].abris) e.j[x.j].abris[x.b] = false; return; }
  if (e.fou?.vengeance) for (const a of c.parts) for (const x of [a.prise, a.effet?.prise]) if (x && x.j !== j && x.j !== partenaire(e, j)) { e.jokers[x.j] = Math.min(FOU.jokersMax, e.jokers[x.j] + 1); e.perdus[x.j] = { b: x.b, p: e.j[x.j].billes[x.b] }; }
  for (const a of c.parts) poser(e, a);
}
// Compte ce qui servira au résumé et au classement. prises[a][b] = nombre de pions de b mangés par a
export const bilanVide = n => ({ prises: Array.from({ length: n }, () => Array(n).fill(0)), ...Object.fromEntries(['cases', 'sorties', 'jetees', 'echanges', 'pieges', 'chutes', 'rates'].map(k => [k, Array(n).fill(0)])) });
function compter(e, j, posees, c) {
  const b = e.bilan ??= bilanVide(e.n); if (!c) { b.jetees[j] += posees.length; return; } if (c.type === 'echange') { b.echanges[j]++; return; }
  for (const a of c.parts) { if (c.type === 'sort') b.sorties[j]++; else b.cases[j] += Math.abs(a.n); for (const x of [a.prise, a.effet?.prise]) if (x && x.j !== j) b.prises[j][x.j]++; if (a.effet && b.pieges) b.pieges[j]++; }
}
// c = coup choisi, ou null pour jeter la carte i ; i = 'toutes' jette toute la main. Renvoie les cartes posées.
export function jouer(e, j, i, c) {
  const moi = e.j[j], posees = i === 'toutes' ? moi.main.splice(0) : moi.main.splice(i, 1);
  compter(e, j, posees, c); if (c) { bouger(e, j, c); if (gagne(e, j)) e.gagnant = e.mode === 'chute' ? survivant(e) : j; }
  if (e.mode === 'chute') e.j.forEach((x, k) => { if (!enVie(e, k) && !(e.equipe && enVie(e, partenaire(e, k)))) x.main = []; }); // éliminé : il ne joue plus
  const bis = e.bis === j && e.gagnant < 0 && moi.main.length > 0; e.bis = -1; if (bis) { e.tour = j; return posees; }
  e.tour = (j + 1) % e.n;
  if (e.gagnant < 0) { if (e.j.every(x => !x.main.length)) distribuer(e); while (e.gagnant < 0 && !e.j[e.tour].main.length) e.tour = (e.tour + 1) % e.n; }
  return posees;
}

// --- joueurs automatiques
// Tout s'effondre : vaut plus si mes pions sont vivants, à l'abri des chutes et loin devant les autres, et moins si les autres vont bien
function risque(e, j, cartes, peur = 1.1) {
  const ami = partenaire(e, j), P = e.j.flatMap((x, a) => x.billes.flatMap(p => p >= 0 ? [{ a, g: globale(e, a, p) }] : [])), nous = a => a === j || a === ami, D = []; for (let g = 0; g < e.L; g++) if (!e.tombes.includes(g)) D.push(g); const rang = new Map(D.map((g, i) => [g, i])); let s = 0;
  for (const { a, g } of P) { const sol = e.tremble.includes(g) ? (nous(a) ? (cartes ? 15 : 27) : 11) : 0; s += nous(a) ? 32 - sol : -24 + sol; if (nous(a)) for (const y of P) if (!nous(y.a)) { const d = (rang.get(g) - rang.get(y.g) + D.length) % D.length; if (d > 0 && d < 14) s -= peur; } }
  return s;
}
// Difficile : ce que vaut le plateau pour j. Compte le chemin fait, le couloir, et le risque que chaque pion soit mangé. Ne regarde jamais la main des autres
function evaluer(e, j, cartes = 1) { // cartes : ce qu'il me restera en main
  if (e.mode === 'chute') return risque(e, j, cartes, 3); const ami = partenaire(e, j), L = e.L, occ = new Int8Array(L).fill(-1), forces = Array(e.n).fill(0), nous = a => a === j || a === ami, saute = e.evt === 'saute' || opt(e, 'doubler') === 'tous'; let s = 0;
  e.j.forEach((x, a) => x.billes.forEach((p, b) => { if (p >= 0 && p <= L) occ[globale(e, a, p)] = a * 4 + b; }));
  e.j.forEach((x, a) => x.billes.forEach((p, b) => {
    if (p < 0) return; if (p > L) { forces[a] += 122 + 7 * (p - L); return; } let v = 34 + 62 * p / L; const d = L - p; if (p && d < 13) v += 9; // tout près de rentrer
    if (!estPieu(e, a, b)) { // qui peut tomber dessus ? le premier pion derrière, à 13 cases au plus, ou un 4 juste devant
      const g = globale(e, a, p); let sauf = 1; for (let k = 1; k < 14; k++) { const o = occ[(g - k + L) % L]; if (o < 0) continue; const q = o >> 2; if (q !== a && q !== partenaire(e, a) && k !== 11) sauf *= k === 7 || k === 1 || k === 13 ? .8 : .86; if (!saute) break; }
      const f = occ[(g + 4) % L]; if (f >= 0 && f >> 2 !== a && f >> 2 !== partenaire(e, a) && opt(e, 'quatre') === 'recule') sauf *= .9; v *= sauf + (1 - sauf) * .15;
    }
    forces[a] += v;
  }));
  const rivaux = e.j.map((_, a) => a).filter(a => !nous(a)), tete = Math.max(...rivaux.map(a => forces[a] + (e.equipe ? forces[partenaire(e, a)] : 0)));
  forces.forEach((f, a) => { const total = f + (e.equipe ? forces[partenaire(e, a)] : 0); s += nous(a) ? f : -f * (total >= tete - 1 ? .55 : .3) / Math.max(1, rivaux.length / 3); }); return s;
}
const apresCoup = (e, j, c) => { const x = copie(e); x.fou = null; bouger(x, j, c); return x; };
// Meilleur gain qu'une carte donnerait sur ce plateau, 0 si elle ne sert à rien
function gain(e, j, x, base, cartes = 1) { let m = 0; for (const c of coups(e, j, x).slice(0, 90)) { const y = apresCoup(e, j, c); if (gagne(y, j)) return 400; m = Math.max(m, evaluer(y, j, cartes) - base); } return m; }
function reflechir(e, j, possibles) { // note tous les coups, puis regarde ce que permettraient les cartes restantes après les meilleurs
  const L = []; possibles.forEach((l, i) => l.forEach(c => { const x = apresCoup(e, j, c); L.push({ i, c, x, s: (gagne(x, j) ? 1e6 : evaluer(x, j, e.j[j].main.length - 1)) + Math.random() }); })); L.sort((a, b) => b.s - a.s); const reste = e.j[j].main; if (L[0].s > 1e5 || reste.length < 2) return L[0];
  const vus = new Map(), T = L.filter(y => { const k = vus.get(y.i) || 0; vus.set(y.i, k + 1); return k < 3; }).slice(0, 12); // les 3 meilleurs coups de chaque carte
  for (const y of T) { const G = reste.flatMap((x, i) => i === y.i ? [] : [gain(y.x, j, x, y.s, reste.length - 2)]).sort((a, b) => b - a); y.s += G.reduce((t, g, k) => t + g * [.5, .22, .1, .05][k], 0); }
  return T.sort((a, b) => b.s - a.s)[0];
}
export function choisir(e, j) { // note chaque coup et prend le meilleur
  const a = analyser(e, j), ami = partenaire(e, j); let m = null;
  if (a.aucun) {
    if (a.jette === 'toutes') return { i: 'toutes', c: null, par: a.par };
    const v = e.j[j].main.map((x, i) => ({ i, s: e.niveau === 'facile' ? Math.random() : (carte(e, x.r).sort ? 50 : 0) + (carte(e, x.r).echange ? 20 : 0) + Math.random() })).sort((x, y) => x.s - y.s); return { i: v[0].i, c: null, par: a.par };
  }
  if (e.niveau === 'difficile') return reflechir(e, j, a.possibles); const flou = e.niveau === 'facile' ? 110 : 0;
  if (e.mode === 'chute') { a.possibles.forEach((l, i) => l.forEach(c => { const x = copie(e); bouger(x, j, c); const s = risque(x, j, e.j[j].main.length - 1) + Math.random() * (flou || 3); if (!m || s > m.s) m = { s, i, c }; })); return m; }
  const poids = k => k === j ? 1 : k === ami ? .8 : -.5;
  a.possibles.forEach((l, i) => l.forEach(c => {
    let s = Math.random() * (flou || 4);
    if (c.type === 'echange') for (const [x, q] of [[c.de, c.vers], [c.cible, c.retour]]) s += (q - e.j[x.j].billes[x.b]) * .6 * poids(x.j);
    else for (const x of c.parts) {
      const p = e.j[x.q].billes[x.b], q = arrivee(x), y = x.effet?.prise, w = x.q === proprio(e, j) ? 1 : poids(x.q), perte = o => o.j === ami || o.j === j; if (x.effet) s += ({ trappe: -30, bouclier: 12 }[x.effet.t] || 0) * w; if (y) s += perte(y) ? -70 : 25;
      s += c.type === 'sort' ? 45 : w < 0 ? Math.min(6, (q - p) * .5 * w) : (q - p) * .5 * w; if (x.prise) s += perte(x.prise) ? -70 : 25 + Math.max(0, e.j[x.prise.j].billes[x.prise.b]) * .4; if (q > e.L && p <= e.L) s += 50;
    }
    if (c.parts && c.type === 'avance' && (c.reste || c.parts.some(x => arrivee(x) > e.L)) && gagne(c.parts.reduce(poser, copie(e)), j)) s += 1000;
    if (!m || s > m.s) m = { s, i, c };
  }));
  return m;
}
export function choisirDon(e, j) { // offre de quoi sortir à un partenaire coincé, sinon ses cartes les moins utiles
  const coince = q => e.j[q].billes.every(p => p < 0 || p > e.L) && e.j[q].billes.includes(-1), m = e.j[j].main, sorties = m.filter(c => carte(e, c.r).sort).length, aide = e.evt !== 'cadeau' && coince(partenaire(e, j)) && (sorties > 1 || !coince(j)); let offert = false;
  if (e.niveau === 'facile') return melanger([...m.keys()]).slice(0, nbDons(e));
  if (e.niveau === 'difficile') { const b = evaluer(e, j), p = e.evt === 'cadeau' ? -1 : partenaire(e, j), bp = p < 0 ? 0 : evaluer(e, p), vaut = (k, x, base) => gain(e, k, x, base) + (carte(e, x.r).sort ? 14 : 0); return m.map((x, i) => ({ i, s: vaut(j, x, b) - (p < 0 ? 0 : vaut(p, x, bp) * .9) + Math.random() })).sort((x, y) => x.s - y.s).slice(0, nbDons(e)).map(x => x.i); } // le plateau est public : on donne ce qui sert plus à l'autre qu'à soi
  return m.map((c, i) => { const d = carte(e, c.r); let s = Math.random() * 3 + (d.sort ? 30 : d.echange ? 12 : d.partage ? 14 : Math.abs(d.avance)); if (aide && d.sort && !offert) { offert = true; s = -10; } return { i, s }; }).sort((x, y) => x.s - y.s).slice(0, nbDons(e)).map(x => x.i);
}
