// Déroulement : accueil, partie, menu. Relie le moteur (règles), la scène (3D) et les sons.
import { JOUEURS, REGLES } from './regles.js';
import { nouvelle, analyser, jouer, choisir, bouger } from './moteur.js';
import { BIOMES } from './biomes.js';
import { creerScene, SUITS } from './scene.js';
import { PIONS, formeValide } from './pions.js';
import { L, disponible, creer, rejoindre, agir, rafraichir, reprendre, quitter, oublier, fermer, attendreQue, oublierAttentes } from './ligne.js';
import { reveiller, jouerSon, activer, choisirAmbiance } from './sons.js';
const $ = i => document.getElementById(i), attente = ms => new Promise(r => setTimeout(r, ms));
const VITESSES = [['Lente', 2, '×½'], ['Normale', 1, '×1'], ['Rapide', .5, '×2'], ['Éclair', .16, '×6']];
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem('toc-' + k)) ?? d; } catch { return d; } }, garder = (k, v) => { try { localStorage.setItem('toc-' + k, JSON.stringify(v)); } catch {} };
const reg = { biome: 'volcan', n: 4, vitesse: 1, son: true, suivre: false, dessus: false, ...lire('reglages', {}) }; if (!BIOMES[reg.biome]) reg.biome = 'volcan'; if (!(reg.n >= 2 && reg.n <= 8)) reg.n = 4; if (!VITESSES[reg.vitesse]) reg.vitesse = 1;
const PRENOMS = ['Toi', 'Jean', 'Paul', 'Léa', 'Zoé', 'Hugo', 'Nina', 'Max'];
reg.joueurs = PRENOMS.map((nom, i) => ({ nom, formes: {}, humain: i === 0, ...(reg.joueurs?.[i] || {}) }));
const sur = t => String(t).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`), brut = j => reg.joueurs[j].nom || PRENOMS[j], forme = j => formeValide(reg.biome, reg.joueurs[j].formes[reg.biome], j);
// Qui joue sur ce téléphone ? moi = la personne qui le tient ; plusieurs = on se le passe
let table = false; const place = j => L.vue?.sieges[j], couleurFiche = () => table ? L.vue.moi : fiche, habits = () => table ? Array.from({ length: 8 }, (_, j) => place(j)?.formes || {}) : reg.joueurs.map(x => x.formes);
const humains = () => enJeu ? e.h : reg.joueurs.slice(0, reg.n).map(x => x.humain), plusieurs = () => !table && humains().filter(Boolean).length > 1, nomDe = j => table ? place(j)?.nom ?? 'Libre' : plusieurs() && brut(j) === 'Toi' ? 'Joueur ' + (j + 1) : brut(j);
let moi = 0, vus = [], total = 0;
let S, e = null, partie = 0, choix = -1, options = [], source = -1, resoudre = null, an = null, enJeu = false;
const pause = ms => attente(ms * VITESSES[reg.vitesse][1]), noter = () => garder('reglages', reg);
addEventListener('pointerdown', reveiller, true); addEventListener('pointerup', reveiller, true);

// --- réglages
function peindreReglages() {
  const b = BIOMES[reg.biome]; for (const [k, v] of Object.entries(b.ui)) document.documentElement.style.setProperty('--' + k, v);
  $('mot').textContent = b.mot; document.querySelector('meta[name=theme-color]')?.setAttribute('content', b.ui.nuit); $('nb').textContent = reg.n + ' joueurs'; $('moins').disabled = reg.n <= 2; $('plus').disabled = reg.n >= JOUEURS.length;
  $('biomes').innerHTML = Object.entries(BIOMES).map(([id, x]) => `<button data-b="${id}" aria-pressed="${id === reg.biome}" style="--f:${x.ui.accent};--t:${x.ui.sur}">${x.nom}</button>`).join('');
  if (!table) $('equipe').innerHTML = Array.from({ length: reg.n }, (_, j) => `<button data-j="${j}" style="--c:${JOUEURS[j].c}" aria-label="Modifier ${sur(nomDe(j))}"><img src="${S.apercu(j)}" alt=""><span>${sur(nomDe(j))}</span><small>${reg.joueurs[j].humain ? 'joue' : 'auto'}</small></button>`).join('');
  $('solo').setAttribute('aria-pressed', !reg.ligne && !plusieurs()); $('ensemble').setAttribute('aria-pressed', !reg.ligne && plusieurs()); $('distance').setAttribute('aria-pressed', !!reg.ligne); $('distance').hidden = !disponible;
  document.querySelectorAll('#choix .local').forEach(x => x.classList.toggle('cache', !!reg.ligne)); $('porte').hidden = !reg.ligne || table; $('salon').hidden = !(reg.ligne && table); if (reg.ligne) table ? peindreSalon() : peindrePorte();
  document.querySelectorAll('.vitesse').forEach(z => { z.innerHTML = VITESSES.map((v, i) => `<button data-v="${i}" aria-pressed="${i === reg.vitesse}">${v[0]}</button>`).join(''); });
  $('allure').textContent = VITESSES[reg.vitesse][2]; for (const k of ['son', 'suivre', 'dessus']) $(k).setAttribute('aria-pressed', reg[k]);
}
function regler(k, v) { reg[k] = v; noter(); peindreReglages(); if (k === 'vitesse') S.vitesse(VITESSES[v][1]); if (k === 'son') activer(v); if (k === 'dessus') S.vue(v); if (k === 'suivre' && !v) S.cadrer(); }
document.querySelectorAll('.vitesse').forEach(z => z.addEventListener('click', ev => { const b = ev.target.closest('[data-v]'); if (b) regler('vitesse', +b.dataset.v); }));
$('allure').onclick = () => { regler('vitesse', (reg.vitesse + 1) % VITESSES.length); dire('Vitesse : ' + VITESSES[reg.vitesse][0].toLowerCase()); };
for (const k of ['son', 'suivre', 'dessus']) $(k).onclick = () => regler(k, !reg[k]);
const voiler = async f => { $('voile').classList.remove('clair'); await attente(360); await f(); await attente(60); $('voile').classList.add('clair'); };
let change = false;
$('biomes').addEventListener('click', async ev => { const b = ev.target.closest('[data-b]'); if (!b || b.dataset.b === reg.biome || change) return; change = true; reg.biome = b.dataset.b; noter(); await voiler(() => { S.choisirBiome(reg.biome); peindreReglages(); choisirAmbiance(reg.biome); }); change = false; });

// --- fiche d'un joueur : prénom et figurine
let fiche = 0;
function peindreFiche() {
  document.querySelector('#fiche>div').style.setProperty('--c', JOUEURS[couleurFiche()].c); $('titre-fiche').textContent = reg.ligne ? 'Ton pion' : 'Joueur ' + (fiche + 1); $('qui').hidden = $('avant').hidden = $('apres').hidden = !!reg.ligne; $('nom').value = reg.ligne && brut(fiche) === 'Toi' ? '' : brut(fiche); const h = reg.joueurs[fiche].humain, seul = h && humains().filter(Boolean).length < 2; $('humain').setAttribute('aria-pressed', h); $('auto').setAttribute('aria-pressed', !h); $('auto').disabled = seul;
  $('formes').innerHTML = PIONS[reg.biome].map(([id, nom]) => `<button data-f="${id}" aria-pressed="${id === forme(fiche)}"><img src="${S.apercu(couleurFiche(), id)}" alt=""><span>${nom}</span></button>`).join('');
}
const jouerIci = (j, v) => { reg.joueurs[j].humain = v; noter(); peindreFiche(); peindreReglages(); }; $('humain').onclick = () => jouerIci(fiche, true); $('auto').onclick = () => jouerIci(fiche, false);
const groupe = v => { if (reg.ligne) { reg.ligne = false; quitterTable(); } reg.joueurs.forEach((x, i) => { x.humain = v || i === 0; }); noter(); peindreReglages(); mesurer(); S.cadrer(0); }; $('solo').onclick = () => groupe(false); $('ensemble').onclick = () => groupe(true); $('distance').onclick = () => { if (reg.ligne) return; reg.ligne = true; noter(); peindreReglages(); mesurer(); S.cadrer(0); if (L.session) retrouver(false); };
const ouvrirFiche = j => { fiche = j; peindreFiche(); $('fiche').hidden = false; }, fermerFiche = () => { $('fiche').hidden = true; $('nom').blur(); if (table && !enJeu) agir('profil', profil()).catch(x => souci(x.message)); peindreReglages(); };
$('equipe').addEventListener('click', ev => { const b = ev.target.closest('[data-j]'); if (b) ouvrirFiche(+b.dataset.j); });
$('nom').addEventListener('input', () => { reg.joueurs[fiche].nom = $('nom').value.trim(); noter(); });
$('nom').addEventListener('keydown', ev => { if (ev.key === 'Enter') $('nom').blur(); });
$('formes').addEventListener('click', ev => { const b = ev.target.closest('[data-f]'); if (!b) return; reg.joueurs[fiche].formes[reg.biome] = b.dataset.f; noter(); if (!table) S.habiller(habits()); peindreFiche(); });
$('avant').onclick = () => ouvrirFiche((fiche + reg.n - 1) % reg.n); $('apres').onclick = () => ouvrirFiche((fiche + 1) % reg.n); $('valider').onclick = fermerFiche; $('fiche').addEventListener('click', ev => { if (ev.target.id === 'fiche') fermerFiche(); });

// --- messages : ce que chacun vient de faire
const journal = [], cEst = j => j === moi && !plusieurs(), de = j => /^[aeiouyhàâéèêëîïôöûü]/i.test(nomDe(j)) ? "d'" + nomDe(j) : 'de ' + nomDe(j);
const dit = (j, il, tu) => cEst(j) ? 'Tu ' + tu : nomDe(j) + ' ' + il, pionDe = j => cEst(j) ? 'ton pion' : 'un pion ' + de(j), pieuDe = (p, moi) => p.j === moi ? (cEst(moi) ? 'ton pieu' : 'son propre pieu') : cEst(p.j) ? 'ton pieu' : 'le pieu ' + de(p.j);
function annoncer(j, texte, fort) {
  total++; journal.unshift({ j, texte }); journal.length = Math.min(60, journal.length); const f = $('fil'), x = document.createElement('p'); if (fort) x.className = 'fort'; if (j >= 0) { const i = new Image(); i.src = S.apercu(j); i.alt = ''; x.append(i); }
  x.append(Object.assign(document.createElement('span'), { textContent: texte })); f.append(x); while (f.children.length > 2) f.firstChild.remove();
}
function raconter(j, c, carte, posees, par, prise) {
  if (!c) {
    const k = posees.length, toutes = k > 1 || REGLES.bloqueSansPieu === 'toutes' && !par?.pieu, la = par?.pieu ? `pas passer ${pieuDe(par, j)}` : par ? `pas dépasser ${cEst(par.j) ? 'ton pion' : nomDe(par.j)}` : 'pas jouer';
    const fin = (a, b) => toutes && k > 1 ? `${a} ses ${k} cartes`.replace('ses', b) : `${a} ${toutes ? 'sa dernière carte'.replace('sa', b === 'tes' ? 'ta' : 'sa') : 'une carte'}`;
    return annoncer(j, dit(j, `ne peut ${la} et ${fin('jette', 'ses')}`, `ne peux ${la} et ${fin('jettes', 'tes')}`));
  }
  if (c.type === 'echange') { const { de: a, cible: b } = c; return annoncer(j, a.j === j ? dit(j, `échange sa place avec ${cEst(b.j) ? 'toi' : nomDe(b.j)}`, `échanges ta place avec ${nomDe(b.j)}`) : dit(j, `échange les pions ${cEst(a.j) ? 'à toi' : de(a.j)} et ${cEst(b.j) ? 'à toi' : de(b.j)}`.replace(/(les pions )à toi et (.*)/, 'ton pion avec celui $2').replace(/les pions (.*) et à toi/, 'ton pion avec celui $1'), `échanges les pions ${de(a.j)} et ${de(b.j)}`), true); }
  const mange = prise ? ` et mange${cEst(j) ? 's' : ''} ${pionDe(prise.j)}` : '', but = c.chemin.at(-1), n = REGLES.cartes[carte.r].avance;
  if (c.type === 'sort') return annoncer(j, dit(j, 'sort un pion', 'sors un pion') + mange, !!prise);
  annoncer(j, dit(j, n < 0 ? 'recule de ' + -n : 'avance de ' + n, n < 0 ? 'recules de ' + -n : 'avances de ' + n) + mange + (but > e.L ? (cEst(j) ? ' et rentres au couloir' : ' et rentre au couloir') : ''), !!prise);
}
function etiquette(j, b, p, texte) { const q = S.ecran(j, b, p), x = document.createElement('b'); x.className = 'etiquette'; x.textContent = texte; x.style.cssText = `left:${Math.min(innerWidth - 40, Math.max(40, q.x))}px;top:${q.y - 26}px;--c:${JOUEURS[j].c}`; $('partie').append(x); setTimeout(() => x.remove(), 1500); }
const ouvrirJournal = () => { $('liste').innerHTML = journal.map(x => `<li>${x.j >= 0 ? `<img src="${S.apercu(x.j)}" alt="">` : ''}<span>${sur(x.texte)}</span></li>`).join('') || '<li><span>Rien pour le moment.</span></li>'; $('journal').hidden = false; $('menu').hidden = true; };
$('fil').onclick = $('voir').onclick = ouvrirJournal; $('clore').onclick = () => { $('journal').hidden = true; }; $('journal').addEventListener('click', ev => { if (ev.target.id === 'journal') $('journal').hidden = true; });

// --- écrans
const mesurer = () => { const cote = matchMedia('(min-aspect-ratio:1/1) and (max-height:560px)').matches, h = x => document.querySelector(x).getBoundingClientRect(); S.taille(enJeu ? cote ? { h: 0, b: 0, d: innerWidth / 2 } : { h: h('#partie header').height, b: h('#partie footer').height, d: 0 } : cote ? { h: 0, b: 0, d: innerWidth * .52 } : { h: h('#titre').height - 14, b: h('#choix').height, d: 0 }); };
function ecran(jeu) { enJeu = jeu; $('accueil').hidden = jeu; $('partie').hidden = !jeu; $('menu').hidden = $('fin').hidden = $('fiche').hidden = $('journal').hidden = $('passe').hidden = true; $('fil').textContent = ''; S.mode(!jeu); mesurer(); veiller(jeu); $('neuf').textContent = table ? 'Quitter la partie' : 'Recommencer'; }
let veille = null; async function veiller(v) { try { if (v && !veille) { veille = await navigator.wakeLock?.request('screen'); veille?.addEventListener('release', () => { veille = null; }); } else if (!v) { await veille?.release(); veille = null; } } catch { veille = null; } } // l'écran reste allumé pendant la partie
document.addEventListener('visibilitychange', () => { if (!document.hidden && enJeu) veiller(true); });
const vitrine = () => { const n = table ? L.vue.n : reg.n, d = nouvelle(n, !table); S.habiller(habits()); S.construire(n); S.placer(d); };
function accueil() { partie++; resoudre = null; enJeu = false; oublierAttentes(); table = !!reg.ligne && L.vue?.statut === 'salon'; $('aide').hidden = true; S.vitesse(VITESSES[reg.vitesse][1]); S.tourner(0, 0); S.montrer([]); S.vider(); vitrine(); $('reprendre').hidden = !(e && !e.ligne && e.gagnant < 0); peindreReglages(); ecran(false); S.cadrer(700); }
const nombre = n => { reg.n = n; if (!reg.joueurs.slice(0, n).some(x => x.humain)) reg.joueurs[0].humain = true; noter(); peindreReglages(); vitrine(); S.cadrer(0); };
$('moins').onclick = () => nombre(reg.n - 1); $('plus').onclick = () => nombre(reg.n + 1);
const neuve = () => Object.assign(nouvelle(reg.n, REGLES.departLance), { h: reg.joueurs.slice(0, reg.n).map(x => x.humain) }); $('jouer').onclick = () => lancer(neuve()); $('reprendre').onclick = () => lancer(e);
$('ouvrir').onclick = () => { $('neuf').textContent = table ? 'Quitter la partie' : 'Recommencer'; $('menu').hidden = false; $('fermer').focus({ preventScroll: true }); }; $('fermer').onclick = () => { $('menu').hidden = true; }; $('menu').addEventListener('click', ev => { if (ev.target.id === 'menu') $('menu').hidden = true; });
$('quitter').onclick = $('fin-accueil').onclick = accueil; const encore = () => lancer(Object.assign(nouvelle(e.n, REGLES.departLance), { h: e.h }));
$('rejouer').onclick = () => { if (!table) return encore(); $('fin').hidden = true; agir('rejouer').catch(x => { $('fin').hidden = false; dire(x.message); }); };
$('neuf').onclick = () => { if (!table) return encore(); if ($('neuf').textContent !== 'Vraiment ?') { $('neuf').textContent = 'Vraiment ?'; return; } quitter(); accueil(); };
addEventListener('keydown', ev => { if (ev.key === 'Escape') { $('menu').hidden = $('journal').hidden = true; if (!$('fiche').hidden) fermerFiche(); } });

// --- affichage de la partie
const dire = t => { $('etat').textContent = t; };
function afficher() {
  $('joueurs').className = e.n > 5 ? 'serre' : '';
  $('joueurs').innerHTML = e.j.map((x, j) => { const k = x.billes.filter(p => p > e.L).length; return `<li class="${j === e.tour && e.gagnant < 0 ? 'actif' : ''}" aria-label="${sur(nomDe(j))} : ${k} pions arrivés">${e.n < 6 ? `<em>${sur(nomDe(j))}</em>` : ''}<span><i style="--c:${JOUEURS[j].c}"></i>${k}</span></li>`; }).join('');
  const m = e.j[moi]?.main || [], k = m.length, pas = Math.min(68, (Math.min(innerWidth, 470) - 100) / Math.max(1, k - 1)); $('main').className = resoudre ? '' : 'attend'; $('jeter').hidden = !(resoudre && an?.jette === 'toutes');
  $('main').innerHTML = m.map((c, i) => { const d = i - (k - 1) / 2; return `<button class="carte ${c.s === 1 || c.s === 2 ? 'r' : ''} ${resoudre && an && !an.aucun && !an.possibles[i].length ? 'non' : ''} ${i === choix ? 'choisie' : ''}" data-i="${i}" style="--x:${d * pas}px;--y:${d * d * 2.4}px;--r:${d * 3.4}deg" aria-label="${c.r} de ${['pique', 'cœur', 'carreau', 'trèfle'][c.s]}, ${REGLES.cartes[c.r].aide}"><b>${c.r}</b><svg viewBox="0 0 24 24"><path d="${SUITS[c.s]}"/></svg><small>${REGLES.cartes[c.r].aide}</small></button>`; }).join('');
}
// --- tour du joueur : carte, puis pion (deux pions pour un échange)
function passer(j) { // on se passe le téléphone : la main reste cachée tant que la bonne personne n'a pas confirmé
  return new Promise(ok => { moi = -1; an = null; afficher(); dire('Au tour ' + de(j)); const L = journal.slice(0, Math.min(6, total - (vus[j] || 0))).reverse(); $('passe-img').src = S.apercu(j); $('passe-nom').textContent = nomDe(j); $('pret').textContent = `C'est moi, ${nomDe(j)}`;
    document.querySelector('#passe>div').style.setProperty('--c', JOUEURS[j].c); $('recap').innerHTML = L.map(x => `<li>${x.j >= 0 ? `<img src="${S.apercu(x.j)}" alt="">` : ''}<span>${sur(x.texte)}</span></li>`).join(''); $('passe').hidden = false; S.tourner(j); $('pret').onclick = () => { $('passe').hidden = true; moi = j; ok(); }; });
}
function attendre() {
  return new Promise(r => { resoudre = r; choix = source = -1; options = []; an = analyser(e, moi); afficher();
    dire(!an.aucun ? (plusieurs() ? `${nomDe(moi)}, choisis une carte` : 'À toi : choisis une carte') : an.jette === 'une' ? `Bloqué par ${an.par.j === moi ? 'ton pieu' : pieuDe(an.par, moi)} : jette une carte` : an.par ? `Bloqué derrière ${nomDe(an.par.j)}` : 'Aucun coup possible');
    if (an.par) { S.effet('bloque', an.par.j, an.par.b, e.j[an.par.j].billes[an.par.b]); etiquette(an.par.j, an.par.b, e.j[an.par.j].billes[an.par.b], an.par.pieu ? 'Pieu !' : 'Bloqué'); jouerSon('bloque'); } });
}
function finir(r) { const f = resoudre; resoudre = null; choix = source = -1; options = []; S.montrer([]); f?.(r); }
const cle = x => x.j + '-' + x.b, posDe = x => ({ ...x, p: e.j[x.j].billes[x.b] });
function cibles() {
  if (options[0]?.type === 'echange') {
    if (source === -1) return [...new Map(options.flatMap(c => [c.de, c.cible]).map(x => [cle(x), x])).values()].map(x => ({ ...posDe(x), prend: cle(x) }));
    return [...options.filter(c => cle(c.de) === source || cle(c.cible) === source).map(c => ({ ...posDe(cle(c.de) === source ? c.cible : c.de), c }))];
  }
  return options.flatMap(c => [{ j: moi, b: c.b, p: e.j[moi].billes[c.b], c }, { j: moi, b: c.b, p: c.chemin.at(-1), c }]);
}
$('jeter').onclick = () => { if (resoudre) finir({ i: 'toutes', c: null }); };
$('main').addEventListener('click', ev => {
  const x = ev.target.closest('.carte'); if (!x || !resoudre) return; const i = +x.dataset.i;
  if (an.aucun) return finir({ i: an.jette === 'toutes' ? 'toutes' : i, c: null });
  const l = an.possibles[i]; if (!l.length) return dire('Cette carte ne permet aucun coup');
  if (i === choix && options.length === 1) return finir({ i, c: options[0] });
  choix = i; options = l; source = -1;
  jouerSon('carte'); $('main').querySelectorAll('.carte').forEach((c, k) => c.classList.toggle('choisie', k === i)); S.montrer(cibles());
  dire(l[0].type === 'echange' ? 'Touche le premier pion à échanger' : l.length === 1 ? 'Touche le pion, ou la carte à nouveau' : 'Touche le pion à jouer');
});
let appui = null;
$('vue3d').addEventListener('pointerdown', ev => { appui = ev.isPrimary ? { x: ev.clientX, y: ev.clientY } : null; });
$('vue3d').addEventListener('pointerup', ev => {
  if (!appui || !resoudre || choix < 0 || Math.hypot(ev.clientX - appui.x, ev.clientY - appui.y) > 9) return;
  let m = null; for (const t of cibles()) { const q = S.ecran(t.j, t.b, t.p), d = Math.hypot(q.x - ev.clientX, q.y - ev.clientY); if (d < 40 && (!m || d < m.d)) m = { d, t }; }
  if (!m) { if (source !== -1) { source = -1; S.montrer(cibles()); dire('Touche le premier pion à échanger'); } return; }
  if (m.t.prend) { source = m.t.prend; S.montrer(cibles()); return dire('Avec lequel l\'échanger ?'); } const c = m.t.c;
  finir({ i: choix, c });
});

