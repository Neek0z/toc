// Hors ligne : le jeu est gardé sur le téléphone. En ligne, la dernière version passe toujours en premier.
const CACHE = 'toc-1', FICHIERS = ['./', 'index.html', 'app.js', 'scene.js', 'moteur.js', 'regles.js', 'biomes.js', 'pions.js', 'effets.js', 'sons.js', 'outils.js', 'ligne.js', 'config.js', 'manifest.webmanifest', 'icones/192.png', 'vendor/three.module.min.js', 'vendor/supabase.js', 'vendor/addons/controls/OrbitControls.js', 'vendor/addons/environments/RoomEnvironment.js', 'vendor/addons/utils/BufferGeometryUtils.js', 'vendor/polices/caprasimo.woff2', 'vendor/polices/figtree-500.woff2', 'vendor/polices/figtree-600.woff2', 'vendor/polices/figtree-700.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\/(functions|rest|realtime|auth)\/v1/.test(u.pathname)) return;
  const garde = () => caches.match(e.request, { ignoreSearch: true }), frais = async () => { const r = await fetch(e.request); if (r.ok) { const c = await caches.open(CACHE); c.put(e.request.mode === 'navigate' ? './' : e.request, r.clone()); } return r; };
  e.respondWith(u.pathname.includes('/vendor/') ? garde().then(r => r || frais()) : frais().catch(async () => (await garde()) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
