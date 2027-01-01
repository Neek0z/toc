// Toutes les règles modifiables sont ici. Le moteur lit ce fichier et rien d'autre.
export const VERSION = 10; // à augmenter quand les règles changent : le serveur demande alors aux téléphones de se recharger
export const REGLES = {
  casesParJoueur: 16,                  // pas d'une entrée à la suivante : 1 + Dame (12) = le -4 du joueur suivant
  brasMin: 4,                          // plateau « normal » : jamais moins de 4 branches, même à 2 ou 3 joueurs (places vides). Plateau « rapide » : une branche par joueur
  billes: 4,
  departLance: false,                  // true : chacun commence avec deux pions déjà sortis
  // Tirage au début : la plus petite carte distribue en premier (l'As vaut 1 ; à égalité, on retire).
  // Le donneur garde le paquet jusqu'au bout, puis passe au suivant. À chaque main, le joueur après lui commence
  premiereMain: 5, autresMains: 4,     // cartes par joueur ; à 4 joueurs, un paquet fait 5 + 4 + 4
  paquets: n => (n > 4 ? 2 : 1),       // 2 jeux de 52 cartes à partir de 5 joueurs
  passerLesAutres: false,              // on ne passe jamais au-dessus d'une bille adverse
  passerSesBilles: false,              // ni au-dessus d'un de ses propres pions
  plusieursTours: true,                // devant son couloir, on peut rentrer ou repartir pour un tour
  dons: { 5: 2, 4: 1 },                // en équipe : cartes échangées avec son partenaire selon la taille de la main
  aiderPartenaire: true,               // en équipe : ses 4 pions rentrés, on joue ceux de son partenaire
  pieuEnRevenant: false,               // un pion est un pieu quand il sort, pas quand il revient sur son trou de départ
  rentrerEnReculant: true,             // en reculant jusqu'à son trou de départ, on peut continuer dans son couloir
  finirAvecSept: true,                 // si une partie du 7 suffit à gagner, le reste est perdu
  valetEntreAdverses: true,            // le Valet peut aussi permuter deux pions adverses entre eux
  valetMemeCouleur: true,              // et deux pions de la même couleur, les siens compris
  // Sans coup possible : bloqué par un pieu, on jette une carte par tour ; sinon on jette toute sa main
  bloqueParPieu: 'une', bloqueSansPieu: 'toutes',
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
// Tout s'effondre : nombre de trous, part du plateau qui tremble à chaque main (min = trous au moins), chance de viser un pion,
// trous qui restent toujours, et place des pions au départ
export const CHUTE = { // cartes : main de 3, pour que ça tombe souvent
  trous: n => n === 2 ? 44 : n === 3 ? 54 : 16 * n, cartes: 3, part: .15, min: 5, vise: .6, reste: 4, depart: [-6, -2, 2, 6] };
export const FOU_DEPART = { evenements: Object.keys(FOU.evenements), pieges: Object.keys(FOU.pieges), frequence: 'toujours', quantite: 'normal', vengeance: false };
export const JOUEURS = [
  { nom: 'Jaune', c: '#f5a300' }, { nom: 'Rouge', c: '#c9242b' }, { nom: 'Vert', c: '#128a57' }, { nom: 'Bleu', c: '#1f4fc4' },
  { nom: 'Violet', c: '#7d3bb0' }, { nom: 'Orange', c: '#e8540c' }, { nom: 'Blanc', c: '#f4f1ea' }, { nom: 'Turquoise', c: '#12b5b8' },
];