// Montre un coup déjà joué : message, cartes, déplacement, effets. Renvoie false si la partie a été quittée entre-temps
async function animer(j, c, posees, bloc, main, la) {
  const prise = c?.prise; const carte = posees.at(-1); raconter(j, c, carte, posees, bloc, prise); if (main) { vus[j] = total; dire(plusieurs() ? nomDe(j) + ' joue' : 'Tu joues'); }
  if (bloc && !main) { S.effet('bloque', bloc.j, bloc.b, e.j[bloc.j].billes[bloc.b]); etiquette(bloc.j, bloc.b, e.j[bloc.j].billes[bloc.b], bloc.pieu ? 'Pieu !' : 'Bloqué'); jouerSon('bloque'); }
  for (const x of posees) { const p = S.poser(j, x, main ? 440 : 380); jouerSon('carte'); if (x === carte) await p; else await pause(110); if (!la()) return false; }
  if (c) {
    const ech = c.type === 'echange', but = ech ? c.vers : c.chemin.at(-1), n = REGLES.cartes[carte.r].avance; if (reg.suivre) S.suivre(ech ? c.de.j : j, ech ? c.de.b : c.b, but, 500);
    if (ech) { const { de: a, cible: b } = c; S.effet('echange', a.j, a.b, but); S.effet('echange', b.j, b.b, c.retour); jouerSon('echange'); await Promise.all([S.vol(a.j, a.b, but, 900, 3), S.vol(b.j, b.b, c.retour, 900, 1.5)]); S.effet('pose', a.j, a.b, but); S.effet('pose', b.j, b.b, c.retour); jouerSon('pose'); }
    else if (c.type === 'sort') { if (!prise) { S.effet('sortie', j, c.b, 0); jouerSon('sortie'); } await S.vol(j, c.b, 0, 560, 2.2); }
    else await S.sauts(j, c.b, c.chemin, main ? 150 : 105, (fin, p) => { if (la() && !fin) { jouerSon('pas'); S.effet('pas', j, c.b, p); } });
    if (!la()) return false;
    if (c.type === 'avance') etiquette(j, c.b, but, prise ? 'Miam !' : n < 0 ? '−' + -n : '+' + n); else if (!ech) etiquette(j, c.b, 0, prise ? 'Miam !' : 'Sortie');
    if (prise) { S.effet('prise', j, c.b, but); jouerSon('prise'); await S.vol(prise.j, prise.b, -1, 1050, 3, 'prise'); }
    else if (but > e.L && c.type === 'avance') { S.effet('arrivee', j, c.b, but); jouerSon('arrivee'); await pause(420); }
    else if (!ech) { S.effet('pose', j, c.b, but); jouerSon('pose'); }
    if (!la()) return false;
  } else await pause(bloc ? 420 : 200);
  return la();
}

