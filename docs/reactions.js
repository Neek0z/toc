// Réactions en partie : une liste fixe, on n'envoie que le numéro. Ne pas changer l'ordre, ajouter à la fin (32 au plus).
export const REACTIONS = ['😂', '😱', '😭', '😡', '😈', '👏', '🙏', '🎉', 'Aïe !', 'Bien joué !', 'Merci partenaire', 'Tu vas le payer', 'Quelle chance…', 'Allez, on joue !', 'Oups…', 'Trop facile', 'Même pas mal'];
export const estEmoji = r => r < 8, proposees = equipe => REACTIONS.map((_, r) => r).filter(r => equipe ? r !== 16 : r !== 10);
// Les joueurs automatiques réagissent parfois. graine : la même sur tous les téléphones, pour que chacun voie la même chose
const HUMEURS = { mange: [4, 0, 15, 4], victime: [2, 1, 3, 8, 11, 16], arrive: [7, 7, 15] };
export function humeur(quoi, graine, chance = .45) { const h = x => { const v = Math.sin((graine + 1) * 12.9898 + x * 78.233) * 43758.5453; return v - Math.floor(v); }; const L = HUMEURS[quoi]; return h(1) < chance ? L[h(2) * L.length | 0] : null; }
