// Sur quoi joue-t-on ? Deux mises en page de plus que le téléphone (voir grand.css) :
// LARGE = ordi, tablette ou téléphone couché, plateau à gauche et panneau à droite ; HAUT = tablette debout, tout en plus grand.
const LARGE = matchMedia('(min-width:900px) and (min-aspect-ratio:1/1) and (min-height:561px),(min-width:540px) and (min-aspect-ratio:1/1) and (max-height:560px)');
export const large = () => LARGE.matches;
export const SOURIS = matchMedia('(hover:hover) and (pointer:fine)').matches, PETIT = Math.min(screen.width, screen.height) < 600;
const APPAREIL = PETIT ? 0 : SOURIS ? 2 : 1; // téléphone, tablette, ordi
export const MOTS = { ensemble: ['Un téléphone', 'Une tablette', 'Un ordi'][APPAREIL], ici: ['Joue sur ce téléphone', 'Joue sur cette tablette', 'Joue sur cet ordi'][APPAREIL], passe: ['Passe le téléphone à', 'Passe la tablette à', 'Laisse la place à'][APPAREIL] };
export const geste = t => APPAREIL === 2 ? t.replace(/\btouche\b/g, 'clique sur').replace(/\bTouche\b/g, 'Clique sur').replace(/, puis (celui|l'endroit)/g, ', puis sur $1') : t; // à la souris, on ne « touche » pas
// Une fois installé, le jeu suit la rotation de l'appareil (« any » passe avant le sens choisi à l'installation), ou reste debout si on le demande
export const PEUT_TOURNER = matchMedia('(display-mode:standalone)').matches && !!screen.orientation?.lock;
export const tourner = oui => { if (PEUT_TOURNER) try { screen.orientation.lock(oui ? 'any' : 'portrait').catch(() => {}); } catch {} };