// --- boucle de jeu
async function lancer(etat) {
  const id = ++partie, la = () => id === partie; table = false; S.habiller(habits()); resoudre = null; e = etat; e.h ??= e.j.map((_, j) => j === 0); vus = []; total = 0; enJeu = true; moi = plusieurs() ? -1 : e.h.indexOf(true); S.montrer([]); S.vider(); S.construire(e.n); S.tourner(Math.max(0, moi), 0); S.placer(e); S.pioche(.8); journal.length = 0; ecran(true); afficher(); dire('La partie commence'); S.cadrer(900);
  await pause(900);
  while (la() && e.gagnant < 0) {
    garder('partie', e); const j = e.tour, manche = e.manche, main = e.h[j]; let r;
    if (main) { if (moi !== j) { await passer(j); if (!la()) return; } else if (reg.suivre) S.cadrer(500); r = await attendre(); } else { an = null; afficher(); dire('Au tour ' + de(j)); await pause(200); r = choisir(e, j); }
    if (!la()) return;
    const c = r.c, bloc = c ? null : analyser(e, j).par, tour = e.tour, posees = jouer(e, j, r.i, c), suite = e.tour; e.tour = tour; afficher(); e.tour = suite;
    if (!await animer(j, c, posees, bloc, main, la)) return;
    S.placer(e); S.pioche(Math.max(.1, e.pioche.length / (52 * REGLES.paquets(e.n)))); await pause(main ? 260 : 170); if (e.manche > manche && e.gagnant < 0) annoncer(-1, `Nouvelle donne : ${Math.max(...e.j.map(x => x.main.length))} cartes chacun`);
  }
  if (!la()) return; garder('partie', null); an = null; afficher(); S.cadrer(); S.victoire(); jouerSon('victoire'); dire('Partie terminée'); $('gagnant').textContent = cEst(e.gagnant) ? 'Tu as gagné !' : nomDe(e.gagnant) + ' gagne !'; $('rejouer').hidden = false; $('suite').hidden = true; await attente(2600); if (la()) $('fin').hidden = false;
}

