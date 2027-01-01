// Fiche des cartes : ce que fait chaque carte, avec les règles de la partie (e = { mode, regles, equipe, evt }). Textes seulement.
import { carte, opt, FOU } from './regles.js';
const phrase = L => L.filter(Boolean).join(' ');
export function fiche(e) {
  const S4 = e.mode === 'chute', piste = S4 ? 'sur le plateau' : 'sur la piste', pieu = !S4 && opt(e, 'pieu') !== 'aucun', c = r => carte(e, r), avance = r => `Avance de ${c(r).avance}.`;
  const sort = r => S4 ? avance(r) : c(r).avance ? `Sort un pion, ou avance de ${c(r).avance}.` : 'Sort un pion. Rien d\'autre.';
  return [
    [['A'], 'L\'As', sort('A')],
    [['R'], 'Le Roi', sort('R')],
    [['V'], 'Le Valet', opt(e, 'valet') === 'tous' ? phrase([`Échange deux pions ${piste} : les tiens, ceux des autres, même deux de la même couleur.`, pieu && 'Jamais le pieu d\'un autre.']) : phrase(['Échange un de tes pions avec celui d\'un autre.', pieu && 'Jamais son pieu.'])],
    [['4'], 'Le 4', c('4').avance > 0 ? avance('4') : phrase(['Recule de 4.', !S4 && opt(e, 'reculons') === 'oui' && 'S\'il passe par ton trou de départ, ton pion peut rentrer dans son couloir.'])],
    [['5'], 'Le 5', opt(e, 'cinq') === 'simple' ? avance('5') : phrase([opt(e, 'cinq') === 'choix' ? 'Fait avancer de 5 ton pion, ou celui d\'un autre.' : 'Fait avancer de 5 le pion d\'un autre.', pieu && 'Jamais un pieu.'])],
    [['7'], 'Le 7', c('7').partage ? phrase(['7 cases à partager entre tes pions, comme tu veux.', !S4 && opt(e, 'finir') === 'libre' && 'Si quelques cases suffisent pour gagner, le reste est perdu.', !S4 && e.equipe && 'Si tu ranges ton dernier pion, le reste sert aux pions de ton partenaire.']) : avance('7')],
    [['D'], 'La Dame', avance('D')],
    [['2', '3', '6', '8', '9', '10'], 'Les autres', 'Avancent du nombre écrit dessus.'],
  ];
}
export function savoir(e) { // [titre, texte]
  if (e.mode === 'chute') return [['Manger', 'Tombe pile sur un pion : il est perdu pour de bon.'], ['Passer par-dessus', 'On dépasse tout le monde. Les trous tombés ne comptent pas.'], ['Aucun coup possible', 'Tu jettes une carte.']];
  const d = opt(e, 'doubler'), p = opt(e, 'pieu'), b = opt(e, 'bloque');
  return [
    ['Manger', 'Tombe pile sur un pion : il retourne dans sa réserve.'],
    p !== 'aucun' && ['Le pieu', `Un pion qui vient de sortir est un pieu${p === 'toujours' ? ', et aussi quand il revient sur son départ' : ''}. Personne ne peut le manger ni le dépasser.`],
    ['Passer par-dessus', d === 'non' ? 'On ne dépasse aucun pion, même les siens.' : d === 'siens' ? 'On dépasse ses propres pions, jamais ceux des autres.' : `On dépasse tous les pions${p !== 'aucun' ? ', sauf un pieu' : ''}.`],
    ['Le couloir', phrase(['Après un tour, range tes 4 pions dans ton couloir, en tombant juste.', opt(e, 'tours') === 'oui' ? 'Tu peux aussi repartir pour un tour.' : 'Devant ton couloir, tu es obligé de rentrer.'])],
    ['Aucun coup possible', e.mode === 'ensemble' || b === 'une' ? 'Tu jettes une carte.' : b === 'tout' ? 'Tu jettes toute ta main.' : 'Derrière un pieu, tu jettes une carte. Sinon, toute ta main.'],
    e.equipe && ['En équipe', phrase([opt(e, 'echange') === 'oui' && 'Avant chaque main, tu échanges des cartes avec ton partenaire.', 'Quand tes 4 pions sont rangés, tu joues les siens.'])],
  ].filter(Boolean);
}
export const evenement = e => e.evt ? [FOU.evenements[e.evt].nom, FOU.evenements[e.evt].texte] : null;
