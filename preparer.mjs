// Les règles vivent dans docs/regles.js et docs/moteur.js. À lancer après chaque changement de règles :
// recopie le moteur côté serveur et refait la version en un seul fichier.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
for (const f of ['moteur.js', 'regles.js', 'soiree.js']) copyFileSync(`docs/${f}`, `supabase/functions/toc/${f}`);
const sortie = 'supabase/a-coller/fonction-toc.js';
buildSync({ entryPoints: ['supabase/functions/toc/index.ts'], bundle: true, format: 'esm', external: ['npm:*'], charset: 'utf8', outfile: sortie });
writeFileSync(sortie, '// Version en un seul fichier, à coller dans Supabase. Générée par preparer.mjs : ne pas modifier ici.\n' + readFileSync(sortie, 'utf8'));
console.log('Serveur prêt : redéploie la fonction « toc ».');
