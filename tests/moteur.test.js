import { nouvelle, choisir, choisirDon, donner, jouer, occupant, globale, coups, analyser, estPieu, partenaire } from '../docs/moteur.js';
import { REGLES } from '../docs/regles.js';
const A = (c, m) => { if (!c) throw Error('ECHEC ' + m); }, C = REGLES.casesParJoueur, c = r => ({ r, s: 0 }), fin = x => x.parts[0].chemin.at(-1);
for (const [n, eq] of [[2], [3], [4], [4, 1], [5], [6], [6, 1], [7], [8], [8, 1]]) { let t = 0, mx = 0, f = 0, un = 0, tt = 0; const G = +process.env.G || 60, w = Array(n).fill(0), d0 = Date.now();
  for (let g = 0; g < G; g++) { const e = nouvelle(n, false, !!eq); let k = 0;
    while (e.gagnant < 0 && k < 20000) {
      if (e.phase === 'echange') { const total = e.j.map(x => x.main.length).join(); for (let j = 0; j < n; j++) donner(e, j, choisirDon(e, j)); A(!e.phase && e.j.map(x => x.main.length).join() === total, 'echange'); }
      const j = e.tour; A(e.j[j].main.length, 'main vide'); const m = choisir(e, j); if (!m.c) m.i === 'toutes' ? tt++ : un++; jouer(e, j, m.i, m.c); k++;
      const s = new Set(); e.j.forEach((x, a) => x.billes.forEach(p => { if (p < 0) return; A(p <= e.L + 4 && Number.isInteger(p), 'pos'); const id = p <= e.L ? globale(e, a, p) : 'l' + a + p; A(!s.has(id), 'double'); s.add(id); })); }
    if (e.gagnant >= 0) { f++; w[e.gagnant]++; } t += k; mx = Math.max(mx, k); }
  console.log(n, eq ? 'equipes' : 'chacun ', 'finies', f + '/' + G, 'tours moy', t / G | 0, 'max', mx, '| jette 1:', un / G | 0, 'tout:', tt / G | 0, '|', w.join(' '), ((Date.now() - d0) / t).toFixed(2) + ' ms/tour'); A(f === G, 'partie sans fin'); }

