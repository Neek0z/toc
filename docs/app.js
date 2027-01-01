// Déroulement : accueil, partie, menu. Relie le moteur (règles), la scène (3D) et les sons.
import { JOUEURS, REGLES, FOU, MODES, AU_HASARD, FOU_DEPART, OPTIONS, NIVEAUX, opt, carte as defCarte, reglesPropres } from './regles.js';
import { BUTS, butPropre, ouvrir as ouvrirSoiree, enCours, clore, rangs, tirerMode } from './soiree.js';
import { fiche as ficheCartes, savoir, evenement } from './cartes.js';
import { EDITION } from './version.js';
import { nouvelleVersion, mettreAJour } from './maj.js';
import { nouvelle, analyser, jouer, choisir, choisirDon, donner, nbDons, bouger, partenaire, equipePossible, nbDonnes, fouPropre, facteur, portee, rentre, siege, globale, proprio, enVie, attendus, planifier, executer, echangeDu, receveur, offrant, pouvoirs, pouvoir, choisirPouvoir } from './moteur.js';
import { BIOMES } from './biomes.js';
import { creerScene, SUITS } from './scene.js';
import { PIONS, formeValide } from './pions.js';
import { L, disponible, creer, rejoindre, agir, rafraichir, reprendre, quitter, oublier, fermer, attendreQue, oublierAttentes, reagir } from './ligne.js';
import { REACTIONS, estEmoji, proposees, humeur } from './reactions.js';
import { moments } from './bilan.js';
import * as amis from './amis.js';
import { dessin, nomPiege, TRAITS } from './fou.js';
import { ETAPES, RETENIR, FAUSSES, depart, coupAdverse } from './guide.js';
import { large, SOURIS, PETIT, MOTS, geste, PEUT_PIVOTER, orienter } from './ecran.js';
import { reveiller, jouerSon, activer, choisirAmbiance } from './sons.js';
const $ = i => document.getElementById(i), attente = ms => new Promise(r => setTimeout(r, ms));
$('version').textContent = 'Version ' + EDITION; $('ensemble').textContent = MOTS.ensemble; $('humain').textContent = MOTS.ici; $('passe-mot').textContent = MOTS.passe;
// Bouton « Mettre à jour » : vérifié au lancement, au retour dans le jeu, puis toutes les 5 minutes
let verifie = 0; const verifierVersion = async () => { if (document.hidden || !$('maj').hidden || Date.now() - verifie < 15000) return; verifie = Date.now(); if (await nouvelleVersion()) $('maj').hidden = false; };
$('maj').onclick = async () => { const b = $('maj'); b.disabled = true; b.textContent = 'Un instant…'; try { await mettreAJour(); } catch { b.disabled = false; b.textContent = 'Réessayer'; } };
document.addEventListener('visibilitychange', verifierVersion); addEventListener('online', verifierVersion); setInterval(verifierVersion, 300000); setTimeout(verifierVersion, 1500);
const VITESSES = [['Lente', 2, '×½'], ['Normale', 1, '×1'], ['Rapide', .5, '×2'], ['Éclair', .16, '×6']];
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem('toc-' + k)) ?? d; } catch { return d; } }, garder = (k, v) => { try { localStorage.setItem('toc-' + k, JSON.stringify(v)); } catch {} };
const premiere = lire('reglages', null) === null && !lire('guide', false); // personne n'a encore joué sur ce téléphone
const reg = { equipe: false, biome: 'volcan', n: 4, plateau: 'normal', vitesse: 1, son: true, vibre: true, suivre: false, dessus: false, ralenti: true, sens: 'auto', ...lire('reglages', {}) }; reg.mode ??= reg.fou?.actif ? 'fou' : 'classique'; const LES_MODES = { ...MODES, hasard: AU_HASARD }, reel = m => m === 'hasard' ? 'classique' : m; if (!Object.hasOwn(LES_MODES, reg.mode)) reg.mode = 'classique'; reg.regles = reglesPropres(reg.regles) || {}; if (!Object.hasOwn(NIVEAUX, reg.niveau ?? '')) reg.niveau = 'normal'; reg.but = butPropre(reg.but); reg.fou = { ...FOU_DEPART, ...reg.fou }; const fouChoisi = () => ['fou', 'hasard'].includes(reg.mode) ? fouPropre(reg.fou) : null, modeVu = () => table && L.vue ? L.vue.mode : reg.mode, options = () => ({ regles: reglesPropres(reg.regles), niveau: reg.niveau, but: reg.but }), optionsVues = () => table && L.vue ? L.vue.options : options(); if (!BIOMES[reg.biome]) reg.biome = 'volcan'; if (!(reg.n >= 2 && reg.n <= 8)) reg.n = 4; if (!VITESSES[reg.vitesse]) reg.vitesse = 1;
const PRENOMS = ['Toi', 'Jean', 'Paul', 'Léa', 'Zoé', 'Hugo', 'Nina', 'Max'];
reg.joueurs = PRENOMS.map((nom, i) => ({ nom, formes: {}, humain: i === 0, ...(reg.joueurs?.[i] || {}) }));
const sur = t => String(t).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`), brut = j => reg.joueurs[j].nom || PRENOMS[j], forme = j => formeValide(reg.biome, reg.joueurs[j].formes[reg.biome], j);
// Qui joue sur ce téléphone ? moi = la personne qui le tient ; plusieurs = on se le passe
let table = false; const place = j => L.vue?.sieges[j], couleurFiche = () => table ? L.vue.moi : fiche, habits = () => table ? Array.from({ length: 8 }, (_, j) => place(j)?.formes || {}) : reg.joueurs.map(x => x.formes);
const humains = () => enJeu ? e.h : reg.joueurs.slice(0, reg.n).map(x => x.humain), plusieurs = () => !table && humains().filter(Boolean).length > 1, nomDe = j => table ? place(j)?.nom ?? 'Libre' : plusieurs() && brut(j) === 'Toi' ? 'Joueur ' + (j + 1) : brut(j);
let moi = 0, vus = [], total = 0;
let S, e = null, partie = 0, choix = -1, sel = null, don = null, resoudre = null, an = null, enJeu = false;
const pause = ms => attente(ms * VITESSES[reg.vitesse][1]), noter = () => garder('reglages', reg);
addEventListener('pointerdown', reveiller, true); addEventListener('pointerup', reveiller, true);

// Range les joueurs par équipe (partenaires côte à côte), ou simplement à la suite
const parEquipe = (n, equipe, f) => equipe ? Array.from({ length: n / 2 }, (_, j) => `<div class="duo">${f(j)}${f(j + n / 2)}</div>`).join('') : Array.from({ length: n }, (_, j) => f(j)).join('');
// --- réglages
const resume = o => [o.but && `premier à ${o.but}`, o.niveau !== 'normal' && `robots ${o.niveau}s`, o.regles && 'règles perso'].filter(Boolean).join(', ').replace(/^./, x => x.toUpperCase()); // ce qui change par rapport à une partie ordinaire
let vuBiome = '';
function peindreReglages() {
  const garde = $('biomes').scrollLeft, b = BIOMES[reg.biome]; for (const [k, v] of Object.entries(b.ui)) document.documentElement.style.setProperty('--' + k, v);
  $('mot').textContent = b.mot; document.querySelector('meta[name=theme-color]')?.setAttribute('content', b.ui.nuit); $('nb').textContent = reg.n + ' joueurs'; $('moins').disabled = reg.n <= 2; $('plus').disabled = reg.n >= JOUEURS.length;
  $('biomes').innerHTML = Object.entries(BIOMES).map(([id, x]) => `<button data-b="${id}" aria-pressed="${id === reg.biome}" style="--f:${x.ui.accent};--t:${x.ui.sur}">${x.nom}</button>`).join(''); if (vuBiome !== reg.biome) { const z = $('biomes'), x = z.querySelector('[aria-pressed=true]'); z.scrollLeft = garde; if (z.clientWidth) { vuBiome = reg.biome; z.scrollLeft = x.getBoundingClientRect().left - z.getBoundingClientRect().left + z.scrollLeft - (z.clientWidth - x.offsetWidth) / 2; } } else $('biomes').scrollLeft = garde;
  const peindrePlateau = (id, cache, grand, libre) => { $(id).hidden = cache; $(id).querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', (b.dataset.p === 'normal') === grand); b.disabled = !libre; }); };
  peindrePlateau('plateau', !!table || reg.n >= REGLES.brasMin || reg.mode === 'chute', grandPlateau(), true); if (table && L.vue) peindrePlateau('plateau2', L.vue.n >= REGLES.brasMin || L.vue.mode === 'chute', !!L.vue.grand, hote());
  if (!table) { if (reg.equipe && !equipePossible(reg.n)) reg.n = Math.max(4, Math.min(8, reg.n + reg.n % 2)); $('nb').textContent = reg.n + ' joueurs'; $('moins').disabled = reg.n <= (reg.equipe ? 4 : 2); $('duo').setAttribute('aria-pressed', !!reg.equipe); $('equipe').innerHTML = parEquipe(reg.n, reg.equipe, j => `<button data-j="${j}" style="--c:${JOUEURS[j].c}" aria-label="Modifier ${sur(nomDe(j))}"><img src="${S.apercu(j)}" alt=""><span>${sur(nomDe(j))}</span><small>${reg.joueurs[j].humain ? 'joue' : 'auto'}</small></button>`); }
  $('solo').setAttribute('aria-pressed', !reg.ligne && !plusieurs()); $('ensemble').setAttribute('aria-pressed', !reg.ligne && plusieurs()); $('distance').setAttribute('aria-pressed', !!reg.ligne); $('distance').hidden = !disponible; { const M = LES_MODES[modeVu()], R = resume(optionsVues()); document.querySelectorAll('.ouvre-mode').forEach(b => { b.querySelector('path').setAttribute('d', TRAITS[modeVu()]); b.querySelector('b').textContent = M.nom; b.querySelector('small').textContent = R || M.texte; b.setAttribute('aria-label', 'Mode de jeu : ' + M.nom); }); document.querySelectorAll('.ouvre-options').forEach(b => b.classList.toggle('change', !!R)); } $('apprendre').hidden = table;
  document.querySelectorAll('#choix .local').forEach(x => x.classList.toggle('cache', !!reg.ligne)); $('porte').hidden = !reg.ligne || table; $('salon').hidden = !(reg.ligne && table); if (reg.ligne) table ? peindreSalon() : peindrePorte();
  document.querySelectorAll('.vitesse').forEach(z => { z.innerHTML = VITESSES.map((v, i) => `<button data-v="${i}" aria-pressed="${i === reg.vitesse}">${v[0]}</button>`).join(''); });
  $('allure').textContent = VITESSES[reg.vitesse][2]; for (const k of ['son', 'vibre', 'suivre', 'dessus', 'ralenti']) $(k).setAttribute('aria-pressed', reg[k]);
}
function regler(k, v) { reg[k] = v; noter(); peindreReglages(); if (k === 'vitesse') S.vitesse(VITESSES[v][1]); if (k === 'son') activer(v); if (k === 'dessus') S.vue(v); if (k === 'suivre' && !v) S.cadrer(); }
document.querySelectorAll('.vitesse').forEach(z => z.addEventListener('click', ev => { const b = ev.target.closest('[data-v]'); if (b) regler('vitesse', +b.dataset.v); }));
$('allure').onclick = () => { regler('vitesse', (reg.vitesse + 1) % VITESSES.length); dire('Vitesse : ' + VITESSES[reg.vitesse][0].toLowerCase()); };
for (const k of ['son', 'vibre', 'suivre', 'dessus', 'ralenti']) $(k).onclick = () => regler(k, !reg[k]);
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
const elaguer = () => { const f = $('fil'); while (f.children.length > (large() ? 30 : 2)) f.firstChild.remove(); }; // le panneau des grands écrans garde les derniers messages
function annoncer(j, texte, fort) {
  total++; journal.unshift({ j, texte }); journal.length = Math.min(60, journal.length); const f = $('fil'), x = document.createElement('p'); if (fort) x.className = 'fort'; if (j >= 0) { const i = new Image(); i.src = S.apercu(j); i.alt = ''; x.append(i); }
  x.append(Object.assign(document.createElement('span'), { textContent: texte })); f.append(x); elaguer();
}
function raconter(j, c, carte, posees, par, prise) {
  if (!c && posees.rate) return annoncer(j, cEst(j) ? `Ton coup n'est plus possible, ton ${carte.r} est perdu` : `Le coup ${de(j)} n'est plus possible, son ${carte.r} est perdu`, true);
  if (!c) {
    const k = posees.length, toutes = k > 1 || !['chute', 'ensemble'].includes(e.mode) && (opt(e, 'bloque') === 'tout' || opt(e, 'bloque') === 'mixte' && !par?.pieu), la = par?.pieu ? `pas passer ${pieuDe(par, j)}` : par ? `pas dépasser ${par.j === j ? (cEst(j) ? 'ton propre pion' : 'son propre pion') : cEst(par.j) ? 'ton pion' : nomDe(par.j)}` : 'pas jouer';
    const fin = (a, b) => toutes && k > 1 ? `${a} ses ${k} cartes`.replace('ses', b) : `${a} ${toutes ? 'sa dernière carte'.replace('sa', b === 'tes' ? 'ta' : 'sa') : 'une carte'}`;
    return annoncer(j, dit(j, `ne peut ${la} et ${fin('jette', 'ses')}`, `ne peux ${la} et ${fin('jettes', 'tes')}`));
  }
  if (c.type === 'echange') { const { de: a, cible: b } = c; if (a.j === b.j) return annoncer(j, a.j === j ? dit(j, 'échange deux de ses pions', 'échanges deux de tes pions') : dit(j, cEst(a.j) ? 'échange deux de tes pions' : 'échange deux pions ' + de(a.j), 'échanges deux pions ' + de(a.j)), true); return annoncer(j, a.j === j ? dit(j, `échange sa place avec ${cEst(b.j) ? 'toi' : nomDe(b.j)}`, `échanges ta place avec ${nomDe(b.j)}`) : dit(j, `échange les pions ${cEst(a.j) ? 'à toi' : de(a.j)} et ${cEst(b.j) ? 'à toi' : de(b.j)}`.replace(/(les pions )à toi et (.*)/, 'ton pion avec celui $2').replace(/les pions (.*) et à toi/, 'ton pion avec celui $1'), `échanges les pions ${de(a.j)} et ${de(b.j)}`), true); }
  const P = c.parts, mange = prise ? ` et mange${cEst(j) ? 's' : ''} ${liste([...new Set(P.filter(a => a.prise).map(a => pionDe(a.prise.j)))])}` : '', aide = P[0].q !== j, n = P[0].n, pour = aide ? ` pour ${cEst(P[0].q) ? 'toi' : nomDe(P[0].q)}` : '';
  if (c.type === 'sort') return annoncer(j, dit(j, 'sort un pion', 'sors un pion') + pour + mange, !!prise);
  if (aide && carte && defCarte(e, carte.r).autres && !(P[0].q === partenaire(e, j) && rentre(e, j))) return annoncer(j, dit(j, `fait ${n < 0 ? 'reculer' : 'avancer'} ${pionDe(P[0].q)} de ${Math.abs(n)}`, `fais ${n < 0 ? 'reculer' : 'avancer'} ${pionDe(P[0].q)} de ${Math.abs(n)}`) + mange, true);
  const entre = P.some(a => a.chemin.at(-1) > e.L && a.chemin[0] <= e.L + 1), repart = e.mode !== 'chute' && P.some(a => a.n > 0 && a.chemin.indexOf(1) > 0), texte = c.reste ? ['finit avec son 7', 'finis avec ton 7'] : P.length > 1 ? ['partage son 7', 'partages ton 7'].map(t => t + ' en ' + liste(P.map(a => Math.abs(a.n)))) : [n < 0 ? 'recule de ' + -n : 'avance de ' + n, n < 0 ? 'recules de ' + -n : 'avances de ' + n];
  annoncer(j, dit(j, ...texte) + pour + mange + (entre ? (cEst(j) ? ' et rentres au couloir' : ' et rentre au couloir') : repart ? (cEst(j) ? ' et repars pour un tour' : ' et repart pour un tour') : ''), !!prise);
}
function accrocher(x, j, b, p, ms, haut) { // garde une étiquette au-dessus d'un trou, même quand la caméra bouge
  x.style.setProperty('--c', JOUEURS[j].c); $('partie').append(x); const l = x.offsetWidth / 2 + 8, h = x.offsetHeight + 8; const suivre = () => { if (!x.isConnected) return; const q = S.ecran(j, b, p(), 4.4); x.style.left = Math.min(innerWidth - l, Math.max(l, q.x)) + 'px'; x.style.top = Math.min(innerHeight - 8, Math.max(h, q.y - haut)) + 'px'; requestAnimationFrame(suivre); }; suivre(); setTimeout(() => x.remove(), ms); return x;
}
const etiquette = (j, b, p, texte) => accrocher(Object.assign(document.createElement('b'), { className: 'etiquette', textContent: texte }), j, b, () => p, 1500, 4);
// --- réactions : une bulle au-dessus du dernier pion joué
const dernierPion = [], bulles = []; let calmeJusqua = 0;
function bulle(j, r) {
  if (!enJeu || !e?.j[j] || !REACTIONS[r]) return; bulles[j]?.remove(); const b = dernierPion[j] ?? 0, x = Object.assign(document.createElement('b'), { className: 'bulle' + (estEmoji(r) ? ' emoji' : ''), textContent: REACTIONS[r] });
  bulles[j] = accrocher(x, j, b, () => e.j[j]?.billes[b] ?? 0, 2800, 16); journal.unshift({ j, texte: `${nomDe(j)} : ${REACTIONS[r]}` }); jouerSon('bulle');
}
const autoReagit = (j, quoi, graine, delai = 350) => { if (j < 0 || (table ? place(j)?.humain && !place(j)?.absent : e.h[j])) return; const r = humeur(quoi, graine * 8 + j); if (r !== null) { const id = partie; setTimeout(() => { if (id === partie) bulle(j, r); }, delai); } };
const palette = oui => { $('palette').hidden = !oui; $('reagir').setAttribute('aria-expanded', !!oui); if (oui) $('palette').innerHTML = proposees(e.equipe).map(r => `<button data-r="${r}" class="${estEmoji(r) ? 'emoji' : ''}">${REACTIONS[r]}</button>`).join(''); };
$('reagir').onclick = () => palette($('palette').hidden); addEventListener('pointerdown', ev => { if (!$('palette').hidden && !ev.target.closest('#palette,#reagir')) palette(false); }, true);
$('palette').addEventListener('click', ev => {
  const b = ev.target.closest('[data-r]'); if (!b || moi < 0) return; palette(false); if (Date.now() < calmeJusqua) return; calmeJusqua = Date.now() + 1300; bulle(moi, +b.dataset.r);
  if (table) return void reagir(+b.dataset.r).catch(() => {}); const autres = e.h.flatMap((h, j) => h ? [] : [j]); if (autres.length && Math.random() < .5) { const j = autres[Math.random() * autres.length | 0], id = partie; setTimeout(() => { if (id === partie) bulle(j, [0, 4, 5, 1, 16][Math.random() * (e.equipe ? 4 : 5) | 0]); }, 900 + Math.random() * 900); }
});
L.surReaction = (j, r) => { if (table && enJeu && j !== moi) bulle(j, r); };
const liste = t => t.length > 1 ? t.slice(0, -1).join(', ') + ' et ' + t.at(-1) : String(t[0] ?? '');
const ouvrirJournal = () => { $('liste').innerHTML = journal.map(x => `<li>${x.j >= 0 ? `<img src="${S.apercu(x.j)}" alt="">` : ''}<span>${sur(x.texte)}</span></li>`).join('') || '<li><span>Rien pour le moment.</span></li>'; $('journal').hidden = false; $('menu').hidden = true; };
$('fil').onclick = $('voir').onclick = ouvrirJournal; $('clore').onclick = () => { $('journal').hidden = true; }; $('journal').addEventListener('click', ev => { if (ev.target.id === 'journal') $('journal').hidden = true; });

// --- écrans
const mesurer = () => { // place laissée au plateau : h, b, d, g = ce qui est pris en haut, en bas, à droite et par l'encoche à gauche
  const r = x => document.querySelector(x).getBoundingClientRect(), bas = innerHeight <= 560; if (large()) return S.taille({ h: enJeu ? bas ? 6 : 14 : bas ? 10 : 64, b: bas ? 6 : 14, d: r(enJeu ? '#partie' : '#choix').width, g: parseFloat(getComputedStyle($('ombre')).paddingLeft) || 0 });
  S.taille(enJeu ? { h: r('#partie header').height + (guide ? 0 : 34), b: r('#partie footer').height, d: 0, g: 0 } : { h: r('#titre').height - 14, b: innerHeight - r('#choix').top, d: 0, g: 0 });
};
function ecran(jeu) { outil(false); palette(false); cinema(false); enJeu = jeu; $('accueil').hidden = jeu; $('partie').hidden = !jeu; $('menu').hidden = $('fin').hidden = $('fiche').hidden = $('journal').hidden = $('passe').hidden = $('evenement').hidden = $('infos').hidden = $('fou').hidden = $('modes').hidden = $('options-jeu').hidden = $('cartes').hidden = true; $('fil').textContent = ''; S.mode(!jeu); mesurer(); veiller(jeu); $('neuf').textContent = table ? 'Quitter la partie' : 'Recommencer'; $('reagir').hidden = plusieurs(); }
let veille = null; async function veiller(v) { try { if (v && !veille) { veille = await navigator.wakeLock?.request('screen'); veille?.addEventListener('release', () => { veille = null; }); } else if (!v) { await veille?.release(); veille = null; } } catch { veille = null; } } // l'écran reste allumé pendant la partie
document.addEventListener('visibilitychange', () => { if (!document.hidden && enJeu) veiller(true); });
const batir = x => { S.construire(x.n, bras(x), x.mode === 'chute' ? { L: x.L, tombes: [...x.tombes] } : null); S.trembler(x.mode === 'chute' ? x.tremble : []); };
const grandPlateau = () => reg.plateau !== 'rapide', bras = x => x.L / REGLES.casesParJoueur;
const vitrine = () => { const n = table ? L.vue.n : reg.n, d = nouvelle(n, !table, false, modeVu() === 'hasard' ? null : table ? L.vue.fou : fouChoisi(), table ? L.vue.grand : grandPlateau(), reel(modeVu())); d.evt = null; S.habiller(habits()); S.pieges([]); batir(d); S.placer(d); S.pieges(d.pieges); };
function accueil() { partie++; finGuide(); resoudre = don = sel = prendre = null; enDonne = false; S.donneur(-1); enJeu = false; S.tour(-1); S.mains([], -1); monTour(false); oublierAttentes(); table = !!reg.ligne && L.vue?.statut === 'salon'; $('aide').hidden = true; S.vitesse(VITESSES[reg.vitesse][1]); S.tourner(0, 0); S.montrer([]); S.vider(); vitrine(); const suite = e && !e.ligne && e.gagnant >= 0 && enCours(e.soiree); $('reprendre').hidden = !(e && !e.ligne && (e.gagnant < 0 || suite)); $('reprendre').textContent = suite ? 'Continuer' : 'Reprendre'; peindreReglages(); ecran(false); S.cadrer(700); }
const nombre = n => { reg.n = n; if (!reg.joueurs.slice(0, n).some(x => x.humain)) reg.joueurs[0].humain = true; noter(); peindreReglages(); vitrine(); S.cadrer(0); };
$('moins').onclick = () => nombre(reg.n - (reg.equipe ? 2 : 1)); $('plus').onclick = () => nombre(reg.n + (reg.equipe ? 2 : 1)); $('plateau').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; reg.plateau = b.dataset.p; nombre(reg.n); }; $('plateau2').onclick = ev => { const b = ev.target.closest('button'); if (b) agir('plateau', { grand: b.dataset.p === 'normal' }).catch(x => souci(x.message)); };
$('duo').onclick = () => { reg.equipe = !reg.equipe; nombre(reg.equipe ? Math.max(4, reg.n + reg.n % 2) : reg.n); };
// Prépare une partie. choix garde ce qui a été demandé, pour relancer pareil ; une soirée continue jusqu'à son vainqueur
function preparer({ n, equipe, mode, fou, grand, regles, niveau, but, h, soiree, vus = [] }) {
  const m = mode === 'hasard' ? tirerMode(vus) : mode, x = nouvelle(n, REGLES.departLance, equipe, m !== 'fou' ? null : mode === 'hasard' ? fou ?? FOU_DEPART : fou, grand, m, { regles, niveau });
  return Object.assign(x, { h, choix: { mode, fou, grand, but: but ?? null }, soiree: but ? enCours(soiree) ? soiree : ouvrirSoiree(but, n, x.equipe) : null });
}
const neuve = () => preparer({ n: reg.n, equipe: reg.equipe, mode: reg.mode, fou: fouChoisi(), grand: grandPlateau(), ...options(), h: reg.joueurs.slice(0, reg.n).map(x => x.humain) }); $('jouer').onclick = () => lancer(neuve()); $('reprendre').onclick = () => e.gagnant < 0 ? lancer(e) : encore();
$('ouvrir').onclick = () => { $('regles-mode').textContent = 'Règles du mode'; $('menu-regles').hidden = !!guide; $('neuf').textContent = table ? 'Quitter la partie' : 'Recommencer'; $('menu').hidden = false; $('fermer').focus({ preventScroll: true }); }; $('fermer').onclick = () => { $('menu').hidden = true; }; $('menu').addEventListener('click', ev => { if (ev.target.id === 'menu') $('menu').hidden = true; });
$('quitter').onclick = $('fin-accueil').onclick = accueil; const encore = () => { const c = e.choix || { mode: e.mode, fou: e.fou, grand: bras(e) > e.n || e.n >= REGLES.brasMin }, x = preparer({ n: e.n, equipe: e.equipe, ...c, regles: e.regles, niveau: e.niveau, h: e.h, soiree: e.soiree, ...(e.gagnant < 0 ? { mode: e.mode, fou: e.fou } : {}), vus: e.soiree?.manches.map(m => m.mode) || [e.mode] }); x.choix.mode = c.mode; x.choix.fou = c.fou; lancer(x); }; // en cours de partie, on recommence dans le même mode
$('rejouer').onclick = () => { if (guide) { accueil(); return lancer(neuve()); } if (!table) return encore(); $('fin').hidden = true; agir('rejouer').catch(x => { $('fin').hidden = false; dire(x.message); }); };
$('neuf').onclick = () => { if (!table) return encore(); if ($('neuf').textContent !== 'Vraiment ?') { $('neuf').textContent = 'Vraiment ?'; return; } quitter(); accueil(); };
addEventListener('keydown', ev => {
  const ouvert = [...document.querySelectorAll('.feuille')].find(x => !x.hidden), k = ev.key;
  if (k === 'Escape') { if (!$('palette').hidden) return palette(false); if (regle) return outil(false); if (ouvert) { $('menu').hidden = $('journal').hidden = $('infos').hidden = $('cartes').hidden = true; if (!$('options-jeu').hidden) return fermerOptions(); if (!$('fou').hidden) return fermerFou(); if (!$('modes').hidden) return fermerModes(); if (!$('fiche').hidden) fermerFiche(); return; } return $('options').hidden ? reposer() : [...$('options').children].find(b => b.textContent === 'Annuler')?.click(); }
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat || !enJeu || ev.target.matches?.('input')) return;
  if (k === 'Enter' && prendre) return prendre(); if (k === 'Enter' && !$('passe').hidden) { ev.preventDefault(); return $('pret').click(); } if (ouvert) return;
  if (/^[1-9]$/.test(k)) { // un chiffre choisit la carte, ou le nombre de cases quand on partage un 7
    const b = !$('options').hidden && sel?.partage && sel.pion ? [...$('options').children].find(x => x.textContent.split(' ')[0] === k) : $('main').querySelectorAll('.carte')[k - 1]; if (b) { b.click(); if (b.isConnected) b.focus({ preventScroll: true }); else $('main').querySelectorAll('.carte')[k - 1]?.focus({ preventScroll: true }); }
  } else if (k === 'Enter' && document.activeElement === document.body) { const P = $('options').querySelectorAll('.plein'); if (P.length === 1) P[0].click(); else if (!$('jeter').hidden) $('jeter').click(); }
  else if (/^c$/i.test(k) && !guide) outil(!regle); else if (/^v$/i.test(k)) $('dessus').click();
});
const reposer = () => { if (!resoudre || !sel) return; if (sel.parts.length) S.placer(e); sel = null; choix = -1; boutons(); S.montrer([]); afficher(); dire('À toi : choisis une carte'); };
$('sens').hidden = $('pivoter').hidden = !PEUT_PIVOTER; const couche = () => innerWidth > innerHeight;
const peindreSens = () => { $('sens').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === reg.sens)); $('pivoter').setAttribute('aria-label', couche() ? 'Passer à la verticale' : "Passer à l'horizontale"); };
async function choisirSens(s) { const avant = reg.sens; reg.sens = s; peindreSens(); $('sens-souci').hidden = true; const x = await orienter(s, true); if (x && s === 'landscape') { reg.sens = avant; peindreSens(); $('sens-souci').textContent = `Ton téléphone refuse de tourner (${x}).`; $('sens-souci').hidden = false; if (!enJeu) souci($('sens-souci').textContent); } else if (!enJeu) souci(''); noter(); }
$('sens').onclick = ev => { const b = ev.target.closest('button'); if (b) choisirSens(b.dataset.s); }; $('pivoter').onclick = () => choisirSens(couche() ? 'portrait' : 'landscape'); addEventListener('resize', peindreSens); peindreSens();
if (PEUT_PIVOTER || matchMedia('(display-mode:standalone)').matches) { const remettre = () => { if (!document.hidden) orienter(PETIT ? reg.sens : 'auto'); }; remettre(); document.addEventListener('visibilitychange', remettre); }
$('clavier').hidden = !SOURIS || PETIT; $('plein').hidden = PETIT || !document.fullscreenEnabled || matchMedia('(display-mode:standalone)').matches;
$('plein').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }; document.addEventListener('fullscreenchange', () => $('plein').setAttribute('aria-pressed', !!document.fullscreenElement));

// --- affichage de la partie
const dire = t => { $('etat').textContent = geste(t); };
const PAQUET = '<svg class="trait" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2M4 7a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/></svg>';
// Ce que vaut une carte, en tenant compte de l'événement de la main
const aideDe = r => { const d = defCarte(e, r), f = facteur(e); if (e.mode === 'chute' && d.sort) return '+' + d.avance; if (!d.avance || f === 1) return d.aide; const n = d.avance * f, s = (n > 0 ? '+' : '−') + Math.abs(n); return d.sort ? 'Sort/' + s : d.partage ? s + ' partagé' : s; };
// Chaque tour commence par une petite vibration, plus marquée quand c'est le mien. cle : évite de vibrer deux fois pour le même tour en ligne
const vibrer = x => { if (reg.vibre) navigator.vibrate?.(x); }; let tourVu, vibreVu = 0; $('vibre').hidden = !navigator.vibrate || (SOURIS && !PETIT);
function nouveauTour(j, cle) {
  S.tour(j); if (cle !== undefined && cle === tourVu) return; tourVu = cle; const ici = cEst(j) || (plusieurs() && e.h[j]), t = performance.now(); if (!ici && t - vibreVu < 250) return; vibreVu = t; vibrer(ici ? [45, 60, 45] : 25);
}
let enDonne = false, prendre = null; // enDonne : cartes en cours de distribution, donc cachées ; prendre : tirer sa carte
const prepare = j => table ? !!e.j[j].main.length && !e.plans?.[j] : attendus(e).includes(j); // n'a pas encore choisi son coup
function afficher() {
  const D = e.donneur >= 0 && !guide; $('donne').hidden = !D; if (D && e.mode === 'chute' && !enDonne && e.tremble.length) { $('donne').className = 'evt'; $('donne').innerHTML = `${dessin('chute')}<p><b>${e.tremble.length} trous vont tomber</b></p>`; } else if (D) { const E = !enDonne && e.evt; $('donne').className = E ? 'evt' : ''; $('donne').innerHTML = `${E ? dessin(e.evt) : PAQUET}<p><b>${E ? FOU.evenements[e.evt].nom : sur(cEst(e.donneur) ? 'Tu distribues' : nomDe(e.donneur) + ' distribue')}</b><span>${E ? '' : 'main '}${e.mode === 'chute' ? e.manche : e.donne + '/' + nbDonnes(e.n)}</span></p>`; }
  $('joker').hidden = !(resoudre && !sel && moi >= 0 && pouvoirs(e, moi).length);
  $('joueurs').className = e.n > 5 ? 'serre' : '';
  $('joueurs').innerHTML = e.j.map((x, j) => { const S4 = e.mode === 'chute', k = x.billes.filter(p => S4 ? p >= 0 : p > e.L).length; return `<li class="${S4 && !k ? 'mort ' : ''}${(e.phase === 'echange' ? !(e.dons?.[j]) : e.phase === 'plans' ? prepare(j) : j === e.tour) && !enDonne && e.gagnant < 0 ? 'actif' : ''}" aria-label="${sur(nomDe(j))} : ${k} ${S4 ? 'pions en vie' : 'pions arrivés'}"><em>${sur(nomDe(j))}</em><span><i style="--c:${JOUEURS[j].c}"></i>${e.equipe ? `<i class="ami" style="--c:${JOUEURS[partenaire(e, j)].c}"></i>` : ''}${k}${D && j === e.donneur ? '<svg class="donneur" viewBox="0 0 24 24" aria-label="distribue"><path d="M9 3h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2M4 7a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/></svg>' : ''}</span>${e.jokers?.[j] ? `<u aria-label="${e.jokers[j]} joker">${dessin('joker').repeat(e.jokers[j])}</u>` : ''}</li>`; }).join('');
  S.mains(e.j.map(x => enDonne ? 0 : x.main.length), moi, e.evt === 'table' && !enDonne ? e.j.map(x => x.main) : null); const recues = e.recu?.[moi] || [], pleine = recues.length && e.evt === 'cadeau' || recues.length && e.j[moi].main.length === +Object.keys(REGLES.dons).find(t => REGLES.dons[t] === recues.length);
  const m = enDonne ? [] : e.j[moi]?.main || [], k = m.length, ech = +getComputedStyle($('main')).getPropertyValue('--k') || 1, dispo = ($('main').clientWidth || Math.min(innerWidth, 470) - 24) + 24, pas = Math.min(68 * ech, (dispo - 118 * ech) / Math.max(1, k - 1)); $('main').className = resoudre || don ? '' : 'attend'; $('jeter').hidden = !(resoudre && an?.jette === 'toutes');
  $('main').innerHTML = m.map((c, i) => { const d = i - (k - 1) / 2; return `<button class="carte ${c.s === 1 || c.s === 2 ? 'r' : ''} ${resoudre && an && !an.aucun && !an.possibles[i].length ? 'non' : ''} ${i === choix || don?.choix.has(i) ? 'choisie' : ''} ${pleine && recues.some(x => x.r === c.r && x.s === c.s) ? 'neuve' : ''} ${resoudre && guide?.carte === c.r ? 'conseil' : ''}" data-i="${i}" style="--x:${d * pas}px;--y:${d * d * 2.4}px;--r:${d * 3.4}deg" aria-label="${c.r} de ${['pique', 'cœur', 'carreau', 'trèfle'][c.s]}, ${aideDe(c.r)}"><b>${c.r}</b><svg viewBox="0 0 24 24"><path d="${SUITS[c.s]}"/></svg><small>${aideDe(c.r)}</small></button>`; }).join('');
}
// --- tour du joueur : carte, puis pion (deux pions pour un échange)
function passer(j) { // on se passe le téléphone : la main reste cachée tant que la bonne personne n'a pas confirmé
  return new Promise(ok => { moi = -1; an = null; afficher(); dire('Au tour ' + de(j)); const L = journal.slice(0, Math.min(6, total - (vus[j] || 0))).reverse(); $('passe-img').src = S.apercu(j); $('passe-nom').textContent = nomDe(j); $('pret').textContent = `C'est moi, ${nomDe(j)}`;
    document.querySelector('#passe>div').style.setProperty('--c', JOUEURS[j].c); $('recap').innerHTML = L.map(x => `<li>${x.j >= 0 ? `<img src="${S.apercu(x.j)}" alt="">` : ''}<span>${sur(x.texte)}</span></li>`).join(''); $('passe').hidden = false; S.tourner(j); $('pret').onclick = () => { $('passe').hidden = true; moi = j; ok(); }; });
}
// Mon tour : le cadre s'allume à ma couleur et « À toi ! » passe à l'écran
function monTour(oui, texte = 'À toi !') {
  $('partie').classList.toggle('mon-tour', oui); if (!oui) return; $('partie').style.setProperty('--moi', JOUEURS[moi].c); const x = $('a-toi'), y = x.cloneNode(); y.textContent = texte; x.replaceWith(y); y.hidden = !texte; S.tour(moi);
}
const boutons = (L = []) => { $('options').replaceChildren(...L.map(([t, f, plein]) => Object.assign(document.createElement('button'), { textContent: t, onclick: f, className: plein ? 'plein' : '' }))); $('options').hidden = !L.length; };
// Équipes : choisir les cartes à donner à son partenaire. Renvoie leurs numéros, ou null si l'attente est interrompue
function choisirCartes() {
  return new Promise(ok => { const k = nbDons(e), ami = nomDe(receveur(e, moi)); an = null; don = { k, choix: new Set(), ok, dire: () => { const n = don.choix.size; dire(n < k ? `Choisis ${k > 1 ? k + ' cartes' : 'une carte'} pour ${ami}` : 'Prêt à donner ?'); boutons(n === k ? [[`Donner à ${ami}`, () => finirDon([...don.choix]), true]] : []); } }; monTour(true, 'Échange'); S.tour(-1); don.dire(); afficher(); });
}
function finirDon(r) { const d = don; don = null; boutons(); monTour(false); d?.ok(r); }
const symboles = ['♠\uFE0E', '♥\uFE0E', '♦\uFE0E', '♣\uFE0E'];
async function montrerRecues() { if (!e.recu?.[moi]?.length) return; afficher(); jouerSon('arrivee'); dire(`${nomDe(offrant(e, moi))} te donne ${liste(e.recu[moi].map(c => c.r + symboles[c.s]))}`); await attente(2200); }
function attendre() {
  return new Promise(r => { resoudre = r; choix = -1; sel = null; an = analyser(e, moi); monTour(true, guide ? '' : plusieurs() ? nomDe(moi) + ' !' : 'À toi !'); afficher();
    dire(!an.aucun && e.phase === 'plans' ? (plusieurs() ? `${nomDe(moi)}, prépare ton coup en secret` : 'Prépare ton coup en secret') : !an.aucun ? (plusieurs() ? `${nomDe(moi)}, choisis une carte` : 'À toi : choisis une carte') : an.jette === 'une' && an.par ? `Bloqué par ${an.par.j === moi ? 'ton pieu' : pieuDe(an.par, moi)} : jette une carte` : an.par ? `Bloqué derrière ${an.par.j === moi ? 'ton propre pion' : nomDe(an.par.j)}` : an.jette === 'une' ? 'Aucun coup possible : jette une carte' : 'Aucun coup possible');
    if (an.par) { S.effet('bloque', an.par.j, an.par.b, e.j[an.par.j].billes[an.par.b]); etiquette(an.par.j, an.par.b, e.j[an.par.j].billes[an.par.b], an.par.pieu ? 'Pieu !' : 'Bloqué'); jouerSon('bloque'); } });
}
function finir(r) { const f = resoudre; resoudre = null; choix = -1; $('joker').hidden = true; if (sel?.parts.length) S.placer(e); sel = null; boutons(); S.montrer([]); monTour(false); f?.(r); }
// Sélection en cours : l = coups de la carte, parts = morceaux déjà choisis (le 7 se partage), pion = pion touché
const cle = x => x.j + '-' + x.b, meme = (a, b) => a.q === b.q && a.b === b.b && a.n === b.n && a.chemin.at(-1) === b.chemin.at(-1);
const restants = () => sel.l.filter(c => sel.parts.every((a, k) => c.parts[k] && meme(c.parts[k], a))), apres = () => { const x = { ...e, j: e.j.map(y => ({ ...y, billes: [...y.billes] })) }; bouger(x, moi, { type: 'avance', parts: sel.parts }); return x; };
const unique = (L, f) => [...new Map(L.map(x => [f(x), x])).values()];
function etapes(pion) { return unique(restants().map(c => c.parts[sel.parts.length]).filter(a => a && (!pion || a.q + '-' + a.b === pion)), a => [a.q, a.b, a.n, a.chemin.at(-1)].join()); }
function cibles() {
  if (!sel) return []; const x = sel.parts.length ? apres() : e, posDe = y => ({ ...y, p: x.j[y.j].billes[y.b] });
  if (sel.l[0].type === 'echange') return sel.pion ? sel.l.filter(c => cle(c.de) === sel.pion || cle(c.cible) === sel.pion).map(c => ({ ...posDe(cle(c.de) === sel.pion ? c.cible : c.de), c })) : unique(sel.l.flatMap(c => [c.de, c.cible]), cle).map(y => ({ ...posDe(y), pion: cle(y) }));
  if (sel.pion) return etapes(sel.pion).map(a => ({ j: a.q, b: a.b, p: a.chemin.at(-1), part: a }));
  const E = etapes(), P = unique(E, a => a.q + '-' + a.b).map(a => ({ ...posDe({ j: a.q, b: a.b }), pion: a.q + '-' + a.b })); return sel.partage ? P : [...P, ...E.map(a => ({ j: a.q, b: a.b, p: a.chemin.at(-1), part: a }))];
}
const total7 = () => 7 * Math.abs(facteur(e)), reste = () => total7() - sel.parts.reduce((t, a) => t + Math.abs(a.n), 0);
function guider() { // dit quoi faire et propose les bons boutons
  $('joker').hidden = true; S.montrer(cibles()); const annuler = ['Annuler', () => { const l = sel.l; if (sel.parts.length) S.placer(e); sel = { ...sel, l, parts: [], pion: null }; guider(); }];
  if (sel.l[0].type === 'echange') return dire(sel.pion ? 'Avec lequel l\'échanger ?' : 'Touche le premier pion à échanger'), boutons(sel.pion ? [annuler] : []);
  if (!sel.pion && sel.camps?.[1].length) { // le 5 : pour soi ou pour un autre
    const [miens, autres] = sel.camps, pour = (t, l) => [t, () => { sel.l = l; jouerSon('carte'); guider(); }], chezMoi = sel.l === miens;
    dire(!miens.length && opt(e, 'cinq') === 'autres' ? "Touche le pion d'un autre" : !miens.length ? "Aucun de tes pions ne peut : touche celui d'un autre" : chezMoi ? 'Touche ton pion' : "Touche le pion d'un autre"); boutons(miens.length ? [pour('Pour moi', miens), pour('Pour un autre', autres)] : []); return [...$('options').children].forEach((b, k) => b.setAttribute('aria-pressed', chezMoi === !k));
  }
  if (!sel.pion) return dire(sel.partage ? `${total7()} à partager : ${sel.parts.length ? `reste ${reste()}, ` : ''}touche un pion` : sel.l.length === 1 ? 'Touche le pion, ou la carte à nouveau' : 'Touche le pion à jouer'), boutons(sel.parts.length ? [annuler] : []);
  const E = etapes(sel.pion).sort((a, b) => Math.abs(a.n) - Math.abs(b.n)), double = n => E.filter(a => a.n === n).length > 1, nom = a => { const suite = a.chemin.at(-1) > e.L ? 'rentrer' : a.n < 0 ? 'reculer' : 'continuer'; const fin = restants().some(c => c.reste && c.parts.length === sel.parts.length + 1 && meme(c.parts.at(-1), a)); return fin ? Math.abs(a.n) + ' pour finir' : sel.partage ? Math.abs(a.n) + (double(a.n) ? ' ' + suite : '') : suite[0].toUpperCase() + suite.slice(1); };
  dire(sel.partage ? `De combien ? (reste ${reste()})` : E[0].n < 0 ? 'Rentrer au couloir ou continuer à reculer ?' : 'Rentrer au couloir ou refaire un tour ?'); boutons([...E.map(a => [nom(a), () => prendrePart(a), true]), annuler]);
}
function prendrePion(k) { sel.pion = k; if (sel.l[0].type !== 'echange') { const E = etapes(k); if (E.length === 1) return prendrePart(E[0]); } jouerSon('carte'); guider(); }
function prendrePart(a) {
  sel.parts.push(a); sel.pion = null; const R = restants(), c = R.find(x => x.parts.length === sel.parts.length) || (R.length === 1 ? R[0] : null); if (c) return finir({ i: choix, c });
  S.placer(apres()); jouerSon('pose'); guider();
}
// Jokers de la vengeance : un seul bouton, puis le choix
$('joker').onclick = () => {
  if (!resoudre) return; const P = pouvoirs(e, moi), V = P.filter(x => x.t === 'voler'), jouer = x => () => finir({ pouvoir: x }), fermer = ['Annuler', () => { boutons(); $('joker').hidden = false; dire('À toi : choisis une carte'); }]; $('joker').hidden = true; dire('Que faire de ton joker ?');
  boutons([...P.filter(x => x.t !== 'voler').map(x => [x.t === 'rejouer' ? 'Jouer deux fois' : 'Ramener mon pion', jouer(x), true]), ...(V.length ? [['Voler une carte', () => { dire('À qui ?'); boutons([...V.map(x => [nomDe(x.k), jouer(x), true]), fermer]); }, true]] : []), fermer]);
};
async function animerPouvoir(j, x, la) {
  jouerSon('joker'); if (x.t === 'rejouer') annoncer(j, dit(j, 'sort un joker et va jouer deux fois', 'sors un joker : tu joues deux fois'), true);
  else if (x.t === 'voler') { annoncer(j, dit(j, `sort un joker et ${cEst(x.k) ? 'te vole' : 'vole'} une carte${cEst(x.k) ? '' : ' à ' + nomDe(x.k)}`, `sors un joker et voles une carte à ${nomDe(x.k)}`), true); await S.passer([[x.k, j]], moi); }
  else { annoncer(j, dit(j, 'sort un joker et ramène son pion', 'sors un joker et ramènes ton pion'), true); const b = e.j[j].billes.findIndex((p, i) => p >= 0 && x.b === i); if (b >= 0) { S.effet('sortie', j, b, e.j[j].billes[b]); await S.vol(j, b, e.j[j].billes[b], 900, 4); } S.placer(e); }
  if (!la()) return false; afficher(); await pause(650); return la();
}
$('jeter').onclick = () => { if (resoudre) finir({ i: 'toutes', c: null }); };
$('main').addEventListener('click', ev => {
  const x = ev.target.closest('.carte'); if (!x) return; const i = +x.dataset.i;
  if (don) { if (don.choix.has(i)) don.choix.delete(i); else { if (don.choix.size >= don.k) don.choix.delete([...don.choix][0]); don.choix.add(i); } jouerSon('carte'); don.dire(); return afficher(); }
  if (!resoudre) return; if (an.aucun) return finir({ i: an.jette === 'toutes' ? 'toutes' : i, c: null });
  const l = an.possibles[i]; if (!l.length) return dire('Cette carte ne permet aucun coup');
  if (i === choix && sel && !sel.parts.length && sel.l.length === 1) return finir({ i, c: sel.l[0] });
  if (sel?.parts.length) S.placer(e); choix = i; const regleCarte = defCarte(e, e.j[moi].main[i].r), aMoi = c => c.parts[0].q === moi || (c.parts[0].q === partenaire(e, moi) && rentre(e, moi)), camps = regleCarte.autres ? [l.filter(aMoi), l.filter(c => !aMoi(c))] : null;
  sel = { l: camps ? camps.find(x => x.length) : l, camps, parts: [], pion: null, partage: !!regleCarte.partage };
  jouerSon('carte'); $('main').querySelectorAll('.carte').forEach((c, k) => c.classList.toggle('choisie', k === i)); guider();
});
// --- outil pour compter, utilisable même quand ce n'est pas son tour
let regle = null; const nbL = () => e.L, valeurs = () => [...new Map(Object.keys(REGLES.cartes).map(k => [k, defCarte(e, k)]).filter(([, d]) => d.avance > 0).map(([k, d]) => [d.avance, { A: 'un As', D: 'une Dame', R: 'un Roi' }[k] || 'un ' + k])).entries()];
const combien = n => { const V = valeurs(), une = V.find(([v]) => v === n); if (une) return une[1]; for (const [a, x] of V) for (const [b, y] of V) if (a + b === n && a >= b) return a === b ? x.replace(/^une? /, 'deux ') : `${x} et ${y}`; return `au moins ${Math.ceil(n / 13)} cartes`; };
function outil(oui) { regle = oui ? { d: null } : null; $('compter').setAttribute('aria-pressed', !!oui); $('mesure').hidden = !oui; $('partie').classList.toggle('mesurant', !!oui); $('nouveau-depart').hidden = true; if (oui) $('mesure-texte').textContent = geste(facteur(e) < 0 ? 'Marche arrière : touche un trou pour compter à reculons' : 'Touche un trou pour compter à partir de là'); S.compter(null); }
// La règle suit l'événement de la main : elle compte à reculons en marche arrière, et de deux en deux en double dose
function mesurerTrou(id) {
  const N = nbL(), f = facteur(e), sens = Math.sign(f), pas = Math.abs(f), quatre = portee(e, '4'), signe = v => (v > 0 ? '+' : '−') + Math.abs(v), A = Array.from({ length: N }, (_, g) => g).filter(g => !e.tombes?.includes(g)), T = A.length, va = (d, k) => A[((A.indexOf(d) + k) % T + T) % T], ecart = (d, x, s) => (s * (A.indexOf(x) - A.indexOf(d)) % T + T) % T, dit = t => { $('mesure-texte').textContent = geste(t); };
  if (regle.d === null || id === regle.d) { // départ : les numéros des cartes, et le 4 qui va dans l'autre sens
    regle.d = id; $('nouveau-depart').hidden = false; const range = id >= N;
    const M = !range ? Array.from({ length: 13 }, (_, i) => ({ id: va(id, sens * (i + 1) * pas), t: String((i + 1) * pas) })).slice(0, T - 1) : sens < 0 ? [] : Array.from({ length: 3 - (id - N) % 4 }, (_, i) => ({ id: id + i + 1, t: String(i + 1) })).filter(x => x.t % pas === 0); if (!range && !M.some(x => x.id === va(id, quatre))) M.push({ id: va(id, quatre), t: signe(quatre) });
    S.compter(id, M); return dit(sens > 0 ? 'Touche un autre trou' : range ? 'En marche arrière, un pion rangé ne bouge pas' : 'Marche arrière : touche un autre trou');
  }
  const d = regle.d, j = Math.floor((id - N) / 4), k = id < N ? 0 : (id - N) % 4 + 1, entree = siege(e.n, N / REGLES.casesParJoueur, j) * REGLES.casesParJoueur; // vers un couloir : on passe par l'entrée de ce joueur
  const distance = s => { if (d >= N) return s > 0 && id >= N && Math.floor((d - N) / 4) === j ? id - d : -1; if (id < N) return ecart(d, id, s); const x = ecart(d, entree, s); return (x || (e.j[j].billes.includes(0) ? N : 0)) + k; }; // un pion qui vient de sortir doit d'abord faire le tour
  const n = distance(sens), auQuatre = d < N && Math.sign(quatre) !== sens && distance(-sens) === Math.abs(quatre), m = auQuatre ? Math.abs(quatre) : n, s = auQuatre ? -sens : sens;
  if (m <= 0) return dit(d >= N && sens < 0 ? 'En marche arrière, un pion rangé ne bouge pas' : 'On ne peut pas aller d\'un couloir à cet endroit');
  const dedans = d < N ? k : m, chemin = [...Array.from({ length: m - dedans }, (_, i) => va(d, s * (i + 1))), ...Array.from({ length: dedans }, (_, i) => id - dedans + 1 + i)], pris = new Set(e.j.flatMap((x, a) => x.billes.filter(p => p >= 0).map(p => p > N ? N + a * 4 + p - N - 1 : globale(e, a, p)))), bloque = chemin.filter(x => x !== id && x !== d && pris.has(x)).length;
  const M = chemin.slice(0, -1).slice(0, 40).map((x, i) => ({ id: x, t: String(i + 1) })).filter(x => x.id < N || d >= N); M.push({ id, t: String(m), fort: true }); S.compter(d, M);
  dit(`${m} case${m > 1 ? 's' : ''}${s < 0 ? ' en arrière' : sens < 0 ? ' en avant' : ''} : ${auQuatre ? 'un 4' : m % pas ? 'impossible en double dose' : combien(m / pas)}${bloque ? `. ${bloque} pion${bloque > 1 ? 's' : ''} sur le chemin` : ''}`);
}
$('compter').onclick = () => outil(!regle); $('fin-mesure').onclick = () => outil(false); $('nouveau-depart').onclick = () => outil(true);
let appui = null;
// La cible sous le doigt ou la souris : le trou, ou la figurine posée dessus
function viser(x, y) {
  let m = null; for (const t of cibles()) for (const haut of t.pion || sel.l[0].type === 'echange' ? [0, 1.6] : [0]) { const q = S.ecran(t.j, t.b, t.p, haut), d = Math.hypot(q.x - x, q.y - y); if (d < 40 && (!m || d < m.d)) m = { d, t }; }
  return m;
}
if (SOURIS) $('vue3d').addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse' && !ev.buttons) $('vue3d').style.cursor = enJeu && (prendre || (regle ? S.trouProche(ev.clientX, ev.clientY) !== null : resoudre && sel && viser(ev.clientX, ev.clientY))) ? 'pointer' : ''; });
$('vue3d').addEventListener('dblclick', () => { if (enJeu && !regle && SOURIS) S.cadrer(); });
$('vue3d').addEventListener('pointerdown', ev => { appui = ev.isPrimary ? { x: ev.clientX, y: ev.clientY } : null; });
$('vue3d').addEventListener('pointerup', ev => {
  if (prendre && appui && enJeu) return prendre();
  if (regle && appui && enJeu) { if (Math.hypot(ev.clientX - appui.x, ev.clientY - appui.y) < 9) { const id = S.trouProche(ev.clientX, ev.clientY); if (id !== null) { jouerSon('carte'); mesurerTrou(id); } } return; }
  if (!appui || !resoudre || !sel || Math.hypot(ev.clientX - appui.x, ev.clientY - appui.y) > 9) return;
  const m = viser(ev.clientX, ev.clientY); if (!m) { if (sel.pion) { sel.pion = null; guider(); } return; }
  if (m.t.pion) prendrePion(m.t.pion); else if (m.t.part) prendrePart(m.t.part); else finir({ i: choix, c: m.t.c });
});

