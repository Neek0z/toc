// Soirée : plusieurs parties à la suite, le premier à « but » victoires l'emporte. Sert aussi au serveur.
import { MODES } from './regles.js';
export const BUTS = [2, 3, 5];
export const butPropre = x => BUTS.includes(Number(x)) ? Number(x) : null;
const camp = (s, j) => s.equipe ? j % (s.victoires.length / 2) : j;
export const ouvrir = (but, n, equipe) => ({ but, equipe: !!equipe, victoires: Array(n).fill(0), manches: [], champion: -1 }); // manches : [{ mode, j }], j = gagnant
export const enCours = s => !!s && s.champion < 0;
export function clore(s, e) { // ajoute la partie qui vient de finir
  if (!enCours(s) || e.gagnant < 0) return s; const c = camp(s, e.gagnant); s.victoires.forEach((_, j) => { if (camp(s, j) === c) s.victoires[j]++; });
  s.manches.push({ mode: e.mode || 'classique', j: e.gagnant }); if (s.victoires[e.gagnant] >= s.but) s.champion = e.gagnant; return s;
}
// Classement : un rang par joueur, ou par équipe. [{ J: [joueurs], k: victoires, rang }]
export function rangs(s) {
  const L = s.victoires.flatMap((k, j) => camp(s, j) === j ? [{ J: s.equipe ? [j, j + s.victoires.length / 2] : [j], k }] : []).sort((a, b) => b.k - a.k); return L.map(x => ({ ...x, rang: 1 + L.filter(y => y.k > x.k).length }));
}
// Mode au hasard : parmi les moins joués, jamais deux fois de suite le même
export function tirerMode(vus = []) {
  const T = Object.keys(MODES), fois = m => vus.filter(x => x === m).length, L = T.filter(m => m !== vus.at(-1)), min = Math.min(...L.map(fois)), C = L.filter(m => fois(m) === min); return C[Math.random() * C.length | 0];
}
