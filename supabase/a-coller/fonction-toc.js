// Version en un seul fichier, à coller dans Supabase. Générée par preparer.mjs : ne pas modifier ici.
// supabase/functions/toc/index.ts
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

// supabase/functions/toc/regles.js
var VERSION = 11;
var REGLES = {
  casesParJoueur: 16,
  // pas d'une entrée à la suivante : 1 + Dame (12) = le -4 du joueur suivant
  brasMin: 4,
  // plateau « normal » : jamais moins de 4 branches, même à 2 ou 3 joueurs (places vides). Plateau « rapide » : une branche par joueur
  billes: 4,
  departLance: false,
  // true : chacun commence avec deux pions déjà sortis
  // Tirage au début : la plus petite carte distribue en premier (l'As vaut 1 ; à égalité, on retire).
  // Le donneur garde le paquet jusqu'au bout, puis passe au suivant. À chaque main, le joueur après lui commence
  premiereMain: 5,
  autresMains: 4,
  // cartes par joueur ; à 4 joueurs, un paquet fait 5 + 4 + 4
  paquets: (n) => n > 4 ? 2 : 1,
  // 2 jeux de 52 cartes à partir de 5 joueurs
  dons: { 5: 2, 4: 1 },
  // en équipe : cartes échangées avec son partenaire selon la taille de la main
  aiderPartenaire: true,
  // en équipe : ses 4 pions rentrés, on joue ceux de son partenaire
  // sort : fait sortir une bille ; avance : nombre de cases (négatif = recule) ; echange : permute deux pions de la piste, sauf les pieux adverses ;
  // autres : la carte peut aussi faire bouger le pion d'un autre joueur, sauf un pieu
  cartes: {
    A: { sort: true, avance: 1, aide: "Sort / 1" },
    2: { avance: 2, aide: "+2" },
    3: { avance: 3, aide: "+3" },
    4: { avance: -4, aide: "Recule 4" },
    5: { avance: 5, autres: true, aide: "Au choix" },
    6: { avance: 6, aide: "+6" },
    7: { avance: 7, partage: true, aide: "7 partagé" },
    8: { avance: 8, aide: "+8" },
    9: { avance: 9, aide: "+9" },
    10: { avance: 10, aide: "+10" },
    V: { echange: true, aide: "Échange" },
    D: { avance: 12, aide: "+12" },
    R: { sort: true, avance: 13, aide: "Sort / 13" }
  }
};
var TOUS = ["classique", "fou", "chute", "ensemble"];
var OPTIONS = {
  sept: { nom: "Le 7", groupe: "Les cartes", modes: TOUS, choix: { partage: ["Se partage", "Tu répartis les 7 cases entre tes pions."], simple: ["Avance de 7", "Un seul pion avance de 7."] } },
  finir: { nom: "Finir avec un 7", groupe: "Les cartes", si: ["sept", "partage"], choix: { libre: ["Le reste est perdu", "Si 3 cases suffisent pour gagner, tu gagnes."], exact: ["Compte juste", "Il faut pouvoir jouer les 7 cases."] } },
  cinq: { nom: "Le 5", groupe: "Les cartes", modes: TOUS, choix: { choix: ["Au choix", "Ton pion ou celui d'un autre avance de 5."], autres: ["Les autres", "Il ne fait avancer que le pion d'un autre."], simple: ["Pour soi", "Ton pion avance de 5."] } },
  quatre: { nom: "Le 4", groupe: "Les cartes", modes: TOUS, choix: { recule: ["Recule", "Ton pion recule de 4."], avance: ["Avance", "Ton pion avance de 4."] } },
  valet: { nom: "Le Valet", groupe: "Les cartes", modes: TOUS, choix: { tous: ["N'importe lesquels", "Il échange deux pions, même si aucun n'est à toi."], mien: ["Avec un des miens", "Il échange un de tes pions avec celui d'un autre."] } },
  roi: { nom: "Le Roi", groupe: "Les cartes", choix: { treize: ["Sort ou 13", "Il sort un pion ou avance de 13."], sort: ["Sort seulement", "Il ne sert qu'à sortir un pion."] } },
  pieu: { nom: "Le pieu", groupe: "Les pions", choix: { sortie: ["En sortant", "Un pion qui vient de sortir bloque tout le monde."], toujours: ["Aussi au retour", "Un pion qui revient sur son départ redevient un pieu."], aucun: ["Jamais", "Aucun pion n'est à l'abri sur la piste."] } },
  doubler: { nom: "Passer par-dessus", groupe: "Les pions", choix: { non: ["Personne", "On ne dépasse aucun pion."], siens: ["Les siens", "On dépasse ses propres pions."], tous: ["Tous", "On dépasse tout le monde, sauf un pieu."] } },
  reculons: { nom: "Rentrer en reculant", groupe: "Les pions", choix: { oui: ["Oui", "En reculant jusqu'à ton départ, tu peux continuer dans ton couloir."], non: ["Non", "On ne rentre qu'en avançant."] } },
  tours: { nom: "Refaire un tour", groupe: "Les pions", choix: { oui: ["Autorisé", "Devant ton couloir, tu peux rentrer ou repartir."], non: ["Interdit", "Devant ton couloir, tu dois rentrer."] } },
  depart: { nom: "Au départ", groupe: "Les pions", choix: { reserve: ["Tout en réserve", "Il faut un As ou un Roi pour sortir."], un: ["Un pion sorti", "Chacun commence avec un pion en jeu : ça démarre plus vite."] } },
  bloque: { nom: "Aucun coup possible", groupe: "La main", modes: ["classique", "fou"], choix: { mixte: ["Selon le blocage", "Derrière un pieu, tu jettes une carte. Sinon, toute ta main."], une: ["Une carte", "Tu jettes une carte et tu gardes les autres."], tout: ["Toute la main", "Tu jettes toutes tes cartes."] } },
  echange: { nom: "Échange entre partenaires", groupe: "La main", choix: { oui: ["Oui", "En équipe, on s'échange des cartes à chaque main."], non: ["Non", "Chacun garde ses cartes."] } }
};
for (const o of Object.values(OPTIONS)) {
  o.defaut = Object.keys(o.choix)[0];
  o.modes ??= TOUS.filter((m) => m !== "chute");
}
var opt = (e, k) => e?.regles?.[k] ?? OPTIONS[k].defaut;
var reglesPropres = (x) => {
  const L = Object.keys(OPTIONS).filter((k) => x && typeof x === "object" && typeof x[k] === "string" && Object.hasOwn(OPTIONS[k].choix, x[k]) && x[k] !== OPTIONS[k].defaut);
  return L.length ? Object.fromEntries(L.map((k) => [k, x[k]])) : null;
};
var AUTRES_CARTES = { "7simple": { avance: 7, aide: "+7" }, "5autres": { avance: 5, autres: true, aide: "Un autre" }, "5simple": { avance: 5, aide: "+5" }, "4avance": { avance: 4, aide: "+4" }, Rsort: { sort: true, aide: "Sort" } };
var NOM = { 7: "sept", 5: "cinq", 4: "quatre", R: "roi" };
var carte = (e, r) => NOM[r] && !(r === "R" && e?.mode === "chute") && AUTRES_CARTES[r + opt(e, NOM[r])] || REGLES.cartes[r];
var NIVEAUX = { facile: ["Facile", "Ils jouent un peu au hasard et ratent des occasions."], normal: ["Normal", "Ils avancent et mangent dès qu'ils peuvent."], difficile: ["Difficile", "Ils gardent leurs bonnes cartes, évitent le danger et visent celui qui mène."] };
var FOU = {
  evenements: {
    arriere: { nom: "Marche arrière", texte: "Toutes les cartes reculent, sauf le 4 qui avance. On rentre au couloir à reculons." },
    table: { nom: "Cartes sur table", texte: "Tout le monde voit les cartes de tout le monde." },
    fragile: { nom: "Pieux fragiles", texte: "Plus personne n'est à l'abri : les pieux et les boucliers se mangent." },
    saute: { nom: "Saute-mouton", texte: "On peut passer par-dessus les pions, sauf les pieux." },
    double: { nom: "Double dose", texte: "Chaque carte compte double. Le 7 partage 14 cases, deux par deux." },
    cadeau: { nom: "Cadeau empoisonné", texte: "Chacun donne une carte au joueur suivant." }
  },
  pieges: {
    tremplin: { nom: "Tremplin", texte: "Tu rebondis de 4 cases, au plus loin devant ton couloir." },
    portail: { nom: "Portail", texte: "Tu ressors par l'autre trou du même genre." },
    bouclier: { nom: "Bouclier", texte: "Ton pion est protégé comme un pieu, jusqu'à son prochain coup." },
    trappe: { nom: "Trappe", texte: "Ton pion retourne dans ta réserve." }
  },
  frequences: { toujours: 1, parfois: 0.5 },
  quantites: { peu: 0.75, normal: 1.25, beaucoup: 2 },
  // pièges par joueur
  rebond: 4,
  jokersMax: 2
};
var MODES = {
  classique: { nom: "Classique", texte: "Le Toc, avec vos règles.", regles: ["Sors tes pions avec un As ou un Roi.", "Fais le tour et range tes 4 pions dans ton couloir.", "Le premier qui a tout rangé gagne."] },
  fou: { nom: "Toc fou", texte: "Le plateau s'en mêle.", regles: ["Un événement peut changer chaque main.", "Des trous piégés attendent sur la piste.", "Tu choisis les surprises que tu veux."] },
  chute: { nom: "Tout s'effondre", texte: "Le plateau tombe peu à peu.", regles: ["Tes 4 pions sont déjà en jeu. Un pion mangé est perdu.", "Des trous tremblent, puis tombent à la main suivante avec les pions dessus.", "On peut passer par-dessus tout le monde. Il n'y a ni pieu, ni couloir.", "Le dernier debout gagne."] },
  ensemble: { nom: "Tous ensemble", texte: "Tout le monde joue à la fois.", regles: ["Tout le monde choisit sa carte et son coup en même temps.", "On retourne tout : les plus petites cartes jouent d'abord.", "Si ton coup n'est plus possible, ta carte est perdue.", "Comme au Toc classique, il faut ranger ses 4 pions."] }
};
var CHUTE = {
  // cartes : main de 3, pour que ça tombe souvent
  trous: (n) => n === 2 ? 44 : n === 3 ? 54 : 16 * n,
  cartes: 3,
  part: 0.15,
  min: 5,
  vise: 0.6,
  reste: 4,
  depart: [-6, -2, 2, 6]
};
var FOU_DEPART = { evenements: Object.keys(FOU.evenements), pieges: Object.keys(FOU.pieges), frequence: "toujours", quantite: "normal", vengeance: false };