const L4 = 4 * C, S = (b, main, equipe) => { const e = nouvelle(4, false, equipe); e.phase = null; e.j.forEach((x, i) => { x.billes = b[i] || [-1, -1, -1, -1]; }); e.j[0].main = main || []; return e; };
let e = S([[5, -1, -1, -1], [8 + L4 - C, -1, -1, -1]], [c('6')]), a, m;
A(!coups(e, 0, c('6')).length, 'depasse adverse'); A(coups(e, 0, c('3'))[0].parts[0].prise, 'mange pile'); A(coups(e, 0, c('2')).length === 1, 'derriere ok'); a = analyser(e, 0); A(a.aucun && a.jette === 'toutes' && a.par.j === 1, 'jette tout');
e = S([[5, 8, -1, -1]]); A(!coups(e, 0, c('6')).some(x => x.parts[0].b === 0) && coups(e, 0, c('6')).length === 1, 'ne depasse pas son propre pion'); A(!coups(e, 0, c('3')).some(x => x.parts[0].b === 0), 'pas sur son propre pion');
e = S([[C - 3, -1, -1, -1], [0, -1, -1, -1]], [c('3'), c('8')]); a = analyser(e, 0); A(a.aucun && a.jette === 'une' && a.par.pieu, 'pieu : une carte');
for (let n = 2; n <= 8; n++) for (let j = 0; j < n; j++) { const e = nouvelle(n), s = (j + 1) % n; e.j.forEach(x => { x.billes = [-1, -1, -1, -1]; }); e.j[j].billes[0] = 0; const d = globale(e, j, fin(coups(e, j, c('D'))[0])); e.j[j].billes[0] = -1; e.j[s].billes[0] = 0; A(d === globale(e, s, fin(coups(e, s, c('4'))[0])), 'dame = -4 du suivant'); }
// plusieurs tours
e = S([[L4 - 2, -1, -1, -1]]); m = coups(e, 0, c('5')); A(m.length === 2 && m.map(fin).sort((x, y) => x - y).join() === `3,${L4 + 3}`, 'rentrer ou repartir ' + m.map(fin)); A(coups(e, 0, c('9')).map(fin).join() === '7', 'trop loin pour le couloir : repart'); A(coups(e, 0, c('2')).map(fin).join() === `${L4}`, 'retour sur son trou = pieu');
e = S([[0, -1, -1, -1]]); A(coups(e, 0, c('3')).length === 1 && fin(coups(e, 0, c('3'))[0]) === 3, 'un pion qui sort ne rentre pas directement');
// 7 partage
e = S([[3, 20, -1, -1]]); m = coups(e, 0, c('7')); A(m.every(x => x.parts.reduce((t, p) => t + p.n, 0) === 7), 'total 7'); A(m.length === 2 + 12, 'partages ' + m.length); A(m.some(x => x.parts.length === 2 && x.parts[0].n === 3 && x.parts[1].n === 4), '3 + 4');
e = S([[3, 5, -1, -1]]); m = coups(e, 0, c('7')); A(!m.some(x => x.parts.length === 1 && x.parts[0].b === 0), 'le 7 ne depasse pas non plus'); A(m.some(x => x.parts[0].b === 1 && x.parts[0].n === 5 && x.parts[1].b === 0 && x.parts[1].n === 2), 'un pion en libere un autre');
e = S([[3, 20, -1, -1], [6 + L4 - C, -1, -1, -1], [24 + L4 - 2 * C, -1, -1, -1]]); m = coups(e, 0, c('7')).find(x => x.parts.filter(p => p.prise).length === 2); A(m, 'deux prises avec un 7'); jouer(Object.assign(e, { tour: 0 }), 0, 0, m); A(e.j[1].billes[0] === -1 && e.j[2].billes[0] === -1, 'deux pions manges');
// valet
e = S([[0, 20, -1, -1], [0, 10, -1, -1]]); m = coups(e, 0, c('V')); A(m.length === 2 && m.every(x => !(x.cible.j === 1 && x.cible.b === 0)), 'valet');
// equipes
e = nouvelle(4, false, true); A(partenaire(e, 0) === 2 && partenaire(e, 3) === 1 && e.phase === 'echange', 'partenaire en face'); const m0 = [...e.j[0].main], m2 = [...e.j[2].main]; let ko = 0; for (const x of [[0], [0, 0], [0, 9], 'ab', [0, 1, 2]]) try { donner(e, 0, x); } catch { ko++; } A(ko === 5, 'dons invalides refuses');
donner(e, 0, [0, 1]); try { donner(e, 0, [2, 3]); ko = 0; } catch { ko = 1; } A(ko, 'un seul don'); donner(e, 1, [0, 1]); donner(e, 2, [3, 4]); A(donner(e, 3, [0, 1]) && !e.phase, 'echange fait'); A(e.j[2].main.includes(m0[0]) && e.j[2].main.includes(m0[1]) && e.j[0].main.includes(m2[3]) && e.j[0].main.length === 5 && e.recu[0].length === 2, 'cartes echangees');
e = S([[L4 + 1, L4 + 2, L4 + 3, L4 + 4], null, [4, -1, -1, -1]], [c('5')], true); A(coups(e, 0, c('5'))[0].parts[0].q === 2, 'fini : joue les pions du partenaire'); e = S([[L4, L4 + 2, L4 + 3, L4 + 4], null, [4, -1, -1, -1]], [], true); A(coups(e, 0, c('7')).some(x => x.parts.length === 2 && x.parts[0].q === 0 && x.parts[0].n === 1 && x.parts[1].q === 2 && x.parts[1].n === 6), '7 : finit puis aide');
e = S([[L4, L4 + 2, L4 + 3, L4 + 4], null, [L4 + 1, L4 + 2, L4 + 3, L4 + 4]], [c('A')], true); m = coups(e, 0, c('A')).find(x => fin(x) === L4 + 1); jouer(e, 0, 0, m); A(e.gagnant === 0, 'equipe gagnante quand les 8 pions sont rentres');
console.log('cas precis OK');
const { EDITION } = await import('../docs/version.js'), { VERSION } = await import('../docs/regles.js'); if (EDITION.split('.')[0] !== String(VERSION)) throw new Error('EDITION doit commencer par VERSION'); console.log('version OK');
// Classement d'un groupe
const { resultat, classement, memeNom } = await import('../supabase/functions/toc/classement.js'), { nouvelle: nv, choisir: ch, choisirDon: cd, donner: dn, jouer: jo } = await import('../docs/moteur.js'), V = (c, m) => { if (!c) throw new Error('classement : ' + m); };
const finie = eq => { const e = nv(4, false, eq); let k = 0; while (e.gagnant < 0 && k++ < 4000) { if (e.phase) { for (let j = 0; j < 4; j++) if (!e.dons[j]) dn(e, j, cd(e, j)); continue; } const j = e.tour, r = ch(e, j); jo(e, j, r.i, r.c); } return e; };
const P = Array.from({ length: 30 }, (_, i) => { const e = finie(i % 2 === 0); V(e.bilan.cases.some(x => x > 0), 'cases'); return { joueurs: resultat(e, ['Nico', 'Léa', i % 3 ? 'LEA' && 'Paul' : 'paul', null]) }; }), K = classement(P);
V(K.parties === 30 && K.joueurs.length === 3, 'trois personnes, Paul et paul confondus'); V(K.joueurs[0].victoires >= K.joueurs[1].victoires, 'ordre'); V(K.joueurs.every(x => x.parties === 30), 'parties'); V(K.duo && memeNom(K.duo.a + K.duo.b) === 'nicopaul', 'seul duo de deux personnes'); V(K.duel.n >= K.joueurs[0].victime.n, 'duel');
V(P.every(p => p.joueurs.every(x => Object.values(x.victimes).reduce((a, b) => a + b, 0) <= x.manges)), 'victimes'); console.log('classement OK', JSON.stringify(K.joueurs[0]));
// Partie guidée : chaque étape doit être jouable telle qu'elle est écrite
const { ETAPES, depart, coupAdverse } = await import('../docs/guide.js'), { analyser: an, bouger: bo, jouer: jj, occupant: oc, globale: gl } = await import('../docs/moteur.js'); { const e = depart(), dit = [], N = j => ['', 'Jean', 'Paul', 'Léa'][j];
  for (const [i, x] of ETAPES.entries()) { const K = m => { throw new Error(`guide étape ${i} : ${m}`); }; if (x.billes) x.billes.forEach((b, j) => { e.j[j].billes = [...b]; }); if (x.main) e.j[0].main = x.main.map(c => ({ ...c }));
    for (const a of x.adverse || []) { const c = coupAdverse(e, a); for (const p of c.parts[0].chemin) if (oc(e, gl(e, a.j, p))) K('le coup adverse passe sur un pion'); bo(e, a.j, c); }
    e.tour = 0; if (x.texte(N).length > 185) K('texte trop long ' + x.texte(N).length); if (!x.carte) continue; const a = an(e, 0);
    if (x.carte === 'toutes') { if (!a.aucun || a.jette !== 'toutes') K('devrait jeter toute la main'); jj(e, 0, 'toutes', null); continue; } if (a.aucun) K('aucun coup');
    const k = e.j[0].main.findIndex(c => c.r === x.carte), bons = k < 0 ? [] : a.possibles[k].filter(x.ok); if (!bons.length) K('le bon coup est impossible ' + JSON.stringify(a.possibles[k])); dit.push(x.carte + ':' + bons.length + '/' + a.possibles.map((l, q) => e.j[0].main[q].r + l.length).join(' ')); jj(e, 0, k, bons[0]); }
  if (e.gagnant !== 0) throw new Error('guide : la partie devrait être gagnée'); console.log('guide OK', dit.join(' | ')); }
