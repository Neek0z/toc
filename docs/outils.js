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
