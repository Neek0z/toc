// Partie guidée : une vraie partie dont les cartes et les coups adverses sont écrits d'avance. Aucun affichage ici.
// Chaque étape : texte ; soit « carte » (le joueur doit la jouer, « ok » dit si c'est le bon coup), soit rien (bouton Suivant).
// adverse : coups des autres avant l'étape, annoncés par « regarde ». N = prénom d'un joueur (1 = à gauche, 2 = en face, 3 = à droite).
import { nouvelle } from './moteur.js';
const c = (r, s) => ({ r, s }), fin = a => a.chemin.at(-1), deux = (x, a, b) => [x.de, x.cible].map(y => y.j + '-' + y.b).sort().join() === [a, b].sort().join();
export const FAUSSES = () => [c('2', 0), c('2', 3), c('3', 0), c('5', 3)]; // mains adverses, jamais montrées
export function depart() {
  const e = nouvelle(4); e.tour = 0; e.h = [true, false, false, false]; [[-1, -1, -1, -1], [49, 45, -1, -1], [44, -1, -1, -1], [12, -1, -1, -1]].forEach((b, j) => { e.j[j].billes = b; e.j[j].main = FAUSSES(); });
  e.j[0].main = [c('R', 1), c('6', 0), c('V', 2), c('9', 3), c('3', 1)]; return e;
}
export const ETAPES = [
  { montre: [65, 66, 67, 68], texte: () => 'Bienvenue ! Le but : faire le tour du plateau avec tes 4 pions, puis les ranger ici, dans ton couloir.' },
  { carte: 'R', ok: x => x.type === 'sort', texte: () => "Tes pions attendent dehors. Pour en faire entrer un, il faut un As ou un Roi. Touche ton Roi, puis l'endroit qui clignote.", sinon: () => "D'abord, fais entrer un pion : touche ton Roi, puis l'endroit qui clignote." },
  { montre: [0], texte: () => "Ton pion vient de sortir, il porte une couronne : c'est un pieu. Tant qu'il n'a pas bougé, personne ne peut le manger ni le dépasser." },
  { regarde: N => `À ${N(1)} de jouer…`, adverse: [{ j: 1, b: 0, n: 5, carte: c('5', 0) }], carte: '6', ok: x => x.parts?.[0].prise, texte: N => `${N(1)} s'arrête 6 trous devant toi. Ton 6 tombe pile dessus : mange son pion !`, sinon: N => `Avec ton 6, tu tombes pile sur le pion de ${N(1)}. Essaie !` },
  { regarde: N => `Son pion repart à la case départ ! À ${N(2)}…`, adverse: [{ j: 2, b: 0, n: -4, carte: c('4', 3) }], carte: 'V', ok: x => deux(x, '0-0', '3-0'), texte: N => `${N(2)} te bloque : on ne saute jamais un pion, donc ton 9 et ton 3 sont grisés. Mais le Valet échange deux pions : prends la place de ${N(3)}, juste avant ton couloir.`, sinon: N => `Touche ton pion, puis celui de ${N(3)}, juste avant ton couloir.` },
  { carte: 'toutes', texte: N => `Quel bond ! Mais ${N(1)} est juste devant toi et rien ne passe. Quand aucune carte n'est jouable, tu jettes toute ta main.` },
  { texte: () => 'Retiens la seule exception : si c\'est un pieu qui te bloque, tu ne jettes qu\'une carte par tour.' },
  { main: [c('8', 2), c('A', 0), c('4', 1), c('7', 0), c('R', 2)], regarde: N => `Nouvelle donne ! Et ${N(1)} s'en va…`, adverse: [{ j: 1, b: 1, n: 5, carte: c('5', 3) }], carte: '8', ok: x => fin(x.parts[0]) === 68, texte: () => 'La voie est libre. Compte jusqu\'au fond de ton couloir : 8 cases. Joue ton 8 pour ranger ce pion.', sinon: () => 'Joue plutôt ton 8 : il va tout au fond du couloir.' },
  { carte: 'A', ok: x => x.type === 'sort', texte: () => 'Un pion rangé, plus personne ne peut y toucher. Fais entrer le suivant avec ton As.', sinon: () => 'Fais entrer un pion avec ton As.' },
  { carte: '4', ok: x => x.parts[0].n === -4 && fin(x.parts[0]) === 60, texte: () => 'Voici la grande astuce : le 4 recule. Depuis ton trou de départ, tu te retrouves juste avant ton couloir, sans faire le tour !', sinon: () => 'Essaie le 4 : il recule, et ici c\'est une très bonne nouvelle.' },
  { carte: 'R', ok: x => x.type === 'sort', texte: () => 'Tu viens d\'économiser un tour entier. Fais entrer encore un pion avec ton Roi.', sinon: () => 'Fais entrer un pion avec ton Roi.' },
  { carte: '7', ok: x => x.parts.length === 2 && x.parts[0].prise && x.parts[0].n === 2 && fin(x.parts[1]) === 65, texte: N => `Le 7 se partage entre tes pions. Touche celui qui vient d'entrer et choisis 2 pour manger ${N(1)}. Puis 5 avec l'autre, pour rentrer.`, sinon: N => `Presque ! D'abord 2 avec le pion qui vient d'entrer, pour manger ${N(1)}. Ensuite 5 avec l'autre.` },
  { billes: [[68, 67, 66, 60], [20, -1, -1, -1], [44, 5, -1, -1], [30, 65, -1, -1]], main: [c('5', 1), c('9', 0), c('2', 2)], carte: '5', ok: x => fin(x.parts[0]) === 65, texte: () => "Avançons jusqu'à la fin. Il te reste un seul pion, et il faut tomber pile dans le trou libre. Joue ton 5 et choisis Rentrer.", sinon: () => 'Là, tu repartais pour un tour ! Joue ton 5 et choisis Rentrer.' },
];
export const RETENIR = [['Le pieu', 'Seulement en sortant. Un pion qui revient sur son trou de départ peut être mangé.'], ['Le 5 et le Valet', "Le 5 avance ton pion ou celui d'un autre. Le Valet échange deux pions, même de la même couleur, mais jamais le pieu d'un autre."], ['En équipe', 'Ton partenaire est en face. Vous échangez des cartes à chaque nouvelle main.'], ['Compter les cases', 'La règle en haut à gauche compte les cases, même quand ce n\'est pas ton tour.'], ['La donne', 'Le donneur change à chaque paquet. Le joueur après lui commence.']];
// Coup adverse écrit d'avance, au format du moteur
export const coupAdverse = (e, { j, b, n }) => { const p = e.j[j].billes[b]; return { type: 'avance', parts: [{ q: j, b, n, chemin: Array.from({ length: Math.abs(n) }, (_, i) => p + (i + 1) * Math.sign(n)), prise: null }] }; };
