// Petits outils partagés : bruit, textures dessinées par code, formes organiques.
import * as THREE from 'three';
export const TAU = Math.PI * 2, melange = (a, b, t) => a + (b - a) * t, palier = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function hasard(g) { let s = g; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export function bruit(graine) {
  const T = new Float32Array(65536), h = hasard(graine); for (let i = 0; i < 65536; i++) T[i] = h();
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    const a = (X, Y) => T[((Y & 255) << 8) | (X & 255)], p = a(xi, yi), q = a(xi + 1, yi), r = a(xi, yi + 1), t = a(xi + 1, yi + 1);
    return p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v; };
}
export const nz = bruit(17);
export const toile = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// f(u, v) renvoie [r, g, b] entre 0 et 255
export function peindre(w, h, f, o = {}) {
  const c = toile(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data; let i = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = f(x / w, y / h); d[i++] = p[0]; d[i++] = p[1]; d[i++] = p[2]; d[i++] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = o.repete ? THREE.RepeatWrapping : THREE.MirroredRepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (o.r) t.repeat.set(o.r, o.r); return t;
}
// Fissures : distance au bord des cellules d'un pavage irrégulier (0 = sur la fissure)
export function fissures(n, graine) {
  const h = hasard(graine), P = Array.from({ length: n * n }, () => [h(), h()]);
  return (u, v) => { const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = P[((yi + j + n) % n) * n + (xi + i + n) % n], dx = xi + i + p[0] - x, dy = yi + j + p[1] - y, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return b - a; };
}
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o });
export const ombre = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
// Couleurs par sommet : f(x, y, z, normale) renvoie une THREE.Color
export function teinter(geo, f) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}
export function deformer(geo, f) { const p = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; }
export const tour = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
export const teinte = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t)));
// Sème une forme : liste de {x, y, z, e (échelle), ry, rx, ey, c}
export function semer(geo, m, L, o = true) {
  const im = new THREE.InstancedMesh(geo, m, L.length), d = new THREE.Object3D(), c = new THREE.Color();
  L.forEach((q, i) => { d.position.set(q.x, q.y || 0, q.z); d.rotation.set(q.rx || 0, q.ry || 0, q.rz || 0); d.scale.set(q.e || 1, (q.e || 1) * (q.ey || 1), q.e || 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); if (q.c) im.setColorAt(i, c.set(q.c)); });
  im.castShadow = o; im.receiveShadow = true; im.frustumCulled = false; return im;
}

// --- morceaux communs aux biomes : dimensions du plateau, sol, bordure, reflets
export const REXT = 9.95, RINT = 4, EP = .62;
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z), sol = (r, m, y, seg = 64) => { const o = new THREE.Mesh(new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2), m); o.position.y = y; o.receiveShadow = true; return o; };
// Bordure irrégulière (écorce, roche) : anneau déformé et teinté
export function bordure(r0, r1, y0, y1, jeu, coul, m, seg = 200) {
  const P = [[r0, y0], [r0, y1 - .1], [r0 + .08, y1]]; const k = Math.max(2, Math.round((r1 - r0) / .16)); for (let i = 1; i < k; i++) P.push([r0 + .08 + (r1 - r0 - .16) * i / k, y1]); P.push([r1 - .08, y1], [r1, y1 - .12], [r1 + .04, (y0 + y1) / 2], [r1 + .1, y0]);
  const g = tour(P, seg); deformer(g, v => { const r = Math.hypot(v.x, v.z), c = v.x / r, s = v.z / r, f = palier(r0 + .02, r1, r) , b = nz(c * 9 + 30, s * 9 + 30) - .5, d = nz(c * 26 + 60, s * 26 + v.y * 3 + 60) - .5; const q = r + (b * 1.1 + d * .8) * jeu * (r0 < 6 ? 1 - f * .8 : f); v.x = c * q; v.z = s * q; if (v.y > y0 + .05) v.y += (nz(c * 14 + 9, s * 14 + r * 3) - .5) * jeu * .8; });
  m.side = THREE.DoubleSide; m.vertexColors = true; return ombre(new THREE.Mesh(teinter(g, coul), m));
}
export function envDegrade(haut, milieu, bas, lampes) { // petit studio de lumière pour les reflets
  const s = new THREE.Scene(), g = teinter(new THREE.SphereGeometry(50, 32, 24), (x, y) => y > 0 ? teinte(milieu, haut, y / 40) : teinte(milieu, bas, -y / 30)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const [c, i, x, y, z, w, h] of lampes) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); } return s;
}
// Tache de bruit qui se répète, pour les matières animées (lave, eau, énergie)
let tachesT = null;
export function taches() {
  return tachesT ??= (() => { const b = bruit(5), f = (x, y, n) => { const p = (i, j) => b(x * n + i * n, y * n + j * n), a = palier(0, 1, x), c = palier(0, 1, y); return (p(0, 0) * a + p(1, 0) * (1 - a)) * c + (p(0, 1) * a + p(1, 1) * (1 - a)) * (1 - c); };
    const t = peindre(256, 256, (u, v) => { const k = f(u, v, 16), l = f(v, u, 24); return [255 * Math.min(1, Math.max(0, .5 + (k - .5) * 1.25)), 255 * Math.min(1, Math.max(0, .5 + (l - .5) * 1.25)), 0]; }, { repete: true }); t.colorSpace = THREE.NoColorSpace; return t; })();
}
// Nappe animée : corps du calcul de couleur en GLSL ; p = position au sol, a = bruit lent, c = bruit fin, k = couleur à remplir
export function nappe(corps, brume, o = {}) {
  return new THREE.ShaderMaterial({ ...o, uniforms: { t: { value: 0 }, n: { value: taches() }, brume: { value: new THREE.Color(brume) }, bn: { value: 40 }, bf: { value: 90 } },
    vertexShader: 'varying vec2 p;varying float z;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;vec4 m=viewMatrix*w;z=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform float t,bn,bf;uniform sampler2D n;uniform vec3 brume;varying vec2 p;varying float z;
      void main(){vec2 q=p*.021;float a=texture2D(n,q+vec2(t*.0021,-t*.0013)).r;vec2 d=vec2(a,texture2D(n,q*1.3-vec2(t*.0016,0.)).g)-.5;float c=texture2D(n,q*2.6+d*.22+vec2(0.,t*.003)).r*.62+texture2D(n,q*6.1-d*.3).g*.38;vec3 k=vec3(0.);float al=1.;${corps}
      gl_FragColor=vec4(mix(k,brume,smoothstep(bn,bf,z)),al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
}