// --- en ligne : porte d'entrée, salon, partie
const souci = t => { $('souci').textContent = t; $('souci').hidden = !t; if (!enJeu) mesurer(); }, profil = () => ({ nom: brut(0), formes: reg.joueurs[0].formes }), hote = () => L.vue.moi === L.vue.hote;
function quitterTable() { table = false; fermer(); L.vue = null; souci(''); vitrine(); }
function peindrePorte() { $('mon-image').src = S.apercu(0, forme(0)); if (document.activeElement !== $('pseudo')) $('pseudo').value = brut(0) === 'Toi' ? '' : brut(0); $('revenir').hidden = !L.session; $('revenir').textContent = 'Reprendre la partie ' + (L.session?.code || ''); }
function peindreSalon() {
  const v = L.vue; $('le-code').textContent = v.code; $('nb2').textContent = v.n + ' joueurs'; $('reglage-hote').hidden = $('demarrer').hidden = !hote(); $('moins2').disabled = v.n <= Math.max(2, v.sieges.length); $('plus2').disabled = v.n >= 8;
  $('attables').innerHTML = Array.from({ length: v.n }, (_, j) => { const x = v.sieges[j], t = x ? j === v.moi ? 'toi' : j === v.hote ? 'hôte' : 'prêt' : 'auto'; return `<${j === v.moi ? 'button' : 'div'} class="${x ? '' : 'vide'} ${j === v.moi ? 'toi' : ''}" style="--c:${JOUEURS[j].c}"><img src="${S.apercu(j)}" alt=""><span>${x ? sur(x.nom) : 'Place libre'}</span><small>${t}</small></${j === v.moi ? 'button' : 'div'}>`; }).join('');
  if (!hote()) souci(`${v.sieges[v.hote]?.nom || "L'hôte"} lancera la partie`); else souci('');
}
$('attables').addEventListener('click', ev => { if (ev.target.closest('.toi')) ouvrirFiche(0); }); $('mon-pion').onclick = () => ouvrirFiche(0);
$('pseudo').addEventListener('input', () => { reg.joueurs[0].nom = $('pseudo').value.trim(); noter(); souci(''); });
$('code').addEventListener('input', () => { $('code').value = $('code').value.toUpperCase().replace(/[^A-Z]/g, ''); souci(''); });
async function entrerSalon(f) { // évite les doubles appuis et montre l'erreur en clair
  if ($('porte').classList.contains('occupe')) return; if (brut(0) === 'Toi') { souci('Écris ton prénom, les autres te reconnaîtront'); return $('pseudo').focus(); }
  $('porte').classList.add('occupe'); souci('Connexion…'); try { await f(); souci(''); if (L.vue.statut === 'salon') accueil(); else lancerEnLigne(false); } catch (x) { souci(x.message); } finally { $('porte').classList.remove('occupe'); }
}
$('creer').onclick = () => entrerSalon(() => creer({ ...profil(), n: reg.n }));
$('porte').addEventListener('submit', ev => { ev.preventDefault(); const c = $('code').value; if (c.length !== 5) return souci('Le code fait 5 lettres'); $('code').blur(); entrerSalon(() => rejoindre(c, profil())); });
async function retrouver(direct) { try { souci('Connexion…'); await reprendre(); souci(''); if (!reg.ligne) return; if (L.vue.statut === 'salon') accueil(); else if (direct) lancerEnLigne(false); else { fermer(); L.vue = null; peindreReglages(); } } catch (x) { if (!x.reseau) oublier(); if (reg.ligne) souci(x.reseau ? x.message : 'Cette partie n\'existe plus'); peindreReglages(); } }
$('revenir').onclick = () => retrouver(true); $('partir').onclick = async () => { await quitter(); table = false; souci(''); accueil(); };
$('demarrer').onclick = () => { $('demarrer').disabled = true; agir('demarrer').catch(x => souci(x.message)).finally(() => { $('demarrer').disabled = false; }); };
const places = d => agir('nombre', { n: L.vue.n + d }).catch(x => souci(x.message)); $('moins2').onclick = () => places(-1); $('plus2').onclick = () => places(1);
$('inviter').onclick = async () => { const url = location.origin + location.pathname + '?p=' + L.vue.code, d = { title: 'Toc', text: `Rejoins ma partie de Toc, code ${L.vue.code}`, url }; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(url); $('inviter').textContent = 'Lien copié'; setTimeout(() => { $('inviter').textContent = 'Inviter'; }, 2000); } } catch (x) { if (x.name !== 'AbortError') souci(url); } };
L.surVue = v => { if (!table || enJeu) return; if (v.statut !== 'salon') return lancerEnLigne(true); S.habiller(habits()); vitrine(); peindreReglages(); mesurer(); S.cadrer(0); };
L.surLien = p => { if (enJeu && table) $('partie').classList.toggle('perdu', p); };

