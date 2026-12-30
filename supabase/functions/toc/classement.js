// Scores d'un groupe d'amis. Sans compte : dans un groupe, une personne est reconnue à son prénom (accents et majuscules ignorés).
export const memeNom = t => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
// Ce qu'on garde d'une partie finie. qui = prénoms des personnes présentes au départ (null = place automatique)
export function resultat(e, qui) {
  const b = e.bilan, ami = j => e.equipe ? (j + e.n / 2) % e.n : -1, gagne = j => j === e.gagnant || j === ami(e.gagnant), L = [];
  qui.forEach((nom, j) => { if (!nom) return; const victimes = {}; qui.forEach((v, k) => { if (v && k !== j && b.prises[j][k]) victimes[v] = b.prises[j][k]; });
    L.push({ nom, gagne: gagne(j), manges: b.prises[j].reduce((a, x) => a + x, 0), subis: b.prises.reduce((a, l) => a + l[j], 0), cases: b.cases[j], victimes, ami: qui[ami(j)] || null }); });
  return L;
}
// parties : [{ joueurs }] de la plus récente à la plus ancienne
export function classement(parties) {
  const M = new Map(), duos = new Map(), duels = new Map(), voir = nom => { const k = memeNom(nom); if (!M.has(k)) M.set(k, { nom, parties: 0, victoires: 0, manges: 0, subis: 0, serie: 0, fini: false, v: new Map() }); return M.get(k); };
  const plus = (m, k, x, d) => { const o = m.get(k) || { ...d, n: 0 }; o.n += x; m.set(k, o); };
  for (const { joueurs } of parties) for (const x of joueurs) {
    const m = voir(x.nom); m.parties++; m.victoires += x.gagne ? 1 : 0; m.manges += x.manges; m.subis += x.subis; if (!x.gagne) m.fini = true; else if (!m.fini) m.serie++;
    for (const [v, n] of Object.entries(x.victimes || {})) { const w = memeNom(v); plus(m.v, w, n, { nom: v }); plus(duels, memeNom(x.nom) + '|' + w, n, { a: x.nom, b: v }); }
    if (x.ami && memeNom(x.nom) < memeNom(x.ami)) { const k = memeNom(x.nom) + '|' + memeNom(x.ami), d = duos.get(k) || { a: x.nom, b: x.ami, parties: 0, victoires: 0 }; d.parties++; d.victoires += x.gagne ? 1 : 0; duos.set(k, d); }
  }
  const premier = (it, f) => [...it].sort(f)[0] || null, duo = premier([...duos.values()].filter(d => d.victoires), (x, y) => y.victoires - x.victoires || x.parties - y.parties), duel = premier(duels.values(), (x, y) => y.n - x.n);
  return { parties: parties.length, duo, duel: duel && duel.n > 1 ? duel : null, joueurs: [...M.values()].map(({ v, fini, ...m }) => ({ ...m, victime: premier(v.values(), (x, y) => y.n - x.n) })).sort((x, y) => y.victoires - x.victoires || x.parties - y.parties || y.manges - x.manges) };
}
