// Partie jouée par un robot raisonnable, pour vérifier que les ordres de grandeur ressemblent à la vraie carrière de L2B.
require('./donnees.js');const M=require('./moteur.js');
const seed=+process.argv[2]||7,fin=process.argv[3]||'2027-10-15',verbose=process.argv[4]==='v';
const S=M.nouvellePartie(seed);const D=globalThis.L2B_DATA;
const fmt=n=>Math.round(n).toLocaleString('fr-FR');let annee=2017,stA={streams:0,yt:0,rev:0};
function joue(){
 S.offres.slice().forEach(o=>M.repondre(S,o.id,true));
 ['insta','tiktok','snap'].forEach(p=>M.poster(S,p));
 const en=S.membres.reduce((a,m)=>a+m.energie,0)/3;if(en<30){M.repos(S);return}
 const pret=Object.values(S.titres).find(t=>t.etat==='pret'&&(t.q>=46||t.seances>=3));
 if(pret&&S.t-S.derniereSortie>=4){const reals=M.realsDispos(S).filter(r=>r.prix<=S.groupe*.45);const clip=reals[reals.length-1].nom;
  const promo=Math.round(Math.min(S.groupe*.08,3000));M.sortir(S,{titreId:pret.id,clip,teaser:S.groupe>800,tiktok:true,promo:promo>50?promo:0})}
 for(let k=0;k<3;k++){const dispo=M.titresDispos(S).filter(t=>!S.titres[t.id]||S.titres[t.id].etat!=='programme');const t=dispo.find(t=>!S.titres[t.id]||(S.titres[t.id].q<70&&S.titres[t.id].seances<3));if(!t)break;
  const st=M.studiosDispos(S).filter(s=>s.prix_h*3<=S.groupe*.5).sort((a,b)=>b.palier-a.palier||a.prix_h-b.prix_h)[0]||M.studiosDispos(S)[0];const bm=M.beatmakersDispos(S).filter(b=>b.prix<=Math.max(30,S.groupe*.3)).sort((a,b)=>b.bonus-a.bonus)[0];
  const r=M.seance(S,{titreId:t.id,studio:st.nom,beat:bm.nom,qui:['KLN','iDS','D2'],seances:1});if(!r.ok)break}
 if(!S.concerts.some(c=>c.etat==='vente')){const sal=D.salles.filter(sa=>{const pr=sa.jauge<500?15:sa.jauge<2000?28:sa.jauge<8000?42:62;return M.demande(S,sa,pr)>sa.jauge*.8&&sa.cout_estime*.3<S.groupe*.5}).pop();
  if(sal){const pr=sal.jauge<500?15:sal.jauge<2000?28:sal.jauge<8000?42:62;M.reserver(S,{salle:sal.nom,semaines:10,prix:pr})}}
}
while(M.iso(M.dateOf(S))<fin){joue();const r=M.semaineSuivante(S);stA.streams+=r.streams;stA.yt+=r.yt;stA.rev+=r.revenus;
 const y=M.dateOf(S).getUTCFullYear();if(y!==annee){
  const top=Object.values(S.titres).filter(t=>t.etat==='sorti').sort((a,b)=>b.total-a.total).slice(0,3).map(t=>D.titres.find(x=>x.id===t.id).titre+' '+fmt(t.total/1e6)+'M'+(t.viral?'*':''));
  console.log(annee,'| fans',fmt(S.fans),'| auditeurs',fmt(S.auditeurs),'| écoutes an',fmt(stA.streams/1e6)+'M','| YT',fmt(stA.yt/1e6)+'M','| revenus',fmt(stA.rev)+'€','| groupe',fmt(S.groupe)+'€','| perso',fmt(S.perso)+'€','| buzz',Math.round(S.buzz),'| sortis',Object.values(S.titres).filter(t=>t.etat==='sorti').length,'|',top.join(', '));
  annee=y;stA={streams:0,yt:0,rev:0}}}
const tot=Object.values(S.titres).reduce((a,t)=>a+(t.total||0),0);console.log('TOTAL carrière',fmt(tot/1e6)+'M toutes plateformes ≈',fmt(tot*.42/1e6)+'M Spotify (réel : 941M + feats) | titres ≥15M équiv',Object.values(S.titres).filter(t=>t.total*.8>=15e6).length,'(réel ~29) ≥50M',Object.values(S.titres).filter(t=>t.total*.8>=50e6).length,'(réel ~14)');console.log('Certifs :',S.certifs.map(c=>c.titre+' '+c.niveau+' ('+M.libSemaine(S,c.t)+')').join(' ; ')||'aucune');
console.log('Contrat :',S.contrat&&S.contrat.label,'| Concerts :',S.concerts.filter(c=>c.etat==='fait').map(c=>c.salle.split(' (')[0]+' '+c.vendus+'/'+c.jauge).join(', '));
if(verbose)console.log(S.journal.map(j=>M.libSemaine(S,j.t)+' '+j.texte).join('\n'));
