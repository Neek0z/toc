// Sur quoi joue-t-on ? Deux mises en page de plus que le téléphone (voir grand.css) :
// LARGE = ordi ou tablette couchée, plateau à gauche et panneau à droite ; HAUT = tablette debout, tout en plus grand.
const LARGE = matchMedia('(min-width:900px) and (min-aspect-ratio:1/1) and (min-height:561px)');
export const large = () => LARGE.matches;
export const SOURIS = matchMedia('(hover:hover) and (pointer:fine)').matches, PETIT = Math.min(screen.width, screen.height) < 600;
const APPAREIL = PETIT ? 0 : SOURIS ? 2 : 1; // téléphone, tablette, ordi
export const MOTS = { ensemble: ['Un téléphone', 'Une tablette', 'Un ordi'][APPAREIL], ici: ['Joue sur ce téléphone', 'Joue sur cette tablette', 'Joue sur cet ordi'][APPAREIL], passe: ['Passe le téléphone à', 'Passe la tablette à', 'Laisse la place à'][APPAREIL] };
export const geste = t => APPAREIL === 2 ? t.replace(/\btouche\b/g, 'clique sur').replace(/\bTouche\b/g, 'Clique sur').replace(/, puis (celui|l'endroit)/g, ', puis sur $1') : t; // à la souris, on ne « touche » pas
// Installé sur un téléphone, le jeu reste debout ; une tablette peut tourner
if (PETIT && matchMedia('(display-mode:standalone)').matches) try { screen.orientation?.lock?.('portrait')?.catch(() => {}); } catch {}
