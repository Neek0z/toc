// Version en un seul fichier, à coller dans Supabase. Générée par preparer.mjs : ne pas modifier ici.
// supabase/functions/toc/index.ts
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

// supabase/functions/toc/regles.js
var REGLES = {
  casesParJoueur: 16,
  // pas d'une entrée à la suivante : 1 + Dame (12) = le -4 du joueur suivant
  billes: 4,
  departLance: false,
  // true : chacun commence avec deux pions déjà sortis
  distributions: [5, 4, 4],
  // cartes données à chaque manche, puis on remélange
  paquets: (n) => n > 4 ? 2 : 1,
  // 2 jeux de 52 cartes à partir de 5 joueurs
  passerLesAutres: false,
  // on ne passe jamais au-dessus d'une bille adverse
  passerSesBilles: true,
  // on peut passer au-dessus de ses propres billes (sauf pieu)
  valetEntreAdverses: true,
  // le Valet peut aussi permuter deux pions adverses entre eux
  // Sans coup possible : bloqué par un pieu, on jette une carte par tour ; sinon on jette toute sa main
  bloqueParPieu: "une",
  bloqueSansPieu: "toutes",
  // sort : fait sortir une bille ; avance : nombre de cases (négatif = recule) ; echange : permute deux pions de la piste, sauf les pieux adverses
  cartes: {
    A: { sort: true, avance: 1, aide: "Sort / 1" },
    2: { avance: 2, aide: "+2" },
    3: { avance: 3, aide: "+3" },
    4: { avance: -4, aide: "Recule 4" },
    5: { avance: 5, aide: "+5" },
    6: { avance: 6, aide: "+6" },
    7: { avance: 7, aide: "+7" },
    8: { avance: 8, aide: "+8" },
    9: { avance: 9, aide: "+9" },
    10: { avance: 10, aide: "+10" },
    V: { echange: true, aide: "Échange" },
    D: { avance: 12, aide: "+12" },
    R: { sort: true, avance: 13, aide: "Sort / 13" }
  }
};