// Moment fort : bandes noires, caméra au ras du plateau et ralenti juste avant qu'un pion soit mangé
const cinema = v => $('partie').classList.toggle('cinema', v), dramatique = () => reg.ralenti && reg.vitesse < 3 && !document.hidden && !regle && !matchMedia('(prefers-reduced-motion:reduce)').matches && !(table && L.vue.seq - (e.fait ?? L.vue.seq) > 6);
// Un pion s'arrête sur un trou piégé
async function animerPiege(j, q, b, de, f, la, graine) {
  const nom = nomPiege(reg.biome, f.t), pion = cEst(q) ? 'ton pion' : 'le pion ' + (/^[aeiouyhàâéèêëîïôöûü]/i.test(nomDe(q)) ? "d'" : 'de ') + nomDe(q), suite = f.prise ? ` et mange ${pionDe(f.prise.j)}` : '';
  annoncer(q, `${nom} : ${{ tremplin: pion + ' rebondit', portail: pion + ' ressort ailleurs', bouclier: pion + ' est protégé', trappe: pion + ' retourne dans la réserve' }[f.t]}${suite}`, true); etiquette(q, b, de, nom + ' !'); jouerSon(f.t); if (cEst(q)) vibrer(40); if (f.t === 'trappe') autoReagit(q, 'victime', graine + 5, 700);
  if (f.t === 'tremplin') { S.effet('sortie', q, b, de); await S.vol(q, b, f.p, 780, 4.4); } else if (f.t === 'portail') { S.onde(q, b, de, '#c07bff'); setTimeout(() => { if (la()) S.onde(q, b, f.p, '#c07bff'); }, 430 * VITESSES[reg.vitesse][1]); await S.teleporter(q, b, f.p); } else if (f.t === 'trappe') { S.effet('bloque', q, b, de); await S.tomber(q, b); } else { S.onde(q, b, de, '#4adcff'); S.abriter(q, b, true); await pause(500); }
  if (!la()) return false; if (f.prise) { S.effet('prise', q, b, f.p); jouerSon('prise'); autoReagit(f.prise.j, 'victime', graine, 500); await S.vol(f.prise.j, f.prise.b, -1, 1050, 3, 'prise'); } else if (f.t === 'tremplin' || f.t === 'portail') { S.effet('pose', q, b, f.p); jouerSon('pose'); } return la();
}
// L'événement de la main, annoncé en grand ; un appui le ferme
async function annoncerEvenement(la) {
  if (regle) outil(true); if (!e.evt) return la(); const x = FOU.evenements[e.evt]; annoncer(-1, `Événement : ${x.nom}`, true); return grandeAnnonce(la, e.evt, x.nom, x.texte);
}
// Début de partie : numéro de la manche en soirée, mode du jour (tiré au sort si besoin)
async function ouverture(la) {
  const s = table ? L.vue.soiree : e.soiree, hasard = (table ? L.vue.mode : e.choix?.mode) === 'hasard', M = MODES[e.mode || 'classique']; if (!s && !hasard && (e.mode || 'classique') === 'classique') return la();
  const k = s ? s.manches.length - (table && L.vue.statut === 'fini' ? 1 : 0) + 1 : 0, sur = s ? k === 1 ? `Soirée : premier à ${s.but}` : `Manche ${k}` : '';
  if (hasard) { // les modes défilent, puis ralentissent sur le bon
    const z = $('evenement'), T = Object.keys(MODES), fin = T.indexOf(e.mode), N = 12; z.hidden = false; z.onclick = null; dire('Quel mode ?');
    for (let i = 0; i <= N; i++) { const m = T[(fin + i - N + T.length * N) % T.length]; z.innerHTML = `<div class="tirage">${sur ? `<small>${sur}</small>` : ''}${dessin(m)}<h2>${MODES[m].nom}</h2></div>`; jouerSon('pas'); await attente(70 + i * i * 2.4); if (!la()) { z.hidden = true; return false; } }
  }
  annoncer(-1, `${sur ? sur + ', ' : ''}${M.nom}`, true); return grandeAnnonce(la, e.mode || 'classique', M.nom, M.texte, sur);
}
async function grandeAnnonce(la, trait, nom, texte, sur = '') {
  const z = $('evenement'); z.innerHTML = `<div>${sur ? `<small>${sur}</small>` : ''}${dessin(trait)}<h2>${nom}</h2><p>${texte}</p></div>`; z.hidden = false; jouerSon('evenement'); await Promise.race([new Promise(ok => { z.onclick = ok; }), attente(3400)]); z.hidden = true; return la();
}
// Montre un coup déjà joué : message, cartes, déplacement, effets. Renvoie false si la partie a été quittée entre-temps
async function animer(j, c, posees, bloc, main, la, graine = total) {
  const prise = c?.parts?.some(a => a.prise), carte = posees.at(-1); raconter(j, c, carte, posees, bloc, prise); if (main) { vus[j] = total; dire(plusieurs() ? nomDe(j) + ' joue' : 'Tu joues'); }
  if (bloc && !main) { S.effet('bloque', bloc.j, bloc.b, e.j[bloc.j].billes[bloc.b]); etiquette(bloc.j, bloc.b, e.j[bloc.j].billes[bloc.b], bloc.pieu ? 'Pieu !' : 'Bloqué'); jouerSon('bloque'); }
  for (const x of posees) { const p = S.poser(j, x, main ? 440 : 380); jouerSon('carte'); if (x === carte) await p; else await pause(110); if (!la()) return false; }
  if (c) {
    if (c.type === 'echange') {
      const { de: a, cible: b } = c; if (reg.suivre) S.suivre(a.j, a.b, c.vers, 500); S.effet('echange', a.j, a.b, c.vers); S.effet('echange', b.j, b.b, c.retour); jouerSon('echange'); dernierPion[a.j] = a.b; dernierPion[b.j] = b.b; await Promise.all([S.vol(a.j, a.b, c.vers, 900, 3), S.vol(b.j, b.b, c.retour, 900, 1.5)]); S.effet('pose', a.j, a.b, c.vers); S.effet('pose', b.j, b.b, c.retour); jouerSon('pose');
    } else for (const { q, b, n, chemin, prise: p, effet: piege } of c.parts) {
      const but = chemin.at(-1), fort = p && dramatique(), ms = main ? 150 : 105, tic = (fin, x) => { if (la() && !fin) { jouerSon('pas'); S.effet('pas', q, b, x); } }; if (reg.suivre && !fort) S.suivre(q, b, but, 500); dernierPion[q] = b;
      if (fort) { if (chemin.length > 1 && c.type !== 'sort') { await S.sauts(q, b, chemin.slice(0, -1), ms, (_, x) => tic(false, x)); if (!la()) return false; } cinema(true); jouerSon('ralenti'); await S.plonger(q, b, but, p); if (!la()) return false; S.lenteur(.26); }
      if (c.type === 'sort') { if (!p) { S.effet('sortie', q, b, 0); jouerSon('sortie'); } await S.vol(q, b, 0, fort ? 300 : 560, 2.2); }
      else await S.sauts(q, b, fort ? [but] : chemin, ms, tic);
      if (!la()) return false; etiquette(q, b, but, p ? 'Miam !' : c.type === 'sort' ? 'Sortie' : n < 0 ? '−' + -n : '+' + n);
      if (p) {
        S.effet('prise', q, b, but); jouerSon('prise'); vibrer(cEst(p.j) ? [40, 60, 90] : 30); autoReagit(p.j, 'victime', graine, 700); autoReagit(j, 'mange', graine + 3, 1000); const vol = S.vol(p.j, p.b, -1, 1050, 3, 'prise');
        if (fort) { await attente(620); if (!la()) return false; S.lenteur(.6); await attente(380); if (!la()) return false; cinema(false); S.remonter(520); } await vol; dernierPion[p.j] = p.b;
      }
      else if (but > e.L) { S.effet('arrivee', q, b, but); jouerSon('arrivee'); if (but === chemin[0] || chemin.some(x => x <= e.L)) autoReagit(j, 'arrive', graine); await pause(420); }
      else { S.effet('pose', q, b, but); jouerSon('pose'); if (c.parts.length > 1) await pause(160); }
      if (!la()) return false; if (piege && !await animerPiege(j, q, b, but, piege, la, graine)) return false;
    }
    if (!la()) return false;
  } else await pause(bloc ? 420 : 200);
  return la();
}

