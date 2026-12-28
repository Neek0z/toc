// Particules, ondes, éclairs et secousses. Les biomes décident quoi déclencher.
import * as THREE from 'three';
import { toile, TAU } from './outils.js';
export const F = { lueur: 0, feuille: 1, eclat: 2, fumee: 3, petale: 4, etoile: 5, copeau: 6, anneau: 7 };
function atlas() {
  const c = toile(512, 256), g = c.getContext('2d'), en = (i, f) => { g.save(); g.translate((i % 4) * 128 + 64, (i >> 2) * 128 + 64); g.fillStyle = g.strokeStyle = '#fff'; f(); g.restore(); };
  const rond = (r, a) => { const d = g.createRadialGradient(0, 0, 0, 0, 0, r); a.forEach(([p, o]) => d.addColorStop(p, `rgba(255,255,255,${o})`)); g.fillStyle = d; g.fillRect(-64, -64, 128, 128); };
  en(0, () => rond(60, [[0, 1], [.18, .95], [.42, .35], [1, 0]]));
  en(1, () => { g.beginPath(); g.moveTo(0, -54); g.bezierCurveTo(40, -26, 32, 26, 0, 46); g.bezierCurveTo(-32, 26, -40, -26, 0, -54); g.fill(); g.fillRect(-2.5, 40, 5, 18); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(0,0,0,.32)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -48); g.lineTo(0, 46); for (const y of [-22, 0, 20]) { g.moveTo(0, y + 10); g.lineTo(22, y - 8); g.moveTo(0, y + 10); g.lineTo(-22, y - 8); } g.stroke(); });
  en(2, () => { g.beginPath(); g.moveTo(-8, -50); g.lineTo(36, 14); g.lineTo(-30, 42); g.fill(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(-8, -50); g.lineTo(2, 10); g.lineTo(-30, 42); g.fill(); });
  en(3, () => { for (const [x, y, r] of [[0, 0, 44], [-20, 10, 32], [22, 8, 34], [4, -22, 32]]) { g.save(); g.translate(x, y); const d = g.createRadialGradient(0, 0, 0, 0, 0, r); d.addColorStop(0, 'rgba(255,255,255,.55)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore(); } });
  en(4, () => { g.beginPath(); g.moveTo(0, 46); g.bezierCurveTo(-52, 0, -30, -50, 0, -34); g.bezierCurveTo(30, -50, 52, 0, 0, 46); g.fill(); });
  en(5, () => { rond(30, [[0, .9], [1, 0]]); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 58, a = i * TAU / 8; g.lineTo(r * Math.cos(a), r * Math.sin(a)); } g.fill(); });
  en(6, () => { g.beginPath(); g.moveTo(-14, -44); g.lineTo(16, -36); g.lineTo(12, 44); g.lineTo(-18, 34); g.fill(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, -50, 20, 100); });
  en(7, () => { g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 48, 0, TAU); g.stroke(); });
  return new THREE.CanvasTexture(c);
}
class Lot {
  constructor(max, additif, tex) {
    this.max = max; this.n = 0; this.p = []; const g = this.geo = new THREE.BufferGeometry();
    const at = (nom, k) => { const a = new THREE.BufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(nom, a); return a.array; };
    this.pos = at('position', 3); this.col = at('teinte', 4); this.f = at('forme', 4);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { tex: { value: tex }, ech: { value: 800 } },
      vertexShader: 'attribute vec4 teinte,forme;varying vec4 vT;varying vec3 vF;uniform float ech;void main(){vT=teinte;vF=forme.yzw;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(forme.x*ech/-m.z,420.);}',
      fragmentShader: 'uniform sampler2D tex;varying vec4 vT;varying vec3 vF;void main(){vec2 p=gl_PointCoord-.5;float c=cos(vF.x),s=sin(vF.x);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);p.x/=vF.z;if(abs(p.x)>.5||abs(p.y)>.5)discard;p+=.5;vec2 k=vec2(mod(vF.y,4.),1.-floor(vF.y/4.));vec4 t=texture2D(tex,(vec2(p.x,1.-p.y)*.98+.01+k)/vec2(4.,2.));if(t.a*vT.a<.012)discard;gl_FragColor=vec4(vT.rgb*t.rgb,t.a*vT.a);\n#include <colorspace_fragment>\n}' });
    this.o = new THREE.Points(g, this.mat); this.o.frustumCulled = false; this.o.renderOrder = additif ? 6 : 5; g.setDrawRange(0, 0);
  }
  maj(dt) {
    let i = 0; const L = this.p;
    for (let k = 0; k < L.length; k++) {
      const q = L[k]; q.a += dt; if (q.a >= q.vie) continue; const t = q.a / q.vie; L[i] = q;
      q.vy -= q.g * dt; const f = Math.exp(-q.fr * dt); q.vx *= f; q.vy *= f; q.vz *= f;
      if (q.w) { const c = Math.cos(q.w * dt), s = Math.sin(q.w * dt), x = q.x - q.ox, z = q.z - q.oz; q.x = q.ox + x * c - z * s; q.z = q.oz + x * s + z * c; }
      if (q.flotte) { q.x += Math.sin(q.a * 2.1 + q.ph) * q.flotte * dt; q.z += Math.cos(q.a * 1.7 + q.ph) * q.flotte * dt; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.sol && q.y < .06 && q.vy < 0) { q.y = .06; q.vy *= -.35; q.vx *= .5; q.vz *= .5; q.sp *= .4; } q.ro += q.sp * dt;
      const o = i * 4; this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      const u = t * (q.c.length - 1), m = Math.min(q.c.length - 2, u | 0), v = q.c.length > 1 ? u - m : 0, A = q.c[Math.max(0, m)], B = q.c[Math.min(q.c.length - 1, m + 1)] || A;
      this.col[o] = A.r + (B.r - A.r) * v; this.col[o + 1] = A.g + (B.g - A.g) * v; this.col[o + 2] = A.b + (B.b - A.b) * v; this.col[o + 3] = q.al * Math.min(1, t * q.ap) * Math.min(1, (1 - t) * q.di);
      this.f[o] = q.t0 + (q.t1 - q.t0) * t; this.f[o + 1] = q.ro; this.f[o + 2] = q.f; this.f[o + 3] = q.plat ? Math.max(.18, Math.abs(Math.cos(q.a * q.plat + q.ph))) : 1; i++;
    }
    L.length = i; this.geo.setDrawRange(0, i); if (i) for (const a of ['position', 'teinte', 'forme']) { const b = this.geo.attributes[a]; b.clearUpdateRanges?.(); b.addUpdateRange?.(0, i * b.itemSize); b.needsUpdate = true; }
    return i;
  }
}
export function creerEffets(scene, anime) {
  const tex = atlas(), lots = { n: new Lot(700, false, tex), a: new Lot(900, true, tex) }; scene.add(lots.n.o, lots.a.o);
  const lampe = new THREE.PointLight('#fff', 0, 14, 1.6); scene.add(lampe); const couleurs = {}, col = c => couleurs[c] ??= new THREE.Color(c), al = (a, b) => a + Math.random() * (b - a), v2 = x => Array.isArray(x) ? al(...x) : x;
  const etat = { force: 0, qualite: 1 }; const anneaux = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), halo = (() => { const c = toile(256), g = c.getContext('2d'), d = g.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [p, a] of [[0, 0], [.45, .03], [.72, .16], [.86, .5], [.93, 1], [.965, .5], [1, 0]]) d.addColorStop(p, `rgba(255,255,255,${a})`); g.fillStyle = d; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  // Émission : a = additif, f = forme, n = nombre, r = rayon de départ, v = vitesse de base, e = éparpillement horizontal, vie, t = taille [début, fin], g = gravité, fr = frottement
  function E(o) {
    const L = o.a ? lots.a : lots.n, n = Math.max(1, Math.round(o.n * etat.qualite)), p = o.p, V = o.v || [0, 0, 0], C = (o.c || ['#fff']).map(col);
    for (let i = 0; i < n && L.p.length < L.max; i++) {
      const an = Math.random() * TAU, r = (o.r || 0) * (o.bord ? 1 : Math.sqrt(Math.random())), e = v2(o.e || 0), k = Math.random() * .5 + .75;
      L.p.push({ x: p.x + r * Math.cos(an), y: p.y + (o.h ? Math.random() * o.h : 0), z: p.z + r * Math.sin(an), vx: v2(V[0]) + Math.cos(an) * e, vy: v2(V[1]), vz: v2(V[2]) + Math.sin(an) * e,
        a: 0, vie: v2(o.vie || 1), t0: (o.t?.[0] ?? .3) * k, t1: (o.t?.[1] ?? .1) * k, g: o.g || 0, fr: o.fr || 0, c: o.un ? [C[Math.random() * C.length | 0]] : C, ro: o.droit ? 0 : Math.random() * TAU, sp: o.droit ? 0 : al(-1, 1) * (o.rot ?? 3), f: F[o.f || 'lueur'],
        al: o.al ?? 1, ap: o.ap ?? 12, di: o.di ?? 2.2, w: o.w ? v2(o.w) : 0, ox: o.o?.x ?? p.x, oz: o.o?.z ?? p.z, flotte: o.flotte || 0, ph: Math.random() * 9, plat: o.plat || 0, sol: o.sol });
    }
  }
  function onde(p, c, r, ms, o = {}) { const m = new THREE.Mesh(anneaux, new THREE.MeshBasicMaterial({ map: halo, color: c, transparent: true, depthWrite: false, blending: o.plein ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false })); m.position.copy(p); m.position.y = o.y ?? .05; m.renderOrder = 4; scene.add(m);
    return anime(ms, t => { m.scale.setScalar(.2 + r * (1 - (1 - t) ** 3)); m.material.opacity = (o.al ?? .9) * (1 - t); }, t => t).then(() => { scene.remove(m); m.material.dispose(); }); }
  function flash(p, c, i, ms) { lampe.color.set(c); lampe.position.copy(p); lampe.position.y = 1.6; return anime(ms, t => { lampe.intensity = i * (1 - t) ** 2; }, t => t); }
  const pendant = (ms, f) => { let d = 0; return anime(ms, t => { const x = t - d; d = t; f(t, x * ms / 1000); }, t => t); };
  return { E, onde, flash, pendant, etat, secousse: a => { etat.force = Math.max(etat.force, a); },
    parSec: (n, dt) => { const x = n * dt; return (x | 0) + (Math.random() < x % 1 ? 1 : 0); },
    vider: () => { lots.n.p.length = lots.a.p.length = 0; lampe.intensity = 0; etat.force = 0; },
    maj: (dt, ech) => { lots.n.mat.uniforms.ech.value = lots.a.mat.uniforms.ech.value = ech; etat.force *= Math.exp(-dt * 6); if (etat.force < .004) etat.force = 0; return lots.n.maj(dt) + lots.a.maj(dt); } };
}