// supabase/functions/toc/moteur.js
var RANGS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "V", "D", "R"];
var C = REGLES.casesParJoueur;
function melanger(t) {
  for (let i = t.length - 1; i > 0; i--) {
    const k = Math.random() * (i + 1) | 0;
    [t[i], t[k]] = [t[k], t[i]];
  }
  return t;
}
var equipePossible = (n) => n >= 4 && n % 2 === 0;
var siege = (n, bras, j) => n === 2 && bras === 4 ? j * 2 : j;
var entree = (e, j) => e.mode === "chute" ? j * e.L / e.n : siege(e.n, e.L / C, j) * C;
function nouvelle(n, lancee = false, equipe = false, fou = null, grand = false, mode = "classique", plus = {}) {
  if (!(mode in MODES)) mode = "classique";
  if (mode === "classique" && fouPropre(fou)) mode = "fou";
  const L = mode === "chute" ? CHUTE.trous(n) : (grand ? Math.max(n, REGLES.brasMin) : n) * C, e = { v: 3, n, L, mode, regles: reglesPropres(plus?.regles), niveau: Object.hasOwn(NIVEAUX, plus?.niveau ?? "") ? plus.niveau : "normal", tour: 0, manche: 0, pioche: [], donneur: 0, donne: 0, tirage: null, gagnant: -1, equipe: equipe && equipePossible(n), phase: null, dons: null, recu: null, fou: mode === "fou" ? fouPropre(fou) : null, tombes: [], tremble: [], dernier: null, plans: null, file: null, evt: null, pieges: [], jokers: Array(n).fill(0), perdus: Array(n).fill(null), bis: -1, j: Array.from({ length: n }, () => ({ billes: Array(REGLES.billes).fill(-1), abris: Array(REGLES.billes).fill(false), main: [] })) };
  if (mode === "chute") e.j.forEach((x, j) => {
    x.billes = CHUTE.depart.map((d) => relative(e, j, (entree(e, j) + d + L) % L));
  });
  else if (opt(e, "depart") === "un" && !lancee) e.j.forEach((x) => {
    x.billes[0] = 0;
  });
  else if (lancee) for (let j = 0; j < n; j++) {
    e.j[j].billes[0] = 0;
    let p;
    do
      p = 3 + Math.random() * (L - 8) | 0;
    while (globale(e, j, p) % C === 0 || occupant(e, globale(e, j, p)));
    e.j[j].billes[1] = p;
  }
  e.tirage = tirer(n);
  e.donneur = e.tirage.at(-1).gagnant;
  distribuer(e);
  return e;
}
var valeur = (c) => RANGS.indexOf(c.r) + 1;
function tirer(n) {
  const T = [], paquet = melanger(RANGS.flatMap((r) => [0, 1, 2, 3].map((s) => ({ r, s }))));
  let en = Array.from({ length: n }, (_, j) => j);
  while (en.length > 1) {
    const cartes = {};
    for (const j of en) cartes[j] = paquet.pop();
    const m = Math.min(...en.map((j) => valeur(cartes[j])));
    en = en.filter((j) => valeur(cartes[j]) === m);
    T.push({ cartes, gagnant: en.length === 1 ? en[0] : -1 });
  }
  return T;
}
function distribuer(e) {
  if (e.mode === "chute") {
    effondrer(e);
    if (e.gagnant >= 0) return;
  }
  const joue = (j) => e.mode !== "chute" || enVie(e, j) || e.equipe && enVie(e, partenaire(e, j));
  const main = e.mode === "chute" ? CHUTE.cartes : REGLES.autresMains, neuf = !e.manche || e.pioche.length < main * e.n;
  if (neuf) {
    if (e.manche) do
      e.donneur = ((e.donneur ?? e.n - 1) + 1) % e.n;
    while (!joue(e.donneur));
    e.donne = 0;
    e.pioche = [];
    for (let p = 0; p < REGLES.paquets(e.n); p++) for (let s = 0; s < 4; s++) for (const r of RANGS) e.pioche.push({ r, s });
    melanger(e.pioche);
  }
  e.j.forEach((x, j) => {
    x.main = joue(j) ? e.pioche.splice(0, neuf && e.mode !== "chute" ? REGLES.premiereMain : main) : [];
  });
  e.manche++;
  e.donne = (e.donne ?? 1) + 1;
  e.donneur ??= e.n - 1;
  e.tour = (e.donneur + 1) % e.n;
  while (!joue(e.tour)) e.tour = (e.tour + 1) % e.n;
  e.recu = null;
  e.bis = -1;
  if (e.fou) {
    e.evt = evenement(e);
    if (neuf) e.pieges = poserPieges(e);
  }
  if (echangeDu(e)) {
    e.phase = "echange";
    e.dons = Array(e.n).fill(null);
  } else if (e.mode === "ensemble") ouvrirPlans(e);
}
var enVie = (e, j) => e.j[j].billes.some((p) => p >= 0);
function survivant(e) {
  const V = e.j.map((_, j) => j).filter((j) => enVie(e, j)), camps = new Set(V.map((j) => e.equipe ? j % (e.n / 2) : j));
  return camps.size === 1 ? V[0] : -1;
}
function effondrer(e) {
  const debout = () => Array.from({ length: e.L }, (_, g) => g).filter((g) => !e.tombes.includes(g));
  e.dernier = null;
  if (e.tremble.length) {
    const morts = e.j.flatMap((x, j) => x.billes.flatMap((p, b) => p >= 0 && e.tremble.includes(globale(e, j, p)) ? [{ j, b, p }] : [])), reste = e.j.reduce((t, x) => t + x.billes.filter((p) => p >= 0).length, 0) - morts.length;
    if (reste) {
      e.tombes = [...e.tombes, ...e.tremble];
      e.dernier = { trous: e.tremble, morts };
      const b = e.bilan ??= bilanVide(e.n);
      for (const m of morts) {
        e.j[m.j].billes[m.b] = -1;
        b.chutes[m.j]++;
      }
    } else e.dernier = { trous: [], morts: [] };
    e.tremble = [];
    const g = survivant(e);
    if (g >= 0) {
      e.gagnant = g;
      return;
    }
  }
  const D = debout(), dessus = D.filter((g) => occupant(e, g));
  let k = Math.min(D.length - CHUTE.reste, Math.max(CHUTE.min, Math.round(e.L * CHUTE.part)));
  const T = /* @__PURE__ */ new Set();
  while (k > 0) {
    const t = Math.min(k, 2 + (Math.random() * 3 | 0)), i = Math.random() < CHUTE.vise && dessus.length ? D.indexOf(auHasard(dessus)) - (Math.random() * t | 0) + D.length : Math.random() * D.length | 0;
    for (let a = 0; a < t; a++) {
      const g = D[(i + a) % D.length];
      if (!T.has(g)) {
        T.add(g);
        k--;
      }
    }
  }
  e.tremble = [...T].sort((a, b) => a - b);
}
var attendus = (e) => e.phase === "plans" ? e.j.flatMap((x, j) => x.main.length && !e.plans[j] ? [j] : []) : [];
function ouvrirPlans(e) {
  e.phase = "plans";
  e.plans = Array(e.n).fill(null);
  e.file = null;
  e.tour = attendus(e)[0];
}
function planifier(e, j, i, c) {
  if (!attendus(e).includes(j) || !e.j[j].main[i]) throw new Error("Plan impossible");
  e.plans[j] = { i, c, carte: e.j[j].main[i] };
  if (attendus(e).length) {
    e.tour = attendus(e)[0];
    return false;
  }
  const rang = (j2) => (j2 - e.donneur - 1 + e.n) % e.n;
  e.file = e.plans.flatMap((p, j2) => p ? [{ j: j2, ...p }] : []).sort((a, b) => valeur(a.carte) - valeur(b.carte) || rang(a.j) - rang(b.j));
  e.phase = "file";
  e.plans = null;
  e.tour = e.file[0].j;
  return true;
}
function retrouver(e, j, { carte: carte2, c }) {
  const L = coups(e, j, carte2);
  if (c.type === "echange") return L.find((x) => x.type === "echange" && [x.de, x.cible].map((y) => y.j + "-" + y.b).sort().join() === [c.de, c.cible].map((y) => y.j + "-" + y.b).sort().join()) || null;
  const M = L.filter((x) => x.type === c.type && x.parts.length === c.parts.length && x.parts.every((a, k) => a.q === c.parts[k].q && a.b === c.parts[k].b && a.n === c.parts[k].n)), rentre2 = (x, k) => x.parts[k].chemin.at(-1) > e.L;
  return M.find((x) => x.parts.every((_, k) => rentre2(x, k) === rentre2(c, k))) || null;
}
function executer(e) {
  const p = e.file.shift(), { j, carte: carte2 } = p, m = e.j[j].main, c = p.c && retrouver(e, j, p);
  m.splice(p.i, 1);
  compter(e, j, [carte2], c);
  if (p.c && !c && e.bilan.rates) e.bilan.rates[j]++;
  if (c) {
    bouger(e, j, c);
    if (gagne(e, j)) e.gagnant = j;
  }
  if (e.gagnant < 0) {
    if (e.file.length) e.tour = e.file[0].j;
    else if (e.j.every((x) => !x.main.length)) distribuer(e);
    else ouvrirPlans(e);
  }
  return { j, carte: carte2, c: c || null, voulu: c ? null : p.c };
}
function fouPropre(x) {
  if (!x || typeof x !== "object") return null;
  const parmi = (L, T) => Object.keys(T).filter((k) => Array.isArray(L) && L.includes(k));
  const f = { evenements: parmi(x.evenements, FOU.evenements), pieges: parmi(x.pieges, FOU.pieges), frequence: x.frequence in FOU.frequences ? x.frequence : "toujours", quantite: x.quantite in FOU.quantites ? x.quantite : "normal", vengeance: !!x.vengeance };
  return f.evenements.length || f.pieges.length || f.vengeance ? f : null;
}
var auHasard = (L) => L[Math.random() * L.length | 0];
function evenement(e) {
  const L = e.fou.evenements.filter((x) => x !== e.evt);
  return L.length && Math.random() < FOU.frequences[e.fou.frequence] ? auHasard(L) : null;
}
function poserPieges(e) {
  const types = e.fou.pieges;
  if (!types.length) return [];
  const P = [], libres = melanger(Array.from({ length: e.L }, (_, g) => g).filter((g) => g % C && !occupant(e, g)));
  const prendre = () => {
    const i = libres.findIndex((g) => P.every((x) => {
      const d = Math.abs(x.g - g);
      return Math.min(d, e.L - d) > 1;
    }));
    return i < 0 ? -1 : libres.splice(i, 1)[0];
  }, k = Math.max(2, Math.round(e.L / C * FOU.quantites[e.fou.quantite])), ordre = melanger([...types]);
  for (let i = 0; i < k; i++) {
    const t = ordre[i % ordre.length], g = prendre();
    if (g < 0) break;
    if (t !== "portail") {
      P.push({ g, t });
      continue;
    }
    P.push({ g, t });
    const h = prendre();
    if (h < 0) {
      P.pop();
      break;
    }
    P.at(-1).vers = h;
    P.push({ g: h, t, vers: g });
  }
  return P;
}
var facteur = (e) => (e.evt === "double" ? 2 : 1) * (e.evt === "arriere" ? -1 : 1);
function declencher(e, q, b, p) {
  if (!e.pieges?.length || p < 1 || p >= e.L) return null;
  const x = e.pieges.find((y) => y.g === globale(e, q, p));
  if (!x) return null;
  if (x.t === "bouclier") return { t: x.t, p, prise: null };
  if (x.t === "trappe") return { t: x.t, p: -1, prise: null };
  const v = x.t === "tremplin" ? Math.min(p + FOU.rebond, e.L) : relative(e, q, x.vers), o = occupant(e, globale(e, q, v)), autre = o && !(o.j === q && o.b === b);
  if (autre && (o.j === q || estPieu(e, o.j, o.b))) return null;
  return { t: x.t, p: v, prise: autre ? o : null };
}
var arrivee = (a) => a.effet ? a.effet.p : a.chemin.at(-1);
function pouvoirs(e, j) {
  if (!e.fou?.vengeance || e.phase || e.tour !== j || e.gagnant >= 0 || !(e.jokers[j] > 0) || !e.j[j].main.length) return [];
  const L = [], x = e.perdus[j];
  if (e.bis !== j && e.j[j].main.length > 1) L.push({ t: "rejouer" });
  e.j.forEach((y, k) => {
    if (k !== j && k !== partenaire(e, j) && y.main.length) L.push({ t: "voler", k });
  });
  if (x && e.j[j].billes[x.b] === -1 && !occupant(e, globale(e, j, x.p))) L.push({ t: "retour" });
  return L;
}
function pouvoir(e, j, x) {
  if (!pouvoirs(e, j).some((y) => y.t === x.t && y.k === x.k)) throw new Error("Pouvoir impossible");
  e.jokers[j]--;
  if (x.t === "rejouer") e.bis = j;
  else if (x.t === "voler") {
    const m = e.j[x.k].main;
    e.j[j].main.push(m.splice(Math.random() * m.length | 0, 1)[0]);
  } else {
    const { b, p } = e.perdus[j];
    e.j[j].billes[b] = p;
    e.perdus[j] = null;
  }
}
function choisirPouvoir(e, j) {
  const L = pouvoirs(e, j);
  if (!L.length) return null;
  const r = L.find((x) => x.t === "retour");
  if (r && (e.perdus[j].p > e.L * 0.25 || e.j[j].billes.every((p) => p < 0 || p > e.L))) return r;
  if (Math.random() > 0.4) return null;
  const v = L.filter((x) => x.t === "voler").sort((a, b) => e.j[b.k].billes.filter((p) => p > e.L).length - e.j[a.k].billes.filter((p) => p > e.L).length)[0];
  return e.j[j].main.length > 2 && L.find((x) => x.t === "rejouer") || v || null;
}
var partenaire = (e, j) => e.equipe ? (j + e.n / 2) % e.n : -1;
var rentre = (e, j) => e.j[j].billes.every((p) => p > e.L);
var echangeDu = (e) => e.equipe && e.mode !== "chute" && opt(e, "echange") === "oui" || e.evt === "cadeau";
var gagne = (e, j) => e.mode === "chute" ? survivant(e) >= 0 : rentre(e, j) && (!e.equipe || rentre(e, partenaire(e, j)));
var proprio = (e, j) => e.equipe && (e.mode === "chute" ? !enVie(e, j) : REGLES.aiderPartenaire && rentre(e, j)) ? partenaire(e, j) : j;
var nbDons = (e) => e.evt === "cadeau" ? 1 : REGLES.dons[e.j[0].main.length] || 0;
var offrant = (e, j) => e.evt === "cadeau" ? (j + e.n - 1) % e.n : partenaire(e, j);
function donner(e, j, cartes) {
  const m = e.j[j].main;
  if (e.phase !== "echange" || e.dons[j] || !Array.isArray(cartes) || cartes.length !== nbDons(e) || new Set(cartes).size !== cartes.length || !cartes.every((i) => Number.isInteger(i) && m[i])) throw new Error("Don impossible");
  e.dons[j] = [...cartes];
  if (e.dons.some((d) => !d)) return false;
  const paquets = e.dons.map((d, k) => d.map((i) => e.j[k].main[i]));
  e.j.forEach((x, k) => {
    x.main = x.main.filter((_, i) => !e.dons[k].includes(i));
  });
  e.recu = paquets.map((_, k) => paquets[offrant(e, k)]);
  e.j.forEach((x, k) => x.main.push(...e.recu[k]));
  e.phase = null;
  e.dons = null;
  if (e.mode === "ensemble") ouvrirPlans(e);
  return true;
}
var globale = (e, j, p) => (entree(e, j) + p) % e.L;
var relative = (e, j, g) => (g - entree(e, j) + e.L) % e.L || e.L;
var auTrone = (e, p) => opt(e, "pieu") !== "aucun" && (p === 0 || p === e.L && opt(e, "pieu") === "toujours");
var estPieu = (e, j, b) => {
  const p = e.j[j].billes[b];
  return e.evt !== "fragile" && (auTrone(e, p) || !!e.j[j].abris?.[b]);
};
function occupant(e, g) {
  for (let j = 0; j < e.n; j++) for (let b = 0; b < REGLES.billes; b++) {
    const p = e.j[j].billes[b];
    if (p >= 0 && p <= e.L && globale(e, j, p) === g) return { j, b };
  }
  return null;
}
function trajets(e, q, b, cases, blocages) {
  const L = e.L, moi = e.j[q].billes, sens = Math.sign(cases), n = Math.abs(cases), out = [], doubler = opt(e, "doubler"), recule = opt(e, "reculons") === "oui", tours = opt(e, "tours") === "oui";
  if (moi[b] < 0 || sens < 0 && moi[b] > L) return out;
  const pas = (p) => {
    let g = globale(e, q, p);
    do
      g = (g + sens + L) % L;
    while (e.tombes.includes(g));
    return relative(e, q, g);
  };
  const suivants = (p) => e.mode === "chute" ? [pas(p)] : p > L ? [p + 1] : sens < 0 ? [p - 1 < 1 ? p - 1 + L : p - 1, ...p === L && recule ? [L + 1] : []] : p === L ? tours ? [L + 1, 1] : [L + 1] : [p + 1];
  (function aller(p, k, chemin) {
    for (const s of suivants(p)) {
      let prise = null;
      if (s > L) {
        if (s > L + REGLES.billes || moi.includes(s) && !(k < n && e.evt === "saute")) continue;
      } else {
        const o = occupant(e, globale(e, q, s));
        if (o && !(o.j === q && o.b === b)) {
          const pieu = estPieu(e, o.j, o.b), a = o.j === q, passe = k < n && !pieu && (e.evt === "saute" || e.mode === "chute" || (a ? doubler !== "non" : doubler === "tous"));
          if (k === n && !pieu && !a) prise = o;
          else if (!passe) {
            blocages?.push({ ...o, pieu });
            continue;
          }
        }
      }
      if (k === n) {
        const effet = declencher(e, q, b, s);
        out.push({ chemin: [...chemin, s], prise, ...effet && { effet } });
      } else aller(s, k + 1, [...chemin, s]);
    }
  })(moi[b], 1, []);
  return out;
}
var copie = (e) => ({ ...e, j: e.j.map((x) => ({ ...x, billes: [...x.billes], abris: [...x.abris || []] })) });
function poser(e, a) {
  const abri = (j, b, v) => {
    (e.j[j].abris ??= Array(REGLES.billes).fill(false))[b] = v;
  };
  for (const x of [a.prise, a.effet?.prise]) if (x) {
    e.j[x.j].billes[x.b] = -1;
    abri(x.j, x.b, false);
  }
  e.j[a.q].billes[a.b] = arrivee(a);
  abri(a.q, a.b, a.effet?.t === "bouclier");
  return e;
}
function partager(e, j, reste, parts, out, blocages) {
  const q = proprio(e, j), f = facteur(e);
  for (let b = 0; b < REGLES.billes; b++) if (!parts.some((a) => a.q === q && a.b === b)) for (let n = 1; n <= reste; n++) for (const t of trajets(e, q, b, n * f, parts.length ? null : blocages)) {
    const a = { q, b, n: n * f, ...t };
    if (n === reste) {
      out.push({ type: "avance", parts: [...parts, a] });
      continue;
    }
    const x = poser(copie(e), a);
    if (opt(e, "finir") === "libre" && gagne(x, j)) out.push({ type: "avance", parts: [...parts, a], reste: reste - n });
    else partager(x, j, reste - n, [...parts, a], out);
  }
}
function coups(e, j, x, blocages) {
  const d = carte(e, x.r), out = [], L = e.L, q = proprio(e, j), moi = e.j[q].billes;
  if (d.sort && e.mode !== "chute") {
    const b = moi.indexOf(-1), o = occupant(e, globale(e, q, 0));
    if (b >= 0 && (!o || o.j !== q && !estPieu(e, o.j, o.b))) out.push({ type: "sort", parts: [{ q, b, n: 0, chemin: [0], prise: o }] });
  }
  if (d.partage) partager(e, j, d.avance, [], out, blocages);
  else if (d.avance && !(d.autres && opt(e, "cinq") === "autres")) moi.forEach((_, b) => {
    for (const t of trajets(e, q, b, d.avance * facteur(e), blocages)) out.push({ type: "avance", parts: [{ q, b, n: d.avance * facteur(e), ...t }] });
  });
  if (d.autres) e.j.forEach((x2, a) => {
    if (a !== q) x2.billes.forEach((p, b) => {
      if (p < 0 || p > L || estPieu(e, a, b)) return;
      for (const t of trajets(e, a, b, d.avance * facteur(e))) if (a === partenaire(e, j) || t.chemin.at(-1) <= L) out.push({ type: "avance", parts: [{ q: a, b, n: d.avance * facteur(e), ...t }] });
    });
  });
  if (d.echange) {
    const P = [];
    e.j.forEach((x2, a) => x2.billes.forEach((p, b) => {
      if (p >= 0 && p <= L && (a === q || !estPieu(e, a, b))) P.push({ j: a, b, g: globale(e, a, p) });
    }));
    P.sort((x2, y) => (y.j === q) - (x2.j === q));
    P.forEach((x2, i) => P.slice(i + 1).forEach((y) => {
      if (opt(e, "valet") === "tous" || x2.j === q && y.j !== q) out.push({ type: "echange", de: { j: x2.j, b: x2.b }, cible: { j: y.j, b: y.b }, vers: relative(e, x2.j, y.g), retour: relative(e, y.j, x2.g) });
    }));
  }
  return out;
}
function analyser(e, j) {
  const bl = [], possibles = e.j[j].main.map((c) => coups(e, j, c, bl)), aucun = possibles.every((l) => !l.length);
  const pieu = bl.find((b) => b.pieu), par = aucun ? pieu || bl[0] || null : null;
  return { possibles, aucun, par, jette: aucun ? e.mode === "chute" || e.mode === "ensemble" ? "une" : opt(e, "bloque") === "mixte" ? pieu ? "une" : "toutes" : opt(e, "bloque") === "une" ? "une" : "toutes" : null };
}
function bouger(e, j, c) {
  if (c.type === "echange") {
    e.j[c.cible.j].billes[c.cible.b] = c.retour;
    e.j[c.de.j].billes[c.de.b] = c.vers;
    for (const x of [c.cible, c.de]) if (e.j[x.j].abris) e.j[x.j].abris[x.b] = false;
    return;
  }
  if (e.fou?.vengeance) {
    for (const a of c.parts) for (const x of [a.prise, a.effet?.prise]) if (x && x.j !== j && x.j !== partenaire(e, j)) {
      e.jokers[x.j] = Math.min(FOU.jokersMax, e.jokers[x.j] + 1);
      e.perdus[x.j] = { b: x.b, p: e.j[x.j].billes[x.b] };
    }
  }
  for (const a of c.parts) poser(e, a);
}
var bilanVide = (n) => ({ prises: Array.from({ length: n }, () => Array(n).fill(0)), ...Object.fromEntries(["cases", "sorties", "jetees", "echanges", "pieges", "chutes", "rates"].map((k) => [k, Array(n).fill(0)])) });
function compter(e, j, posees, c) {
  const b = e.bilan ??= bilanVide(e.n);
  if (!c) {
    b.jetees[j] += posees.length;
    return;
  }
  if (c.type === "echange") {
    b.echanges[j]++;
    return;
  }
  for (const a of c.parts) {
    if (c.type === "sort") b.sorties[j]++;
    else b.cases[j] += Math.abs(a.n);
    for (const x of [a.prise, a.effet?.prise]) if (x && x.j !== j) b.prises[j][x.j]++;
    if (a.effet && b.pieges) b.pieges[j]++;
  }
}
function jouer(e, j, i, c) {
  const moi = e.j[j], posees = i === "toutes" ? moi.main.splice(0) : moi.main.splice(i, 1);
  compter(e, j, posees, c);
  if (c) {
    bouger(e, j, c);
    if (gagne(e, j)) e.gagnant = e.mode === "chute" ? survivant(e) : j;
  }
  if (e.mode === "chute") e.j.forEach((x, k) => {
    if (!enVie(e, k) && !(e.equipe && enVie(e, partenaire(e, k)))) x.main = [];
  });
  const bis = e.bis === j && e.gagnant < 0 && moi.main.length > 0;
  e.bis = -1;
  if (bis) {
    e.tour = j;
    return posees;
  }
  e.tour = (j + 1) % e.n;
  if (e.gagnant < 0) {
    if (e.j.every((x) => !x.main.length)) distribuer(e);
    while (e.gagnant < 0 && !e.j[e.tour].main.length) e.tour = (e.tour + 1) % e.n;
  }
  return posees;
}
function risque(e, j, cartes, peur = 1.1) {
  const ami = partenaire(e, j), P = e.j.flatMap((x, a) => x.billes.flatMap((p) => p >= 0 ? [{ a, g: globale(e, a, p) }] : [])), nous = (a) => a === j || a === ami, D = [];
  for (let g = 0; g < e.L; g++) if (!e.tombes.includes(g)) D.push(g);
  const rang = new Map(D.map((g, i) => [g, i]));
  let s = 0;
  for (const { a, g } of P) {
    const sol = e.tremble.includes(g) ? nous(a) ? cartes ? 15 : 27 : 11 : 0;
    s += nous(a) ? 32 - sol : -24 + sol;
    if (nous(a)) {
      for (const y of P) if (!nous(y.a)) {
        const d = (rang.get(g) - rang.get(y.g) + D.length) % D.length;
        if (d > 0 && d < 14) s -= peur;
      }
    }
  }
  return s;
}
function evaluer(e, j, cartes = 1) {
  if (e.mode === "chute") return risque(e, j, cartes, 3);
  const ami = partenaire(e, j), L = e.L, occ = new Int8Array(L).fill(-1), forces = Array(e.n).fill(0), nous = (a) => a === j || a === ami, saute = e.evt === "saute" || opt(e, "doubler") === "tous";
  let s = 0;
  e.j.forEach((x, a) => x.billes.forEach((p, b) => {
    if (p >= 0 && p <= L) occ[globale(e, a, p)] = a * 4 + b;
  }));
  e.j.forEach((x, a) => x.billes.forEach((p, b) => {
    if (p < 0) return;
    if (p > L) {
      forces[a] += 122 + 7 * (p - L);
      return;
    }
    let v = 34 + 62 * p / L;
    const d = L - p;
    if (p && d < 13) v += 9;
    if (!estPieu(e, a, b)) {
      const g = globale(e, a, p);
      let sauf = 1;
      for (let k = 1; k < 14; k++) {
        const o = occ[(g - k + L) % L];
        if (o < 0) continue;
        const q = o >> 2;
        if (q !== a && q !== partenaire(e, a) && k !== 11) sauf *= k === 7 || k === 1 || k === 13 ? 0.8 : 0.86;
        if (!saute) break;
      }
      const f = occ[(g + 4) % L];
      if (f >= 0 && f >> 2 !== a && f >> 2 !== partenaire(e, a) && opt(e, "quatre") === "recule") sauf *= 0.9;
      v *= sauf + (1 - sauf) * 0.15;
    }
    forces[a] += v;
  }));
  const rivaux = e.j.map((_, a) => a).filter((a) => !nous(a)), tete = Math.max(...rivaux.map((a) => forces[a] + (e.equipe ? forces[partenaire(e, a)] : 0)));
  forces.forEach((f, a) => {
    const total = f + (e.equipe ? forces[partenaire(e, a)] : 0);
    s += nous(a) ? f : -f * (total >= tete - 1 ? 0.55 : 0.3) / Math.max(1, rivaux.length / 3);
  });
  return s;
}
var apresCoup = (e, j, c) => {
  const x = copie(e);
  x.fou = null;
  bouger(x, j, c);
  return x;
};
function gain(e, j, x, base2, cartes = 1) {
  let m = 0;
  for (const c of coups(e, j, x).slice(0, 90)) {
    const y = apresCoup(e, j, c);
    if (gagne(y, j)) return 400;
    m = Math.max(m, evaluer(y, j, cartes) - base2);
  }
  return m;
}
function reflechir(e, j, possibles) {
  const L = [];
  possibles.forEach((l, i) => l.forEach((c) => {
    const x = apresCoup(e, j, c);
    L.push({ i, c, x, s: (gagne(x, j) ? 1e6 : evaluer(x, j, e.j[j].main.length - 1)) + Math.random() });
  }));
  L.sort((a, b) => b.s - a.s);
  const reste = e.j[j].main;
  if (L[0].s > 1e5 || reste.length < 2) return L[0];
  const vus = /* @__PURE__ */ new Map(), T = L.filter((y) => {
    const k = vus.get(y.i) || 0;
    vus.set(y.i, k + 1);
    return k < 3;
  }).slice(0, 12);
  for (const y of T) {
    const G = reste.flatMap((x, i) => i === y.i ? [] : [gain(y.x, j, x, y.s, reste.length - 2)]).sort((a, b) => b - a);
    y.s += G.reduce((t, g, k) => t + g * [0.5, 0.22, 0.1, 0.05][k], 0);
  }
  return T.sort((a, b) => b.s - a.s)[0];
}
function choisir(e, j) {
  const a = analyser(e, j), ami = partenaire(e, j);
  let m = null;
  if (a.aucun) {
    if (a.jette === "toutes") return { i: "toutes", c: null, par: a.par };
    const v = e.j[j].main.map((x, i) => ({ i, s: e.niveau === "facile" ? Math.random() : (carte(e, x.r).sort ? 50 : 0) + (carte(e, x.r).echange ? 20 : 0) + Math.random() })).sort((x, y) => x.s - y.s);
    return { i: v[0].i, c: null, par: a.par };
  }
  if (e.niveau === "difficile") return reflechir(e, j, a.possibles);
  const flou = e.niveau === "facile" ? 110 : 0;
  if (e.mode === "chute") {
    a.possibles.forEach((l, i) => l.forEach((c) => {
      const x = copie(e);
      bouger(x, j, c);
      const s = risque(x, j, e.j[j].main.length - 1) + Math.random() * (flou || 3);
      if (!m || s > m.s) m = { s, i, c };
    }));
    return m;
  }
  const poids = (k) => k === j ? 1 : k === ami ? 0.8 : -0.5;
  a.possibles.forEach((l, i) => l.forEach((c) => {
    let s = Math.random() * (flou || 4);
    if (c.type === "echange") for (const [x, q] of [[c.de, c.vers], [c.cible, c.retour]]) s += (q - e.j[x.j].billes[x.b]) * 0.6 * poids(x.j);
    else for (const x of c.parts) {
      const p = e.j[x.q].billes[x.b], q = arrivee(x), y = x.effet?.prise, w = x.q === proprio(e, j) ? 1 : poids(x.q), perte = (o) => o.j === ami || o.j === j;
      if (x.effet) s += ({ trappe: -30, bouclier: 12 }[x.effet.t] || 0) * w;
      if (y) s += perte(y) ? -70 : 25;
      s += c.type === "sort" ? 45 : w < 0 ? Math.min(6, (q - p) * 0.5 * w) : (q - p) * 0.5 * w;
      if (x.prise) s += perte(x.prise) ? -70 : 25 + Math.max(0, e.j[x.prise.j].billes[x.prise.b]) * 0.4;
      if (q > e.L && p <= e.L) s += 50;
    }
    if (c.parts && c.type === "avance" && (c.reste || c.parts.some((x) => arrivee(x) > e.L)) && gagne(c.parts.reduce(poser, copie(e)), j)) s += 1e3;
    if (!m || s > m.s) m = { s, i, c };
  }));
  return m;
}
function choisirDon(e, j) {
  const coince = (q) => e.j[q].billes.every((p) => p < 0 || p > e.L) && e.j[q].billes.includes(-1), m = e.j[j].main, sorties = m.filter((c) => carte(e, c.r).sort).length, aide = e.evt !== "cadeau" && coince(partenaire(e, j)) && (sorties > 1 || !coince(j));
  let offert = false;
  if (e.niveau === "facile") return melanger([...m.keys()]).slice(0, nbDons(e));
  if (e.niveau === "difficile") {
    const b = evaluer(e, j), p = e.evt === "cadeau" ? -1 : partenaire(e, j), bp = p < 0 ? 0 : evaluer(e, p), vaut = (k, x, base2) => gain(e, k, x, base2) + (carte(e, x.r).sort ? 14 : 0);
    return m.map((x, i) => ({ i, s: vaut(j, x, b) - (p < 0 ? 0 : vaut(p, x, bp) * 0.9) + Math.random() })).sort((x, y) => x.s - y.s).slice(0, nbDons(e)).map((x) => x.i);
  }
  return m.map((c, i) => {
    const d = carte(e, c.r);
    let s = Math.random() * 3 + (d.sort ? 30 : d.echange ? 12 : d.partage ? 14 : Math.abs(d.avance));
    if (aide && d.sort && !offert) {
      offert = true;
      s = -10;
    }
    return { i, s };
  }).sort((x, y) => x.s - y.s).slice(0, nbDons(e)).map((x) => x.i);
}