const gagnants = () => { const g = e.gagnant, a = partenaire(e, g); return a < 0 ? (cEst(g) ? 'Tu as gagné !' : nomDe(g) + ' gagne !') : cEst(g) || cEst(a) ? `${nomDe(cEst(g) ? a : g)} et toi gagnez !` : `${nomDe(g)} et ${nomDe(a)} gagnent !`; };
// Soirée : tableau des victoires entre deux manches, puis podium
const campDe = J => liste(J.map(j => cEst(j) ? 'Toi' : nomDe(j))), images = J => J.map(j => `<img src="${S.apercu(j)}" alt="">`).join('');
const tableau = s => `<h3>Manche ${s.manches.length}, premier à ${s.but} victoires</h3><ol>${rangs(s).map(x => `<li class="${x.J.includes(e.gagnant) ? 'plus' : ''}" style="--c:${JOUEURS[x.J[0]].c}"><span class="tetes">${images(x.J)}</span><b>${sur(campDe(x.J))}</b><span class="points" aria-label="${x.k} victoire${x.k > 1 ? 's' : ''}">${Array.from({ length: s.but }, (_, i) => `<i class="${i < x.k ? 'oui' : ''}"></i>`).join('')}</span></li>`).join('')}</ol>`;
function podium(s) {
  const R = rangs(s), T = [R[1], R[0], R[2]].filter(Boolean); return `<div class="podium">${T.map(x => `<div class="p${R.indexOf(x) + 1}" style="--c:${JOUEURS[x.J[0]].c}"><span class="tetes">${images(x.J)}</span><b>${sur(campDe(x.J))}</b><div>${x.k}</div></div>`).join('')}</div><h3>Les ${s.manches.length} manches</h3><ol class="manches">${s.manches.map(m => `<li>${dessin(m.mode)}<span>${MODES[m.mode]?.nom || ''}</span><b>${sur(campDe(R.find(x => x.J.includes(m.j)).J))}</b></li>`).join('')}</ol>`;
}
const sacres = s => { const J = rangs(s)[0].J, t = J.some(j => cEst(j)); return J.length > 1 ? t ? `${nomDe(J.find(j => !cEst(j)))} et toi remportez la soirée !` : `${liste(J.map(nomDe))} remportent la soirée !` : t ? 'Tu remportes la soirée !' : `${nomDe(J[0])} remporte la soirée !`; };
// Résumé : les faits marquants arrivent un par un, sous le nom du gagnant
function montrerFin() {
  const s = table ? L.vue.soiree : e.soiree, sacre = s && !enCours(s); $('rejouer').textContent = !s ? 'Rejouer' : sacre ? 'Nouvelle soirée' : 'Manche suivante'; $('gagnant').textContent = sacre ? sacres(s) : gagnants(); $('soiree').hidden = !s; $('soiree').innerHTML = s ? sacre ? podium(s) : tableau(s) : ''; const g = table && L.vue.groupe, F = sacre ? [] : moments(e, nomDe, cEst).slice(0, s ? 2 : 4); $('bilan').innerHTML = F.map((x, i) => `<li style="--c:${JOUEURS[x.j].c};--i:${i}"><img src="${S.apercu(x.j)}" alt=""><div><b>${x.titre}${x.qui ? ' : ' + sur(x.qui) : ''}</b><span>${sur(x.texte)}</span></div></li>`).join(''); $('fin-scores').hidden = !g; $('fin').hidden = false; F.forEach((_, i) => setTimeout(() => { if (!$('fin').hidden) jouerSon('carte'); }, 350 + i * 420));
}
$('fin-scores').onclick = () => amis.ouvrir(L.vue?.groupe?.code);
// Tirage au sort : chacun retourne une carte, la plus petite distribue en premier. Toi, tu tires la tienne (ou elle part seule après 6 s)
async function tirage(T, la) {
  const n = e.n, moiTire = !plusieurs() && moi >= 0; enDonne = true; S.tour(-1); S.donneur(-1); const d = e.donneur; e.donneur = -1; afficher(); e.donneur = d; dire('Chacun tire une carte'); await pause(500); if (!la()) return false;
  for (const [i, { cartes, gagnant }] of T.entries()) {
    const J = Object.keys(cartes).map(Number); if (i) { dire(`Égalité ! ${liste(J.map(j => cEst(j) ? 'Toi' : nomDe(j)))} ${J.some(cEst) ? 'retirez' : 'retirent'}`); jouerSon('bloque'); await S.garderTirees(J); await pause(900); if (!la()) return false; await S.ranger(null, 300); if (!la()) return false; }
    if (moiTire && J.includes(moi)) { dire('Tire ta carte'); await Promise.race([new Promise(ok => { prendre = ok; boutons([['Tirer', ok, true]]); }), attente(6000)]); prendre = null; boutons(); if (!la()) return false; jouerSon('carte'); await S.tirer(moi, cartes[moi]); if (!la()) return false; }
    dire('Chacun tire une carte'); const vols = []; for (const j of J) if (!(moiTire && j === moi)) { jouerSon('carte'); vols.push(S.tirer(j, cartes[j])); await pause(170); if (!la()) return false; } await Promise.all(vols); if (!la()) return false; await pause(450); if (!la()) return false;
    if (gagnant >= 0) { S.garderTirees([gagnant]); S.elire(gagnant); jouerSon('arrivee'); const c = cartes[gagnant], t = dit(gagnant, `a la plus petite carte (${c.r}) et distribue`, `as la plus petite carte (${c.r}) et tu distribues`); dire('La plus petite carte distribue'); annoncer(gagnant, t, true); await attente(1900); if (!la()) return false; await S.ranger(); }
  }
  return la();
}
// Tout s'effondre : ce que le moteur a fait tomber (e.dernier), montré avant la distribution
async function ecrouler(la) {
  const { trous, morts } = e.dernier; S.tour(-1); if (!trous.length) { S.trembler([]); annoncer(-1, 'Tout le monde allait tomber : le plateau tient bon', true); jouerSon('bouclier'); await attente(1100); return la(); }
  dire('Ça s\'effondre !'); jouerSon('effondre'); vibrer(morts.some(m => cEst(m.j)) ? [120, 60, 200] : 120); const M = morts.map(m => ({ ...m, g: globale(e, m.j, m.p) })); await S.effondrer(trous, M); if (!la()) return false;
  for (const j of new Set(morts.map(m => m.j))) { const k = morts.filter(m => m.j === j).length; annoncer(j, dit(j, `perd ${k > 1 ? k + ' pions' : 'un pion'} dans le vide`, `perds ${k > 1 ? k + ' pions' : 'un pion'} dans le vide`), true); autoReagit(j, 'victime', total + j, 300); }
  if (!morts.length) annoncer(-1, 'Le plateau tombe, mais personne dessus'); await attente(900); return la();
}
const suspendre = d => { for (const m of d?.morts || []) e.j[m.j].billes[m.b] = m.p; }, tomberPourDeBon = d => { for (const m of d?.morts || []) e.j[m.j].billes[m.b] = -1; }; // les pions tombés restent affichés jusqu'à la chute
// Distribution : les cartes partent du donneur, puis on annonce qui commence
async function distribution(la, premier) {
  enDonne = true; afficher(); const d = e.donneur, k = Math.max(...e.j.map(x => x.main.length)); dire(cEst(d) ? `Tu distribues ${k} cartes` : `${nomDe(d)} distribue ${k} cartes`); if (e.donne === 1) { S.pioche(1); if (!premier) annoncer(d, dit(d, 'prend le paquet et distribue', 'prends le paquet et distribues')); } await S.donneur(d); if (!la()) return false;
  const bruit = setInterval(() => jouerSon('carte'), 170 * Math.max(.4, VITESSES[reg.vitesse][1])); await S.distribuer(d, k, moi); clearInterval(bruit); if (!la()) return false;
  enDonne = false; S.pioche(Math.max(.1, e.pioche.length / (52 * REGLES.paquets(e.n)))); afficher(); const s = (d + 1) % e.n; annoncer(s, dit(s, `commence : ${k} cartes chacun`, `commences : ${k} cartes chacun`)); S.placer(e);
  if (e.donne === 1 && e.pieges?.length) { annoncer(-1, 'Des trous piégés apparaissent'); jouerSon('portail'); S.pieges(e.pieges, 1000); await attente(900); if (!la()) return false; }
  if (e.mode === 'chute') { S.trembler(e.tremble); jouerSon('tremble'); vibrer([60, 40, 60]); annoncer(-1, `${e.tremble.length} trous tremblent, bouge tes pions !`, true); S.placer(e); await attente(900); if (!la()) return false; }
  await pause(400); if (!la()) return false; if (!await annoncerEvenement(la)) return false; afficher(); return la();
}
// Équipes, à chaque nouvelle main : chacun choisit ses cartes à donner, puis tout s'échange d'un coup
async function echangeLocal(la) {
  const k = nbDons(e); e.vues = {}; S.tour(-1); afficher(); garder('partie', e);
  for (let j = 0; j < e.n; j++) if (!e.dons[j]) { if (!e.h[j]) { donner(e, j, choisirDon(e, j)); continue; } if (moi !== j) { await passer(j); if (!la()) return false; } const r = await choisirCartes(); if (!la()) return false; donner(e, j, r); afficher(); }
  annoncer(-1, e.evt === 'cadeau' ? 'Chacun passe une carte au suivant' : `Les partenaires échangent ${k > 1 ? k + ' cartes' : 'une carte'}`); jouerSon('carte'); await S.passer(e.j.map((_, j) => [j, receveur(e, j)]), moi); if (!la()) return false; if (!plusieurs()) { e.vues[moi] = 1; await montrerRecues(); } return la();
}
// --- Tous ensemble : chacun prépare, on retourne tout, puis les plus petites cartes jouent d'abord
async function reveler(P, la) { // P = [{ j, carte }], dans l'ordre où elles joueront
  S.tour(-1); monTour(false); dire('On retourne les cartes'); await Promise.all(P.map(async ({ j, carte }, i) => { await pause(i * 90); jouerSon('carte'); await S.tirer(j, carte); })); if (!la()) return false;
  dire("Les plus petites cartes d'abord"); annoncer(-1, P.map(({ j, carte }) => `${cEst(j) ? 'Toi' : nomDe(j)} ${carte.r}`).join(', ')); await attente(900 + 300 * P.length); if (!la()) return false; await S.ranger(null, 320); return la();
}
// Tous ensemble : sans pion en jeu ni carte pour sortir, la carte part toute seule, pour ne pas faire attendre
const coince = j => e.j[j].billes.every(p => p < 0) && analyser(e, j).aucun;
async function jeterSeul(j) { an = null; afficher(); dire('Pas de sortie : une carte est jetée pour toi'); await attente(700); return choisir(e, j); }
async function ensemble(la) {
  if (e.phase === 'plans') {
    for (const j of attendus(e)) { if (!e.h[j]) { const r = choisir(e, j); planifier(e, j, r.i === 'toutes' ? 0 : r.i, r.c); continue; } e.tour = j; nouveauTour(j); if (moi !== j) { await passer(j); if (!la()) return false; } if (e.recu && plusieurs() && !e.vues?.[j]) { (e.vues ??= {})[j] = 1; await montrerRecues(); if (!la()) return false; } const r = coince(j) ? await jeterSeul(j) : await attendre(); if (!la()) return false; planifier(e, j, r.i === 'toutes' ? 0 : r.i, r.c); an = null; }
    if (e.phase !== 'file') return la(); if (plusieurs()) moi = -1; an = null; afficher(); garder('partie', e); if (!await reveler(e.file, la)) return false;
  }
  while (la() && e.phase === 'file' && e.gagnant < 0) {
    const m = e.manche, avant = { donneur: e.donneur, donne: e.donne }, { j, carte, c } = e.file[0], bloc = c ? null : analyser(e, j).par, main = e.h[j] && !plusieurs(), x = executer(e), suite = { donneur: e.donneur, donne: e.donne, tour: e.tour, phase: e.phase }, donne = e.manche > m && e.gagnant < 0, posees = Object.assign([carte], { rate: !!x.voulu }); enDonne = donne; if (donne) Object.assign(e, avant); e.tour = j; e.phase = 'file'; nouveauTour(j); afficher();
    if (!main) dire('Au tour ' + de(j)); if (!await animer(j, x.c, posees, x.voulu ? null : bloc, main, la)) return false; S.placer(e); Object.assign(e, suite); await pause(220); if (!la()) return false; if (donne) { if (!await distribution(la)) return false; break; }
  }
  return la();
}
// --- boucle de jeu
async function lancer(etat) {
  const id = ++partie, la = () => id === partie; table = false; S.habiller(habits()); resoudre = null; e = etat; e.h ??= e.j.map((_, j) => j === 0); vus = []; total = 0; enJeu = true; moi = plusieurs() ? -1 : e.h.indexOf(true); const neuve = e.manche === 1 && e.tirage; enDonne = !!neuve; S.donneur(-1); S.donneur(neuve ? -1 : e.donneur ?? -1); S.montrer([]); S.vider(); S.pieges([]); batir(e); if (neuve) S.trembler([]); S.pieges(neuve ? [] : e.pieges || []); S.tourner(Math.max(0, moi), 0); S.placer(e); S.pioche(.8); journal.length = 0; ecran(true); afficher(); dire('La partie commence'); S.cadrer(900);
  await pause(900); if (!la()) return; if (neuve) { const T = e.tirage; if (!await ouverture(la) || !await tirage(T, la)) return; e.tirage = null; if (!await distribution(la, true)) return; }
  while (la() && e.gagnant < 0) {
    garder('partie', e); if (e.phase === 'echange') { if (!await echangeLocal(la)) return; continue; } if (e.phase === 'plans' || e.phase === 'file') { if (!await ensemble(la)) return; continue; } const j = e.tour, manche = e.manche, main = e.h[j]; nouveauTour(j); let r;
    if (main) { if (moi !== j) { await passer(j); if (!la()) return; if (e.recu && !e.vues?.[j]) { (e.vues ??= {})[j] = 1; await montrerRecues(); if (!la()) return; } } else if (reg.suivre) S.cadrer(500); r = await attendre(); } else { an = null; afficher(); dire('Au tour ' + de(j)); await pause(200); const w = choisirPouvoir(e, j); r = w ? { pouvoir: w } : choisir(e, j); }
    if (!la()) return;
    if (r.pouvoir) { const b = e.perdus?.[j]?.b; pouvoir(e, j, r.pouvoir); if (!await animerPouvoir(j, { ...r.pouvoir, b }, la)) return; continue; }
    const c = r.c, PAR = x => ({ donneur: x.donneur, donne: x.donne, evt: x.evt, pieges: x.pieges, tombes: x.tombes, tremble: x.tremble }), avant = PAR(e), vieux = e.dernier, bloc = c ? null : analyser(e, j).par, tour = e.tour, posees = jouer(e, j, r.i, c), suite = e.tour, donne = e.manche > manche && e.gagnant < 0, info = PAR(e), chute = e.dernier !== vieux && e.dernier; if (donne || chute) { enDonne = donne; Object.assign(e, avant); suspendre(chute); } e.tour = tour; afficher(); e.tour = suite;
    if (!await animer(j, c, posees, bloc, main, la)) return;
    S.placer(e); if (chute) { await pause(300); if (!la() || !await ecrouler(la)) return; tomberPourDeBon(chute); S.placer(e); } Object.assign(e, info); if (!donne) S.pioche(Math.max(.1, e.pioche.length / (52 * REGLES.paquets(e.n)))); await pause(main ? 260 : 170); if (!la()) return; if (donne && !await distribution(la)) return;
  }
  if (!la()) return; if (e.soiree) clore(e.soiree, e); garder('partie', enCours(e.soiree) ? e : null); an = null; S.tour(-1); afficher(); S.cadrer(); S.victoire(); jouerSon('victoire'); dire('Partie terminée'); $('rejouer').hidden = false; $('suite').hidden = true; await attente(2600); if (la()) montrerFin();
}

