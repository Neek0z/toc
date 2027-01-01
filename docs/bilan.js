// Résumé de fin de partie : les faits les plus marquants, d'après le compte tenu par le moteur.
export function moments(e, nom, cest) {
  const b = e.bilan; if (!b) return []; const N = [...Array(e.n).keys()], total = b.prises.map(l => l.reduce((a, x) => a + x, 0)), subis = N.map(j => b.prises.reduce((a, l) => a + l[j], 0)), R = [];
  const haut = L => L.indexOf(Math.max(...L)), s = n => n > 1 ? 's' : '', dit = (j, il, tu) => cest(j) ? 'Tu ' + tu : nom(j) + ' ' + il;
  const g = haut(total), v = haut(subis), m = haut(b.cases), p = haut(b.jetees), q = haut(b.echanges); let duel = { n: 0 }; b.prises.forEach((l, a) => l.forEach((n, c) => { if (n > duel.n) duel = { a, c, n }; }));
  if (total[g]) R.push({ j: g, titre: 'Le plus gourmand', texte: dit(g, 'a', 'as') + ` mangé ${total[g]} pion${s(total[g])}` });
  if (duel.n > 1) R.push({ j: duel.c, titre: 'Le souffre-douleur', texte: cest(duel.c) ? `${nom(duel.a)} t'a mangé ${duel.n} fois` : `Mangé ${duel.n} fois par ${cest(duel.a) ? 'toi' : nom(duel.a)}`, qui: nom(duel.c) });
  else if (subis[v] > 1) R.push({ j: v, titre: 'La cible', texte: dit(v, 'a été', 'as été') + ` mangé ${subis[v]} fois` });
  R.push({ j: m, titre: 'Le marathonien', texte: dit(m, 'a', 'as') + ` parcouru ${b.cases[m]} cases` });
  if (b.jetees[p] > 3) R.push({ j: p, titre: 'Le malchanceux', texte: dit(p, 'a', 'as') + ` jeté ${b.jetees[p]} cartes` });
  if (R.length < 4 && b.echanges[q] > 1) R.push({ j: q, titre: 'Le roi du valet', texte: dit(q, 'a', 'as') + ` fait ${b.echanges[q]} échanges` });
  const t = b.chutes ? haut(b.chutes) : 0; if (b.chutes?.[t]) R.splice(1, 0, { j: t, titre: 'La tête en l\'air', texte: dit(t, 'a', 'as') + ` laissé tomber ${b.chutes[t]} pion${s(b.chutes[t])} dans le vide` });
  const r = b.rates ? haut(b.rates) : 0; if (b.rates?.[r] > 1) R.splice(1, 0, { j: r, titre: 'Le contrarié', texte: dit(r, 'a vu', 'as vu') + ` ${b.rates[r]} coups tomber à l'eau` });
  const x = b.pieges ? haut(b.pieges) : 0; if (b.pieges?.[x] > 1) R.splice(1, 0, { j: x, titre: 'Le casse-cou', texte: dit(x, 'a', 'as') + ` déclenché ${b.pieges[x]} pièges` });
  return R.slice(0, 4);
}