// supabase/functions/toc/soiree.js
var BUTS = [2, 3, 5];
var butPropre = (x) => BUTS.includes(Number(x)) ? Number(x) : null;
var camp = (s, j) => s.equipe ? j % (s.victoires.length / 2) : j;
var ouvrir = (but, n, equipe) => ({ but, equipe: !!equipe, victoires: Array(n).fill(0), manches: [], champion: -1 });
var enCours = (s) => !!s && s.champion < 0;
function clore(s, e) {
  if (!enCours(s) || e.gagnant < 0) return s;
  const c = camp(s, e.gagnant);
  s.victoires.forEach((_, j) => {
    if (camp(s, j) === c) s.victoires[j]++;
  });
  s.manches.push({ mode: e.mode || "classique", j: e.gagnant });
  if (s.victoires[e.gagnant] >= s.but) s.champion = e.gagnant;
  return s;
}
function tirerMode(vus = []) {
  const T = Object.keys(MODES), fois = (m) => vus.filter((x) => x === m).length, L = T.filter((m) => m !== vus.at(-1)), min = Math.min(...L.map(fois)), C2 = L.filter((m) => fois(m) === min);
  return C2[Math.random() * C2.length | 0];
}

// supabase/functions/toc/classement.js
var memeNom = (t) => String(t).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
function resultat(e, qui) {
  const b = e.bilan, ami = (j) => e.equipe ? (j + e.n / 2) % e.n : -1, gagne2 = (j) => j === e.gagnant || j === ami(e.gagnant), L = [];
  qui.forEach((nom, j) => {
    if (!nom) return;
    const victimes = {};
    qui.forEach((v, k) => {
      if (v && k !== j && b.prises[j][k]) victimes[v] = b.prises[j][k];
    });
    L.push({ nom, gagne: gagne2(j), manges: b.prises[j].reduce((a, x) => a + x, 0), subis: b.prises.reduce((a, l) => a + l[j], 0), cases: b.cases[j], victimes, ami: qui[ami(j)] || null });
  });
  return L;
}
function classement(parties) {
  const M = /* @__PURE__ */ new Map(), duos = /* @__PURE__ */ new Map(), duels = /* @__PURE__ */ new Map(), voir = (nom) => {
    const k = memeNom(nom);
    if (!M.has(k)) M.set(k, { nom, parties: 0, victoires: 0, manges: 0, subis: 0, serie: 0, fini: false, v: /* @__PURE__ */ new Map() });
    return M.get(k);
  };
  const plus = (m, k, x, d) => {
    const o = m.get(k) || { ...d, n: 0 };
    o.n += x;
    m.set(k, o);
  };
  for (const { joueurs } of parties) for (const x of joueurs) {
    const m = voir(x.nom);
    m.parties++;
    m.victoires += x.gagne ? 1 : 0;
    m.manges += x.manges;
    m.subis += x.subis;
    if (!x.gagne) m.fini = true;
    else if (!m.fini) m.serie++;
    for (const [v, n] of Object.entries(x.victimes || {})) {
      const w = memeNom(v);
      plus(m.v, w, n, { nom: v });
      plus(duels, memeNom(x.nom) + "|" + w, n, { a: x.nom, b: v });
    }
    if (x.ami && memeNom(x.nom) < memeNom(x.ami)) {
      const k = memeNom(x.nom) + "|" + memeNom(x.ami), d = duos.get(k) || { a: x.nom, b: x.ami, parties: 0, victoires: 0 };
      d.parties++;
      d.victoires += x.gagne ? 1 : 0;
      duos.set(k, d);
    }
  }
  const premier = (it, f) => [...it].sort(f)[0] || null, duo = premier([...duos.values()].filter((d) => d.victoires), (x, y) => y.victoires - x.victoires || x.parties - y.parties), duel = premier(duels.values(), (x, y) => y.n - x.n);
  return { parties: parties.length, duo, duel: duel && duel.n > 1 ? duel : null, joueurs: [...M.values()].map(({ v, fini, ...m }) => ({ ...m, victime: premier(v.values(), (x, y) => y.n - x.n) })).sort((x, y) => y.victoires - x.victoires || x.parties - y.parties || y.manges - x.manges) };
}