// --- Toc fou : réglages (accueil, ou salon en ligne : l'hôte règle, les autres regardent) et rappel pendant la partie
const lireFou = () => table && !hote() ? L.vue.fou || { ...FOU_DEPART, evenements: [], pieges: [] } : reg.fou;
function peindreFou() {
  const F = lireFou(), fige = table && !hote(), ligne = (k, id, on, nom, texte, i) => `<button class="option deux" data-k="${k}" data-id="${id}" aria-pressed="${on}" ${fige ? 'disabled' : ''}>${dessin(i)}<span><b>${nom}</b><small>${texte}</small></span></button>`, seg = (k, L) => `<div class="seg" role="group">${L.map(([id, nom]) => `<button data-k="${k}" data-id="${id}" aria-pressed="${F[k] === id}" ${fige ? 'disabled' : ''}>${nom}</button>`).join('')}</div>`;
  $('fou-corps').innerHTML = (fige ? "<p>Seul l'hôte peut changer ces réglages.</p>" : '') + (`<h3>Un événement par main</h3>${Object.entries(FOU.evenements).map(([id, x]) => ligne('evenements', id, F.evenements.includes(id), x.nom, x.texte, id)).join('')}${F.evenements.length ? seg('frequence', [['parfois', 'Une main sur deux'], ['toujours', 'À chaque main']]) : ''}<h3>Trous piégés</h3>${Object.entries(FOU.pieges).map(([id, x]) => ligne('pieges', id, F.pieges.includes(id), nomPiege(reg.biome, id), x.texte, id)).join('')}${F.pieges.length ? seg('quantite', [['peu', 'Peu'], ['normal', 'Normal'], ['beaucoup', 'Beaucoup']]) : ''}<h3>Vengeance</h3>${ligne('vengeance', '', F.vengeance, 'Un joker quand on te mange', 'Il permet de jouer deux fois, de voler une carte ou de ramener ton pion. Deux au plus.', 'joker')}`);
}
$('fou-corps').addEventListener('click', ev => {
  const b = ev.target.closest('[data-k]'); if (!b || b.disabled) return; const { k, id } = b.dataset, F = reg.fou; if (k === 'vengeance') F[k] = !F[k]; else if (Array.isArray(F[k])) F[k] = F[k].includes(id) ? F[k].filter(x => x !== id) : [...F[k], id]; else F[k] = id; noter(); jouerSon('carte'); const y = $('fou').firstElementChild.scrollTop; peindreFou(); $('fou').firstElementChild.scrollTop = y;
});
const ouvrirFou = () => { peindreFou(); $('fou').hidden = false; $('fou').firstElementChild.scrollTop = 0; }, fermerFou = () => { $('fou').hidden = true; if (!$('modes').hidden) peindreModes(); };
// Choix du mode : une carte par mode, ses règles et ses réglages dès qu'il est choisi. En partie, on ne voit que le mode en cours
function peindreModes() {
  const m = enJeu ? e.mode || 'classique' : table && !hote() ? L.vue.mode : reg.mode, fige = enJeu || (table && !hote()); $('modes-titre').textContent = enJeu ? 'Règles du mode' : 'Modes'; $('modes-fini').textContent = enJeu ? 'Fermer' : 'Terminé';
  $('modes-liste').innerHTML = (fige && !enJeu ? "<p>L'hôte choisit le mode.</p>" : '') + Object.entries(LES_MODES).filter(([id]) => !enJeu || id === m).map(([id, x]) => `<div class="mode ${id === m ? 'choisi' : ''}"><button data-mode="${id}" aria-pressed="${id === m}" ${fige ? 'disabled' : ''}>${dessin(id)}<span><b>${x.nom}</b><small>${x.texte}</small></span></button>${id === m ? `<ul>${x.regles.map(t => `<li>${t}</li>`).join('')}</ul>${['fou', 'hasard'].includes(id) && !enJeu ? `<button class="creux" id="regler-fou">${fige ? 'Voir' : 'Choisir'} les surprises</button>` : ''}` : ''}</div>`).join('');
}
const ouvrirModes = () => { peindreModes(); $('modes').hidden = false; $('modes').firstElementChild.scrollTop = 0; };
function fermerModes() { if ($('modes').hidden) return; $('modes').hidden = true; if (enJeu) return; envoyerReglages(); }
function envoyerReglages() { // en ligne, tout part au serveur à la fermeture
  if (!table) { peindreReglages(); mesurer(); vitrine(); return S.cadrer(0); } const v = L.vue; if (hote() && JSON.stringify([reg.mode, fouChoisi(), options()]) !== JSON.stringify([v.mode, v.fou, v.options])) agir('mode', { mode: reg.mode, fou: fouChoisi(), options: options() }).catch(x => souci(x.message));
}
const reprendreReglages = () => { if (!table || !hote()) return; const v = L.vue; reg.mode = v.mode; if (v.fou) Object.assign(reg.fou, v.fou); reg.regles = { ...v.options.regles }; reg.niveau = v.options.niveau; reg.but = v.options.but; }; // l'hôte repart de ce que tout le monde voit
document.querySelectorAll('.ouvre-mode').forEach(b => { b.onclick = () => { reprendreReglages(); ouvrirModes(); }; }); $('regles-mode').onclick = () => { $('menu').hidden = true; ouvrirModes(); }; $('modes-fini').onclick = fermerModes;
$('modes').addEventListener('click', ev => { if (ev.target.id === 'modes') return fermerModes(); if (ev.target.closest('#regler-fou')) return ouvrirFou(); const b = ev.target.closest('[data-mode]'); if (!b || b.disabled) return; reg.mode = b.dataset.mode; noter(); jouerSon('carte'); peindreModes(); }); // en ligne, le choix part au serveur à la fermeture
$('fou-fini').onclick = fermerFou; $('fou').addEventListener('click', ev => { if (ev.target.id === 'fou') fermerFou(); });
// Réglages : soirée, force des robots et règles. Seules les règles qui comptent dans le mode choisi s'affichent
function peindreOptions() {
  const fige = table && !hote(), o = optionsVues(), F = fige ? { ...o, regles: o.regles || {} } : reg, m = modeVu(), M = fige ? m : reg.mode, eq = table ? L.vue.equipe : reg.equipe, E = { regles: F.regles };
  const seg = (k, L, v) => `<div class="seg" role="group">${L.map(([id, nom]) => `<button data-k="${k}" data-id="${id ?? ''}" aria-pressed="${id === v}" ${fige ? 'disabled' : ''}>${nom}</button>`).join('')}</div>`;
  const utile = ([k, x]) => (M === 'hasard' || x.modes.includes(M)) && (k !== 'echange' || eq) && (!x.si || opt(E, x.si[0]) === x.si[1]), R = Object.entries(OPTIONS).filter(utile), G = [...new Set(R.map(([, x]) => x.groupe))];
  $('options-corps').innerHTML = `${fige ? "<p>Seul l'hôte peut changer ces réglages.</p>" : ''}<h3>Soirée</h3>${seg('but', [[null, 'Une partie'], ...BUTS.map(n => [n, n + ' victoires'])], F.but)}<p>${F.but ? `Les parties s'enchaînent. Le premier à ${F.but} victoires gagne la soirée, avec un podium à la fin.` : 'Une seule partie, sans suite.'}</p>
    <h3>Joueurs automatiques</h3>${seg('niveau', Object.entries(NIVEAUX).map(([id, x]) => [id, x[0]]), F.niveau)}<p>${NIVEAUX[F.niveau][1]}</p>
    ${!fige && reglesPropres(F.regles) ? '<button class="creux" id="nos-regles">Remettre nos règles</button>' : ''}${G.map(g => `<h3>${g}</h3>${R.filter(([, x]) => x.groupe === g).map(([k, x]) => { const v = opt(E, k); return `<div class="regle ${v !== x.defaut ? 'change' : ''}"><b>${x.nom}</b>${seg(k, Object.entries(x.choix).map(([id, c]) => [id, c[0]]), v)}<small>${x.choix[v][1]}</small></div>`; }).join('')}`).join('')}`;
}
$('options-corps').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return; const { k, id } = b.dataset; if (b.id === 'nos-regles') reg.regles = {}; else if (k === 'but') reg.but = butPropre(id); else if (k === 'niveau') reg.niveau = id; else reg.regles = reglesPropres({ ...reg.regles, [k]: id }) || {};
  noter(); jouerSon('carte'); const z = $('options-jeu').firstElementChild, y = z.scrollTop, haut = k && b.getBoundingClientRect().top; peindreOptions(); z.scrollTop = y; const n = k && $('options-corps').querySelector(`[data-k="${k}"][data-id="${id}"]`); if (n) { z.scrollTop += n.getBoundingClientRect().top - haut; n.focus({ preventScroll: true }); } // la ligne touchée ne bouge pas
});
const ouvrirOptions = () => { reprendreReglages(); peindreOptions(); $('options-jeu').hidden = false; $('options-jeu').firstElementChild.scrollTop = 0; }, fermerOptions = () => { $('options-jeu').hidden = true; envoyerReglages(); };
document.querySelectorAll('.ouvre-options').forEach(b => { b.onclick = ouvrirOptions; }); $('options-fini').onclick = fermerOptions; $('options-jeu').addEventListener('click', ev => { if (ev.target.id === 'options-jeu') fermerOptions(); });
// Fiche des cartes : en partie elle suit le mode, les règles et l'événement de la main ; à l'accueil, les réglages choisis
function ouvrirCartes() {
  const x = enJeu ? e : { mode: reel(modeVu()), regles: optionsVues().regles, equipe: table ? L.vue.equipe : reg.equipe }, main = new Set(enJeu && !guide && moi >= 0 && !enDonne ? e.j[moi]?.main.filter(Boolean).map(c => c.r) : []), v = evenement(x);
  $('cartes-corps').innerHTML = `${v ? `<p class="bandeau">${dessin(x.evt)}<span><b>${v[0]}</b> ${v[1]}</span></p>` : ''}<ul class="fiches">${ficheCartes(x).map(([R, nom, texte]) => `<li><span class="jeu">${R.map((r, i) => `<i class="${i % 2 ? 'r' : ''} ${main.has(r) ? 'main' : ''}">${r}</i>`).join('')}</span><div><b>${nom}</b><span>${texte}</span></div></li>`).join('')}</ul>${main.size ? '<p class="legende">Entourées : les cartes de ta main.</p>' : ''}<h3>Bon à savoir</h3><dl>${savoir(x).map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`;
  $('menu').hidden = true; $('cartes').hidden = false; $('cartes').firstElementChild.scrollTop = 0;
}
for (const i of ['voir-cartes', 'aide-cartes', 'menu-cartes']) $(i).onclick = ouvrirCartes; $('cartes-fermer').onclick = () => { $('cartes').hidden = true; }; $('cartes').addEventListener('click', ev => { if (ev.target.id === 'cartes') $('cartes').hidden = true; });
$('donne').onclick = () => { // ce qui vaut pour cette main
  const s = (e.donneur + 1) % e.n, L = [[PAQUET, `${cEst(e.donneur) ? 'Tu distribues' : nomDe(e.donneur) + ' distribue'}, main ${e.mode === 'chute' ? e.manche : e.donne + ' sur ' + nbDonnes(e.n)}`, `${cEst(s) ? 'Tu as commencé' : nomDe(s) + ' a commencé'} cette main. Le donneur change quand le paquet est terminé.`]];
  if (e.mode && e.mode !== 'classique') L.push([dessin(e.mode), MODES[e.mode].nom, MODES[e.mode].texte]); if (e.mode === 'chute' && e.tremble.length) L.push([dessin('chute'), `${e.tremble.length} trous vont tomber`, 'Ils partent à la prochaine distribution, avec les pions posés dessus.']);
  if (e.evt) L.push([dessin(e.evt), FOU.evenements[e.evt].nom, FOU.evenements[e.evt].texte]); if (e.evt === 'table') e.j.forEach((x, j) => { if (j !== moi && x.main[0]) L.push([`<img src="${S.apercu(j)}" alt="">`, sur(nomDe(j)), x.main.filter(Boolean).map(c => `<i class="${c.s === 1 || c.s === 2 ? 'r' : ''}">${c.r}${symboles[c.s]}</i>`).join(' ')]); }); for (const t of Object.keys(FOU.pieges)) if (e.pieges?.some(x => x.t === t)) L.push([dessin(t, t), nomPiege(reg.biome, t), FOU.pieges[t].texte]);
  if (e.fou?.vengeance) L.push([dessin('joker'), `Vengeance${moi >= 0 && e.jokers[moi] ? `, tu as ${e.jokers[moi]} joker${e.jokers[moi] > 1 ? 's' : ''}` : ''}`, 'Quand on te mange un pion, tu gagnes un joker. Utilise-le au début de ton tour.']);
  $('infos-liste').innerHTML = L.map(([i, t, d]) => `<li>${i}<div><b>${t}</b><span>${d}</span></div></li>`).join(''); $('infos').hidden = false;
};
$('infos-fermer').onclick = () => { $('infos').hidden = true; }; $('infos').addEventListener('click', ev => { if (ev.target.id === 'infos') $('infos').hidden = true; });
// --- partie guidée : mêmes règles et mêmes gestes, mais des cartes et des adversaires écrits d'avance (guide.js)
let guide = null;
function finGuide() { if (!guide) return; reg.vitesse = guide.vitesse; reg.suivre = guide.suivre; e = guide.e; guide = null; $('partie').classList.remove('guide'); $('coach').hidden = true; S.vitesse(VITESSES[reg.vitesse][1]); }
const conseiller = (i, texte, suite) => { $('coach-texte').textContent = geste(texte); $('coach-suite').hidden = !suite; $('coach-suite').onclick = suite; $('coach-points').style.setProperty('--fait', i / ETAPES.length); $('coach-texte').classList.remove('neuf'); void $('coach-texte').offsetWidth; $('coach-texte').classList.add('neuf'); };
async function apprendre() {
  finGuide(); const id = ++partie, la = () => id === partie; garder('guide', true); guide = { vitesse: reg.vitesse, suivre: reg.suivre, e, carte: null }; reg.vitesse = 1; reg.suivre = false; table = false; resoudre = null; moi = 0; vus = []; total = 0; journal.length = 0; dernierPion.length = 0; e = depart();
  $('partie').classList.add('guide'); $('coach').hidden = false; conseiller(0, ETAPES[0].texte(nomDe)); S.vitesse(1); enDonne = false; S.donneur(-1); S.pieges([]); S.habiller(habits()); S.montrer([]); S.vider(); batir(e); S.tourner(0, 0); S.placer(e); S.pioche(.8); ecran(true); afficher(); dire(''); S.cadrer(900); await attente(1000);
  for (const [i, x] of ETAPES.entries()) {
    if (!la()) return; e.tour = 0; for (const j of [1, 2, 3]) e.j[j].main = FAUSSES(); an = null; S.tour(-1);
    if (x.billes) { x.billes.forEach((b, j) => { e.j[j].billes = [...b]; }); S.placer(e); S.vider(); } if (x.main) e.j[0].main = x.main.map(c => ({ ...c })); afficher();
    for (const a of x.adverse || []) { conseiller(i, x.regarde(nomDe)); dire(''); S.tour(a.j); await attente(900); if (!la()) return; const c = coupAdverse(e, a); if (!await animer(a.j, c, [a.carte], null, false, la)) return; bouger(e, a.j, c); S.placer(e); await attente(350); if (!la()) return; }
    if (!x.carte) { dire(''); S.montrer((x.montre || []).map(p => ({ j: 0, b: 0, p }))); await new Promise(ok => conseiller(i, x.texte(nomDe), () => { jouerSon('carte'); ok(); })); if (!la()) return; S.montrer([]); continue; }
    guide.carte = x.carte; let texte = x.texte(nomDe), r;
    for (;;) { conseiller(i, texte); r = await attendre(); if (!la()) return; if (x.carte === 'toutes' || (r.c && e.j[0].main[r.i].r === x.carte && x.ok(r.c))) break; jouerSon('bloque'); texte = (x.sinon || x.texte)(nomDe); }
    guide.carte = null; const bloc = r.c ? null : analyser(e, 0).par, posees = jouer(e, 0, r.i, r.c); e.tour = 0; afficher(); if (!await animer(0, r.c, posees, bloc, true, la)) return; S.placer(e); await attente(300);
  }
  if (!la()) return; an = null; S.tour(-1); afficher(); conseiller(ETAPES.length, 'Et voilà, tes 4 pions sont rangés !'); S.cadrer(); S.victoire(); jouerSon('victoire'); dire(''); await attente(2600); if (!la()) return;
  $('gagnant').textContent = 'Tu sais jouer !'; $('bilan').innerHTML = RETENIR.map(([t, d], i) => `<li class="astuce" style="--c:${JOUEURS[0].c};--i:${i}"><div><b>${t}</b><span>${d}</span></div></li>`).join(''); $('fin-scores').hidden = $('suite').hidden = true; $('rejouer').hidden = false; $('rejouer').textContent = 'Jouer'; $('fin').hidden = false;
}
$('apprendre').onclick = $('bienvenue-oui').onclick = () => { $('bienvenue').hidden = true; if (table) return; apprendre(); }; $('bienvenue-non').onclick = () => { $('bienvenue').hidden = true; garder('guide', true); }; $('coach-fermer').onclick = accueil;
// --- en ligne : porte d'entrée, salon, partie
const souci = t => { $('souci').textContent = t; $('souci').hidden = !t; if (!enJeu) mesurer(); }, profil = () => ({ nom: brut(0), formes: reg.joueurs[0].formes }), hote = () => L.vue.moi === L.vue.hote;
function quitterTable() { table = false; fermer(); L.vue = null; souci(''); vitrine(); }
function peindrePorte() { $('mon-image').src = S.apercu(0, forme(0)); if (document.activeElement !== $('pseudo')) $('pseudo').value = brut(0) === 'Toi' ? '' : brut(0); $('revenir').hidden = !L.session; $('revenir').textContent = (L.session?.fini ? 'Revenir à la table ' : 'Reprendre la partie ') + (L.session?.code || ''); peindreGroupe(); }
const peindreGroupe = () => { const g = amis.actif(); $('scores').querySelector('span').textContent = g ? 'Scores : ' + g.nom : 'Scores'; };
amis.installer(reg, noter, async choisi => { peindreReglages(); if (!enJeu) mesurer(); if (choisi && table && L.vue?.statut === 'salon' && hote()) agir('grouper', { groupe: amis.actif()?.code || null }).catch(x => souci(x.message)); });
$('scores').onclick = () => amis.ouvrir(); $('salon-scores').onclick = () => amis.ouvrir(L.vue?.groupe?.code || undefined);
function peindreSalon() {
  amis.retenir(L.vue.groupe); $('salon-scores').querySelector('span').textContent = L.vue.groupe ? 'Scores : ' + L.vue.groupe.nom : hote() ? 'Scores' : 'Sans scores'; $('salon-scores').disabled = !L.vue.groupe && !hote();
  const v = L.vue, presents = v.sieges.filter(x => x.humain).length; $('le-code').textContent = v.code; $('nb2').textContent = v.n + ' joueurs'; $('reglage-hote').hidden = $('demarrer').hidden = !hote(); $('duo2').setAttribute('aria-pressed', !!v.equipe); $('moins2').disabled = v.n <= Math.max(v.equipe ? 4 : 2, presents); $('plus2').disabled = v.n >= 8;
  $('attables').innerHTML = parEquipe(v.n, v.equipe, j => { const x = v.sieges[j], ici = j === v.moi, t = ici ? 'toi' : !x.humain ? 'auto' : j === v.hote ? 'hôte' : 'prêt'; return `<button data-k="${j}" class="${x.humain ? '' : 'vide'} ${ici ? 'toi' : ''}" style="--c:${JOUEURS[j].c}" aria-label="${ici ? 'Changer ton pion' : 'Prendre cette place'}"><img src="${S.apercu(j)}" alt=""><span>${x.humain ? sur(x.nom) : 'Libre'}</span><small>${t}</small></button>`; });
  souci((v.equipe ? 'Touche une place pour choisir ton partenaire' : '') + (hote() ? '' : (v.equipe ? '. ' : '') + `${v.sieges[v.hote]?.nom || "L'hôte"} lancera la partie`));
}
$('attables').addEventListener('click', ev => { const b = ev.target.closest('[data-k]'); if (!b) return; if (b.classList.contains('toi')) return ouvrirFiche(0); agir('place', { k: +b.dataset.k }).catch(x => souci(x.message)); }); $('duo2').onclick = () => agir('format', { equipe: !L.vue.equipe }).catch(x => souci(x.message)); $('mon-pion').onclick = () => ouvrirFiche(0);
$('pseudo').addEventListener('input', () => { reg.joueurs[0].nom = $('pseudo').value.trim(); noter(); souci(''); });
$('code').addEventListener('input', () => { $('code').value = $('code').value.toUpperCase().replace(/[^A-Z]/g, ''); souci(''); });
async function entrerSalon(f) { // évite les doubles appuis et montre l'erreur en clair
  if ($('porte').classList.contains('occupe')) return; if (brut(0) === 'Toi') { souci('Écris ton prénom, les autres te reconnaîtront'); return $('pseudo').focus(); }
  $('porte').classList.add('occupe'); souci('Connexion…'); try { await f(); souci(''); if (L.vue.statut === 'salon') accueil(); else lancerEnLigne(false); } catch (x) { souci(x.message); } finally { $('porte').classList.remove('occupe'); }
}
$('creer').onclick = () => entrerSalon(() => creer({ ...profil(), n: reg.n, groupe: amis.actif()?.code || null, fou: fouChoisi(), mode: reg.mode, options: options(), grand: grandPlateau() }).then(() => reg.equipe ? agir('format', { equipe: true }) : null));
$('porte').addEventListener('submit', ev => { ev.preventDefault(); const c = $('code').value; if (c.length !== 5) return souci('Le code fait 5 lettres'); $('code').blur(); entrerSalon(() => rejoindre(c, profil())); });
async function retrouver(direct, seul = false) { // seul : au lancement de l'app, sans que personne ne l'ait demandé
  try { souci('Connexion…'); await reprendre(); souci(''); if (!reg.ligne) return; if (L.vue.statut === 'salon') accueil(); else if (direct && !(seul && L.vue.statut === 'fini')) lancerEnLigne(false); else { fermer(); L.vue = null; peindreReglages(); } } catch (x) { if (!x.reseau) oublier(); if (reg.ligne) souci(x.reseau ? x.message : 'Cette partie n\'existe plus'); peindreReglages(); } }
$('revenir').onclick = () => retrouver(true); $('partir').onclick = async () => { await quitter(); table = false; souci(''); accueil(); };
$('demarrer').onclick = () => { $('demarrer').disabled = true; agir('demarrer').catch(x => souci(x.message)).finally(() => { $('demarrer').disabled = false; }); };
const places = d => agir('nombre', { n: L.vue.n + d * (L.vue.equipe ? 2 : 1) }).catch(x => souci(x.message)); $('moins2').onclick = () => places(-1); $('plus2').onclick = () => places(1);
$('inviter').onclick = async () => { const url = location.origin + location.pathname + '?p=' + L.vue.code, d = { title: 'Toc', text: `Rejoins ma partie de Toc, code ${L.vue.code}`, url }; try { if (navigator.share && (PETIT || !SOURIS)) await navigator.share(d); else { await navigator.clipboard.writeText(url); $('inviter').textContent = 'Lien copié'; setTimeout(() => { $('inviter').textContent = 'Inviter'; }, 2000); } } catch (x) { if (x.name !== 'AbortError') souci(url); } };
L.surVue = v => {
  if (table && enJeu && e?.phase === 'plans' && v.seq === fait && v.etat?.plans) { e.plans = v.etat.plans; [...$('joueurs').children].forEach((x, j) => x.classList.toggle('actif', prepare(j))); } // qui a déjà choisi, en direct
  if (!table || enJeu) return; if (v.statut !== 'salon') return lancerEnLigne(true); S.habiller(habits()); vitrine(); peindreReglages(); mesurer(); S.cadrer(0); };
L.surLien = p => { if (enJeu && table) $('partie').classList.toggle('perdu', p); };

const etatDe = v => ({ v: 3, equipe: v.etat.equipe, phase: v.etat.phase, dons: v.etat.dons, recu: v.etat.recu && v.etat.j.map((_, j) => j === v.moi ? v.etat.recu : null), bilan: v.etat.bilan, donneur: v.etat.donneur ?? -1, donne: v.etat.donne ?? 1, fou: v.etat.fou, evt: v.etat.evt, pieges: v.etat.pieges || [], jokers: v.etat.jokers, perdus: v.etat.perdus, bis: v.etat.bis, mode: v.etat.mode, regles: v.etat.regles, tombes: v.etat.tombes || [], tremble: v.etat.tremble || [], plans: v.etat.plans, ligne: true, n: v.n, L: v.etat.L, tour: v.etat.tour, manche: v.etat.manche, gagnant: v.etat.gagnant, pioche: Array(v.etat.pioche), h: v.etat.j.map((_, j) => j === v.moi), j: v.etat.j.map((x, j) => ({ billes: [...x.billes], abris: x.abris && [...x.abris], main: j === v.moi ? [...v.etat.main] : x.main ? [...x.main] : Array(x.cartes).fill(null) })) });
const bouton = (t, f) => { $('aide').textContent = t; $('aide').hidden = !t; $('aide').onclick = f; };
async function lancerEnLigne(depuisDebut) {
  const id = ++partie, la = () => id === partie, allure = () => VITESSES[reg.vitesse][1]; table = true; resoudre = null; an = null; e = etatDe(L.vue); moi = L.vue.moi; vus = []; total = 0; journal.length = 0; enJeu = true;
  const joue = j => e.mode !== 'chute' || enVie(e, j) || (e.equipe && enVie(e, partenaire(e, j))), phaseDonne = () => echangeDu(e) ? 'echange' : null;
  const distribue = k => { e.j.forEach((x, j) => { x.main = !joue(j) ? [] : j === moi ? [...L.vue.etat.main] : e.evt === 'table' && L.vue.etat.j[j].main ? [...L.vue.etat.j[j].main] : Array(k).fill(null); }); };
  const remettre = ev => { e.gagnant = -1; e.fou = L.vue.etat.fou; e.evt = ev.evt ?? null; e.pieges = ev.pieges || []; e.jokers = Array(e.n).fill(0); e.perdus = Array(e.n).fill(null); e.bis = -1; e.tombes = []; e.tremble = ev.tremble || []; e.plans = null; e.j.forEach(x => { x.abris = Array(4).fill(false); }); e.phase = phaseDonne(); e.recu = null; S.pieges([]); ev.billes.forEach((b, j) => { e.j[j].billes = [...b]; }); distribue(ev.donne); if (ev.tirage) { enDonne = true; e.donneur = ev.donneur; e.donne = ev.num; } $('fin').hidden = true; S.vider(); $('fil').textContent = ''; journal.length = 0; };
  const debut = depuisDebut && L.coups.findLast(c => c.debut); enDonne = false; S.donneur(-1); let fait = debut ? debut.s : L.vue.seq; if (debut) remettre(debut); const ouvrir = async ev => !ev.tirage || await ouverture(la) && await tirage(ev.tirage, la) && await distribution(la, true);
  S.montrer([]); S.vider(); S.habiller(habits()); S.pieges([]); batir(e); if (debut) S.trembler([]); S.pieges(debut ? [] : e.pieges || []); S.tourner(moi, 0); S.placer(e); S.pioche(.8); ecran(true); afficher(); dire('La partie commence'); bouton(''); S.cadrer(900); if (!enDonne) S.donneur(e.donneur); await attente(900); if (!la()) return; if (debut && !await ouvrir(debut)) return;
  while (la()) {
    const ev = L.coups.find(c => c.s === fait + 1);
    if (ev) { // rejouer à l'écran ce que le serveur a validé, un coup après l'autre
      S.vitesse(L.vue.seq - fait > 9 ? Math.min(.3, allure()) : allure()); bouton('');
      if (ev.debut) { e = etatDe(L.vue); remettre(ev); batir(e); S.trembler([]); S.placer(e); afficher(); dire('Nouvelle partie'); fait = ev.s; S.cadrer(); await attente(700); if (!la() || !await ouvrir(ev)) return; continue; }
      if (ev.troc) { e.phase = null; e.dons = null; e.j[moi].main = [...L.vue.etat.main]; e.recu = e.j.map((_, j) => j === moi ? L.vue.etat.recu : null); fait = ev.s; annoncer(-1, e.evt === 'cadeau' ? 'Chacun a passé une carte au suivant' : 'Les partenaires ont échangé leurs cartes'); jouerSon('carte'); await S.passer(e.j.map((_, j) => [j, receveur(e, j)]), moi); if (!la()) return; await montrerRecues(); if (!la()) return; continue; }
      if (ev.plans) { e.phase = 'file'; e.plans = null; an = null; afficher(); fait = ev.s; if (!await reveler(ev.plans, la)) return; continue; }
      if (ev.pouvoir) { const { j, pouvoir: x } = ev, b = e.perdus?.[j]?.b; fait = ev.s; e.tour = j; nouveauTour(j, id + ':' + (ev.s - 1)); an = null; if (e.jokers[j] > 0) e.jokers[j]--; if (x.t === 'rejouer') e.bis = j; if (x.t === 'retour' && e.perdus[j]) { e.j[j].billes[b] = e.perdus[j].p; e.perdus[j] = null; } if (x.t === 'voler') { e.j[j].main.push(null); e.j[x.k].main.pop(); if (moi === j || moi === x.k) { const V = L.vue.etat.main; if (V.length === e.j[moi].main.length) e.j[moi].main = [...V]; else if (moi === j) e.j[moi].main.pop(); } } if (!await animerPouvoir(j, { ...x, b }, la)) return; continue; }
      const { j, c } = ev, cartes = Object.assign([...ev.cartes], { rate: !!ev.rate }), m = e.j[j].main, main = j === moi; e.phase = null; e.tour = j; nouveauTour(j, id + ':' + (ev.s - 1)); an = null; afficher(); if (!main) { dire('Au tour ' + de(j)); await pause(200); if (!la()) return; }
      if (c) bouger(e, j, c); if (main || m[0]) for (const x of cartes) { const k = m.findIndex(y => y?.r === x.r && y.s === x.s); if (k >= 0) m.splice(k, 1); } else m.length = Math.max(0, m.length - cartes.length);
      afficher(); e.fait = ev.s; if (!await animer(j, c, cartes, ev.par, main, la, ev.s)) return; S.placer(e);
      if (ev.chute) { e.dernier = ev.chute.dernier; if (e.dernier) { await pause(300); if (!la() || !await ecrouler(la)) return; tomberPourDeBon(e.dernier); } e.tombes = ev.chute.tombes; e.tremble = ev.chute.tremble; S.placer(e); } if (e.mode === 'chute') e.j.forEach((x, k) => { if (!joue(k)) x.main = []; });
      if (ev.donne) { e.evt = ev.evt ?? null; e.pieges = ev.pieges || []; e.bis = -1; distribue(ev.donne); e.recu = null; e.phase = phaseDonne(); e.donneur = ev.donneur ?? -1; e.donne = ev.num ?? 1; e.pioche = Array(L.vue.etat.pioche); if (!await distribution(la)) return; } fait = ev.s; await pause(main ? 260 : 170); continue;
    }
    S.vitesse(allure()); const v = L.vue; e = etatDe(v); enDonne = false; S.donneur(e.donneur); S.pieges(e.pieges); moi = v.moi; fait = v.seq; S.placer(e); S.pioche(Math.max(.1, v.etat.pioche / (52 * REGLES.paquets(e.n)))); an = null; afficher(); const neuf = x => x.seq !== fait;
    if (v.statut === 'fini' || e.phase) S.tour(-1); else nouveauTour(e.tour, id + ':' + fait);
    if (v.statut === 'fini') {
      S.cadrer(); S.victoire(); jouerSon('victoire'); dire('Partie terminée'); await attente(2600); if (!la()) return; const h = hote(); $('rejouer').hidden = !h; $('suite').hidden = h; $('suite').textContent = `${v.sieges[v.hote]?.nom || "L'hôte"} peut ${enCours(v.soiree) ? 'lancer la manche suivante' : v.soiree ? 'relancer une soirée' : 'relancer une partie'}`; if (!neuf(L.vue)) montrerFin();
      await attendreQue(neuf); continue;
    }
    if (v.sieges[moi].absent) { dire('Ta place joue toute seule'); bouton('Reprendre', () => { bouton(''); agir('revenir').catch(x => dire(x.message)); }); await attendreQue(x => neuf(x) || !x.sieges[moi].absent); bouton(''); continue; }
    if (e.phase === 'echange') {
      if (!v.etat.monDon) { vibrer(60); const r = await Promise.race([choisirCartes(), attendreQue(x => neuf(x) || !!x.etat.monDon || x.sieges[moi].absent).then(() => null)]); if (!la()) return; if (!r) { if (don) finirDon(null); continue; } dire('Cartes données'); try { await agir('donner', { manche: v.etat.manche, cartes: r }); } catch (x) { if (!la()) return; dire(x.message); await attente(1400); await rafraichir().catch(() => {}); } continue; }
      const manque = v.etat.dons.map((d, j) => d ? null : nomDe(j)).filter(Boolean), t = setTimeout(() => { if (la() && !neuf(L.vue)) bouton('Jouer à leur place', () => { bouton(''); agir('remplacer').catch(x => dire(x.message)); }); }, 45000); dire(`On attend ${liste(manque)}`); const nb = manque.length; await attendreQue(x => neuf(x) || (x.etat.dons || []).filter(d => !d).length !== nb); clearTimeout(t); bouton(''); continue;
    }
    if (e.phase === 'plans') { // tous ensemble : mon coup part en secret, puis on attend les autres
      const cartes = e.j[moi].main.length;
      if (cartes && !e.plans[moi]) {
        if (document.hidden || !document.hasFocus()) jouerSon('sortie'); vibrer(60); const fini = x => neuf(x) && x.etat.phase !== 'plans' || x.coups.some(c => c.s > fait) || !!x.etat.plans?.[moi] || x.sieges[moi].absent, r = await Promise.race([coince(moi) ? jeterSeul(moi) : attendre(), attendreQue(fini).then(() => null)]); if (!la()) return; if (!r) { finir(null); continue; }
        const k = r.c ? an.possibles[r.i].indexOf(r.c) : 0; an = null; afficher(); dire('Coup préparé'); try { await agir('planifier', { manche: e.manche, cartes, i: r.i === 'toutes' ? 0 : r.i, k }); } catch (x) { if (!la()) return; dire(x.message); await attente(1400); await rafraichir().catch(() => {}); } continue;
      }
      const reste = x => (x.etat.plans || []).filter((d, j) => !d && x.etat.j[j].cartes).length, nb = reste(v), t = setTimeout(() => { if (la() && !neuf(L.vue)) bouton('Jouer à leur place', () => { bouton(''); agir('remplacer').catch(x => dire(x.message)); }); }, 45000); dire(`${cartes ? 'Coup prêt. ' : ''}On attend ${liste(e.j.map((_, j) => prepare(j) ? nomDe(j) : null).filter(Boolean))}`); await attendreQue(x => neuf(x) || reste(x) !== nb); clearTimeout(t); bouton(''); continue;
    }
    if (e.tour === moi) {
      if (reg.suivre) S.cadrer(500); if (document.hidden || !document.hasFocus()) jouerSon('sortie');
      const r = await Promise.race([attendre(), attendreQue(neuf).then(() => null)]); if (!la()) return; if (!r) { finir(null); continue; }
      if (r.pouvoir) { an = null; afficher(); dire('Joker !'); try { await agir('pouvoir', { seq: fait, ...r.pouvoir }); } catch (x) { if (!la()) return; dire(x.message); await attente(1400); await rafraichir().catch(() => {}); } continue; }
      const k = r.c ? an.possibles[r.i].indexOf(r.c) : 0; an = null; afficher(); dire('Tu joues'); try { await agir('jouer', { seq: fait, i: r.i, k }); } catch (x) { if (!la()) return; dire(x.message); await attente(1400); await rafraichir().catch(() => {}); } continue;
    }
    dire('Au tour ' + de(e.tour)); const t = setTimeout(() => { if (la() && !neuf(L.vue)) { dire(nomDe(e.tour) + ' ne répond pas'); bouton('Jouer à sa place', () => { bouton(''); agir('remplacer').catch(x => dire(x.message)); }); } }, 45000);
    await attendreQue(neuf); clearTimeout(t); bouton('');
  }
}

async function demarrer(d) {
  try { S = creerScene($('vue3d')); } catch (x) { console.error(x); $('voile').textContent = "La 3D n'est pas disponible sur cet appareil."; return; }
  await Promise.race([Promise.all(['400 40px Caprasimo', '600 40px Figtree', '700 40px Figtree'].map(f => document.fonts.load(f))).catch(() => {}), attente(2500)]); await attente(30);
  const sauve = d?.e?.ligne ? null : d?.e || lire('partie', null); if (sauve?.v === 3 && (sauve.gagnant < 0 || enCours(sauve.soiree)) && sauve.j?.length === sauve.n && (sauve.mode === 'chute' || [sauve.n, Math.max(sauve.n, REGLES.brasMin)].includes(bras(sauve)))) e = { tombes: [], tremble: [], ...sauve };
  const lien = disponible && new URLSearchParams(location.search).get('p')?.toUpperCase(); if (lien && /^[A-Z]{5}$/.test(lien)) { reg.ligne = true; $('code').value = lien; history.replaceState(null, '', location.pathname); } const invite = disponible && new URLSearchParams(location.search).get('g')?.toUpperCase(); if (invite && /^[A-Z]{6}$/.test(invite)) { reg.ligne = true; history.replaceState(null, '', location.pathname); } if (!disponible) reg.ligne = false;
  S.habiller(habits()); S.choisirBiome(reg.biome); S.vitesse(VITESSES[reg.vitesse][1]); S.vue(reg.dessus); activer(reg.son); choisirAmbiance(reg.biome); peindreReglages(); const ajuster = () => { mesurer(); if (enJeu && e) { elaguer(); afficher(); } }; addEventListener('resize', ajuster); new ResizeObserver(ajuster).observe($('vue3d')); new ResizeObserver(() => { if (!enJeu) mesurer(); }).observe($('choix')); screen.orientation?.addEventListener?.('change', () => setTimeout(ajuster, 350)); // certaines tablettes annoncent leur nouvelle taille en retard
  if (d?.enJeu && e && !e.ligne) lancer(e); else accueil(); if (L.session?.fini && Date.now() - L.session.fini > 3 * 36e5) oublier(); if (reg.ligne && L.session && (!lien || lien === L.session.code)) retrouver(true, true); else if (reg.ligne) peindreReglages(); await attente(80); $('voile').classList.add('clair'); if (invite && reg.ligne) amis.ouvrir(invite); else if (premiere && !lien && !enJeu) $('bienvenue').hidden = false;
}
if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
window.claude?.hot?.snapshot?.(() => ({ e, enJeu }));
window.claude?.hot?.ready ? window.claude.hot.ready(demarrer) : demarrer(window.claude?.hot?.data);
