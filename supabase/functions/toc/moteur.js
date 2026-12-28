// Moteur pur : aucun affichage. Position d'une bille, vue de son joueur :
// -1 = réserve ; 0 = trou de sortie, au départ ; 1..L-1 = piste ; L = même trou, après un tour ; L+1..L+4 = couloir d'arrivée.
// Pieu = une bille dans son propre trou de sortie (0 ou L) : on ne peut ni la prendre, ni la dépasser ; seul son joueur peut l'échanger avec un Valet.
import { REGLES as R } from './regles.js';
const RANGS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'], C = R.casesParJoueur;

export function melanger(t) { for (let i = t.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [t[i], t[k]] = [t[k], t[i]]; } return t; }
export function nouvelle(n, lancee = false) {
  const L = n * C, e = { v: 2, n, L, tour: 0, manche: 0, pioche: [], gagnant: -1, j: Array.from({ length: n }, () => ({ billes: Array(R.billes).fill(-1), main: [] })) };
  if (lancee) for (let j = 0; j < n; j++) {
    e.j[j].billes[0] = 0;
    let p; do p = 3 + Math.random() * (L - 8) | 0; while (globale(e, j, p) % C === 0 || occupant(e, globale(e, j, p)));
    e.j[j].billes[1] = p;
  }
  distribuer(e); return e;
}
export function distribuer(e) {
  const k = e.manche % R.distributions.length;
  if (!k) { e.pioche = []; for (let p = 0; p < R.paquets(e.n); p++) for (let s = 0; s < 4; s++) for (const r of RANGS) e.pioche.push({ r, s }); melanger(e.pioche); }
  for (const j of e.j) j.main = e.pioche.splice(0, R.distributions[k]);
  e.manche++;
}
export const globale = (e, j, p) => (j * C + p) % e.L;
const relative = (e, j, g) => ((g - j * C + e.L) % e.L) || e.L;
export const estPieu = (e, j, b) => { const p = e.j[j].billes[b]; return p === 0 || p === e.L; };
export function occupant(e, g) {
  for (let j = 0; j < e.n; j++) for (let b = 0; b < R.billes; b++) { const p = e.j[j].billes[b]; if (p >= 0 && p <= e.L && globale(e, j, p) === g) return { j, b }; }
  return null;
}
// blocages (facultatif) reçoit les billes qui empêchent un coup
export function coups(e, j, carte, blocages) {
  const d = R.cartes[carte.r], moi = e.j[j], out = [], L = e.L;
  moi.billes.forEach((p, b) => {
    if (p < 0) {
      if (d.sort && !out.some(c => c.type === 'sort')) { const o = occupant(e, globale(e, j, 0)); if (!o || o.j !== j) out.push({ type: 'sort', b, chemin: [0], prise: o }); }
      return;
    }
    if (d.avance && (d.avance > 0 || p <= L)) {
      const sens = Math.sign(d.avance), n = Math.abs(d.avance), chemin = []; let q = p, ok = true, prise = null;
      for (let k = 1; k <= n && ok; k++) {
        q += sens; if (sens < 0 && q < 1) q += L;
        if (q > L + R.billes) ok = false;
        else if (q > L) ok = !moi.billes.includes(q);
        else {
          const o = occupant(e, globale(e, j, q));
          if (o && !(o.j === j && o.b === b)) {
            const pieu = estPieu(e, o.j, o.b);
            if (pieu) ok = false; else if (k === n) { if (o.j === j) ok = false; else prise = o; } else if (o.j === j ? !R.passerSesBilles : !R.passerLesAutres) ok = false;
            if (!ok) blocages?.push({ ...o, pieu });
          }
        }
        chemin.push(q);
      }
      if (ok) out.push({ type: 'avance', b, chemin, prise });
    }
  });
  if (d.echange) { // tout pion sur la piste, y compris mon pieu, mais jamais le pieu d'un autre
    const P = []; e.j.forEach((x, a) => x.billes.forEach((p, b) => { if (p >= 0 && p <= L && (a === j || !estPieu(e, a, b))) P.push({ j: a, b, p, g: globale(e, a, p) }); }));
    P.sort((x, y) => (y.j === j) - (x.j === j));
    P.forEach((x, i) => P.slice(i + 1).forEach(y => { if (x.j !== y.j && (R.valetEntreAdverses || x.j === j)) out.push({ type: 'echange', de: { j: x.j, b: x.b }, cible: { j: y.j, b: y.b }, vers: relative(e, x.j, y.g), retour: relative(e, y.j, x.g) }); }));
  }
  return out;
}
// Que peut faire le joueur ? Sans coup possible, dit s'il jette une carte ou toute sa main, et quelle bille le bloque
export function analyser(e, j) {
  const bl = [], possibles = e.j[j].main.map(c => coups(e, j, c, bl)), aucun = possibles.every(l => !l.length);
  const pieu = bl.find(b => b.pieu), par = aucun ? pieu || bl[0] || null : null;
  return { possibles, aucun, par, jette: aucun ? (pieu ? R.bloqueParPieu : R.bloqueSansPieu) : null };
}
// Déplace les pions d'un coup déjà validé, sans toucher aux cartes
export function bouger(e, j, c) {
  if (c.prise) e.j[c.prise.j].billes[c.prise.b] = -1;
  if (c.type === 'echange') { e.j[c.cible.j].billes[c.cible.b] = c.retour; e.j[c.de.j].billes[c.de.b] = c.vers; } else e.j[j].billes[c.b] = c.chemin.at(-1);
}
// c = coup choisi, ou null pour jeter la carte i ; i = 'toutes' jette toute la main. Renvoie les cartes posées.
export function jouer(e, j, i, c) {
  const moi = e.j[j], posees = i === 'toutes' ? moi.main.splice(0) : moi.main.splice(i, 1);
  if (c) {
    bouger(e, j, c);
    if (moi.billes.every(p => p > e.L)) e.gagnant = j;
  }
  e.tour = (j + 1) % e.n;
  if (e.gagnant < 0) { if (e.j.every(x => !x.main.length)) distribuer(e); while (!e.j[e.tour].main.length) e.tour = (e.tour + 1) % e.n; }
  return posees;
}
// Adversaire simple : note chaque coup et prend le meilleur
export function choisir(e, j) {
  const a = analyser(e, j); let m = null;
  if (a.aucun) {
    if (a.jette === 'toutes') return { i: 'toutes', c: null, par: a.par };
    const v = e.j[j].main.map((x, i) => ({ i, s: (R.cartes[x.r].sort ? 50 : 0) + (R.cartes[x.r].echange ? 20 : 0) + Math.random() })).sort((x, y) => x.s - y.s); return { i: v[0].i, c: null, par: a.par };
  }
  a.possibles.forEach((l, i) => l.forEach(c => {
    let s = Math.random() * 4;
    if (c.type === 'echange') for (const [x, q] of [[c.de, c.vers], [c.cible, c.retour]]) s += (q - e.j[x.j].billes[x.b]) * (x.j === j ? .6 : -.3);
    else {
      const p = e.j[j].billes[c.b], q = c.chemin.at(-1);
      s += c.type === 'sort' ? 45 : (q - p) * .5; if (c.prise) s += 25 + e.j[c.prise.j].billes[c.prise.b] * .4; if (q > e.L && p <= e.L) s += 50;
    }
    if (!m || s > m.s) m = { s, i, c };
  }));
  return m;
}