// supabase/functions/toc/index.ts
var ENTETES = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
var LETTRES = "ABCDEFGHJKLMNPRSTUVWXYZ";
var PRENOMS = ["Jean", "Paul", "Léa", "Zoé", "Hugo", "Nina", "Max", "Lina"];
var ATTENTE = Number(Deno.env.get("TOC_ATTENTE") ?? 40);
var GARDES = 80;
var Refus = class extends Error {
};
function cleSecrete() {
  try {
    const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const v = k.default ?? Object.values(k)[0];
    if (v) return v;
  } catch {
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
}
var base = createClient(Deno.env.get("SUPABASE_URL"), cleSecrete(), { auth: { persistSession: false, autoRefreshToken: false } });
var table = () => base.from("toc_parties");
var hasard = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
var empreinte = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, "0")).join("");
var nomPropre = (x, max = 12, vide2 = "Il faut un prénom") => {
  const t = String(x ?? "").replace(/[\p{C}<>]/gu, "").replace(/\s+/g, " ").trim().slice(0, max).trim();
  if (!t) throw new Refus(vide2);
  return t;
};
var formesPropres = (x) => Object.fromEntries(Object.entries(x && typeof x === "object" ? x : {}).filter(([k, v]) => /^[a-z]{1,16}$/.test(k) && typeof v === "string" && /^[a-z]{1,16}$/.test(v)).slice(0, 12));
var modePropre = (x) => typeof x === "string" && Object.keys(MODES).includes(x) ? x : "classique";
var choixMode = (x) => x === "hasard" ? "hasard" : modePropre(x);
var fouPour = (mode, x) => mode === "fou" || mode === "hasard" ? fouPropre(x) : null;
var optionsPropres = (x) => ({ regles: reglesPropres(x?.regles), niveau: typeof x?.niveau === "string" && Object.hasOwn(NIVEAUX, x.niveau) ? x.niveau : "normal", but: butPropre(x?.but) });
var vide = () => ({ nom: "", formes: {}, cle: null });
var presents = (p) => p.sieges.filter((s) => s.cle).length;
var hoteDe = (p) => {
  const j = p.sieges.findIndex((s) => s.cle && s.hote);
  return j >= 0 ? j : p.sieges.findIndex((s) => s.cle);
};
var nomLibre = (p, nom, moi = -1) => {
  if (p.sieges.some((s, j) => j !== moi && s.cle && memeNom(s.nom) === memeNom(nom))) throw new Refus(`Il y a déjà ${nom} dans la partie : ajoute une lettre`);
  return nom;
};
var automatique = (p, j) => !p.sieges[j]?.cle || !!p.sieges[j].absent;
function vue(p, moi, depuis = -1) {
  const e = p.etat;
  return {
    code: p.code,
    statut: p.statut,
    n: p.n,
    equipe: p.equipe,
    fou: p.fou ?? null,
    mode: choixMode(p.mode),
    options: optionsPropres(p.options),
    soiree: p.soiree ?? null,
    grand: p.grand !== false,
    groupe: p.groupe ?? null,
    version: p.version,
    seq: p.seq,
    moi,
    hote: hoteDe(p),
    sieges: p.sieges.map((s) => ({ nom: s.nom, formes: s.formes, humain: !!s.cle, absent: !!s.absent })),
    etat: e && { v: e.v, n: e.n, L: e.L, tour: e.tour, manche: e.manche, donneur: e.donneur ?? null, donne: e.donne ?? null, fou: e.fou ?? null, mode: e.mode ?? "classique", regles: e.regles ?? null, tombes: e.tombes ?? [], tremble: e.tremble ?? [], plans: e.plans?.map((x) => !!x) ?? null, evt: e.evt ?? null, pieges: e.pieges ?? [], jokers: e.jokers ?? null, perdus: e.perdus ?? null, bis: e.bis ?? -1, gagnant: e.gagnant, equipe: !!e.equipe, phase: e.phase ?? null, dons: e.dons?.map((x) => !!x) ?? null, monDon: e.dons?.[moi] ?? null, recu: e.recu?.[moi] ?? null, pioche: e.pioche.length, bilan: p.statut === "fini" ? e.bilan ?? null : null, main: e.j[moi].main, j: e.j.map((x) => ({ billes: x.billes, abris: x.abris ?? null, cartes: x.main.length, ...e.evt === "table" ? { main: x.main } : {} })) },
    // « Cartes sur table » : seul cas où les mains sont montrées
    coups: p.coups.filter((c) => c.s > depuis)
  };
}
function tour(p, j, i, c, auto) {
  const e = p.etat, manche = e.manche, dernier = e.dernier, par = c ? null : analyser(e, j).par, cartes = jouer(e, j, i, c);
  p.coups.push({ s: ++p.seq, j, c, cartes, par, auto, donne: e.manche > manche && e.gagnant < 0 ? Math.max(...e.j.map((x) => x.main.length)) : 0, donneur: e.donneur, num: e.donne, ...e.manche > manche ? { evt: e.evt ?? null, pieges: e.pieges ?? [] } : {}, ...e.mode === "chute" && e.dernier !== dernier ? { chute: { dernier: e.dernier, tombes: e.tombes, tremble: e.tremble } } : {} });
  p.coups = p.coups.slice(-GARDES);
  if (e.gagnant >= 0) p.statut = "fini";
}
function derouler(p) {
  const e = p.etat;
  p.coups.push({ s: ++p.seq, plans: e.file.map((x) => ({ j: x.j, carte: x.carte })) });
  while (e.phase === "file" && e.gagnant < 0) {
    const manche = e.manche, f = e.file[0], par = f.c ? null : analyser(e, f.j).par, x = executer(e), donne = e.manche > manche && e.gagnant < 0;
    p.coups.push({ s: ++p.seq, j: x.j, c: x.c, cartes: [x.carte], par, rate: !!x.voulu, donne: donne ? Math.max(...e.j.map((y) => y.main.length)) : 0, donneur: e.donneur, num: e.donne, ...donne ? { evt: null, pieges: [] } : {} });
    if (donne) break;
  }
  p.coups = p.coups.slice(-GARDES);
  if (e.gagnant >= 0) p.statut = "fini";
}
var deposer = (p, j) => {
  const r = choisir(p.etat, j);
  planifier(p.etat, j, r.i === "toutes" ? 0 : r.i, r.c);
};
function avancer(p) {
  if (p.statut !== "jeu" || p.sieges.every((_, j) => automatique(p, j))) return;
  while (p.statut === "jeu") {
    const e = p.etat;
    if (e.phase === "echange") {
      for (let j2 = 0; j2 < p.n && e.phase; j2++) if (!e.dons[j2] && automatique(p, j2)) donner(e, j2, choisirDon(e, j2));
      if (e.phase) return;
      signalerEchange(p);
      continue;
    }
    if (e.phase === "file") {
      derouler(p);
      continue;
    }
    if (e.phase === "plans") {
      for (const j2 of attendus(e)) if (automatique(p, j2)) deposer(p, j2);
      if (e.phase === "plans") return;
      continue;
    }
    if (!automatique(p, e.tour)) return;
    const j = e.tour, w = choisirPouvoir(e, j);
    if (w) {
      utiliser(p, j, w);
      continue;
    }
    const r = choisir(e, j);
    tour(p, j, r.i, r.c, true);
  }
}
var utiliser = (p, j, x) => {
  pouvoir(p.etat, j, x);
  p.coups.push({ s: ++p.seq, j, pouvoir: x });
  p.coups = p.coups.slice(-GARDES);
};
var signalerEchange = (p) => {
  p.coups.push({ s: ++p.seq, troc: true });
  p.coups = p.coups.slice(-GARDES);
};
function commencer(p) {
  const pris = new Set(p.sieges.map((s) => s.nom)), libres = PRENOMS.filter((x) => !pris.has(x));
  p.sieges.forEach((s, j) => {
    delete s.absent;
    if (!s.nom) s.nom = libres.shift() ?? "Auto " + (j + 1);
  });
  const o = optionsPropres(p.options), vus = p.soiree ? p.soiree.manches.map((m) => m.mode) : p.etat ? [p.etat.mode] : [], mode = p.mode === "hasard" ? tirerMode(vus) : modePropre(p.mode);
  if (!o.but) p.soiree = null;
  else if (!enCours(p.soiree) || p.soiree.but !== o.but || p.soiree.victoires.length !== p.n) p.soiree = ouvrir(o.but, p.n, p.equipe);
  p.etat = nouvelle(p.n, REGLES.departLance, p.equipe, mode !== "fou" ? null : p.mode === "hasard" ? p.fou ?? FOU_DEPART : p.fou, p.grand !== false, mode, { regles: o.regles, niveau: o.niveau });
  p.etat.qui = p.sieges.map((s) => s.cle ? s.nom : null);
  p.coups = [{ s: ++p.seq, debut: true, tirage: p.etat.tirage, donneur: p.etat.donneur, num: p.etat.donne, evt: p.etat.evt, pieges: p.etat.pieges, tremble: p.etat.tremble, billes: p.etat.j.map((x) => [...x.billes]), donne: Math.max(...p.etat.j.map((x) => x.main.length)) }];
  p.statut = "jeu";
  avancer(p);
}
function taille(p, n) {
  const min = Math.max(p.equipe ? 4 : 2, presents(p));
  n = Math.min(8, Math.max(min, n));
  if (p.equipe && n % 2) n += 1;
  const trop = p.sieges.slice(n).filter((s) => s.cle);
  p.sieges = p.sieges.slice(0, n);
  while (p.sieges.length < n) p.sieges.push(vide());
  for (const s of trop) p.sieges[p.sieges.findIndex((x) => !x.cle)] = s;
  p.n = n;
}
async function diffuser(p, event, payload) {
  const cle = cleSecrete(), entetes = { apikey: cle, "Content-Type": "application/json" };
  if (cle.startsWith("ey")) entetes.Authorization = "Bearer " + cle;
  try {
    const x = await fetch(Deno.env.get("SUPABASE_URL") + "/realtime/v1/api/broadcast", { method: "POST", headers: entetes, signal: AbortSignal.timeout(1500), body: JSON.stringify({ messages: [{ topic: "toc-" + p.code, event, payload, private: false }] }) });
    if (!x.ok) console.warn("signal refusé", x.status, await x.text());
  } catch (x) {
    console.warn("signal non envoyé", String(x));
  }
}
var prevenir = (p) => diffuser(p, "maj", { v: p.version });
async function lire(code) {
  if (typeof code !== "string" || !/^[A-Z]{5}$/.test(code)) throw new Refus("Ce code ne correspond à aucune partie");
  const { data, error } = await table().select("*").eq("code", code).maybeSingle();
  if (error) throw error;
  if (!data) throw new Refus("Ce code ne correspond à aucune partie");
  return data;
}
async function enregistrer(p) {
  const qui = p.etat.qui;
  if (!p.groupe || !p.etat.bilan || !qui || qui.filter(Boolean).length < 2) return;
  const { error } = await base.from("toc_resultats").insert({ groupe: p.groupe.code, equipe: !!p.etat.equipe, fou: !!p.etat.fou, mode: modePropre(p.etat.mode), joueurs: resultat(p.etat, qui) });
  if (error) console.error("résultat non enregistré", error);
}
async function lireGroupe(code) {
  const { data, error } = typeof code === "string" && /^[A-Z]{6}$/.test(code) ? await base.from("toc_groupes").select("code,nom").eq("code", code).maybeSingle() : { data: null, error: null };
  if (error) throw error;
  if (!data) throw new Refus("Ce groupe n'existe pas");
  return data;
}
var tirer2 = (k) => Array.from({ length: k }, () => LETTRES[hasard(LETTRES.length)]).join("");
var derniers = /* @__PURE__ */ new Map();
async function modifier(code, f) {
  for (let essai = 0; essai < 6; essai++) {
    const p = await lire(code), avant = p.version, statut = p.statut;
    if (await f(p) === false) return p;
    p.version++;
    if (statut === "jeu" && p.statut === "fini" && p.soiree) clore(p.soiree, p.etat);
    const { data, error } = await table().update({ statut: p.statut, n: p.n, equipe: p.equipe, fou: p.fou ?? null, mode: choixMode(p.mode), options: optionsPropres(p.options), soiree: p.soiree ?? null, grand: p.grand !== false, groupe: p.groupe ?? null, sieges: p.sieges, etat: p.etat, coups: p.coups, seq: p.seq, version: p.version, maj: (/* @__PURE__ */ new Date()).toISOString() }).eq("code", p.code).eq("version", avant).select("code");
    if (error) throw error;
    if (data.length) {
      if (statut === "jeu" && p.statut === "fini") await enregistrer(p);
      await prevenir(p);
      return p;
    }
    await new Promise((ok) => setTimeout(ok, 30 + hasard(120)));
  }
  throw new Refus("Trop de monde en même temps, réessaie");
}
async function traiter(d) {
  if (d.regles !== VERSION) throw new Refus("Le jeu a été mis à jour : recharge la page");
  const cle = typeof d.jeton === "string" && d.jeton.length > 20 && d.jeton.length < 100 ? await empreinte(d.jeton) : null;
  const place = (p) => {
    const j = cle ? p.sieges.findIndex((s) => s.cle === cle) : -1;
    if (j < 0) throw new Refus("Tu ne fais pas partie de cette partie");
    return j;
  };
  const depuis = Number.isInteger(d.depuis) ? d.depuis : -1;
  const agir = async (f) => {
    const p = await modifier(d.code, (q) => f(q, place(q)));
    return { vue: vue(p, place(p), depuis) };
  };
  const hoteSeul = (p, j) => {
    if (j !== hoteDe(p)) throw new Refus("Seul l'hôte peut faire ça");
  }, enMain = (p, j) => {
    if (p.statut !== "jeu") throw new Refus("La partie est finie");
    delete p.sieges[j].absent;
  }, dansSalon = (p) => {
    if (p.statut !== "salon") throw new Refus("La partie a déjà commencé");
  };
  switch (d.action) {
    case "creer": {
      const nom = nomPropre(d.nom), n = Math.min(8, Math.max(2, Number(d.n) | 0 || 4)), jeton = crypto.randomUUID() + crypto.randomUUID();
      await table().delete().lt("maj", new Date(Date.now() - 14 * 864e5).toISOString());
      const { count } = await table().select("code", { count: "exact", head: true }).gt("cree", new Date(Date.now() - 36e5).toISOString());
      if ((count ?? 0) > 300) throw new Refus("Trop de parties créées, réessaie dans une heure");
      const groupe = d.groupe ? await lireGroupe(d.groupe).catch((x) => {
        if (x instanceof Refus) return null;
        throw x;
      }) : null;
      const sieges = Array.from({ length: n }, vide);
      sieges[0] = { nom, formes: formesPropres(d.formes), cle: await empreinte(jeton), hote: true };
      for (let k = 0; k < 8; k++) {
        const code = tirer2(5), { data, error } = await table().insert({ code, n, sieges, groupe, fou: fouPour(d.mode, d.fou), mode: choixMode(d.mode), options: optionsPropres(d.options), grand: d.grand !== false }).select().single();
        if (!error) return { jeton, vue: vue(data, 0) };
        if (error.code !== "23505") throw error;
      }
      throw new Refus("Réessaie");
    }
    case "rejoindre": {
      const nom = nomPropre(d.nom), jeton = crypto.randomUUID() + crypto.randomUUID(), neuve = await empreinte(jeton);
      let deja = false;
      const p = await modifier(d.code, (q) => {
        if (cle && q.sieges.some((s) => s.cle === cle)) {
          deja = true;
          return false;
        }
        dansSalon(q);
        nomLibre(q, nom);
        let k = q.sieges.findIndex((s) => !s.cle);
        if (k < 0) {
          if (q.n + (q.equipe ? 2 : 1) > 8) throw new Refus("La partie est complète");
          k = q.n;
          taille(q, q.n + (q.equipe ? 2 : 1));
        }
        q.sieges[k] = { nom, formes: formesPropres(d.formes), cle: neuve };
      });
      return deja ? { vue: vue(p, place(p)) } : { jeton, vue: vue(p, p.sieges.findIndex((s) => s.cle === neuve)) };
    }
    case "etat": {
      const p = await lire(d.code);
      return { vue: vue(p, place(p), depuis) };
    }
    case "profil":
      return agir((p, j) => {
        dansSalon(p);
        p.sieges[j].nom = nomLibre(p, nomPropre(d.nom), j);
        p.sieges[j].formes = formesPropres(d.formes);
      });
    case "nombre":
      return agir((p, j) => {
        hoteSeul(p, j);
        dansSalon(p);
        taille(p, Number(d.n) | 0);
      });
    case "format":
      return agir((p, j) => {
        hoteSeul(p, j);
        dansSalon(p);
        p.equipe = !!d.equipe;
        taille(p, p.n);
      });
    case "mode":
      return agir((p, j) => {
        hoteSeul(p, j);
        dansSalon(p);
        p.mode = choixMode(d.mode);
        p.fou = fouPour(p.mode, d.fou);
        if (d.options) p.options = optionsPropres(d.options);
      });
    case "plateau":
      return agir((p, j) => {
        hoteSeul(p, j);
        dansSalon(p);
        p.grand = !!d.grand;
      });
    // compte seulement à 2 ou 3 joueurs
    case "grouper": {
      const g = d.groupe ? await lireGroupe(d.groupe) : null;
      return agir((p, j) => {
        hoteSeul(p, j);
        dansSalon(p);
        p.groupe = g;
      });
    }
    case "reagir": {
      const r = Number(d.r);
      if (!Number.isInteger(r) || r < 0 || r > 31) throw new Refus("Réaction inconnue");
      const p = await lire(d.code), j = place(p), t = Date.now();
      if (t - (derniers.get(cle) ?? 0) < 1200) return { ok: false };
      if (derniers.size > 2e3) derniers.clear();
      derniers.set(cle, t);
      await diffuser(p, "reac", { j, r });
      return { ok: true };
    }
    case "groupe-creer": {
      const nom = nomPropre(d.nom, 24, "Donne un nom au groupe"), { count } = await base.from("toc_groupes").select("code", { count: "exact", head: true }).gt("cree", new Date(Date.now() - 36e5).toISOString());
      if ((count ?? 0) > 100) throw new Refus("Trop de groupes créés, réessaie dans une heure");
      for (let k = 0; k < 8; k++) {
        const code = tirer2(6), { error } = await base.from("toc_groupes").insert({ code, nom });
        if (!error) return { groupe: { code, nom } };
        if (error.code !== "23505") throw error;
      }
      throw new Refus("Réessaie");
    }
    case "groupe-voir": {
      const groupe = await lireGroupe(d.groupe), { data, error } = await base.from("toc_resultats").select("joueurs,mode").eq("groupe", groupe.code).order("id", { ascending: false }).limit(1e3);
      if (error) throw error;
      const R = data, de = (m) => classement(R.filter((x) => (x.mode ?? "classique") === m));
      return { groupe, classement: de("classique"), fou: de("fou"), chute: de("chute"), ensemble: de("ensemble") };
    }
    case "place":
      return agir((p, j) => {
        dansSalon(p);
        const k = Number(d.k);
        if (!Number.isInteger(k) || !p.sieges[k] || k === j) return false;
        [p.sieges[j], p.sieges[k]] = [p.sieges[k], p.sieges[j]];
      });
    case "demarrer":
      return agir((p, j) => {
        hoteSeul(p, j);
        dansSalon(p);
        commencer(p);
      });
    case "rejouer":
      return agir((p, j) => {
        hoteSeul(p, j);
        if (p.statut !== "fini") throw new Refus("La partie n'est pas finie");
        commencer(p);
      });
    case "jouer":
      return agir((p, j) => {
        if (p.statut !== "jeu" || p.etat.phase || p.etat.tour !== j) throw new Refus("Ce n'est pas ton tour");
        if (d.seq !== p.seq) throw new Refus("Le plateau a changé");
        const a = analyser(p.etat, j);
        delete p.sieges[j].absent;
        if (a.aucun) {
          const i = a.jette === "toutes" ? "toutes" : Number(d.i);
          if (i !== "toutes" && !p.etat.j[j].main[i]) throw new Refus("Carte inconnue");
          tour(p, j, i, null, false);
        } else {
          const c = a.possibles[Number(d.i)]?.[Number(d.k)];
          if (!c) throw new Refus("Ce coup n'est pas possible");
          tour(p, j, Number(d.i), c, false);
        }
        avancer(p);
      });
    case "pouvoir":
      return agir((p, j) => {
        enMain(p, j);
        if (p.etat.phase || p.etat.tour !== j) throw new Refus("Ce n'est pas ton tour");
        if (d.seq !== p.seq) throw new Refus("Le plateau a changé");
        const x = { t: String(d.t), ...d.t === "voler" ? { k: Number(d.k) } : {} };
        try {
          utiliser(p, j, x);
        } catch {
          throw new Refus("Ce joker n'est pas possible");
        }
      });
    case "donner":
      return agir((p, j) => {
        enMain(p, j);
        const e = p.etat;
        if (e.phase !== "echange" || e.manche !== d.manche || e.dons[j]) throw new Refus("Il n'y a rien à donner maintenant");
        let fini;
        try {
          fini = donner(e, j, d.cartes);
        } catch {
          throw new Refus("Choisis les cartes à donner");
        }
        if (fini) signalerEchange(p);
        avancer(p);
      });
    case "planifier":
      return agir((p, j) => {
        enMain(p, j);
        const e = p.etat;
        if (!attendus(e).includes(j) || e.manche !== d.manche || e.j[j].main.length !== d.cartes) throw new Refus("Ton coup est déjà parti");
        const a = analyser(e, j), i = Number(d.i), c = a.aucun ? null : a.possibles[i]?.[Number(d.k)];
        if (!e.j[j].main[i] || !a.aucun && !c) throw new Refus("Ce coup n'est pas possible");
        planifier(e, j, i, c);
        avancer(p);
      });
    case "remplacer":
      return agir((p, j) => {
        const e = p.etat;
        if (p.statut !== "jeu") return false;
        const L = (e.phase === "echange" ? p.sieges.map((_, k) => k).filter((k) => !e.dons[k]) : e.phase === "plans" ? attendus(e) : [e.tour]).filter((k) => k !== j && !automatique(p, k));
        if (!L.length) return false;
        if (Date.now() - Date.parse(p.maj) < ATTENTE * 1e3) throw new Refus("Laisse-lui encore un peu de temps");
        for (const k of L) p.sieges[k].absent = true;
        avancer(p);
      });
    case "revenir":
      return agir((p, j) => {
        if (!p.sieges[j].absent) return false;
        delete p.sieges[j].absent;
        avancer(p);
      });
    case "quitter": {
      await modifier(d.code, (p) => {
        const j = place(p);
        delete p.sieges[j].hote;
        if (p.statut === "salon") p.sieges[j] = vide();
        else {
          p.sieges[j].cle = null;
          delete p.sieges[j].absent;
          avancer(p);
        }
      });
      return { ok: true };
    }
    default:
      throw new Refus("Action inconnue");
  }
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: ENTETES });
  const repondre = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...ENTETES, "Content-Type": "application/json" } });
  try {
    const t = await req.text();
    if (t.length > 4e3) return repondre({ erreur: "Demande trop longue" }, 400);
    return repondre(await traiter(JSON.parse(t || "{}")));
  } catch (x) {
    if (x instanceof Refus) return repondre({ erreur: x.message }, 400);
    console.error(x);
    return repondre({ erreur: "Le serveur a eu un problème, réessaie" }, 500);
  }
});
