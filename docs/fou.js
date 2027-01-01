// Toc fou, côté écran : dessins, couleurs et noms des pièges selon le biome. Les règles sont dans regles.js et moteur.js.
export const TRAITS = { // dessins au trait, 24 × 24
  arriere: 'M9 4L3 10l6 6M3 10h11a5 5 0 0 1 0 10h-4', table: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z', fragile: 'M12 3l8 3v6c0 5-3.500 8-8 9c-4.500-1-8-4-8-9V6zM13 6l-3 5 4 2-3 5', saute: 'M3 17a9 9 0 0 1 17-3M21 7v7h-7M11 19h2', double: 'M3 8l7 9M10 8l-7 9M14 10a3 3 0 1 1 5.200 2L14 18h7', cadeau: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2-4-7-4-6-1c.4 1 3 1 6 1zM12 7c2-4 7-4 6-1c-.4 1-3 1-6 1z',
  tremplin: 'M12 13V3M7 8l5-5 5 5M5 17h14M7 21h10', portail: 'M12 12a2 2 0 1 1 2 2a5 5 0 0 1-7-5a7 7 0 0 1 12 1a9 9 0 0 1-9 11', bouclier: 'M12 3l8 3v6c0 5-3.500 8-8 9c-4.500-1-8-4-8-9V6z', trappe: 'M12 3v11M7 9l5 5 5-5M3 21l3-3 3 3 3-3 3 3 3-3 3 3',
  joker: 'M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z', fou: 'M4 18l-1-11 6 5 3-8 3 8 6-5-1 11zM4 21h16',
  hasard: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.500 8.500v.1M15.500 8.500v.1M12 12v.1M8.500 15.500v.1M15.500 15.500v.1',
  classique: 'M12 3a3.500 3.500 0 0 1 2 6.400c.3 3 1.500 5 3 7.600H7c1.500-2.600 2.700-4.600 3-7.600A3.500 3.500 0 0 1 12 3zM6 21h12', chute: 'M3 6h6l-1 4H3zM13 4h8v5h-7zM10 9l4 6M8 15l5 1-2 5-5-2zM17 13v6M15 17l2 2 2-2', ensemble: 'M4 8l6-2 4 12-6 2zM12 5h7v12h-4M7 12l3-1',
};
export const dessin = (id, cl = '') => `<svg class="trait ${cl}" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRAITS[id]}"/></svg>`;
export const TEINTES = { tremplin: '#a8f03a', portail: '#c07bff', bouclier: '#4adcff', trappe: '#ff4b4b' };
const NOMS = {
  volcan: ['Geyser', 'Tunnel de lave', "Armure d'obsidienne", 'Crevasse'], foret: ['Champignon', 'Terrier', 'Écorce', 'Fosse'], atelier: ['Ressort', 'Tiroir secret', 'Vernis', 'Trou de souris'],
  banquise: ['Souffle de baleine', 'Tunnel de glace', 'Igloo', 'Glace fine'], abysses: ['Jet de bulles', 'Grotte', 'Coquillage', 'Gouffre'], espace: ['Propulseur', 'Trou de ver', 'Champ de force', 'Trou noir'],
};
export const nomPiege = (biome, t) => NOMS[biome][['tremplin', 'portail', 'bouclier', 'trappe'].indexOf(t)];
