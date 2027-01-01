// Scores entre amis : groupes gardés sur le téléphone, classement tenu par le serveur. Pas de compte, on est reconnu à son prénom.
import { SOURIS, PETIT } from './ecran.js';
import { groupe as appel } from './ligne.js';
const $ = i => document.getElementById(i), sur = t => String(t).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`), s = n => n > 1 ? 's' : '';
let reg, noter, change, vu = null, mode = 'classement', demande = 0, ajout = false; const recus = {};
export const actif = () => reg.groupes.find(g => g.code === reg.groupe) || null;
export function retenir(g) { // un groupe découvert en rejoignant une partie ou par un lien
  if (!g) return; const k = reg.groupes.find(x => x.code === g.code); if (k) k.nom = g.nom; else { reg.groupes.unshift({ code: g.code, nom: g.nom }); if (reg.groupe === undefined || reg.groupes.length === 1) reg.groupe = g.code; } noter();
}
const alerte = t => { $('amis-souci').textContent = t; $('amis-souci').hidden = !t; };
function peindre() {
  const G = reg.groupes, g = G.find(x => x.code === vu), rep = g && recus[g.code], plusieurs = rep && ['fou', 'chute', 'ensemble'].some(m => rep[m]?.parties), c = rep && rep[plusieurs ? mode : 'classement']; $('amis-titre').textContent = g ? g.nom : 'Entre amis'; $('amis-intro').hidden = !!g && !ajout; $('amis-vue').hidden = !g || ajout; $('amis-ajout').hidden = !!g && !ajout; $('amis-retour').hidden = !g;
  $('amis-groupes').hidden = G.length < 2 || ajout; $('amis-groupes').innerHTML = G.map(x => `<button data-g="${x.code}" aria-pressed="${x.code === vu}">${sur(x.nom)}</button>`).join(''); if (!g) return;
  $('amis-mode').hidden = !plusieurs; $('amis-mode').querySelectorAll('button').forEach(b => { b.hidden = b.dataset.m !== 'classement' && b.dataset.m !== mode && !rep?.[b.dataset.m]?.parties; b.setAttribute('aria-pressed', b.dataset.m === mode); });
  $('amis-compter').setAttribute('aria-pressed', reg.groupe === g.code);
  if (!c) { $('amis-rangs').innerHTML = '<li class="rien">Chargement…</li>'; $('amis-faits').innerHTML = ''; return; }
  $('amis-rangs').innerHTML = c.joueurs.map((x, i) => `<li><b class="rang${i + 1}">${i + 1}</b><div><strong>${sur(x.nom)}</strong><small>${x.parties} partie${s(x.parties)}, ${x.manges} pion${s(x.manges)} mangé${s(x.manges)}${x.victime ? `<br>Victime préférée : ${sur(x.victime.nom)} (${x.victime.n})` : ''}</small></div><span><strong>${x.victoires}</strong><small>victoire${s(x.victoires)}</small></span></li>`).join('') || '<li class="rien">Aucune partie terminée pour le moment. Crée une partie en ligne : le score s\'ajoutera ici à la fin.</li>';
  const F = []; if (c.duo) F.push(`<b>Meilleur duo</b> ${sur(c.duo.a)} et ${sur(c.duo.b)}, ${c.duo.victoires} victoire${s(c.duo.victoires)} sur ${c.duo.parties}`); if (c.duel) F.push(`<b>Duel</b> ${sur(c.duel.a)} a mangé ${sur(c.duel.b)} ${c.duel.n} fois`); const forme = c.joueurs.filter(x => x.serie > 1).sort((a, b) => b.serie - a.serie)[0]; if (forme) F.push(`<b>En forme</b> ${sur(forme.nom)}, ${forme.serie} victoires de suite`);
  $('amis-faits').innerHTML = F.map(x => `<li>${x}</li>`).join('');
}
export async function ouvrir(code = actif()?.code || reg.groupes[0]?.code || null) {
  vu = code; ajout = false; alerte(''); $('amis').hidden = false; peindre(); if (!code) return; const k = ++demande;
  try { const r = await appel('groupe-voir', { groupe: code }); retenir(r.groupe); recus[code] = r; if (k === demande) peindre(); change(); }
  catch (x) { if (k !== demande) return; if (!x.reseau && /existe plus|existe pas/.test(x.message)) { oublier(code); vu = null; } else $('amis-rangs').innerHTML = ''; peindre(); alerte(x.message); }
}
function oublier(code) { reg.groupes = reg.groupes.filter(x => x.code !== code); if (reg.groupe === code) reg.groupe = reg.groupes[0]?.code; noter(); change(); }
const fermer = () => { $('amis').hidden = true; change(); };
export function installer(r, n, c) {
  reg = r; noter = n; change = c; if (!Array.isArray(reg.groupes)) reg.groupes = [];
  $('amis-fermer').onclick = fermer; $('amis').addEventListener('click', ev => { if (ev.target.id === 'amis') fermer(); });
  $('amis-groupes').addEventListener('click', ev => { const b = ev.target.closest('[data-g]'); if (b) ouvrir(b.dataset.g); });
  $('amis-mode').addEventListener('click', ev => { const b = ev.target.closest('[data-m]'); if (b) { mode = b.dataset.m; peindre(); } });
  $('amis-compter').onclick = () => { reg.groupe = reg.groupe === vu ? null : vu; noter(); peindre(); change(true); };
  $('amis-autre').onclick = () => { ajout = true; alerte(''); peindre(); }; $('amis-retour').onclick = () => { ajout = false; alerte(''); peindre(); };
  let retrait = 0; $('amis-retirer').onclick = () => { if (Date.now() - retrait > 4000) { retrait = Date.now(); $('amis-retirer').textContent = 'Vraiment ?'; setTimeout(() => { $('amis-retirer').textContent = 'Retirer'; }, 4000); return; } retrait = 0; $('amis-retirer').textContent = 'Retirer'; oublier(vu); ouvrir(); };
  $('amis-inviter').onclick = async () => { const g = reg.groupes.find(x => x.code === vu), url = location.origin + location.pathname + '?g=' + g.code; try { if (navigator.share && (PETIT || !SOURIS)) await navigator.share({ title: 'Toc', text: `Rejoins « ${g.nom} » sur Toc, code ${g.code}`, url }); else { await navigator.clipboard.writeText(url); alerte('Lien copié. Code du groupe : ' + g.code); } } catch (x) { if (x.name !== 'AbortError') alerte('Code du groupe : ' + g.code); } };
  const envoyer = async f => { alerte('Un instant…'); try { const g = await f(); retenir(g); reg.groupe = g.code; noter(); change(true); await ouvrir(g.code); } catch (x) { alerte(x.message); } };
  $('amis-creer').addEventListener('submit', ev => { ev.preventDefault(); const nom = $('amis-nom').value.trim(); if (!nom) return alerte('Donne un nom au groupe'); $('amis-nom').blur(); envoyer(async () => { const g = (await appel('groupe-creer', { nom })).groupe; $('amis-nom').value = ''; return g; }); });
  $('amis-code').addEventListener('input', () => { $('amis-code').value = $('amis-code').value.toUpperCase().replace(/[^A-Z]/g, ''); });
  $('amis-joindre').addEventListener('submit', ev => { ev.preventDefault(); const code = $('amis-code').value; if (code.length !== 6) return alerte('Le code du groupe fait 6 lettres'); $('amis-code').blur(); envoyer(async () => { const g = (await appel('groupe-voir', { groupe: code })).groupe; $('amis-code').value = ''; return g; }); });
}
