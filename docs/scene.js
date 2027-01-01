// Rendu 3D commun à tous les biomes. Le plateau est fabriqué à partir d'un seul secteur, répété n fois.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { JOUEURS, REGLES } from './regles.js';
import { auTrone, siege } from './moteur.js';
import { TAU, toile } from './outils.js';
import { BIOMES, REXT, RINT, EP } from './biomes.js';
import { creerEffets } from './effets.js';
import { figurine, formeValide } from './pions.js';
import { TRAITS, TEINTES } from './fou.js';

const C = REGLES.casesParJoueur, B = REGLES.billes, RP = 8.15, RR = 9.3, TAILLE = 1.12; // rayons de la piste et de la réserve
export const SUITS = ['M12 2C9 7 3 10 3 15a4.5 4.5 0 0 0 8 2.6L9.500 22h5L13 17.600A4.500 4.500 0 0 0 21 15c0-5-6-8-9-13z', 'M12 21C6 15 2 12 2 7.500A5 5 0 0 1 12 6a5 5 0 0 1 10 1.500C22 12 18 15 12 21z', 'M12 2l8 10-8 10L4 12z', 'M12 2a4.600 4.600 0 0 0-4 7 4.700 4.700 0 1 0 3 7.700L9.500 22h5L13 16.700A4.700 4.700 0 1 0 16 9a4.600 4.600 0 0 0-4-7z'];
const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function dessinCarte(carte, { ui, dos }) {
  const c = toile(300, 420), g = c.getContext('2d'); rr(g, 0, 0, 300, 420, 24); g.fillStyle = carte ? ui.carte : dos[1]; g.fill();
  if (!carte) {
    rr(g, 14, 14, 272, 392, 14); g.fillStyle = dos[0]; g.fill(); g.clip(); g.strokeStyle = dos[2]; g.lineWidth = 2.5;
    for (let i = -420; i < 720; i += 26) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 420, 420); g.moveTo(i + 420, 0); g.lineTo(i, 420); g.stroke(); }
    g.beginPath(); g.arc(150, 210, 62, 0, TAU); g.fillStyle = dos[0]; g.fill(); g.lineWidth = 5; g.strokeStyle = dos[1]; g.stroke();
    for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(150 + 38 * Math.cos(i * TAU / 8), 210 + 38 * Math.sin(i * TAU / 8), 7, 0, TAU); g.fillStyle = dos[1]; g.fill(); } return c;
  }
  rr(g, 5, 5, 290, 410, 20); g.lineWidth = 5; g.strokeStyle = ui.bord; g.globalAlpha = .7; g.stroke(); g.globalAlpha = 1;
  const p = new Path2D(SUITS[carte.s]); g.fillStyle = carte.s === 1 || carte.s === 2 ? ui.rouge : ui.noir;
  const signe = (x, y, k) => { g.save(); g.translate(x, y); g.scale(k, k); g.translate(-12, -12); g.fill(p); g.restore(); };
  for (let i = 0; i < 2; i++) { g.save(); if (i) { g.translate(300, 420); g.rotate(Math.PI); } g.font = '78px Caprasimo, Georgia, serif'; g.textAlign = 'center'; g.fillText(carte.r, carte.r === '10' ? 60 : 50, 86); signe(50, 120, 1.900); g.restore(); }
  signe(150, 210, 6); return c;
}