const etatDe = v => ({ v: 2, ligne: true, n: v.n, L: v.etat.L, tour: v.etat.tour, manche: v.etat.manche, gagnant: v.etat.gagnant, pioche: Array(v.etat.pioche), h: v.etat.j.map((_, j) => j === v.moi), j: v.etat.j.map((x, j) => ({ billes: [...x.billes], main: j === v.moi ? [...v.etat.main] : Array(x.cartes).fill(null) })) });
const bouton = (t, f) => { $('aide').textContent = t; $('aide').hidden = !t; $('aide').onclick = f; };
async function lancerEnLigne(depuisDebut) {
  const id = ++partie, la = () => id === partie, allure = () => VITESSES[reg.vitesse][1]; table = true; resoudre = null; an = null; e = etatDe(L.vue); moi = L.vue.moi; vus = []; total = 0; journal.length = 0; enJeu = true;
  const donner = k => { e.j.forEach((x, j) => { x.main = j === moi ? [...L.vue.etat.main] : Array(k).fill(null); }); };
  const remettre = ev => { e.gagnant = -1; ev.billes.forEach((b, j) => { e.j[j].billes = [...b]; }); donner(ev.donne); $('fin').hidden = true; S.vider(); $('fil').textContent = ''; journal.length = 0; };
  const debut = depuisDebut && L.coups.findLast(c => c.debut); let fait = debut ? debut.s : L.vue.seq; if (debut) remettre(debut);
  S.montrer([]); S.vider(); S.habiller(habits()); S.construire(e.n); S.tourner(moi, 0); S.placer(e); S.pioche(.8); ecran(true); afficher(); dire('La partie commence'); bouton(''); S.cadrer(900); await attente(900);
  while (la()) {
    const ev = L.coups.find(c => c.s === fait + 1);
    if (ev) { // rejouer à l'écran ce que le serveur a validé, un coup après l'autre
      S.vitesse(L.vue.seq - fait > 9 ? Math.min(.3, allure()) : allure()); bouton('');
      if (ev.debut) { remettre(ev); S.placer(e); afficher(); dire('Nouvelle partie'); fait = ev.s; S.cadrer(); await attente(700); continue; }
      const { j, c, cartes } = ev, m = e.j[j].main, main = j === moi; e.tour = j; an = null; afficher(); if (!main) { dire('Au tour ' + de(j)); await pause(200); if (!la()) return; }
      if (c) bouger(e, j, c); if (main) for (const x of cartes) { const k = m.findIndex(y => y.r === x.r && y.s === x.s); if (k >= 0) m.splice(k, 1); } else m.length = Math.max(0, m.length - cartes.length);
      afficher(); if (!await animer(j, c, cartes, ev.par, main, la)) return; S.placer(e); if (ev.donne) { donner(ev.donne); annoncer(-1, `Nouvelle donne : ${ev.donne} cartes chacun`); } fait = ev.s; await pause(main ? 260 : 170); continue;
    }
    S.vitesse(allure()); const v = L.vue; e = etatDe(v); moi = v.moi; fait = v.seq; S.placer(e); S.pioche(Math.max(.1, v.etat.pioche / (52 * REGLES.paquets(e.n)))); an = null; afficher(); const neuf = x => x.seq !== fait;
    if (v.statut === 'fini') {
      S.cadrer(); S.victoire(); jouerSon('victoire'); dire('Partie terminée'); await attente(2600); if (!la()) return; const h = hote(); $('gagnant').textContent = cEst(e.gagnant) ? 'Tu as gagné !' : nomDe(e.gagnant) + ' gagne !'; $('rejouer').hidden = !h; $('suite').hidden = h; $('suite').textContent = `${v.sieges[v.hote]?.nom || "L'hôte"} peut relancer une partie`; if (!neuf(L.vue)) $('fin').hidden = false;
      await attendreQue(neuf); continue;
    }
    if (v.sieges[moi].absent) { dire('Ta place joue toute seule'); bouton('Reprendre', () => { bouton(''); agir('revenir').catch(x => dire(x.message)); }); await attendreQue(x => neuf(x) || !x.sieges[moi].absent); bouton(''); continue; }
    if (e.tour === moi) {
      if (reg.suivre) S.cadrer(500); if (document.hidden || !document.hasFocus()) jouerSon('sortie'); navigator.vibrate?.(60);
      const r = await Promise.race([attendre(), attendreQue(neuf).then(() => null)]); if (!la()) return; if (!r) { finir(null); continue; }
      const k = r.c ? an.possibles[r.i].indexOf(r.c) : 0; an = null; afficher(); dire('Tu joues'); try { await agir('jouer', { seq: fait, i: r.i, k }); } catch (x) { if (!la()) return; dire(x.message); await attente(1400); await rafraichir().catch(() => {}); } continue;
    }
    dire('Au tour ' + de(e.tour)); const t = setTimeout(() => { if (la() && !neuf(L.vue)) { dire(nomDe(e.tour) + ' ne répond pas'); bouton('Jouer à sa place', () => { bouton(''); agir('remplacer').catch(x => dire(x.message)); }); } }, 45000);
    await attendreQue(neuf); clearTimeout(t); bouton('');
  }
}