// supabase/functions/toc/moteur.js
var RANGS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "V", "D", "R"];
var C = REGLES.casesParJoueur;
function melanger(t) {
  for (let i = t.length - 1; i > 0; i--) {
    const k = Math.random() * (i + 1) | 0;
    [t[i], t[k]] = [t[k], t[i]];
  }
  return t;
}
function nouvelle(n, lancee = false) {
  const L = n * C, e = { v: 2, n, L, tour: 0, manche: 0, pioche: [], gagnant: -1, j: Array.from({ length: n }, () => ({ billes: Array(REGLES.billes).fill(-1), main: [] })) };
  if (lancee) for (let j = 0; j < n; j++) {
    e.j[j].billes[0] = 0;
    let p;
    do
      p = 3 + Math.random() * (L - 8) | 0;
    while (globale(e, j, p) % C === 0 || occupant(e, globale(e, j, p)));
    e.j[j].billes[1] = p;
  }
  distribuer(e);
  return e;
}
function distribuer(e) {
  const k = e.manche % REGLES.distributions.length;
  if (!k) {
    e.pioche = [];
    for (let p = 0; p < REGLES.paquets(e.n); p++) for (let s = 0; s < 4; s++) for (const r of RANGS) e.pioche.push({ r, s });
    melanger(e.pioche);
  }
  for (const j of e.j) j.main = e.pioche.splice(0, REGLES.distributions[k]);
  e.manche++;
}
var globale = (e, j, p) => (j * C + p) % e.L;
var relative = (e, j, g) => (g - j * C + e.L) % e.L || e.L;
var estPieu = (e, j, b) => {
  const p = e.j[j].billes[b];
  return p === 0 || p === e.L;
};
function occupant(e, g) {
  for (let j = 0; j < e.n; j++) for (let b = 0; b < REGLES.billes; b++) {
    const p = e.j[j].billes[b];
    if (p >= 0 && p <= e.L && globale(e, j, p) === g) return { j, b };
  }
  return null;
}
function coups(e, j, carte, blocages) {
  const d = REGLES.cartes[carte.r], moi = e.j[j], out = [], L = e.L;
  moi.billes.forEach((p, b) => {
    if (p < 0) {
      if (d.sort && !out.some((c) => c.type === "sort")) {
        const o = occupant(e, globale(e, j, 0));
        if (!o || o.j !== j) out.push({ type: "sort", b, chemin: [0], prise: o });
      }
      return;
    }
    if (d.avance && (d.avance > 0 || p <= L)) {
      const sens = Math.sign(d.avance), n = Math.abs(d.avance), chemin = [];
      let q = p, ok = true, prise = null;
      for (let k = 1; k <= n && ok; k++) {
        q += sens;
        if (sens < 0 && q < 1) q += L;
        if (q > L + REGLES.billes) ok = false;
        else if (q > L) ok = !moi.billes.includes(q);
        else {
          const o = occupant(e, globale(e, j, q));
          if (o && !(o.j === j && o.b === b)) {
            const pieu = estPieu(e, o.j, o.b);
            if (pieu) ok = false;
            else if (k === n) {
              if (o.j === j) ok = false;
              else prise = o;
            } else if (o.j === j ? !REGLES.passerSesBilles : !REGLES.passerLesAutres) ok = false;
            if (!ok) blocages?.push({ ...o, pieu });
          }
        }
        chemin.push(q);
      }
      if (ok) out.push({ type: "avance", b, chemin, prise });
    }
  });
  if (d.echange) {
    const P = [];
    e.j.forEach((x, a) => x.billes.forEach((p, b) => {
      if (p >= 0 && p <= L && (a === j || !estPieu(e, a, b))) P.push({ j: a, b, p, g: globale(e, a, p) });
    }));
    P.sort((x, y) => (y.j === j) - (x.j === j));
    P.forEach((x, i) => P.slice(i + 1).forEach((y) => {
      if (x.j !== y.j && (REGLES.valetEntreAdverses || x.j === j)) out.push({ type: "echange", de: { j: x.j, b: x.b }, cible: { j: y.j, b: y.b }, vers: relative(e, x.j, y.g), retour: relative(e, y.j, x.g) });
    }));
  }
  return out;
}
function analyser(e, j) {
  const bl = [], possibles = e.j[j].main.map((c) => coups(e, j, c, bl)), aucun = possibles.every((l) => !l.length);
  const pieu = bl.find((b) => b.pieu), par = aucun ? pieu || bl[0] || null : null;
  return { possibles, aucun, par, jette: aucun ? pieu ? REGLES.bloqueParPieu : REGLES.bloqueSansPieu : null };
}
function bouger(e, j, c) {
  if (c.prise) e.j[c.prise.j].billes[c.prise.b] = -1;
  if (c.type === "echange") {
    e.j[c.cible.j].billes[c.cible.b] = c.retour;
    e.j[c.de.j].billes[c.de.b] = c.vers;
  } else e.j[j].billes[c.b] = c.chemin.at(-1);
}
function jouer(e, j, i, c) {
  const moi = e.j[j], posees = i === "toutes" ? moi.main.splice(0) : moi.main.splice(i, 1);
  if (c) {
    bouger(e, j, c);
    if (moi.billes.every((p) => p > e.L)) e.gagnant = j;
  }
  e.tour = (j + 1) % e.n;
  if (e.gagnant < 0) {
    if (e.j.every((x) => !x.main.length)) distribuer(e);
    while (!e.j[e.tour].main.length) e.tour = (e.tour + 1) % e.n;
  }
  return posees;
}
function choisir(e, j) {
  const a = analyser(e, j);
  let m = null;
  if (a.aucun) {
    if (a.jette === "toutes") return { i: "toutes", c: null, par: a.par };
    const v = e.j[j].main.map((x, i) => ({ i, s: (REGLES.cartes[x.r].sort ? 50 : 0) + (REGLES.cartes[x.r].echange ? 20 : 0) + Math.random() })).sort((x, y) => x.s - y.s);
    return { i: v[0].i, c: null, par: a.par };
  }
  a.possibles.forEach((l, i) => l.forEach((c) => {
    let s = Math.random() * 4;
    if (c.type === "echange") for (const [x, q] of [[c.de, c.vers], [c.cible, c.retour]]) s += (q - e.j[x.j].billes[x.b]) * (x.j === j ? 0.6 : -0.3);
    else {
      const p = e.j[j].billes[c.b], q = c.chemin.at(-1);
      s += c.type === "sort" ? 45 : (q - p) * 0.5;
      if (c.prise) s += 25 + e.j[c.prise.j].billes[c.prise.b] * 0.4;
      if (q > e.L && p <= e.L) s += 50;
    }
    if (!m || s > m.s) m = { s, i, c };
  }));
  return m;
}