export function creerScene(canvas) {
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); let ratio = Math.min(devicePixelRatio, 2), frein = 2; // frein : baisse si l'appareil peine
  rendu.setPixelRatio(ratio); rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap; rendu.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 1, 260); scene.background = new THREE.Color('#000'); scene.fog = new THREE.Fog('#000', 40, 90);
  const pm = new THREE.PMREMGenerator(rendu), soleil = new THREE.DirectionalLight('#fff', 1), ciel = new THREE.HemisphereLight('#fff', '#fff', 0); soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048); Object.assign(soleil.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 2, far: 48 }); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .03; soleil.shadow.radius = 4; scene.add(soleil, ciel);
  const feux = [0, 1, 2].map(() => { const l = new THREE.PointLight('#fff', 0, 20, 1.7); scene.add(l); return l; });
  const ctl = new OrbitControls(cam, canvas); Object.assign(ctl, { enableDamping: true, dampingFactor: .09, maxPolarAngle: 1.05, minDistance: 9, maxDistance: 80, screenSpacePanning: false, autoRotateSpeed: .55 });

  // --- animations : une durée est multipliée par l'allure choisie
  const actifs = new Set(); let besoin = 2, date = 0, allure = 1, lenteur = 1, cinema = null, visee = null; // lenteur < 1 : tout ralentit, sauf la caméra
  const sale = () => { besoin = 2; }, ombres = () => { rendu.shadowMap.needsUpdate = true; sale(); }, doux = t => t * t * (3 - 2 * t);
  const anime = (ms, f, e = doux, bouge = false) => new Promise(ok => { if (ms <= 0) { f(1); sale(); return ok(); } actifs.add({ ms, f, e, ok, t: 0, bouge }); });
  const jeu = (ms, f, e) => anime(ms * allure, f, e, true);
  const fx = creerEffets(scene, anime);

  // --- biome courant
  const prets = {}; let bio = null, idBio = '';
  function choisirBiome(id) {
    if (id === idBio) return; if (bio) { scene.remove(bio.decor, bio.cadre); }
    const d = BIOMES[id]; if (!prets[id]) { const p = prets[id] = d.creer(); p.reflets = pm.fromScene(p.env === 'studio' ? new RoomEnvironment(rendu) : p.env, .03).texture; }
    bio = prets[id]; idBio = id; scene.add(bio.decor, bio.cadre); scene.environment = bio.reflets; scene.background.set(bio.fond); scene.fog.color.set(bio.fond); rendu.toneMappingExposure = bio.expo;
    soleil.color.set(bio.soleil[0]); soleil.intensity = bio.soleil[1]; soleil.position.set(...bio.soleil[2]); ciel.intensity = bio.ciel?.[2] || 0; if (bio.ciel) { ciel.color.set(bio.ciel[0]); ciel.groundColor.set(bio.ciel[1]); }
    feux.forEach((l, i) => { const f = bio.lampes?.[i]; l.intensity = f ? f[1] : 0; if (f) { l.color.set(f[0]); l.position.set(...f[2]); l.distance = f[3]; } });
    fx.vider(); vider(); dos.material = matCarte(null); if (donneurJ >= 0) donneur(donneurJ, 0); if (n) construire(nj, n, chute); ombres();
  }

  // --- repères de jeu : bulle du pieu, secteur du joueur, mains adverses
  const bulleGeo = new THREE.SphereGeometry(1, 32, 20), bulles = JOUEURS.map(j => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(j.c).lerp(new THREE.Color('#ffffff'), .1) }, t: { value: 0 } },
    vertexShader: 'varying vec3 n,v;varying float h;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);h=position.y;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform vec3 c;uniform float t;varying vec3 n,v;varying float h;void main(){float f=pow(1.-abs(dot(n,v)),1.7);float o=.5+.5*sin(h*9.-t*3.);gl_FragColor=vec4(mix(c,vec3(1.),f*.25),(.16+f*1.05)*(.78+.22*o));\n#include <colorspace_fragment>\n}' }));
  const HP = 1.05, piedGeo = new THREE.CylinderGeometry(1.1, 1.3, HP, 28).translate(0, HP / 2, 0), orGeo = new THREE.TorusGeometry(1.52, .24, 10, 40).rotateX(Math.PI / 2).translate(0, .16, 0), noirGeo = new THREE.CylinderGeometry(1.5, 1.5, .16, 36).translate(0, .08, 0), noirMat = new THREE.MeshBasicMaterial({ color: '#0d0a08' }), couronne = (() => { const g = [new THREE.TorusGeometry(.62, .14, 8, 28).rotateX(Math.PI / 2)]; for (let i = 0; i < 6; i++) g.push(new THREE.ConeGeometry(.2, .62, 8).translate(.62 * Math.cos(i * TAU / 6), .34, .62 * Math.sin(i * TAU / 6)), new THREE.SphereGeometry(.13, 8, 6).translate(.62 * Math.cos(i * TAU / 6), .7, .62 * Math.sin(i * TAU / 6))); return g; })(), orMat = new THREE.MeshStandardMaterial({ color: '#ffc93c', metalness: .75, roughness: .25, envMapIntensity: 1.6, emissive: '#ff9d00', emissiveIntensity: .35 });
  let tourJ = -1, secteur = null, comptes = [], cachee = -1, visibles = null; const eventails = [];
  const angleJ = j => siege(nj, n, j) * TAU / n, angleMain = j => angleJ(j) + .27 * TAU / n, RM = 6.05; // les mains adverses sont posées sur le bois, à côté du couloir
  function mains(L = comptes, moi = cachee, cartes = visibles) { // cartes : mains à montrer de face (« Cartes sur table »)
    comptes = [...L]; cachee = moi; visibles = cartes; const c = Math.min(1.3, (Math.PI / n * RM - .4) * .37);
    eventails.forEach((g, j) => { const k = j === moi ? 0 : comptes[j] || 0, face = visibles?.[j]; g.rotation.y = face ? regard : -angleMain(j); g.children.forEach((m, i) => { const d = i - (k - 1) / 2; m.visible = i < k; m.material = face?.[i] ? matTirage(face[i]) : dos.material; m.position.set(d * c * (face ? .88 : .42), (face ? .12 : .03) + i * .012, d * d * c * (face ? 0 : .035)); m.rotation.y = face ? 0 : -d * .12; m.scale.setScalar(c / W * (face ? .94 : 1)); }); }); ombres();
  }
  function tour(j) { tourJ = j; if (secteur) { secteur.visible = j >= 0; if (j >= 0) { secteur.rotation.y = -angleJ(j); for (const m of secteur.children) m.material.color.set(JOUEURS[j].c); } } sale(); }

  // --- plateau
  let n = 0, nj = 0, L = 0, chute = null, dalles = [], trou = .24, groupe = null, formes = [], regard = 0; const billes = [], pieux = [];
  const angle = g => g * TAU / L, pt = (r, a, y = 0) => new THREE.Vector3(-r * Math.sin(a), y, r * Math.cos(a)); // g = trou global, sens horaire
  const pasC = () => Math.min(.86, Math.max(trou * 3.1, .4)), rCouloir = k => RP - Math.max(.8, trou * 3.5) - k * pasC(), aReserve = b => (b - (B - 1) / 2) * trou * 3.1 / RR;
  const place = (j, b, p) => p < 0 ? chute ? pt(14.5, angleJ(j) + aReserve(b), -6) : pt(RR, angleJ(j) + aReserve(b)) : p > L ? pt(rCouloir(p - L - 1), angleJ(j)) : pt(RP, angle((chute ? j * L / nj : siege(nj, n, j) * C) + p));
  function poserDecal(c) { // filets de couleur peints sur le plateau
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const { lum, ...md } = bio.decal;
    const dm = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...md, ...(lum ? { emissiveMap: t, emissive: '#fff', emissiveIntensity: lum } : {}) }); dm.userData.jetable = true;
    const d = new THREE.Mesh(new THREE.PlaneGeometry(20.4, 20.4), dm); d.rotation.x = -Math.PI / 2; d.position.y = .003; d.receiveShadow = true; d.userData.jetable = true; groupe.add(d);
  }
  // --- Tout s'effondre : un anneau fixe au centre, et une dalle par trou autour
  const RD = 7.05, rouges = new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, opacity: .5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 }); let tremblants = [];
  function construireDalles(pas, a0, a1) {
    rouges.color.set(bio.alerte || '#ff2a12');
    const xy = (r, a) => [-r * Math.sin(a), -r * Math.cos(a)], contour = (r0, r1, d, f) => { const S = new THREE.Shape(), N = Math.max(3, Math.ceil((f - d) * 22)); for (let i = 0; i <= N; i++) { const q = xy(r1, d + (f - d) * i / N); i ? S.lineTo(...q) : S.moveTo(...q); } for (let i = N; i >= 0; i--) S.lineTo(...xy(r0, d + (f - d) * i / N)); return S; };
    const epaissir = S => { const bz = .035, g = new THREE.ExtrudeGeometry(S, { depth: EP - .1 - bz, bevelThickness: bz, bevelSize: bz, bevelOffset: -bz - Math.max(.02, bio.fente), bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -(EP - .1 - bz) - bz); g.rotateX(-Math.PI / 2); const P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); if (bio.polaire) uv.setXY(i, Math.atan2(-x, z) / TAU + .5, (Math.hypot(x, z) - RINT) / (REXT - RINT)); else if (bio.partage) uv.setXY(i, x / 8, z / 8); } return g; };
    const faces = Array.from({ length: n }, (_, i) => { const f = bio.face(i); if (!bio.partage) f.userData.jetable = true; return f; }), fixe = epaissir(contour(RINT, RD, a0, a1)); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(fixe, [faces[i], bio.creux]); m.rotation.y = -i * TAU / n; m.receiveShadow = true; m.userData.jetable = true; groupe.add(m); }
    const S = contour(RD + .07, REXT, -pas / 2, pas / 2), h = new THREE.Path(), [hx, hy] = xy(RP, 0); for (let i = 0; i <= 22; i++) { const f = i / 22 * TAU; i ? h.lineTo(hx + trou * Math.cos(f), hy + trou * Math.sin(f)) : h.moveTo(hx + trou, hy); } S.holes.push(h);
    const geo = epaissir(S), voile = new THREE.ShapeGeometry(S).rotateX(-Math.PI / 2), fond = new THREE.CircleGeometry(trou * 1.05, 20).rotateX(-Math.PI / 2);
    for (let g = 0; g < L; g++) { const o = new THREE.Group(), m = new THREE.Mesh(geo, [faces[Math.floor(g * n / L)], bio.creux]), v = new THREE.Mesh(voile, rouges), f = new THREE.Mesh(fond, bio.fondTrou); m.castShadow = m.receiveShadow = true; m.userData.jetable = v.userData.jetable = f.userData.jetable = true; v.position.y = .012; v.visible = false; f.position.y = -trou * 1.15; o.add(m, v, f); o.rotation.y = -g * TAU / L; groupe.add(o); dalles.push({ o, v, tombee: false }); }
    const vide = new THREE.Mesh(new THREE.RingGeometry(RD, REXT, 96).rotateX(-Math.PI / 2), noirMat); vide.position.y = -EP + .03; vide.userData.jetable = true; groupe.add(vide);
    const T = 2048, c = toile(T), g = c.getContext('2d'), k = T / 20.4; g.translate(T / 2, T / 2); g.lineCap = 'round'; for (let j = 0; j < nj; j++) { g.strokeStyle = JOUEURS[j].c; g.lineWidth = .2 * k; const a = angleJ(j) + Math.PI / 2, e = Math.min(.5, Math.PI / n * .72); g.beginPath(); g.arc(0, 0, (RD - .32) * k, a - e, a + e); g.stroke(); } poserDecal(c);
    for (const x of chute.tombes) { dalles[x].tombee = true; dalles[x].o.visible = false; } trembler(tremblants.filter(x => x < L && !dalles[x].tombee));
  }
  function trembler(T) { tremblants = T; dalles.forEach((d, g) => { d.v.visible = T.includes(g); if (!d.tombee) d.o.position.y = 0; }); ombres(); }
  function vivreT(s, t) { rouges.opacity = .42 + .26 * Math.sin(t * 7); for (const g of tremblants) { const d = dalles[g]; if (!d || d.tombee) continue; d.o.position.y = Math.sin(t * 31 + g * 2.1) * .022; d.o.rotation.z = Math.sin(t * 27 + g) * .0035; if (Math.random() < s * .8) fx.E({ n: 1, p: pt(RP + (Math.random() - .5) * 2, angle(g), .06), r: .2, c: bio.eclats || ['#8a7b68', '#5c5145'], vie: [.4, .8], t: [.09, .02], v: [0, [.5, 1.3], 0], e: .4, g: -4 }); } }
  // Les dalles tombent l'une après l'autre, avec les pions restés dessus : morts = [{ j, b }]
  async function effondrer(trous, morts = []) {
    tremblants = []; await Promise.all(trous.map((g, i) => anime(Math.min(900, i * 70) * allure, () => {}).then(() => {
      const d = dalles[g]; if (!d || d.tombee) return; d.tombee = true; d.v.visible = false; chute.tombes = [...new Set([...chute.tombes, g])]; const P = morts.filter(x => x.g === g).map(x => billes[x.j][x.b]), ys = P.map(m => m.position.y), tz = (Math.random() - .5) * 1.3, tx = (Math.random() - .5) * .8;
      fx.E({ n: 9, p: pt(RP, angle(g), .1), r: .9, bord: 1, c: bio.eclats || ['#b8a88f', '#7a6c5a'], vie: [.5, 1.1], t: [.2, .04], v: [0, [1, 2.6], 0], e: [.3, 1.4], g: -5 });
      return jeu(820, t => { const y = -t * t * 7.5; d.o.position.y = y; d.o.rotation.z = tz * t * t; d.o.rotation.x = tx * t * t; P.forEach((m, k) => { m.position.y = ys[k] + y + Math.sin(Math.min(1, t * 2.4) * Math.PI) * .5; m.rotation.z = tz * 2.4 * t; m.rotation.x = tx * 2 * t; }); if (t >= 1) { d.o.visible = false; P.forEach(m => { m.visible = false; m.rotation.x = m.rotation.z = 0; }); } }, t => t);
    }))); ombres();
  }
  function construire(nb, bras = nb, o = null) { // nb joueurs autour d'un plateau de « bras » branches ; o = { L, tombes } : plateau en dalles qui peut s'effondrer
    if (groupe) { scene.remove(groupe); groupe.traverse(o => { if (o.isMesh && o.userData.jetable) { o.geometry.dispose(); [].concat(o.material).forEach(m => { if (m.userData.jetable) { m.map?.dispose(); m.dispose(); } }); } }); }
    chute = o; dalles = []; n = o ? nb : bras; nj = nb; L = o ? o.L : n * C; mesure.clear(); trou = Math.min(.32, TAU * RP / L * .36); groupe = new THREE.Group(); scene.add(groupe); billes.length = pieux.length = eventails.length = 0;
    const pas = TAU / L, k0 = -Math.floor((C - 1) / 2), a0 = o ? -Math.PI / n : (k0 - .5) * pas, a1 = o ? Math.PI / n : (k0 + C - .5) * pas;
    if (o) construireDalles(pas, a0, a1); else {
    const S = new THREE.Shape(); // repère du secteur : (x, -z), couloir au milieu
    const N = Math.max(8, Math.ceil((a1 - a0) * 22)), xy = (r, a) => [-r * Math.sin(a), -r * Math.cos(a)];
    for (let i = 0; i <= N; i++) { const q = xy(REXT, a0 + (a1 - a0) * i / N); i ? S.lineTo(...q) : S.moveTo(...q); }
    for (let i = N; i >= 0; i--) S.lineTo(...xy(RINT, a0 + (a1 - a0) * i / N));
    const perce = (r, a, t = trou) => { const h = new THREE.Path(), [x, y] = xy(r, a); for (let i = 0; i <= 22; i++) { const f = i / 22 * TAU; i ? h.lineTo(x + t * Math.cos(f), y + t * Math.sin(f)) : h.moveTo(x + t, y); } S.holes.push(h); };
    for (let k = k0; k < k0 + C; k++) perce(RP, k * pas);
    for (let k = 0; k < B; k++) { perce(rCouloir(k), 0); perce(RR, aReserve(k)); }
    const bz = .035, geo = new THREE.ExtrudeGeometry(S, { depth: EP - .1 - bz, bevelThickness: bz, bevelSize: bz, bevelOffset: -bz - bio.fente, bevelSegments: 2, curveSegments: 1 });
    geo.translate(0, 0, -(EP - .1 - bz) - bz); geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); if (bio.polaire) uv.setXY(i, Math.atan2(-x, z) / TAU + .5, (Math.hypot(x, z) - RINT) / (REXT - RINT)); else if (bio.partage) uv.setXY(i, x / 8, z / 8); }
    for (let i = 0; i < n; i++) { const f = bio.face(i); if (!bio.partage) f.userData.jetable = true; const m = new THREE.Mesh(geo, [f, bio.creux]); m.rotation.y = -i * TAU / n; m.receiveShadow = true; m.userData.jetable = true; groupe.add(m); }
    const f = new THREE.Mesh(new THREE.RingGeometry(RINT, REXT, 96), bio.fondTrou); f.rotation.x = -Math.PI / 2; f.position.y = -trou * 1.15; f.userData.jetable = true; groupe.add(f);
    // filets de couleur
    const T = 2048, c = toile(T), g = c.getContext('2d'), k = T / 20.4;
    for (let a = 0; a < n; a++) { // une branche sans joueur reste grise
      const j = Array.from({ length: nj }, (_, x) => x).find(x => siege(nj, n, x) === a); g.save(); g.translate(T / 2, T / 2); g.rotate(a * TAU / n); g.strokeStyle = g.fillStyle = JOUEURS[j]?.c || '#8f8a80'; g.lineWidth = Math.max(.06, trou * .3) * k;
      const w = trou * 1.62, h0 = rCouloir(0) + pasC() / 2, h1 = rCouloir(B - 1) - pasC() / 2; g.globalAlpha = .2; g.fillRect(-w * k, h1 * k, 2 * w * k, (h0 - h1) * k); g.globalAlpha = 1; g.strokeRect(-w * k, h1 * k, 2 * w * k, (h0 - h1) * k);
      g.lineWidth *= .55; for (let i = 1; i < B; i++) { const y = (h1 + (h0 - h1) * i / B) * k; g.beginPath(); g.moveTo(-w * k, y); g.lineTo(w * k, y); g.stroke(); }
      g.lineWidth = trou * .42 * k; g.beginPath(); g.arc(0, RP * k, trou * 1.26 * k, 0, TAU); g.stroke();
      const e = aReserve(B - 1) + trou * .4 / RR; g.lineCap = 'round'; const arc = () => { g.beginPath(); g.arc(0, 0, RR * k, Math.PI / 2 - e, Math.PI / 2 + e); g.stroke(); }; g.lineWidth = trou * 3.1 * k; arc(); g.lineWidth = trou * 2.55 * k; g.globalCompositeOperation = 'destination-out'; arc(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .3; arc(); g.restore();
    }
    poserDecal(c); }
    for (let j = 0; j < nj; j++) {
      billes.push(Array.from({ length: B }, (_, b) => { const s = figurine(idBio, formeValide(idBio, formes[j]?.[idBio], j), j); s.scale.setScalar(trou * TAILLE); s.rotation.y = regard + Math.sin(b * 5 + j * 3) * .22; groupe.add(s); return s; }));
      const m = bio.pieu(j); m.scale.setScalar(trou * TAILLE); m.position.copy(place(j, 0, 0)); m.rotation.y = -angleJ(j); m.visible = false; const bulle = new THREE.Mesh(bulleGeo, bulles[j]); bulle.scale.set(1.95, 3.5, 1.95); bulle.position.y = HP + 1.7; bulle.renderOrder = 4; m.add(bulle); const pied = new THREE.Mesh(piedGeo, new THREE.MeshStandardMaterial({ color: JOUEURS[j].c, roughness: .4, envMapIntensity: .7 })), or = new THREE.Mesh(orGeo, orMat); pied.material.userData.jetable = true; pied.castShadow = or.castShadow = pied.receiveShadow = true; m.add(pied, or, new THREE.Mesh(noirGeo, noirMat)); for (const c of couronne) { const x = new THREE.Mesh(c, orMat); x.position.y = HP + 5; x.scale.setScalar(1.35); m.add(x); } groupe.add(m); pieux.push(m);
      const g = new THREE.Group(); g.position.copy(pt(RM, angleMain(j))); g.rotation.y = -angleMain(j); for (let i = 0; i < 6; i++) { const x = new THREE.Mesh(plan, dos.material); x.castShadow = x.receiveShadow = true; x.visible = false; g.add(x); } groupe.add(g); eventails.push(g);
    }
    secteur = new THREE.Group(); const arc = (a, b, y, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48, 1, -Math.PI / 2 - a1, a1 - a0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: o })); m.position.y = y; m.userData = { jetable: true, o }; m.material.userData.jetable = true; m.renderOrder = 1; secteur.add(m); };
    arc(RINT + .14, o ? RD - .2 : REXT - .16, .006, .24); if (!o) arc(REXT - .3, REXT + .02, .05, 1); else arc(RD - .28, RD - .1, .05, 1); arc(RINT + .1, RINT + .28, .05, 1); groupe.add(secteur); tour(tourJ); mains();
    repere.scale.setScalar(trou); if (dernier?.n === nj && dernier.L === L) placer(dernier); piegesG = null; pieges(piegesL.every(x => x.g < L) ? piegesL : []); ombres();
  }
  let dernier = null; const trone = p => !chute && dernier.evt !== 'fragile' && auTrone(dernier, p); // pion à couronner
  const abriter = (j, b, v) => { const m = billes[j][b]; if (v && !m.userData.abri) { const x = m.userData.abri = new THREE.Mesh(bulleGeo, bulles[j]); x.scale.set(1.9, 2.7, 1.9); x.position.y = 1.8; x.renderOrder = 4; m.add(x); } if (m.userData.abri) m.userData.abri.visible = v; };
  const placer = e => { dernier = e; e.j.forEach((x, j) => { x.billes.forEach((p, b) => { const pieu = trone(p); abriter(j, b, !!x.abris?.[b] && e.evt !== 'fragile'); billes[j][b].position.copy(place(j, b, p)); if (chute) billes[j][b].visible = p >= 0; if (pieu) billes[j][b].position.y = HP * trou * TAILLE; billes[j][b].scale.setScalar(trou * TAILLE * (pieu ? 1.36 : 1)); }); pieux[j].visible = x.billes.some(trone); }); ombres(); };

  // --- cartes au centre
  const cache = {}, W = 2.5, H = 3.5, plan = new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), yT = -EP + .03;
  const matCarte = c => cache[idBio + (c ? c.r + c.s : 'dos')] ??= (() => { const t = new THREE.CanvasTexture(dessinCarte(c, BIOMES[idBio])); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .55, side: THREE.DoubleSide, envMapIntensity: .7 }); })();
  const rs = new THREE.Shape(), a = W / 2, h = H / 2, r = .2; rs.moveTo(-a + r, -h); rs.lineTo(a - r, -h); rs.quadraticCurveTo(a, -h, a, -h + r); rs.lineTo(a, h - r); rs.quadraticCurveTo(a, h, a - r, h); rs.lineTo(-a + r, h); rs.quadraticCurveTo(-a, h, -a, h - r); rs.lineTo(-a, -h + r); rs.quadraticCurveTo(-a, -h, -a + r, -h);
  const bloc = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d9d0be', roughness: .8 })), dos = new THREE.Mesh(plan, bloc.material), pile = new THREE.Group(), centre = new THREE.Group(); scene.add(centre);
  pile.add(bloc, dos); pile.position.set(-1.45, -EP + .012, 0); pile.rotation.y = .07; bloc.castShadow = dos.receiveShadow = true; centre.add(pile);
  const pioche = f => { bloc.scale.y = .08 + .45 * f; dos.position.y = bloc.scale.y + .006; ombres(); }; pioche(1);
  const defausse = []; function vider() { while (defausse.length) centre.remove(defausse.pop()); while (tirees?.length) centre.remove(tirees.pop().m); ombres(); }
  function poser(j, carte, ms) {
    const m = new THREE.Mesh(plan, matCarte(carte)); m.castShadow = m.receiveShadow = true; centre.add(m); defausse.push(m);
    if (defausse.length > 9) centre.remove(defausse.shift()); defausse.forEach((x, i) => { if (x !== m) x.position.y = yT + i * .012; });
    const d = j === cachee ? pt(12.5, angleJ(j) + regard, 2.5) : pt(RM, angleMain(j) + regard, EP + .2), f = new THREE.Vector3(1.4 + (Math.random() - .5) * .3, yT + defausse.length * .012, (Math.random() - .5) * .3), r0 = -angleJ(j) - regard, r1 = (Math.random() - .5) * .3, tour = Math.atan2(Math.sin(r0 - r1), Math.cos(r0 - r1));
    return jeu(ms, t => { m.position.lerpVectors(d, f, t); m.position.y += Math.sin(t * Math.PI) * 1.6; m.rotation.y = r1 + tour * (1 - t); });
  }

  // --- tirage au sort et distribution
  const tirees = [], versMoi = (j, y = .3) => pt(RM, angleJ(j) + regard, y); // dans le repère du centre, qui fait face au joueur
  function dessinTirage(c, { ui }) { const k = toile(300, 420), g = k.getContext('2d'); rr(g, 0, 0, 300, 420, 30); g.fillStyle = ui.carte; g.fill(); rr(g, 8, 8, 284, 404, 24); g.lineWidth = 12; g.strokeStyle = ui.bord; g.stroke(); g.fillStyle = c.s === 1 || c.s === 2 ? ui.rouge : ui.noir; g.font = `${c.r === '10' ? 200 : 250}px Caprasimo, Georgia, serif`; g.textAlign = 'center'; g.fillText(c.r, 150, 240); g.save(); g.translate(150, 330); g.scale(5, 5); g.translate(-12, -12); g.fill(new Path2D(SUITS[c.s])); g.restore(); return k; }
  const matTirage = c => cache[idBio + 'T' + c.r + c.s] ??= (() => { const t = new THREE.CanvasTexture(dessinTirage(c, BIOMES[idBio])); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .55, side: THREE.DoubleSide, envMapIntensity: .7, transparent: true }); })();
  function tirer(j, carte, ms = 520) { // une carte quitte le paquet et se retourne devant le joueur
    const m = new THREE.Mesh(plan, dos.material), d = new THREE.Vector3(-1.45, 0, 0), f = versMoi(j), k = Math.min(1.12, TAU * RM / n * .8 / W); m.castShadow = true; m.scale.setScalar(k); centre.add(m); tirees.push({ j, m, k, carte });
    return jeu(ms, t => { m.position.lerpVectors(d, f, t); m.position.y += Math.sin(t * Math.PI) * 2; const u = t < .5; m.material = u ? dos.material : matTirage(carte); m.rotation.z = (u ? t : t - 1) * Math.PI; });
  }
  const garderTirees = L => Promise.all(tirees.filter(x => !L.includes(x.j)).map(x => { const y0 = x.m.position.y; return jeu(260, t => { x.m.scale.setScalar(x.k * (1 - t * .32)); x.m.position.y = y0 - t * .22; }); })); // les autres s'effacent
  function elire(j) { const x = tirees.findLast(y => y.j === j); fx.onde(place(j, 0, L + 2).setY(.12), '#ffffff', 3, 700); return jeu(420, t => { x.m.scale.setScalar(x.k * (1 + Math.sin(t * Math.PI / 2) * .28)); x.m.position.y = .3 + t * .7; }); }
  function ranger(L = null, ms = 380) { // les cartes retournent au paquet
    const R = tirees.filter(x => !L || L.includes(x.j)); return Promise.all(R.map(x => { const d = x.m.position.clone(), f = new THREE.Vector3(-1.45, 0, 0), k = x.m.scale.x; tirees.splice(tirees.indexOf(x), 1); return jeu(ms, t => { x.m.position.lerpVectors(d, f, t); x.m.position.y += Math.sin(t * Math.PI); x.m.scale.setScalar(k * (1 - t * .3)); if (t > .5) x.m.material = dos.material; if (t >= 1) centre.remove(x.m); }); }));
  }
  function distribuer(d, k, moi, ms = 950) { // le donneur sert chaque joueur, une carte à la fois
    const V = [], de = lieuJeton(d).setY(.7), c = Math.min(1.3, (Math.PI / n * RM - .4) * .37) / W; for (let i = 0; i < k; i++) for (let q = 1; q <= nj; q++) { const j = (d + q) % nj, m = new THREE.Mesh(plan, dos.material), f = j === moi ? pt(12.5, angleJ(j), 2.2) : pt(RM, angleMain(j), .1 + i * .02); m.visible = false; m.scale.setScalar(c * (j === moi ? 1.5 : 1)); m.rotation.y = -angleMain(j); groupe.add(m); V.push({ m, f, t0: V.length }); }
    const N = V.length, vol = 7; return jeu(ms, t => { const u = t * (N + vol); for (const x of V) { const p = Math.min(1, Math.max(0, (u - x.t0) / vol)); x.m.visible = p > 0 && t < 1; x.m.position.lerpVectors(de, x.f, p); x.m.position.y += Math.sin(p * Math.PI) * 1.1; } if (t >= 1) for (const x of V) groupe.remove(x.m); }, t => t);
  }
  // Des cartes passent d'un joueur à l'autre : échange entre partenaires, cadeau, vol. P = [[de, vers], …]
  function passer(P, moi, ms = 700) {
    const c = Math.min(1.3, (Math.PI / n * RM - .4) * .37) / W, ou = j => j === moi ? pt(12.5, angleJ(j), 2.2) : pt(RM, angleMain(j), .2), V = P.map(([a, b]) => { const m = new THREE.Mesh(plan, dos.material); m.scale.setScalar(c * 1.25); m.castShadow = true; m.rotation.y = -angleMain(a); groupe.add(m); return { m, d: ou(a), f: ou(b) }; });
    return jeu(ms, t => { for (const x of V) { x.m.position.lerpVectors(x.d, x.f, t); x.m.position.y += Math.sin(t * Math.PI) * 2.4; if (t >= 1) groupe.remove(x.m); } });
  }
  // Jeton du donneur : un petit paquet posé sur le bois, de l'autre côté de son couloir
  const jeton = new THREE.Group(), jetonBloc = new THREE.Mesh(bloc.geometry, bloc.material), jetonDos = new THREE.Mesh(plan, bloc.material), jetonOr = new THREE.Mesh(new THREE.TorusGeometry(1.95, .13, 8, 44).rotateX(Math.PI / 2).translate(0, .08, 0), orMat); jetonBloc.scale.y = .5; jetonDos.position.y = .507; jetonBloc.castShadow = jetonOr.castShadow = true; jeton.add(jetonBloc, jetonDos, jetonOr); jeton.visible = false; scene.add(jeton);
  const lieuJeton = d => pt(RM, angleJ(d) - .27 * TAU / n, .01); let donneurJ = -1;
  function donneur(d, ms = 700) { // il glisse vers le nouveau donneur en suivant le plateau
    const avant = donneurJ; donneurJ = d; jeton.visible = d >= 0; jetonDos.material = dos.material; if (d < 0) return sale(); jeton.scale.setScalar(Math.min(.62, (Math.PI / n * RM - .3) * .24)); const a1 = angleJ(d) - .27 * TAU / n; let a0 = angleJ(avant) - .27 * TAU / n; if (a0 > a1) a0 -= TAU;
    if (avant < 0 || avant === d) { jeton.position.copy(lieuJeton(d)); jeton.rotation.y = -a1; return ombres(); } return jeu(ms, t => { const a = a0 + (a1 - a0) * t; jeton.position.copy(pt(RM, a, .01 + Math.sin(t * Math.PI) * .8)); jeton.rotation.y = -a; });
  }

  // --- Toc fou : trous piégés. Un anneau de couleur autour du trou, et son dessin posé vers l'intérieur du plateau
  let piegesG = null, piegesL = []; const matP = {}, spriteP = {}, torePiege = new THREE.TorusGeometry(1.52, .3, 10, 36).rotateX(Math.PI / 2), dentG = new THREE.ConeGeometry(.24, .7, 4).translate(0, .3, 0), domeG = new THREE.SphereGeometry(1.45, 24, 12, 0, TAU, 0, Math.PI / 2), disqueG = new THREE.CircleGeometry(1.42, 32).rotateX(-Math.PI / 2);
  const matPiege = t => matP[t] ??= new THREE.MeshStandardMaterial({ color: TEINTES[t], emissive: TEINTES[t], emissiveIntensity: .75, roughness: .35, metalness: .1 }), tourbillon = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t;varying vec2 p;void main(){float r=length(p)/1.42,a=atan(p.y,p.x);float s=.5+.5*sin(a*3.+r*9.-t*5.);gl_FragColor=vec4(mix(vec3(.16,.02,.34),vec3(.85,.55,1.),s*(1.-r*.4)),1.-smoothstep(.9,1.,r));}' });
  const signe = t => spriteP[t] ??= (() => { const c = toile(128), g = c.getContext('2d'); g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fillStyle = '#10131c'; g.fill(); g.lineWidth = 9; g.strokeStyle = TEINTES[t]; g.stroke(); g.translate(64, 64); g.scale(3.2, 3.2); g.translate(-12, -12); g.strokeStyle = '#ffffff'; g.lineWidth = 2.7; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(TRAITS[t])); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: x, toneMapped: false, fog: false }); })();
  function pieges(P = [], ms = 0) {
    if (piegesG) groupe?.remove(piegesG); piegesL = P; piegesG = new THREE.Group(); if (!groupe) return; groupe.add(piegesG); const taille = Math.min(.92, Math.max(.5, TAU * RP / L * 1.35));
    for (const { g, t } of P) {
      const o = new THREE.Group(), a = angle(g), M = matPiege(t), aj = (geo, m, y = 0, k = 1) => { const x = new THREE.Mesh(geo, m); x.position.y = y; x.scale.setScalar(k); o.add(x); return x; };
      if (t === 'tremplin') { aj(torePiege, M, .12); aj(torePiege, M, .5, .92); aj(torePiege, M, .86, .84); } else if (t === 'portail') { aj(torePiege, M, .15); aj(disqueG, tourbillon, .06); } else if (t === 'bouclier') { aj(torePiege, M, .15); aj(torePiege, M, .3, .72).material = M; }
      else { aj(torePiege, M, .06); for (let i = 0; i < 8; i++) { const d = aj(dentG, M, .1); d.position.x = 1.5 * Math.cos(i * TAU / 8); d.position.z = 1.5 * Math.sin(i * TAU / 8); d.rotation.order = 'YXZ'; d.rotation.y = -i * TAU / 8 + Math.PI / 2; d.rotation.x = -.5; } }
      o.scale.setScalar(trou); o.position.copy(pt(RP, a, .01)); const s = new THREE.Sprite(signe(t)); s.scale.setScalar(taille); s.position.copy(pt(RP - trou * 1.7 - taille * .56, a, .42)); piegesG.add(o, s);
    }
    const E = piegesG.children.map(x => x.scale.x); if (ms > 0) anime(ms, u => piegesG.children.forEach((x, i) => { const v = Math.min(1, Math.max(0, u * 2 - (i >> 1) / Math.max(1, P.length))); x.scale.setScalar(Math.max(.001, E[i] * (v < 1 ? 1.25 * v * (2 - v) : 1))); }), u => u); ombres();
  }
  const idee = { tremplin: ['#e8ffb0', '#a8f03a'], portail: ['#ffffff', '#c07bff'], bouclier: ['#e0fbff', '#4adcff'], trappe: ['#ff8a6a', '#7a1010'] };
  const vivreP = (s, t) => { tourbillon.uniforms.t.value = t; for (const { g, t: k } of piegesL) if (Math.random() < s * 1.6) fx.E({ n: 1, a: 1, p: pt(RP, angle(g), .15), r: trou * 1.4, bord: 1, c: idee[k], vie: [.7, 1.4], t: [.2, .03], v: [0, k === 'trappe' ? .2 : [.6, 1.5], 0], w: k === 'portail' ? 5 : 0 }); };
  // Le pion est aspiré par un portail et ressort ailleurs ; ou tombe dans une trappe
  async function teleporter(j, b, p, ms = 420) { const m = billes[j][b], k = trou * TAILLE, y0 = m.rotation.y, d = m.position.clone(); abriter(j, b, false); await jeu(ms, t => { m.scale.setScalar(k * (1 - t * .97)); m.rotation.y = y0 + t * 9; m.position.y = d.y - t * .2; }, t => t * t); m.position.copy(place(j, b, p)); await jeu(ms, t => { m.scale.setScalar(k * (.03 + t * .97)); m.rotation.y = y0 + (1 - t) * 9; m.position.y = Math.sin(t * Math.PI) * 1.1; }, t => 1 - (1 - t) ** 2); m.rotation.y = y0; }
  async function tomber(j, b, ms = 460) { const m = billes[j][b], k = trou * TAILLE, d = m.position.clone(), f = place(j, b, -1); await jeu(ms, t => { m.position.y = d.y - t * t * 2.2; m.rotation.z = Math.sin(t * 26) * .22 * (1 - t); m.scale.setScalar(k * (1 - t * .55)); }, t => t); m.rotation.z = 0; m.scale.setScalar(k); await jeu(ms, t => { m.position.copy(f); m.position.y = (1 - t) ** 2 * 6; }, t => t); }

  // --- repères des coups possibles
  const repere = new THREE.Group(), anneau = new THREE.RingGeometry(1.55, 2, 40).rotateX(-Math.PI / 2); scene.add(repere); let pulse = false;
  function montrer(liste) {
    repere.clear(); pulse = liste.length > 0 && !calme;
    for (const { j, b, p } of liste) for (const [m, col] of [[1, '#ffffff'], [0, '#0b1216']]) { const x = new THREE.Mesh(anneau, new THREE.MeshBasicMaterial({ color: col, transparent: true, depthTest: !m, toneMapped: false, fog: false })); x.position.copy(place(j, b, p)).divideScalar(trou); x.position.y = m ? .14 : .08; x.renderOrder = m ? 3 : 2; x.scale.setScalar(m ? 1 : 1.12); repere.add(x); }
    sale();
  }
  const v = new THREE.Vector3(), ecran = (j, b, p, haut = 0) => { v.copy(place(j, b, p)); v.y += haut * trou; v.project(cam); const q = canvas.getBoundingClientRect(); return { x: (v.x + 1) / 2 * q.width + q.left, y: (1 - v.y) / 2 * q.height + q.top }; };

  // --- outil pour compter : trous 0..L-1 = piste (sens de marche), puis 4 trous de couloir par joueur
  const mesure = new THREE.Group(), etiq = {}; scene.add(mesure);
  const lieu = id => id < L ? pt(RP, angle(id)) : pt(rCouloir((id - L) % B), angleJ(Math.floor((id - L) / B)));
  const pastille = (t, fort) => etiq[t + fort] ??= (() => { const c = toile(128), g = c.getContext('2d'); g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fillStyle = fort ? '#ffffff' : '#101820'; g.fill(); g.lineWidth = 7; g.strokeStyle = fort ? '#101820' : '#ffffff'; g.stroke(); g.fillStyle = fort ? '#101820' : '#ffffff'; g.font = `700 ${t.length > 2 ? 50 : 66}px Figtree, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 69); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: x, depthTest: false, toneMapped: false, fog: false }); })();
  function compter(depart, marques = []) { // marques : { id, t, fort } ; les numéros alternent dedans / dehors pour rester lisibles
    mesure.clear(); if (depart === null) return sale();
    const rond = (id, c, k) => { const m = new THREE.Mesh(anneau, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, toneMapped: false, fog: false })); m.position.copy(lieu(id)).setY(.1); m.scale.setScalar(trou * k); m.renderOrder = 7; mesure.add(m); }; rond(depart, '#ffd23a', 1.15);
    marques.forEach(({ id, t, fort }, i) => { if (fort) rond(id, '#ffffff', 1.05); const s = new THREE.Sprite(pastille(t, !!fort)), a = id < L ? angle(id) : angleJ(Math.floor((id - L) / B)), taille = Math.min(1.25, Math.max(.62, TAU * RP / L * 1.75)) * (fort ? 1.35 : 1), dehors = i % 2 ? 1 : -1; if (id < L) s.position.copy(pt(RP + dehors * (trou + taille * .56), a, .5)); else s.position.copy(lieu(id)).add(pt(0, a)).setY(.9); s.scale.setScalar(taille); s.renderOrder = fort ? 9 : 8; mesure.add(s); }); sale();
  }
  function trouProche(x, y, max = 34) { let m = null; const q = canvas.getBoundingClientRect(); for (let id = 0; id < L + (chute ? 0 : nj * B); id++) { if (dalles[id]?.tombee) continue; v.copy(lieu(id)).project(cam); const d = Math.hypot((v.x + 1) / 2 * q.width + q.left - x, (1 - v.y) / 2 * q.height + q.top - y); if (d < max && (!m || d < m.d)) m = { id, d }; } return m ? m.id : null; }

  // --- mouvements et effets
  const effet = (nom, j, b, p) => { if (bio.effets[nom]) bio.effets[nom](fx, place(j, b, p).setY(.12), JOUEURS[j].c); };
  async function sauts(j, b, chemin, ms, tic) {
    const m = billes[j][b], r0 = m.rotation.y; m.scale.setScalar(trou * TAILLE); abriter(j, b, false); pieux[j].visible = dernier.j[j].billes.some(trone);
    for (const p of chemin) { const d = m.position.clone(), f = place(j, b, p), h = trou * (1.6 + d.distanceTo(f) * .5), cap = cinema ? cinema.face : Math.atan2(f.x - d.x, f.z - d.z); await jeu(ms, t => { m.position.lerpVectors(d, f, t); m.position.y += Math.sin(t * Math.PI) * h; m.rotation.y = cap; m.rotation.x = Math.sin(t * Math.PI) * .22; }, t => t); tic?.(p === chemin.at(-1), p); }
    m.rotation.set(0, r0, 0);
  }
  function vol(j, b, p, ms, haut = 2.2, o = {}) {
    if (o === 'prise') { o = BIOMES[idBio].prise; haut = o.haut; }
    const m = billes[j][b], d = m.position.clone(), f = place(j, b, p), c = JOUEURS[j].c; m.scale.setScalar(trou * TAILLE); abriter(j, b, false); if (dernier) pieux[j].visible = dernier.j[j].billes.some((p, k) => k !== b && trone(p));
    return jeu(ms, t => { m.position.lerpVectors(d, f, t); const s = Math.sin(t * Math.PI); if (o.vrille) { const a = t * TAU * o.vrille; m.position.x += Math.cos(a) * s * 1.1; m.position.z += Math.sin(a) * s * 1.1; } m.position.y += s * haut; m.rotation.x = o.roule ? Math.sin(t * Math.PI) * 2.5 : 0; m.rotation.z = o.roule ? s * 1.6 : 0; if (t >= 1) m.rotation.x = m.rotation.z = 0; if (t > .04 && t < .97) bio.effets.traine(fx, m.position, c); }, t => t);
  }

  // --- boucle : pleine cadence en action, 30 images/s au repos, rien si la scène est figée
  let reste = 0, temps = 0, lent = 0, vite = 0; const base = new THREE.Vector3();
  function boucle(ms) {
    requestAnimationFrame(boucle); const brut = ms - date || 16, dr = Math.min(50, brut), dt = dr * lenteur; date = ms; let bouge = false;
    for (const a of [...actifs]) { a.t = Math.min(1, a.t + (a.reel ? dr : dt) / a.ms); a.f(a.e(a.t)); bouge ||= a.bouge; if (a.t >= 1) { actifs.delete(a); a.ok(); } }
    if (bouge) rendu.shadowMap.needsUpdate = true;
    if (pulse) { const k = .55 + .45 * Math.sin(ms / 190); repere.children.forEach((x, i) => { if (!(i & 1)) x.material.opacity = k; }); }
    if (ctl.enabled && ctl.update(dr / 1000)) sale(); const vif = actifs.size || pulse || besoin > 0; reste += dr; if (!vif && reste < 31) return;
    const s = Math.min(.06, reste / 1000) * lenteur; reste = 0; temps += s; if (!calme) bio?.maj(temps, s, fx);
    const hp = rendu.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)), nbp = fx.maj(s, hp); if (!vif && !nbp && (calme || (idBio === 'atelier' && tourJ < 0 && !piegesL.length && !tremblants.length && !pieux.some(m => m.visible)))) return;
    if (!calme) { if (tremblants.length) vivreT(s, temps); if (piegesL.length) vivreP(s, temps); for (const b of bulles) b.uniforms.t.value = temps; if (secteur?.visible) for (const m of secteur.children) m.material.opacity = m.userData.o * (.62 + .38 * Math.sin(temps * 3.4)); }
    if (besoin > 0) besoin--; const dc = cam.position.distanceTo(ctl.target); if (bio) { scene.fog.near = dc + bio.brume[0]; scene.fog.far = dc + bio.brume[1]; bio.brumer?.(scene.fog.near, scene.fog.far); }
    const f = calme ? 0 : fx.etat.force; base.copy(cam.position); if (f) { cam.position.x += (Math.random() - .5) * f; cam.position.y += (Math.random() - .5) * f; cam.position.z += (Math.random() - .5) * f; }
    rendu.render(scene, cam); cam.position.copy(base);
    if (actifs.size && brut < 200) { brut > 30 ? lent++ : vite++; if (lent + vite > 90) { if (lent > 45 && ratio > 1) { ratio = frein = Math.max(1, ratio - .35); rendu.setPixelRatio(ratio); rendu.setSize(w, hh, false); fx.etat.qualite = Math.max(.45, fx.etat.qualite - .25); } lent = vite = 0; } } // s'allège si l'appareil peine
  }
  // Aperçu d'une figurine : rendue à part, puis copiée dans une petite image
  let aRefaire = false; // une seule remise à l'écran après une série d'aperçus
  const vues = {}, petite = new THREE.Scene(), camP = new THREE.PerspectiveCamera(27, 1, 1, 40), clair = new THREE.DirectionalLight('#fff4e0', 2.6); petite.add(clair, new THREE.HemisphereLight('#ffffff', '#8a7a6a', .8)); clair.position.set(-4, 7, 6); camP.position.set(1.8, 4.6, 9.9); camP.lookAt(0, 1.95, 0);
  function apercu(j, forme = formeValide(idBio, formes[j]?.[idBio], j)) {
    return vues[idBio + forme + j] ??= (() => { const T = 200, f = figurine(idBio, forme, j), c = toile(T); petite.environment = scene.environment; petite.add(f); const r = rendu.getPixelRatio(), om = rendu.shadowMap.needsUpdate; rendu.shadowMap.needsUpdate = false; rendu.setPixelRatio(1); rendu.setSize(T, T, false); rendu.render(petite, camP); c.getContext('2d').drawImage(canvas, 0, 0); petite.remove(f); rendu.setPixelRatio(r); rendu.setSize(w, hh, false); rendu.shadowMap.needsUpdate = om; if (!aRefaire) { aRefaire = true; queueMicrotask(() => { aRefaire = false; rendu.render(scene, cam); sale(); }); } return c.toDataURL(); })();
  }
  // --- cadrage : la plus petite distance où tout le plateau tient entre les panneaux
  let marges = { h: 60, b: 200, d: 0, g: 0 }, dessus = false, libre = false, accueil = false, w = 1, hh = 1;
  const pose = (d, el) => new THREE.Vector3(0, Math.sin(el) * d, Math.cos(el) * d);
  function cadrer(ms = 600) {
    libre = false; if (cinema) { deface(cinema); cinema = null; } lenteur = 1; const dispo = hh - marges.h - marges.b, large = w - marges.d - marges.g, grand = Math.min(w, hh) >= 500, el = dessus && !accueil ? 1.54 : grand ? (accueil ? 1.12 : 1.24) : accueil ? (marges.d ? .8 : .66) : Math.max(.8, Math.min(w < 700 ? 1 : 1.1, Math.asin(Math.min(1, dispo / large)))), cible = new THREE.Vector3(), test = new THREE.PerspectiveCamera(cam.fov, w / hh, 1, 200), R = accueil ? 10.1 : 10.5; let d = 15, bas = 0;
    for (; d < 78; d += .5) {
      test.position.copy(pose(d, el)); test.lookAt(cible); test.updateMatrixWorld(); let y0 = 9, y1 = -9, x = 0;
      for (let i = 0; i < 24; i++) { const q = pt(R, i * TAU / 24).project(test); x = Math.max(x, Math.abs(q.x)); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      bas = (y0 + y1) / 2; if (x * w < large - 4 && (y1 - y0) / 2 * hh < dispo - 24) break;
    }
    cam.setViewOffset(w, hh, (marges.d - marges.g) / 2, (marges.b - marges.h) / 2 - bas * hh / 2, w, hh); return viser(pose(d, el).applyAxisAngle(new THREE.Vector3(0, 1, 0), regard), cible, ms);
  }
  let cible = null;
  function viser(p, c, ms) {
    if (cible) { actifs.delete(cible); cible.ok(); } visee = { p: p.clone(), c: c.clone() }; const p0 = cam.position.clone(), c0 = ctl.target.clone(), s0 = new THREE.Spherical().setFromVector3(p0.clone().sub(c0)), s1 = new THREE.Spherical().setFromVector3(p.clone().sub(c)); s1.theta = s0.theta + Math.atan2(Math.sin(s1.theta - s0.theta), Math.cos(s1.theta - s0.theta)); if (!(s0.radius > 1)) { s0.copy(s1); }
    ctl.enabled = false; ctl.autoRotate = false; const q = new THREE.Spherical();
    return new Promise(ok => { const f = t => { q.set(s0.radius + (s1.radius - s0.radius) * t, s0.phi + (s1.phi - s0.phi) * t, s0.theta + (s1.theta - s0.theta) * t); ctl.target.lerpVectors(c0, c, t); cam.position.setFromSpherical(q).add(ctl.target); cam.lookAt(ctl.target); if (t >= 1) { if (cinema) { cible = null; return; } ctl.enabled = !accueil; ctl.autoRotate = accueil && !calme; if (accueil) ctl.enabled = true; ctl.maxPolarAngle = 1.05; ctl.update(); cible = null; } }; if (ms <= 0) { f(1); sale(); return ok(); } cible = { ms, f, e: doux, ok, t: 0, reel: true }; actifs.add(cible); });
  }
  // Moment fort : la caméra plonge vers un trou, en restant au-dessus du plateau pour que le décor ne la gêne pas, puis revient
  const deface = x => { for (const [m, r] of x.tours || []) m.rotation.y = r; if (secteur) secteur.visible = tourJ >= 0; }; // remet les pions dans leur sens
  function plonger(j, b, p, victime, ms = 360) {
    const deja = !!cinema; cinema ??= { ...(cible ? visee : { p: cam.position.clone(), c: ctl.target.clone() }), libre }; const c = place(j, b, p).setY(.95), D = w - marges.d - marges.g < (hh - marges.h - marges.b) * .8 ? 10.5 : 8.5, t0 = Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z); let m = null;
    for (const d of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75, 2.1, -2.1, 2.5, -2.5]) { const q = new THREE.Vector3().setFromSphericalCoords(D, 1.1, t0 + d).add(c), r = Math.hypot(q.x, q.z); if (!m || r < m.r) m = { q, r, d }; if (r < 10.3) break; }
    deface(cinema); if (secteur) secteur.visible = false; cinema.face = Math.atan2(m.q.x - c.x, m.q.z - c.z) + .35; cinema.tours = [[j, b], [victime.j, victime.b]].map(([k, i]) => [billes[k][i], billes[k][i].rotation.y]); cinema.tours.forEach(([o], i) => { o.rotation.y = cinema.face - i * .5; }); // les pions regardent la caméra
    return viser(m.q, c, deja ? ms : ms + Math.abs(m.d) * 170);
  }
  function remonter(ms = 480) { if (!cinema) return Promise.resolve(); const x = cinema; cinema = null; lenteur = 1; return viser(x.p, x.c, ms).then(() => { libre = x.libre; deface(x); }); }
  // Tourne la table pour mettre le joueur j devant soi ; figurines et cartes lui font face
  function tourner(j, ms = 800) {
    if (!n) return Promise.resolve();
    const v = -angleJ(j), d = Math.atan2(Math.sin(v - regard), Math.cos(v - regard)); if (Math.abs(d) < .001) return Promise.resolve(); regard += d; const L0 = billes.flat().map(m => [m, m.rotation.y]), c0 = centre.rotation.y;
    anime(ms, t => { for (const [m, r] of L0) m.rotation.y = r + d * t; centre.rotation.y = c0 + d * t; }, doux, true); if (visibles) mains(); return cadrer(ms);
  }
  const suivre = (j, b, p, ms) => { const c = place(j, b, p).multiplyScalar(.8), d = cam.position.clone().sub(ctl.target).normalize().multiplyScalar(17); return viser(c.clone().add(d), c, ms * allure); };
  function taille(m) { const L = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight, tourne = w !== L || Math.abs(hh - H) > 120; marges = m || marges; w = L; hh = H; /* la taille réelle du dessin : sinon l'image s'étire et le plateau devient ovale */ ratio = Math.min(devicePixelRatio, frein, Math.max(1, Math.sqrt(6e6 / (w * hh)))); rendu.setPixelRatio(ratio); rendu.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); if (n && (!libre || tourne)) cadrer(0); sale(); }
  ctl.addEventListener('start', () => { libre = true; ctl.autoRotate = false; }); requestAnimationFrame(boucle);
  return { passer, pieges, teleporter, tomber, abriter, onde: (j, b, p, c) => fx.onde(place(j, b, p).setY(.12), c, 2.6, 600), tirer, garderTirees, elire, ranger, distribuer, donneur, plonger, remonter, lenteur: k => { lenteur = k; }, compter, trouProche, apercu, tourner, tour, mains, trembler, effondrer, habiller: f => { formes = f; if (n) construire(nj, n, chute); }, choisirBiome, construire, placer, poser, pioche, vider, montrer, ecran, sauts, vol, effet, victoire: () => bio.effets.victoire(fx), cadrer, suivre, taille, vitesse: k => { allure = k; }, mode: a => { accueil = a; }, vue: x => { dessus = x; return cadrer(); } };
}
