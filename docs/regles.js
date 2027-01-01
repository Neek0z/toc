// Toutes les règles sont ici. Le moteur lit ce fichier et rien d'autre. REGLES = fixe ; OPTIONS = réglable par les joueurs.
export const VERSION = 11; // à augmenter quand les règles changent : le serveur demande alors aux téléphones de se recharger
export const REGLES = {
  casesParJoueur: 16,                  // pas d'une entrée à la suivante : 1 + Dame (12) = le -4 du joueur suivant
  brasMin: 4,                          // plateau « normal » : jamais moins de 4 branches, même à 2 ou 3 joueurs (places vides). Plateau « rapide » : une branche par joueur
  billes: 4,
  departLance: false,                  // true : chacun commence avec deux pions déjà sortis
  // Tirage au début : la plus petite carte distribue en premier (l'As vaut 1 ; à égalité, on retire).
  // Le donneur garde le paquet jusqu'au bout, puis passe au suivant. À chaque main, le joueur après lui commence
  premiereMain: 5, autresMains: 4,     // cartes par joueur ; à 4 joueurs, un paquet fait 5 + 4 + 4
  paquets: n => (n > 4 ? 2 : 1),       // 2 jeux de 52 cartes à partir de 5 joueurs
  dons: { 5: 2, 4: 1 },                // en équipe : cartes échangées avec son partenaire selon la taille de la main
  aiderPartenaire: true,               // en équipe : ses 4 pions rentrés, on joue ceux de son partenaire
  // sort : fait sortir une bille ; avance : nombre de cases (négatif = recule) ; echange : permute deux pions de la piste, sauf les pieux adverses ;
  // autres : la carte peut aussi faire bouger le pion d'un autre joueur, sauf un pieu
  cartes: {
    A: { sort: true, avance: 1, aide: 'Sort / 1' },
    2: { avance: 2, aide: '+2' }, 3: { avance: 3, aide: '+3' }, 4: { avance: -4, aide: 'Recule 4' },
    5: { avance: 5, autres: true, aide: 'Au choix' }, 6: { avance: 6, aide: '+6' }, 7: { avance: 7, partage: true, aide: '7 partagé' },
    8: { avance: 8, aide: '+8' }, 9: { avance: 9, aide: '+9' }, 10: { avance: 10, aide: '+10' },
    V: { echange: true, aide: 'Échange' }, D: { avance: 12, aide: '+12' }, R: { sort: true, avance: 13, aide: 'Sort / 13' },
  },
};
// Règles que chaque famille peut changer. Le premier choix est la règle de la maison. choix : { id: [bouton, explication] }
// modes : où l'option compte (partout sauf « chute » si absent) ; si : n'apparaît que si une autre option a cette valeur
const TOUS = ['classique', 'fou', 'chute', 'ensemble'];
export const OPTIONS = {
  sept: { nom: 'Le 7', groupe: 'Les cartes', modes: TOUS, choix: { partage: ['Se partage', 'Tu répartis les 7 cases entre tes pions.'], simple: ['Avance de 7', 'Un seul pion avance de 7.'] } },
  finir: { nom: 'Finir avec un 7', groupe: 'Les cartes', si: ['sept', 'partage'], choix: { libre: ['Le reste est perdu', 'Si 3 cases suffisent pour gagner, tu gagnes.'], exact: ['Compte juste', 'Il faut pouvoir jouer les 7 cases.'] } },
  cinq: { nom: 'Le 5', groupe: 'Les cartes', modes: TOUS, choix: { choix: ['Au choix', 'Ton pion ou celui d\'un autre avance de 5.'], autres: ['Les autres', 'Il ne fait avancer que le pion d\'un autre.'], simple: ['Pour soi', 'Ton pion avance de 5.'] } },
  quatre: { nom: 'Le 4', groupe: 'Les cartes', modes: TOUS, choix: { recule: ['Recule', 'Ton pion recule de 4.'], avance: ['Avance', 'Ton pion avance de 4.'] } },
  valet: { nom: 'Le Valet', groupe: 'Les cartes', modes: TOUS, choix: { tous: ['N\'importe lesquels', 'Il échange deux pions, même si aucun n\'est à toi.'], mien: ['Avec un des miens', 'Il échange un de tes pions avec celui d\'un autre.'] } },
  roi: { nom: 'Le Roi', groupe: 'Les cartes', choix: { treize: ['Sort ou 13', 'Il sort un pion ou avance de 13.'], sort: ['Sort seulement', 'Il ne sert qu\'à sortir un pion.'] } },
  pieu: { nom: 'Le pieu', groupe: 'Les pions', choix: { sortie: ['En sortant', 'Un pion qui vient de sortir bloque tout le monde.'], toujours: ['Aussi au retour', 'Un pion qui revient sur son départ redevient un pieu.'], aucun: ['Jamais', 'Aucun pion n\'est à l\'abri sur la piste.'] } },
  doubler: { nom: 'Passer par-dessus', groupe: 'Les pions', choix: { non: ['Personne', 'On ne dépasse aucun pion.'], siens: ['Les siens', 'On dépasse ses propres pions.'], tous: ['Tous', 'On dépasse tout le monde, sauf un pieu.'] } },
  reculons: { nom: 'Rentrer en reculant', groupe: 'Les pions', choix: { oui: ['Oui', 'En reculant jusqu\'à ton départ, tu peux continuer dans ton couloir.'], non: ['Non', 'On ne rentre qu\'en avançant.'] } },
  tours: { nom: 'Refaire un tour', groupe: 'Les pions', choix: { oui: ['Autorisé', 'Devant ton couloir, tu peux rentrer ou repartir.'], non: ['Interdit', 'Devant ton couloir, tu dois rentrer.'] } },
  depart: { nom: 'Au départ', groupe: 'Les pions', choix: { reserve: ['Tout en réserve', 'Il faut un As ou un Roi pour sortir.'], un: ['Un pion sorti', 'Chacun commence avec un pion en jeu : ça démarre plus vite.'] } },
  bloque: { nom: 'Aucun coup possible', groupe: 'La main', modes: ['classique', 'fou'], choix: { mixte: ['Selon le blocage', 'Derrière un pieu, tu jettes une carte. Sinon, toute ta main.'], une: ['Une carte', 'Tu jettes une carte et tu gardes les autres.'], tout: ['Toute la main', 'Tu jettes toutes tes cartes.'] } },
  echange: { nom: 'Échange entre partenaires', groupe: 'La main', choix: { oui: ['Oui', 'En équipe, on s\'échange des cartes à chaque main.'], non: ['Non', 'Chacun garde ses cartes.'] } },
};
for (const o of Object.values(OPTIONS)) { o.defaut = Object.keys(o.choix)[0]; o.modes ??= TOUS.filter(m => m !== 'chute'); }
export const opt = (e, k) => e?.regles?.[k] ?? OPTIONS[k].defaut;
export const reglesPropres = x => { const L = Object.keys(OPTIONS).filter(k => x && typeof x === 'object' && typeof x[k] === 'string' && Object.hasOwn(OPTIONS[k].choix, x[k]) && x[k] !== OPTIONS[k].defaut); return L.length ? Object.fromEntries(L.map(k => [k, x[k]])) : null; }; // ne garde que ce qui change ; null = nos règles
// Ce que fait une carte avec les règles de cette partie
const AUTRES_CARTES = { '7simple': { avance: 7, aide: '+7' }, '5autres': { avance: 5, autres: true, aide: 'Un autre' }, '5simple': { avance: 5, aide: '+5' }, '4avance': { avance: 4, aide: '+4' }, Rsort: { sort: true, aide: 'Sort' } }, NOM = { 7: 'sept', 5: 'cinq', 4: 'quatre', R: 'roi' };
export const carte = (e, r) => (NOM[r] && !(r === 'R' && e?.mode === 'chute') && AUTRES_CARTES[r + opt(e, NOM[r])]) || REGLES.cartes[r];
// Force des joueurs automatiques
export const NIVEAUX = { facile: ['Facile', 'Ils jouent un peu au hasard et ratent des occasions.'], normal: ['Normal', 'Ils avancent et mangent dès qu\'ils peuvent.'], difficile: ['Difficile', 'Ils gardent leurs bonnes cartes, évitent le danger et visent celui qui mène.'] };
// Mode « Toc fou » : tout se règle à la création de la partie. Les textes servent aussi à l'écran.
export const FOU = {
  evenements: {
    arriere: { nom: 'Marche arrière', texte: 'Toutes les cartes reculent, sauf le 4 qui avance. On rentre au couloir à reculons.' },
    table: { nom: 'Cartes sur table', texte: 'Tout le monde voit les cartes de tout le monde.' },
    fragile: { nom: 'Pieux fragiles', texte: "Plus personne n'est à l'abri : les pieux et les boucliers se mangent." },
    saute: { nom: 'Saute-mouton', texte: 'On peut passer par-dessus les pions, sauf les pieux.' },
    double: { nom: 'Double dose', texte: 'Chaque carte compte double. Le 7 partage 14 cases, deux par deux.' },
    cadeau: { nom: 'Cadeau empoisonné', texte: 'Chacun donne une carte au joueur suivant.' },
  },
  pieges: {
    tremplin: { nom: 'Tremplin', texte: 'Tu rebondis de 4 cases, au plus loin devant ton couloir.' },
    portail: { nom: 'Portail', texte: "Tu ressors par l'autre trou du même genre." },
    bouclier: { nom: 'Bouclier', texte: "Ton pion est protégé comme un pieu, jusqu'à son prochain coup." },
    trappe: { nom: 'Trappe', texte: 'Ton pion retourne dans ta réserve.' },
  },
  frequences: { toujours: 1, parfois: .5 }, quantites: { peu: .75, normal: 1.25, beaucoup: 2 }, // pièges par joueur
  rebond: 4, jokersMax: 2,
};
// Les modes de jeu, un seul à la fois. « regles » s'affiche dans l'écran de choix et dans le menu
export const MODES = {
  classique: { nom: 'Classique', texte: 'Le Toc, avec vos règles.', regles: ['Sors tes pions avec un As ou un Roi.', 'Fais le tour et range tes 4 pions dans ton couloir.', 'Le premier qui a tout rangé gagne.'] },
  fou: { nom: 'Toc fou', texte: 'Le plateau s\'en mêle.', regles: ['Un événement peut changer chaque main.', 'Des trous piégés attendent sur la piste.', 'Tu choisis les surprises que tu veux.'] },
  chute: { nom: 'Tout s\'effondre', texte: 'Le plateau tombe peu à peu.', regles: ['Tes 4 pions sont déjà en jeu. Un pion mangé est perdu.', 'Des trous tremblent, puis tombent à la main suivante avec les pions dessus.', 'On peut passer par-dessus tout le monde. Il n\'y a ni pieu, ni couloir.', 'Le dernier debout gagne.'] },
  ensemble: { nom: 'Tous ensemble', texte: 'Tout le monde joue à la fois.', regles: ['Tout le monde choisit sa carte et son coup en même temps.', 'On retourne tout : les plus petites cartes jouent d\'abord.', 'Si ton coup n\'est plus possible, ta carte est perdue.', 'Comme au Toc classique, il faut ranger ses 4 pions.'] },
};
// « Au hasard » n'est pas un mode du moteur : un vrai mode est tiré avant chaque partie
export const AU_HASARD = { nom: 'Au hasard', texte: 'Un mode tiré au sort.', regles: ['Un des quatre modes est tiré avant chaque partie.', 'Jamais deux fois de suite le même.', 'Idéal pour une soirée en plusieurs parties.'] };
// Tout s'effondre : nombre de trous, part du plateau qui tremble à chaque main (min = trous au moins), chance de viser un pion,
// trous qui restent toujours, et place des pions au départ
export const CHUTE = { // cartes : main de 3, pour que ça tombe souvent
  trous: n => n === 2 ? 44 : n === 3 ? 54 : 16 * n, cartes: 3, part: .15, min: 5, vise: .6, reste: 4, depart: [-6, -2, 2, 6] };
export const FOU_DEPART = { evenements: Object.keys(FOU.evenements), pieges: Object.keys(FOU.pieges), frequence: 'toujours', quantite: 'normal', vengeance: false };
export const JOUEURS = [
  { nom: 'Jaune', c: '#f5a300' }, { nom: 'Rouge', c: '#c9242b' }, { nom: 'Vert', c: '#128a57' }, { nom: 'Bleu', c: '#1f4fc4' },
  { nom: 'Violet', c: '#7d3bb0' }, { nom: 'Orange', c: '#e8540c' }, { nom: 'Blanc', c: '#f4f1ea' }, { nom: 'Turquoise', c: '#12b5b8' },
];
