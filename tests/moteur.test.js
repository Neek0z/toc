import {nouvelle,choisir,jouer,occupant,globale,coups,analyser} from '../docs/moteur.js';
const A=(c,m)=>{if(!c)throw Error('ECHEC '+m);};
for(let n=2;n<=8;n++){let t=0,mx=0,fin=0,un=0,tt=0;const G=150,w=Array(n).fill(0);
 for(let g=0;g<G;g++){const e=nouvelle(n,g%2==0);let k=0;
  while(e.gagnant<0&&k<30000){const j=e.tour;A(e.j[j].main.length,'main vide');const m=choisir(e,j);if(!m.c)m.i==='toutes'?tt++:un++;jouer(e,j,m.i,m.c);k++;
   const s=new Set();e.j.forEach((x,a)=>x.billes.forEach(p=>{if(p<0)return;A(p<=e.L+4&&Number.isInteger(p),'pos');const id=p<=e.L?globale(e,a,p):'l'+a+p;A(!s.has(id),'double');s.add(id);}))}
  if(e.gagnant>=0){fin++;w[e.gagnant]++}t+=k;mx=Math.max(mx,k)}
 console.log(n,'finies',fin+'/'+G,'coups moy',t/G|0,'max',mx,'| jette 1:',un/G|0,'tout:',tt/G|0,'|',w.join(' '))}
// cas précis, 4 joueurs
import {REGLES} from '../docs/regles.js';
const C=REGLES.casesParJoueur,L4=4*C;A(C===16&&L4===64,'64 trous');
const S=(b0,b1,main)=>{const e=nouvelle(4);e.j.forEach(x=>x.billes=[-1,-1,-1,-1]);e.j[0].billes=b0;e.j[1].billes=b1;e.j[0].main=main;return e};const c=r=>({r,s:0});
let e=S([5,-1,-1,-1],[8+L4-C,-1,-1,-1],[c('6')]);
A(globale(e,1,8+L4-C)===8,'glob');A(!coups(e,0,c('6')).length,'depasse interdit');A(coups(e,0,c('3'))[0].prise,'mange pile');A(coups(e,0,c('2')).length===1,'derriere ok');
let a=analyser(e,0);A(a.aucun&&a.jette==='toutes'&&a.par.j===1,'jette tout');
e=S([C-3,-1,-1,-1],[0,-1,-1,-1],[c('3'),c('8')]);a=analyser(e,0);A(a.aucun&&a.jette==='une'&&a.par.pieu,'pieu: une');
e=S([0,-1,-1,-1],[-1,-1,-1,-1],[c('4')]);let m=coups(e,0,c('4'))[0];A(m.chemin.at(-1)===L4-4,'recule 4');jouer(e,0,0,m);
A(coups(e,0,c('5')).some(x=>x.chemin.at(-1)===L4+1),'rentre par le trou de sortie');A(!coups(e,0,c('9')).length,'compte exact');
e=S([L4-4,0,-1,-1],[-1,-1,-1,-1],[]);A(!coups(e,0,c('5')).some(x=>x.b===0),'son pieu bloque son entree');
e=S([4,-1,-1,-1],[-1,-1,-1,-1],[]);A(coups(e,0,c('4'))[0].chemin.at(-1)===L4,'retour sur son trou');
e=S([0,20,-1,-1],[0,10,-1,-1],[c('V')]);m=coups(e,0,c('V'));A(m.length===2,'valet '+m.length);A(m.every(x=>!(x.cible.j===1&&x.cible.b===0)),'pieu adverse protege');
{const x=m.find(x=>x.de.b===0);jouer(e,0,0,x);A(e.j[0].billes[0]===C+10&&e.j[1].billes[1]===L4-C,'echange de mon pieu')}
e=S([-1,-1,-1,-1],[10,-1,-1,-1],[c('V')]);e.j[2].billes=[5,-1,-1,-1];m=coups(e,0,c('V'));A(m.length===1&&m[0].de.j!==0,'entre adverses');
for(let n=2;n<=8;n++)for(let j=0;j<n;j++){const e=nouvelle(n),s=(j+1)%n;e.j.forEach(x=>x.billes=[-1,-1,-1,-1]);e.j[j].billes[0]=0;const d=globale(e,j,coups(e,j,c('D'))[0].chemin.at(-1));e.j[j].billes[0]=-1;e.j[s].billes[0]=0;const q=globale(e,s,coups(e,s,c('4'))[0].chemin.at(-1));A(d===q,'dame/-4 '+n+' '+j);}
console.log('dame depuis le 1 = -4 du suivant, de 2 a 8 joueurs : OK');
console.log('cas precis OK');