// supabase/functions/toc/index.ts
var ENTETES = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
var LETTRES = "ABCDEFGHJKLMNPRSTUVWXYZ";
var PRENOMS = ["Jean", "Paul", "Léa", "Zoé", "Hugo", "Nina", "Max", "Lina"];
var ATTENTE = Number(Deno.env.get("TOC_ATTENTE") ?? 40);
var GARDES = 80;
var Refus = class extends Error {
};
function cleSecrete() {
  try {
    const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const v = k.default ?? Object.values(k)[0];
    if (v) return v;
  } catch {
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
}
var base = createClient(Deno.env.get("SUPABASE_URL"), cleSecrete(), { auth: { persistSession: false, autoRefreshToken: false } });
var table = () => base.from("toc_parties");
var hasard = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
var empreinte = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, "0")).join("");
var nomPropre = (x) => {
  const t = String(x ?? "").replace(/[\p{C}<>]/gu, "").replace(/\s+/g, " ").trim().slice(0, 12);
  if (!t) throw new Refus("Il faut un prénom");
  return t;
};
var formesPropres = (x) => Object.fromEntries(Object.entries(x && typeof x === "object" ? x : {}).filter(([k, v]) => /^[a-z]{1,16}$/.test(k) && typeof v === "string" && /^[a-z]{1,16}$/.test(v)).slice(0, 12));
var hoteDe = (p) => p.sieges.findIndex((s) => s.cle);
var automatique = (p, j) => !p.sieges[j]?.cle || !!p.sieges[j].absent;
function vue(p, moi, depuis = -1) {
  const e = p.etat;
  return {
    code: p.code,
    statut: p.statut,
    n: p.n,
    version: p.version,
    seq: p.seq,
    moi,
    hote: hoteDe(p),
    sieges: p.sieges.map((s) => ({ nom: s.nom, formes: s.formes, humain: !!s.cle, absent: !!s.absent })),
    etat: e && { v: e.v, n: e.n, L: e.L, tour: e.tour, manche: e.manche, gagnant: e.gagnant, pioche: e.pioche.length, main: e.j[moi].main, j: e.j.map((x) => ({ billes: x.billes, cartes: x.main.length })) },
    coups: p.coups.filter((c) => c.s > depuis)
  };
}
function tour(p, j, i, c, auto) {
  const e = p.etat, manche = e.manche, par = c ? null : analyser(e, j).par, cartes = jouer(e, j, i, c);
  p.coups.push({ s: ++p.seq, j, c, cartes, par, auto, donne: e.manche > manche && e.gagnant < 0 ? Math.max(...e.j.map((x) => x.main.length)) : 0 });
  p.coups = p.coups.slice(-GARDES);
  if (e.gagnant >= 0) p.statut = "fini";
}
function avancer(p) {
  if (p.statut !== "jeu" || p.sieges.every((_, j) => automatique(p, j))) return;
  while (p.statut === "jeu" && automatique(p, p.etat.tour)) {
    const j = p.etat.tour, r = choisir(p.etat, j);
    tour(p, j, r.i, r.c, true);
  }
}
function commencer(p) {
  const pris = new Set(p.sieges.map((s) => s.nom)), libres = PRENOMS.filter((x) => !pris.has(x));
  while (p.sieges.length < p.n) p.sieges.push({ nom: libres.shift() ?? "Auto " + (p.sieges.length + 1), formes: {}, cle: null });
  p.sieges.forEach((s) => {
    delete s.absent;
  });
  p.etat = nouvelle(p.n, REGLES.departLance);
  p.etat.tour = hasard(p.n);
  p.coups = [{ s: ++p.seq, debut: true, billes: p.etat.j.map((x) => [...x.billes]), donne: Math.max(...p.etat.j.map((x) => x.main.length)) }];
  p.statut = "jeu";
  avancer(p);
}
async function prevenir(p) {
  const cle = cleSecrete(), entetes = { apikey: cle, "Content-Type": "application/json" };
  if (cle.startsWith("ey")) entetes.Authorization = "Bearer " + cle;
  try {
    const x = await fetch(Deno.env.get("SUPABASE_URL") + "/realtime/v1/api/broadcast", { method: "POST", headers: entetes, signal: AbortSignal.timeout(1500), body: JSON.stringify({ messages: [{ topic: "toc-" + p.code, event: "maj", payload: { v: p.version }, private: false }] }) });
    if (!x.ok) console.warn("signal refusé", x.status, await x.text());
  } catch (x) {
    console.warn("signal non envoyé", String(x));
  }
}
async function lire(code) {
  if (typeof code !== "string" || !/^[A-Z]{5}$/.test(code)) throw new Refus("Ce code ne correspond à aucune partie");
  const { data, error } = await table().select("*").eq("code", code).maybeSingle();
  if (error) throw error;
  if (!data) throw new Refus("Ce code ne correspond à aucune partie");
  return data;
}
async function modifier(code, f) {
  for (let essai = 0; essai < 6; essai++) {
    const p = await lire(code), avant = p.version;
    if (await f(p) === false) return p;
    p.version++;
    const { data, error } = await table().update({ statut: p.statut, n: p.n, sieges: p.sieges, etat: p.etat, coups: p.coups, seq: p.seq, version: p.version, maj: (/* @__PURE__ */ new Date()).toISOString() }).eq("code", p.code).eq("version", avant).select("code");
    if (error) throw error;
    if (data.length) {
      await prevenir(p);
      return p;
    }
    await new Promise((ok) => setTimeout(ok, 30 + hasard(120)));
  }
  throw new Refus("Trop de monde en même temps, réessaie");
}
async function traiter(d) {
  const cle = typeof d.jeton === "string" && d.jeton.length > 20 && d.jeton.length < 100 ? await empreinte(d.jeton) : null;
  const place = (p) => {
    const j = cle ? p.sieges.findIndex((s) => s.cle === cle) : -1;
    if (j < 0) throw new Refus("Tu ne fais pas partie de cette partie");
    return j;
  };
  const depuis = Number.isInteger(d.depuis) ? d.depuis : -1;
  const agir = async (f) => {
    const p = await modifier(d.code, (q) => f(q, place(q)));
    return { vue: vue(p, place(p), depuis) };
  };
  const hoteSeul = (p, j) => {
    if (j !== hoteDe(p)) throw new Refus("Seul l'hôte peut faire ça");
  }, dansSalon = (p) => {
    if (p.statut !== "salon") throw new Refus("La partie a déjà commencé");
  };
  switch (d.action) {
    case "creer": {
      const nom = nomPropre(d.nom), n = Math.min(8, Math.max(2, Number(d.n) | 0 || 4)), jeton = crypto.randomUUID() + crypto.randomUUID();
      await table().delete().lt("maj", new Date(Date.now() - 14 * 864e5).toISOString());
      const { count } = await table().select("code", { count: "exact", head: true }).gt("cree", new Date(Date.now() - 36e5).toISOString());
      if ((count ?? 0) > 300) throw new Refus("Trop de parties créées, réessaie dans une heure");
      const sieges = [{ nom, formes: formesPropres(d.formes), cle: await empreinte(jeton) }];
      for (let k = 0; k < 8; k++) {
        const code = Array.from({ length: 5 }, () => LETTRES[hasard(LETTRES.length)]).join(""), { data, error } = await table().insert({ code, n, sieges }).select().single();
        if (!error) return { jeton, vue: vue(data, 0) };
        if (error.code !== "23505") throw error;
      }
      throw new Refus("Réessaie");
    }
    case "rejoindre": {
      const nom = nomPropre(d.nom), jeton = crypto.randomUUID() + crypto.randomUUID(), neuve = await empreinte(jeton);
      let deja = false;
      const p = await modifier(d.code, (q) => {
        if (cle && q.sieges.some((s) => s.cle === cle)) {
          deja = true;
          return false;
        }
        dansSalon(q);
        if (q.sieges.length >= 8) throw new Refus("La partie est complète");
        q.sieges.push({ nom, formes: formesPropres(d.formes), cle: neuve });
        q.n = Math.max(q.n, q.sieges.length);
      });
      return deja ? { vue: vue(p, place(p)) } : { jeton, vue: vue(p, p.sieges.findIndex((s) => s.cle === neuve)) };
    }
    case "etat": {
      const p = await lire(d.code);
      return { vue: vue(p, place(p), depuis) };
    }
    case "profil":
      return agir((p, j) => {
        dansSalon(p);
        p.sieges[j].nom = nomPropre(d.nom);
        p.sieges[j].formes = formesPropres(d.formes);
      });
    case "nombre":
      return agir((p, j) => {
        hoteSeul(p, j);
        dansSalon(p);
        p.n = Math.min(8, Math.max(2, p.sieges.length, Number(d.n) | 0));
      });
    case "demarrer":
      return agir((p, j) => {
        hoteSeul(p, j);
        dansSalon(p);
        commencer(p);
      });
    case "rejouer":
      return agir((p, j) => {
        hoteSeul(p, j);
        if (p.statut !== "fini") throw new Refus("La partie n'est pas finie");
        commencer(p);
      });
    case "jouer":
      return agir((p, j) => {
        if (p.statut !== "jeu" || p.etat.tour !== j) throw new Refus("Ce n'est pas ton tour");
        if (d.seq !== p.seq) throw new Refus("Le plateau a changé");
        const a = analyser(p.etat, j);
        delete p.sieges[j].absent;
        if (a.aucun) {
          const i = a.jette === "toutes" ? "toutes" : Number(d.i);
          if (i !== "toutes" && !p.etat.j[j].main[i]) throw new Refus("Carte inconnue");
          tour(p, j, i, null, false);
        } else {
          const c = a.possibles[Number(d.i)]?.[Number(d.k)];
          if (!c) throw new Refus("Ce coup n'est pas possible");
          tour(p, j, Number(d.i), c, false);
        }
        avancer(p);
      });
    case "remplacer":
      return agir((p, j) => {
        const t = p.etat?.tour;
        if (p.statut !== "jeu" || t === j || automatique(p, t)) return false;
        if (Date.now() - Date.parse(p.maj) < ATTENTE * 1e3) throw new Refus("Laisse-lui encore un peu de temps");
        p.sieges[t].absent = true;
        avancer(p);
      });
    case "revenir":
      return agir((p, j) => {
        if (!p.sieges[j].absent) return false;
        delete p.sieges[j].absent;
        avancer(p);
      });
    case "quitter": {
      await modifier(d.code, (p) => {
        const j = place(p);
        if (p.statut === "salon") p.sieges.splice(j, 1);
        else {
          p.sieges[j].cle = null;
          delete p.sieges[j].absent;
          avancer(p);
        }
      });
      return { ok: true };
    }
    default:
      throw new Refus("Action inconnue");
  }
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: ENTETES });
  const repondre = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...ENTETES, "Content-Type": "application/json" } });
  try {
    const t = await req.text();
    if (t.length > 4e3) return repondre({ erreur: "Demande trop longue" }, 400);
    return repondre(await traiter(JSON.parse(t || "{}")));
  } catch (x) {
    if (x instanceof Refus) return repondre({ erreur: x.message }, 400);
    console.error(x);
    return repondre({ erreur: "Le serveur a eu un problème, réessaie" }, 500);
  }
});