// Donneur : tirage, rotation à chaque paquet, le suivant commence
{ const M = await import('../docs/moteur.js'), K = (c, m) => { if (!c) throw new Error('donne : ' + m); }, vus = {}; let egal = 0;
  for (let t = 0; t < 700; t++) { const n = 2 + t % 7, e = M.nouvelle(n, false, t % 14 > 6 && n % 2 === 0 && n > 2), d = e.tirage.at(-1), T0 = e.tirage[0].cartes; egal += e.tirage.length > 1;
    K(Object.keys(T0).length === n, 'tout le monde tire'); K(Object.values(T0).every(c => M.valeur(c) >= M.valeur(T0[d.gagnant])), 'la plus petite'); K(e.donneur === d.gagnant && e.tour === (d.gagnant + 1) % n && e.donne === 1 && e.j.every(x => x.main.length === 5), 'debut');
    let k = 0, manche = e.manche, donneur = e.donneur, mains = [5]; while (e.gagnant < 0 && k++ < 5000) { if (e.phase) { for (let j = 0; j < n; j++) if (!e.dons[j]) M.donner(e, j, M.choisirDon(e, j)); continue; } const j = e.tour, r = M.choisir(e, j); M.jouer(e, j, r.i, r.c);
      if (e.manche > manche && e.gagnant < 0) { manche = e.manche; K(e.tour === (e.donneur + 1) % n, 'le suivant commence'); if (e.donne === 1) { K(e.donneur === (donneur + 1) % n, 'le donneur tourne'); K(mains.length === M.nbDonnes(n), 'mains par paquet ' + n + ' ' + mains); vus[n] = mains.join('+'); mains = []; donneur = e.donneur; } else K(e.donneur === donneur, 'meme donneur'); const q = e.j[0].main.length; K(q === (e.donne === 1 ? 5 : 4) && e.j.every(x => x.main.length === q), 'cartes'); mains.push(q); } }
    K(e.gagnant >= 0, 'finie'); }
  const vieux = M.nouvelle(4); delete vieux.donneur; delete vieux.donne; vieux.j.forEach(x => { x.main = []; }); M.distribuer(vieux); K(vieux.donneur >= 0 && vieux.j[0].main.length === 4, 'ancienne partie'); console.log('donne OK', JSON.stringify(vus), 'egalites', egal); }
