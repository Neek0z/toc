// Moteur pur : aucun affichage. Position d'un pion, vue de son joueur :
// -1 = réserve ; 0 = trou de sortie, au départ ; 1..L-1 = piste ; L = même trou, après un tour ; L+1..L+4 = couloir d'arrivée.
// Pieu = un pion dans son propre trou de sortie (0 ou L) : on ne peut ni le prendre, ni le dépasser ; seul son joueur peut l'échanger avec un Valet.
// Un coup : { type: 'avance' | 'sort', parts: [{ q, b, n, chemin, prise }] } ou { type: 'echange', de, cible, vers, retour }.
// q = propriétaire du pion déplacé (son partenaire peut le jouer à sa place), b = numéro du pion, n = cases.
import { REGLES as R } from './regles.js';
const RANGS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'], C = R.casesParJoueur;

export function melanger(t) { for (let i = t.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [t[i], t[k]] = [t[k], t[i]]; } return t; }
export const equipePossible = n => n >= 4 && n % 2 === 0;
export function nouvelle(n, lancee = false, equipe = false) {
  const L = n * C, e = { v: 3, n, L, tour: 0, manche: 0, pioche: [], donneur: 0, donne: 0, tirage: null, gagnant: -1, equipe: equipe && equipePossible(n), phase: null, dons: null, recu: null, j: Array.from({ length: n }, () => ({ billes: Array(R.billes).fill(-1), main: [] })) };
  if (lancee) for (let j = 0; j < n; j++) {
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
  const neuf = !e.manche || e.pioche.length < R.autresMains * e.n;
  if (neuf) { if (e.manche) e.donneur = ((e.donneur ?? e.n - 1) + 1) % e.n; e.donne = 0; e.pioche = []; for (let p = 0; p < R.paquets(e.n); p++) for (let s = 0; s < 4; s++) for (const r of RANGS) e.pioche.push({ r, s }); melanger(e.pioche); }
  for (const j of e.j) j.main = e.pioche.splice(0, neuf ? R.premiereMain : R.autresMains);
  e.manche++; e.donne = (e.donne ?? 1) + 1; e.donneur ??= e.n - 1; e.tour = (e.donneur + 1) % e.n; e.recu = null; if (e.equipe) { e.phase = 'echange'; e.dons = Array(e.n).fill(null); }
}

// --- équipes : le partenaire est assis en face
export const partenaire = (e, j) => e.equipe ? (j + e.n / 2) % e.n : -1;
export const rentre = (e, j) => e.j[j].billes.every(p => p > e.L);
const proprio = (e, j) => e.equipe && R.aiderPartenaire && rentre(e, j) ? partenaire(e, j) : j;
export const nbDons = e => R.dons[e.j[0].main.length] || 0;
// Donne des cartes à son partenaire. L'échange se fait quand tout le monde a choisi ; renvoie alors true
export function donner(e, j, cartes) {
  const m = e.j[j].main; if (e.phase !== 'echange' || e.dons[j] || !Array.isArray(cartes) || cartes.length !== nbDons(e) || new Set(cartes).size !== cartes.length || !cartes.every(i => Number.isInteger(i) && m[i])) throw new Error('Don impossible');
  e.dons[j] = [...cartes]; if (e.dons.some(d => !d)) return false;
  const paquets = e.dons.map((d, k) => d.map(i => e.j[k].main[i]));
  e.j.forEach((x, k) => { x.main = x.main.filter((_, i) => !e.dons[k].includes(i)); }); e.recu = paquets.map((_, k) => paquets[partenaire(e, k)]);
  e.j.forEach((x, k) => x.main.push(...e.recu[k])); e.phase = null; e.dons = null; return true;
}

// --- plateau
export const globale = (e, j, p) => (j * C + p) % e.L;
const relative = (e, j, g) => ((g - j * C + e.L) % e.L) || e.L;
export const estPieu = (e, j, b) => { const p = e.j[j].billes[b]; return p === 0 || p === e.L; };
export function occupant(e, g) {
  for (let j = 0; j < e.n; j++) for (let b = 0; b < R.billes; b++) { const p = e.j[j].billes[b]; if (p >= 0 && p <= e.L && globale(e, j, p) === g) return { j, b }; }
  return null;
}
// Tous les trajets d'un pion pour un nombre de cases (négatif = recule). Devant son couloir, il y en a parfois deux : rentrer ou repartir.
function trajets(e, q, b, cases, blocages) {
  const L = e.L, moi = e.j[q].billes, sens = Math.sign(cases), n = Math.abs(cases), out = []; if (moi[b] < 0 || (sens < 0 && moi[b] > L)) return out;
  const suivants = p => sens < 0 ? [p - 1 < 1 ? p - 1 + L : p - 1] : p === L ? (R.plusieursTours ? [L + 1, 1] : [L + 1]) : [p + 1];
  (function aller(p, k, chemin) {
    for (const s of suivants(p)) {
      let prise = null;
      if (s > L) { if (s > L + R.billes || moi.includes(s)) continue; } else {
        const o = occupant(e, globale(e, q, s));
        if (o && !(o.j === q && o.b === b)) {
          const pieu = estPieu(e, o.j, o.b), a = o.j === q, passe = k < n && !pieu && (a ? R.passerSesBilles : R.passerLesAutres);
          if (k === n && !pieu && !a) prise = o; else if (!passe) { blocages?.push({ ...o, pieu }); continue; }
        }
      }
      if (k === n) out.push({ chemin: [...chemin, s], prise }); else aller(s, k + 1, [...chemin, s]);
    }
  })(moi[b], 1, []);
  return out;
}
const copie = e => ({ ...e, j: e.j.map(x => ({ ...x, billes: [...x.billes] })) });
function poser(e, a) { if (a.prise) e.j[a.prise.j].billes[a.prise.b] = -1; e.j[a.q].billes[a.b] = a.chemin.at(-1); return e; }
// Le 7 se partage entre plusieurs pions, chacun bougeant une seule fois ; l'ordre compte, car un pion peut en libérer un autre
function partager(e, j, reste, parts, out, blocages) {
  const q = proprio(e, j);
  for (let b = 0; b < R.billes; b++) if (!parts.some(a => a.q === q && a.b === b)) for (let n = 1; n <= reste; n++) for (const t of trajets(e, q, b, n, parts.length ? null : blocages)) {
    const a = { q, b, n, ...t }; if (n === reste) out.push({ type: 'avance', parts: [...parts, a] }); else partager(poser(copie(e), a), j, reste - n, [...parts, a], out);
  }
}
// blocages (facultatif) reçoit les pions qui empêchent un coup
export function coups(e, j, carte, blocages) {
  const d = R.cartes[carte.r], out = [], L = e.L, q = proprio(e, j), moi = e.j[q].billes;
  if (d.sort) { const b = moi.indexOf(-1), o = occupant(e, globale(e, q, 0)); if (b >= 0 && (!o || o.j !== q)) out.push({ type: 'sort', parts: [{ q, b, n: 0, chemin: [0], prise: o }] }); }
  if (d.partage) partager(e, j, d.avance, [], out, blocages);
  else if (d.avance) moi.forEach((_, b) => { for (const t of trajets(e, q, b, d.avance, blocages)) out.push({ type: 'avance', parts: [{ q, b, n: d.avance, ...t }] }); });
  if (d.echange) { // tout pion sur la piste, y compris mon pieu, mais jamais le pieu d'un autre
    const P = []; e.j.forEach((x, a) => x.billes.forEach((p, b) => { if (p >= 0 && p <= L && (a === q || !estPieu(e, a, b))) P.push({ j: a, b, g: globale(e, a, p) }); }));
    P.sort((x, y) => (y.j === q) - (x.j === q));
    P.forEach((x, i) => P.slice(i + 1).forEach(y => { if (x.j !== y.j && (R.valetEntreAdverses || x.j === q)) out.push({ type: 'echange', de: { j: x.j, b: x.b }, cible: { j: y.j, b: y.b }, vers: relative(e, x.j, y.g), retour: relative(e, y.j, x.g) }); }));
  }
  return out;
}
// Que peut faire le joueur ? Sans coup possible, dit s'il jette une carte ou toute sa main, et quel pion le bloque
export function analyser(e, j) {
  const bl = [], possibles = e.j[j].main.map(c => coups(e, j, c, bl)), aucun = possibles.every(l => !l.length);
  const pieu = bl.find(b => b.pieu), par = aucun ? pieu || bl[0] || null : null;
  return { possibles, aucun, par, jette: aucun ? (pieu ? R.bloqueParPieu : R.bloqueSansPieu) : null };
}
// Déplace les pions d'un coup déjà validé, sans toucher aux cartes
export function bouger(e, j, c) {
  if (c.type === 'echange') { e.j[c.cible.j].billes[c.cible.b] = c.retour; e.j[c.de.j].billes[c.de.b] = c.vers; } else for (const a of c.parts) poser(e, a);
}
// Compte ce qui servira au résumé et au classement. prises[a][b] = nombre de pions de b mangés par a
export const bilanVide = n => ({ prises: Array.from({ length: n }, () => Array(n).fill(0)), ...Object.fromEntries(['cases', 'sorties', 'jetees', 'echanges'].map(k => [k, Array(n).fill(0)])) });
function compter(e, j, posees, c) {
  const b = e.bilan ??= bilanVide(e.n); if (!c) { b.jetees[j] += posees.length; return; } if (c.type === 'echange') { b.echanges[j]++; return; }
  for (const a of c.parts) { if (c.type === 'sort') b.sorties[j]++; else b.cases[j] += Math.abs(a.n); if (a.prise) b.prises[j][a.prise.j]++; }
}
// c = coup choisi, ou null pour jeter la carte i ; i = 'toutes' jette toute la main. Renvoie les cartes posées.
export function jouer(e, j, i, c) {
  const moi = e.j[j], posees = i === 'toutes' ? moi.main.splice(0) : moi.main.splice(i, 1);
  compter(e, j, posees, c); if (c) { bouger(e, j, c); if (rentre(e, j) && (!e.equipe || rentre(e, partenaire(e, j)))) e.gagnant = j; }
  e.tour = (j + 1) % e.n;
  if (e.gagnant < 0) { if (e.j.every(x => !x.main.length)) distribuer(e); while (!e.j[e.tour].main.length) e.tour = (e.tour + 1) % e.n; }
  return posees;
}

// --- joueurs automatiques
export function choisir(e, j) { // note chaque coup et prend le meilleur
  const a = analyser(e, j), ami = partenaire(e, j); let m = null;
  if (a.aucun) {
    if (a.jette === 'toutes') return { i: 'toutes', c: null, par: a.par };
    const v = e.j[j].main.map((x, i) => ({ i, s: (R.cartes[x.r].sort ? 50 : 0) + (R.cartes[x.r].echange ? 20 : 0) + Math.random() })).sort((x, y) => x.s - y.s); return { i: v[0].i, c: null, par: a.par };
  }
  const poids = k => k === j ? 1 : k === ami ? .8 : -.5;
  a.possibles.forEach((l, i) => l.forEach(c => {
    let s = Math.random() * 4;
    if (c.type === 'echange') for (const [x, q] of [[c.de, c.vers], [c.cible, c.retour]]) s += (q - e.j[x.j].billes[x.b]) * .6 * poids(x.j);
    else for (const x of c.parts) {
      const p = e.j[x.q].billes[x.b], q = x.chemin.at(-1);
      s += c.type === 'sort' ? 45 : (q - p) * .5; if (x.prise) s += x.prise.j === ami ? -70 : 25 + Math.max(0, e.j[x.prise.j].billes[x.prise.b]) * .4; if (q > e.L && p <= e.L) s += 50;
    }
    if (!m || s > m.s) m = { s, i, c };
  }));
  return m;
}
export function choisirDon(e, j) { // offre de quoi sortir à un partenaire coincé, sinon ses cartes les moins utiles
  const coince = q => e.j[q].billes.every(p => p < 0 || p > e.L) && e.j[q].billes.includes(-1), m = e.j[j].main, sorties = m.filter(c => R.cartes[c.r].sort).length, aide = coince(partenaire(e, j)) && (sorties > 1 || !coince(j)); let offert = false;
  return m.map((c, i) => { const d = R.cartes[c.r]; let s = Math.random() * 3 + (d.sort ? 30 : d.echange ? 12 : d.partage ? 14 : Math.abs(d.avance)); if (aide && d.sort && !offert) { offert = true; s = -10; } return { i, s }; }).sort((x, y) => x.s - y.s).slice(0, nbDons(e)).map(x => x.i);
}
