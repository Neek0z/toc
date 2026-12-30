// Sur quoi joue-t-on ? Deux mises en page de plus que le téléphone (voir grand.css) :
// LARGE = ordi, tablette ou téléphone couché, plateau à gauche et panneau à droite ; HAUT = tablette debout, tout en plus grand.
const LARGE = matchMedia('(min-width:900px) and (min-aspect-ratio:1/1) and (min-height:561px),(min-width:540px) and (min-aspect-ratio:1/1) and (max-height:560px)');
export const large = () => LARGE.matches;
export const SOURIS = matchMedia('(hover:hover) and (pointer:fine)').matches, PETIT = Math.min(screen.width, screen.height) < 600;
const APPAREIL = PETIT ? 0 : SOURIS ? 2 : 1; // téléphone, tablette, ordi
export const MOTS = { ensemble: ['Un téléphone', 'Une tablette', 'Un ordi'][APPAREIL], ici: ['Joue sur ce téléphone', 'Joue sur cette tablette', 'Joue sur cet ordi'][APPAREIL], passe: ['Passe le téléphone à', 'Passe la tablette à', 'Laisse la place à'][APPAREIL] };
export const geste = t => APPAREIL === 2 ? t.replace(/\btouche\b/g, 'clique sur').replace(/\bTouche\b/g, 'Clique sur').replace(/, puis (celui|l'endroit)/g, ', puis sur $1') : t; // à la souris, on ne « touche » pas
// Sens de l'écran sur téléphone : auto (suit le téléphone), portrait ou landscape. Renvoie '' si c'est bon, sinon la raison.
// Android garde le sens choisi à l'installation et peut ignorer « any » : d'où le choix explicite, puis l'essai en plein écran.
export const PEUT_PIVOTER = PETIT && !!screen.orientation?.lock;
let plein = false;
const essayer = async s => { await Promise.race([screen.orientation.lock(s), new Promise(r => setTimeout(r, 1200))]); return s === 'any' || screen.orientation.type.startsWith(s); };
export async function orienter(sens, touche = false) { // touche : le joueur vient d'appuyer, donc le plein écran est permis
  if (!screen.orientation?.lock) return 'non prévu ici'; const s = sens === 'auto' ? 'any' : sens; let raison = '';
  if (plein && sens !== 'landscape') { plein = false; if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); }
  try { if (await essayer(s)) return ''; raison = 'sans effet'; } catch (x) { raison = x.name; }
  if (!touche || sens !== 'landscape' || document.fullscreenElement) return raison;
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); plein = true; if (await essayer(s)) return ''; raison = 'plein écran sans effet'; } catch (x) { raison += ', ' + x.name; }
  plein = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); return raison;
}