async function demarrer(d) {
  try { S = creerScene($('vue3d')); } catch (x) { console.error(x); $('voile').textContent = "La 3D n'est pas disponible sur cet appareil."; return; }
  await Promise.race([Promise.all(['400 40px Caprasimo', '600 40px Figtree', '700 40px Figtree'].map(f => document.fonts.load(f))).catch(() => {}), attente(2500)]); await attente(30);
  const sauve = d?.e?.ligne ? null : d?.e || lire('partie', null); if (sauve?.v === 2 && sauve.gagnant < 0 && sauve.j?.length === sauve.n && sauve.L === sauve.n * REGLES.casesParJoueur) e = sauve;
  const lien = disponible && new URLSearchParams(location.search).get('p')?.toUpperCase(); if (lien && /^[A-Z]{5}$/.test(lien)) { reg.ligne = true; $('code').value = lien; history.replaceState(null, '', location.pathname); } if (!disponible) reg.ligne = false;
  S.habiller(habits()); S.choisirBiome(reg.biome); S.vitesse(VITESSES[reg.vitesse][1]); S.vue(reg.dessus); activer(reg.son); choisirAmbiance(reg.biome); peindreReglages(); addEventListener('resize', mesurer);
  if (d?.enJeu && e && !e.ligne) lancer(e); else accueil(); if (reg.ligne && L.session && (!lien || lien === L.session.code)) retrouver(true); await attente(80); $('voile').classList.add('clair');
}
if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
window.claude?.hot?.snapshot?.(() => ({ e, enJeu }));
window.claude?.hot?.ready ? window.claude.hot.ready(demarrer) : demarrer(window.claude?.hot?.data);
