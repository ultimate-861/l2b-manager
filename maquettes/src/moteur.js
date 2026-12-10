/* L2B Manager — moteur de simulation (pur : aucun accès à l'écran).
   Chaque semaine : sorties, écoutes par plateforme, argent, fans, buzz, moral, concerts, contrats, événements.
   Les constantes réelles viennent de L2B_DATA ; celles marquées « réglage » sont des choix de jeu. */
(function(root){
/* Copie privée des données : les modifier depuis la console ne change rien à la partie */
const _D=JSON.parse(JSON.stringify(root.L2B_DATA)),DATA=()=>_D;
const DAY=864e5;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const r0=x=>Math.round(x);
const eur=x=>Math.round(x*100)/100;

/* ---------- Aléatoire reproductible (stocké dans la sauvegarde) ---------- */
function rnd(S){let t=(S.rng=(S.rng+0x6D2B79F5)|0);t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
function gauss(S){let u=0,v=0;while(!u)u=rnd(S);while(!v)v=rnd(S);return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
const pick=(S,a)=>a[Math.floor(rnd(S)*a.length)];

/* ---------- Calendrier ---------- */
const dateOf=S=>new Date(Date.parse(DATA().debut)+S.t*7*DAY);
const iso=d=>d.toISOString().slice(0,10);
const annee=S=>dateOf(S).getUTCFullYear()+dateOf(S).getUTCMonth()/12;
const MOIS=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
function libSemaine(S,t){const d=new Date(Date.parse(DATA().debut)+(t==null?S.t:t)*7*DAY);return d.getUTCDate()+' '+MOIS[d.getUTCMonth()]+' '+d.getUTCFullYear()}
function vendredi(S,t){return new Date(Date.parse(DATA().debut)+((t==null?S.t:t)*7+4)*DAY)}
/* Vacances scolaires officielles (académie de Créteil) ; après le bac (juillet 2022), plus d'école. */
function enVacances(S){const d=dateOf(S),k=iso(d),fin=iso(new Date(d.getTime()+4*DAY));
 if(k>='2022-07-01')return true;
 return DATA().vacances.some(([a,b])=>fin>=a&&k<=b)}
/* Scolarité supposée d'après l'âge (nés en 2004, parcours sans redoublement) : 4e en 2017-2018, brevet 2019, bac 2022 */
function scolarite(S){const d=iso(dateOf(S));
 if(S.ecoleQuittee!=null)return {fini:true,classe:null,ecole:null,examen:null,quitte:true,texte:'École arrêtée : 100 % musique'};
 const C=[['2017-09-01','2018-07-07','4e','collège'],['2018-09-01','2019-07-06','3e','collège'],['2019-09-01','2020-07-04','Seconde','lycée'],['2020-09-01','2021-07-06','Première','lycée'],['2021-09-01','2022-07-01','Terminale','lycée']];
 const c=C.find(x=>d>=x[0]&&d<=x[1])||(d<'2022-07-01'?C.find(x=>d<x[0]):null);
 if(!c)return {fini:true,classe:null,ecole:null,examen:null,texte:'Plus de cours : 100 % musique'};
 /* Vraies dates : brevet 2019 décalé aux 1er et 2 juillet (canicule) ; bac 2022 : philosophie le 15 juin, grand oral jusqu'au 1er juillet */
 const examen=d>='2019-06-24'&&d<='2019-07-02'?'Brevet (1er et 2 juillet 2019)':d>='2022-06-06'&&d<='2022-06-27'?'Bac (philo le 15 juin, grand oral fin juin)':null;
 return {fini:false,classe:c[2],ecole:c[3],examen,texte:c[2]+' au '+c[3]}}
function creneaux(S){const sc=scolarite(S);if(sc.fini)return 6;let n=sc.examen?1:enVacances(S)?5:2;  // réglage : jours dispo pour la musique (mercredi après-midi + week-end en période de cours)
 if(S.malus&&S.t<S.malus.jusqu)n=Math.max(0,n-S.malus.creneaux);return n}

/* Volume du streaming en France (SNEP, milliards d'écoutes/an). 2025 = 165 (vérifié) ; années précédentes : estimation interpolée. */
const MARCHE={2017:47,2018:58,2019:72,2020:89,2021:108,2022:125,2023:140,2024:153,2025:165,2026:172,2027:178};
const marche=S=>{const y=annee(S),a=Math.floor(y),f=y-a;const v=k=>MARCHE[clamp(k,2017,2027)];return (v(a)+(v(a+1)-v(a))*f)/165};
/* Part de YouTube dans l'écoute rap (réglage, calé sur les vrais ratios vues/écoutes de L2B : ~3 en 2017-2018, ~0,2 en 2025). */
const ytRatio=S=>clamp(3.2-(annee(S)-2017.8)*0.42,0.18,3.2);

/* ---------- Nouvelle partie ---------- */
function nouvellePartie(seed){
 const D=DATA();
 const S={v:1,rng:(seed||Date.now())|0,graine:(seed||Date.now())|0,t:0,
  groupe:350,perso:0,commission:0,
  fans:250,buzz:6,yt:40,insta:310,tiktok:0,
  membres:D.membres.map(m=>({id:m.id,energie:85,moral:75,confiance:m.id==='iDS'?90:62,niveau:m.id==='KLN'?24:m.id==='iDS'?22:20})),
  titres:{},sorties:[],concerts:[],offres:[],contrat:null,producteurs:['Type beat en location'],reals:['Au téléphone'],
  palierStudio:1,certifs:[],ledger:[],inbox:[],notifs:[],journal:[],hist:[],
  semaine:{creneaux:0,posts:{},actions:[]},dejaOpp:[],derniereSortie:-99,reputation:50};
 S.semaine.creneaux=creneaux(S);S.semaine.defis=['studio2','post2'];
 msg(S,'iDS','Frérot on a enregistré un son avec le tel dans la chambre de D2, faut qu\'on le sorte ⭕️ Tu nous manages ou quoi ?');
 msg(S,'KLN','Le refrain est carré 🐐 Mais faut un vrai studio pour le prochain.');
 journal(S,'Début : trois collégiens de Bois-l\'Abbé et toi, le grand frère d\'iDS.');
 return S;
}

/* ---------- Outils ---------- */
/* Historique : toutes les notifications restent consultables (appli Notifications) */
function garder(S,n){S.notifHist=(S.notifHist||[]).concat(Object.assign({t:S.t},n)).slice(-300)}
function msg(S,de,texte,extra){const m=Object.assign({t:S.t,de,texte,lu:false},extra||{});S.inbox.push(m);S.notifs.push({app:'messages',titre:de,texte});garder(S,{app:'messages',titre:de,texte});return m}
function notif(S,app,titre,texte){S.notifs.push({app,titre,texte});garder(S,{app,titre,texte})}
function journal(S,texte,reel){S.journal.push({t:S.t,texte,reel:!!reel})}
function payer(S,compte,lib,montant){montant=eur(montant);if(!montant)return true;S[compte]=eur(S[compte]+montant);S.ledger.push({t:S.t,compte,lib,montant});return true}
function membresQui(S,ids){return S.membres.filter(m=>!ids||ids.includes(m.id))}
const moy=(a,f)=>a.reduce((s,x)=>s+f(x),0)/Math.max(1,a.length);

/* ---------- Catalogue disponible : les vrais titres, dans l'ordre réel, avec un peu d'avance possible ---------- */
/* Sons dispos : les vrais sons de L2B arrivent à leur vraie date (5 mois avant), 6 à la fois ;
   + les sons inédits écrits par le joueur (inventés pour sa partie) */
/* Les sons inédits du joueur : dans la copie du moteur ET dans les données de l'écran (sinon l'écran ne les trouve pas) */
function syncInedits(S){[DATA().titres,root.L2B_DATA&&root.L2B_DATA.titres].forEach(D=>{if(D)(S.inedits||[]).forEach(t=>{if(!D.some(x=>x.id===t.id))D.push(Object.assign({},t))})})}
function titresDispos(S){syncInedits(S);const lim=iso(new Date(dateOf(S).getTime()+150*DAY)),libre=t=>!S.titres[t.id]||S.titres[t.id].etat!=='sorti';
 const R=DATA().titres.filter(t=>!t.inedit&&t.date<=lim&&libre(t)),vrais=R.filter(t=>S.titres[t.id]).concat(R.filter(t=>!S.titres[t.id]).slice(0,6)),ids=(S.inedits||[]).map(x=>x.id);
 return vrais.concat(DATA().titres.filter(t=>t.inedit&&ids.includes(t.id)&&libre(t)))}
function ecrireSon(S,nom){nom=String(nom||'').trim().replace(/\s+/g,' ').slice(0,40);if(!nom)return {ok:false,msg:'Donne un nom au son.'};
 const nrm=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,''),k=nrm(nom);
 if(DATA().titres.concat(S.inedits||[]).some(t=>nrm(t.titre)===k))return {ok:false,msg:'« '+nom+' » existe déjà. Choisis un autre nom.'};
 const enCours=(S.inedits||[]).filter(t=>!S.titres[t.id]||S.titres[t.id].etat!=='sorti').length;if(enCours>=4)return {ok:false,msg:'Déjà 4 sons inédits en cours. Sors-en avant d\'en écrire d\'autres.'};
 const n=(S.inedits||[]).length+1,t={id:'ined'+n+'-'+(S.rng>>>0).toString(36).slice(0,5),titre:nom,date:iso(dateOf(S)),type:'inedit',artiste:'L2B',feat:'',vues:9e5+rnd(S)*2e6,inedit:true};
 S.inedits=(S.inedits||[]).concat(t);syncInedits(S);return {ok:true,msg:'« '+nom+' » est écrit. Il est prêt à être enregistré.',id:t.id}}
/* Jeter un son écrit par erreur, tant qu'il n'a pas été enregistré */
function jeterSon(S,id){const t=(S.inedits||[]).find(x=>x.id===id);if(!t)return {ok:false,msg:'Son introuvable.'};if(S.titres[id]&&S.titres[id].seances>0)return {ok:false,msg:'Déjà enregistré : on ne peut plus le jeter.'};
 S.inedits=S.inedits.filter(x=>x.id!==id);delete S.titres[id];[DATA().titres,root.L2B_DATA&&root.L2B_DATA.titres].forEach(D=>{if(D){const i=D.findIndex(x=>x.id===id);if(i>=0)D.splice(i,1)}});return {ok:true,msg:'« '+t.titre+' » est jeté.'}}
function potentielReel(t){/* les vrais succès ont un plafond plus haut : log des vraies vues YouTube */
 const v=Math.max(2e5,t.vues||2e5);return clamp((Math.log10(v)-5.3)/(7.7-5.3),0,1)}
const CHAMBRE={palier:0,nom:'Chambre de D2 (micro USB)',adresse:'Bois-l\'Abbé, Champigny',prix_h:0,heures_min:3,note:'Gratuit, mais ça s\'entend (inventé)'};
const PRIX_ESTIME={'Desmarest Studios':90,'Studio Guillaume Tell':160};  // tarifs non publics : estimations
function tousStudios(){return DATA().studios.map(s=>s.prix_h?s:Object.assign({},s,{prix_h:PRIX_ESTIME[s.nom]||100,heures_min:3,estime:true}))}
/* La chambre de D2 : seulement au début (ou si la caisse est vide). Une fois que le groupe a percé, on enregistre en vrai studio. */
function chambreOk(S){return (S.palierStudio<2&&!S.contrat&&(S.fans||0)<20000)||S.groupe<135}
/* Qualité d'un studio : son palier, affiné par son prix dans le palier (le moins cher du palier un cran en dessous, le plus cher un cran au-dessus). Estimation du jeu. */
function qualStudio(st){if(!st)return 0;if(st.palier===0)return -8;const p=tousStudios().filter(x=>x.palier===st.palier&&x.prix_h).map(x=>x.prix_h),lo=Math.min(...p),hi=Math.max(...p);
 const aj=!st.prix_h||lo===hi?0:st.prix_h===lo?-1:st.prix_h===hi?1:0;return (st.palier-1)*2+aj*1.5}
/* la chambre de D2 reste toujours possible (gratuite, pour peaufiner sans payer) ; au début elle est proposée en premier, ensuite en dernier */
function studiosDispos(S){const L=tousStudios().filter(s=>s.palier<=S.palierStudio);return chambreOk(S)?[CHAMBRE].concat(L):L.concat([CHAMBRE])}
/* Paliers de studio : conditions du tableau des studios */
function majPalier(S){const T=Object.values(S.titres),av=S.palierStudio;
 if(T.some(t=>(t.yt||0)>=1e5))S.palierStudio=Math.max(S.palierStudio,2);
 if(S.contrat&&T.some(t=>t.certif>=1))S.palierStudio=Math.max(S.palierStudio,3);
 if(T.some(t=>t.certif>=2))S.palierStudio=Math.max(S.palierStudio,4);
 if(T.some(t=>t.certif>=3)&&S.concerts.some(c=>c.etat==='fait'&&/Accor/.test(c.salle)))S.palierStudio=5;
 if(S.palierStudio>av){const n=DATA().studios.find(x=>x.palier===S.palierStudio);notif(S,'messages','DA','Nouveaux studios accessibles : '+(n?n.nom_palier:'palier '+S.palierStudio)+'.');journal(S,'Nouveau palier de studios : '+(n?n.nom_palier:S.palierStudio)+'.')}}
/* Effets d'un choix de scène */
function appliquer(S,e){if(!e)return;const M=S.membres;
 if(e.quitteEcole&&S.ecoleQuittee==null){S.ecoleQuittee=S.t;S.semaine.creneaux=Math.min(6,S.semaine.creneaux+4)}
 if(e.argent)payer(S,'groupe',e.lib||'Dépense',e.argent);
 if(e.buzz)S.buzz=clamp(S.buzz+e.buzz,0,100);
 if(e.fans)S.fans=Math.max(0,r0(S.fans+e.fans));
 if(e.insta)S.insta+=r0(e.insta);
 ['moral','energie','confiance','niveau'].forEach(k=>{const v=e[k];if(v==null)return;M.forEach(m=>{const d=typeof v==='number'?v:(v[m.id]||0);m[k]=clamp(m[k]+d,0,100)})});
 if(e.creneaux)S.semaine.creneaux=Math.max(0,S.semaine.creneaux+e.creneaux);
 if(e.malus)S.malus={creneaux:e.malus[0],jusqu:S.t+e.malus[1]};
 if(e.levee)S.malus=null;
 if(e.q){const t=Object.values(S.titres).find(x=>x.etat==='pret'||x.etat==='studio');if(t)t.q=clamp(t.q+e.q,0,100)}
 if(e.journal)journal(S,e.journal,e.reel)}
function beatmakersDispos(S){const y=annee(S);return DATA().beatmakers.filter(b=>b.des<=y+.5&&(b.nom!=='Dany Synthé'||S.producteurs.includes('Dany Synthé')))}
function realsDispos(S){const y=annee(S);return DATA().reals.filter(r=>r.des<=y+.5)}
function avisDA(q){return q<35?'Franchement ça tient pas encore, faut retravailler.':q<50?'Il manque un truc. On le retravaille une fois ?':q<65?'C\'est propre. Ça peut tourner.':q<78?'Là ça peut être un tube.':'C\'est une frappe. On tient un truc énorme.'}

/* ---------- Finitions : chaque studio peaufine plus ou moins bien ----------
   Un studio a un PLAFOND (au-dessus, il n'apporte presque plus rien) et une EFFICACITÉ (ce qu'il gagne par journée).
   La chambre de D2 peaufine un peu, sans jamais abîmer un son enregistré dans un bon studio. */
function finitionStudio(st){const q=qualStudio(st);
 return {eff:clamp(.22+q*.035,.14,.52),plaf:Math.round(clamp(64+q*3.6,58,94)),
  label:q<-1?'finitions légères':q<1?'finitions correctes':q<3?'bonnes finitions':q<5?'très bonnes finitions':'finitions de pro'}}
function cibleSeance(S,st,b,qui,perf){qui=qui&&qui.length?qui:['KLN','iDS','D2'];const ms=membresQui(S,qui),niv=moy(ms,m=>m.niveau),en=moy(ms,m=>m.energie),mo=moy(ms,m=>m.moral);
 return 26+niv*.6+b.bonus*1.6+qualStudio(st)+(qui.length===3?4:0)+(en<35?-12:0)+(mo-60)*.08+(perf!=null?(clamp(perf,0,1)-.6)*32+(perf<.35?-8:0):0)}
const FINITIONS_MAX=4;  /* après l'enregistrement, 4 séances pour peaufiner, pas plus */
function gainFinition(st,q,cible,perf){const F=finitionStudio(st),pf=perf==null?.7:clamp(.3+perf,.3,1.3),haut=Math.min(F.plaf,Math.max(cible,q)+12);
 return Math.max(0,haut-q)*F.eff*pf+(perf!=null&&perf>=.6?.6:0)}
/* Ce que le joueur peut attendre d'une journée de finitions ici (sans le hasard) */
function estFinition(S,titreId,studio,beat,qui){const ts=S.titres[titreId],st=studiosDispos(S).find(x=>x.nom===studio),b=beatmakersDispos(S).find(x=>x.nom===beat);if(!ts||!st||!b)return null;
 const F=finitionStudio(st),g=p=>gainFinition(st,ts.q,cibleSeance(S,st,b,qui,p),p);
 return {label:F.label,plaf:F.plaf,min:Math.round(g(.45)*10)/10,max:Math.round(g(.95)*10)/10,q:ts.q,auPlafond:ts.q>=F.plaf-1}}

/* ---------- ACTIONS ---------- */
function seance(S,{titreId,studio,beat,qui,seances,perf}){
 const t=DATA().titres.find(x=>x.id===titreId),st=studiosDispos(S).find(x=>x.nom===studio),b=beatmakersDispos(S).find(x=>x.nom===beat);
 if(!t||!st||!b)return {ok:false,msg:'Choix impossible.'};
 seances=clamp(seances||1,1,3);qui=qui&&qui.length?qui:['KLN','iDS','D2'];
 if(S.semaine.creneaux<seances)return {ok:false,msg:'Pas assez de temps cette semaine ('+(enVacances(S)?'':'cours au collège, ')+S.semaine.creneaux+' jour(s) dispo).'};
 const ts0=S.titres[t.id];
 if(ts0&&ts0.etat==='sorti')return {ok:false,msg:'Déjà sorti.'};
 if(ts0&&ts0.seances>=1+FINITIONS_MAX)return {ok:false,msg:'Le son est fini : '+FINITIONS_MAX+' séances de finition au maximum. Sors-le ou garde-le pour un projet.'};
 const heures=Math.max(st.heures_min||2,3),prixSeance=st.prix_h*heures,prixBeat=ts0&&ts0.beat===b.nom?0:b.prix,total=prixSeance*seances+prixBeat;
 if(S.groupe<total)return {ok:false,msg:'Pas assez d\'argent sur le compte du groupe ('+r0(S.groupe)+' € pour '+r0(total)+' €).'};
 const ts=ts0||(S.titres[t.id]={id:t.id,etat:'studio',q:0,seances:0,beat:null,cout:0});
 payer(S,'groupe','Studio · '+st.nom+' · '+seances+' séance(s)',-prixSeance*seances);
 if(prixBeat)payer(S,'groupe','Prod · '+b.nom+' · '+t.titre,-prixBeat);
 ts.beat=b.nom;ts.studio=st.nom;ts.cout+=total;
 const ms=membresQui(S,qui);if(!ts.seances)ts.studioEnr=st.nom;
 for(let i=0;i<seances;i++){
  const cible=cibleSeance(S,st,b,qui,perf)+gauss(S)*(perf!=null?5:7);
  /* 1re séance : le son prend le niveau de la séance. Ensuite on peaufine (voir gainFinition) : ça ne fait jamais baisser le son */
  ts.q=clamp(!ts.seances?ts.q+(cible-ts.q)*.92:ts.q+gainFinition(st,ts.q,cible,perf),0,100);ts.seances++;
  ms.forEach(m=>{m.energie=clamp(m.energie-13,0,100);m.niveau=clamp(m.niveau+.7,0,100)});
 }
 S.semaine.creneaux-=seances;S.semaine.studio=(S.semaine.studio||0)+seances;ts.etat='pret';
 return {ok:true,msg:avisDA(ts.q),cout:total,q:ts.q};
}

function coutSortie(S,{clip,teaser,tiktok,promo,lieu}){promo=Math.max(0,+promo||0);const r=realsDispos(S).find(x=>x.nom===clip)||{prix:0},l=vraiClip(clip)&&LIEUX_CLIP.find(x=>x[0]===lieu);return r.prix+(l?l[1]:0)+(teaser?150:0)+(tiktok?0:0)+(promo||0)}
/* Chances affichées avant de valider (le DA donne une fourchette, pas la vérité) */
function chances(S,opts){const t=DATA().titres.find(x=>x.id===opts.titreId),ts=S.titres[opts.titreId];if(!t||!ts)return null;
 let hit=0,viral=0,flop=0;const N=300,save=S.rng;S.rng=(S.rng^0x5bd1e995)|0;
 for(let i=0;i<N;i++){const p=calculPic(S,t,ts,opts,true);const k=p.peak/Math.max(1,attendu(S));if(p.viral)viral++;else if(k>1.75)hit++;else if(k<.72)flop++}
 S.rng=save;const f=x=>r0(x/N*100);const v=f(viral),h=f(hit),fl=f(flop);return {flop:fl,correct:100-v-h-fl,hit:h,viral:v}}
/* Pic d'un son « moyen » (attrait 0,27, sans options) avec la même formule que calculPic : référence du flop/hit */
/* Ce que le public attend d'un nouveau son de L2B : ça monte avec le niveau habituel du groupe (moyenne de ses 4 derniers sons).
   Un son moins bon que d'habitude, sorti trop vite ou sans promo peut donc floper, même quand le groupe est connu. */
function refA(S){const h=S.aHist||[];return h.length?clamp(h.reduce((x,y)=>x+y,0)/h.length,.27,1.1):.27}
function attendu(S){const a=refA(S);return S.fans*(1+2.5*a)+1.3*1000000*marche(S)*Math.pow(clamp(S.buzz,1,100)/100,1.5)*(0.12+1.4*Math.pow(a,1.6))}

function calculPic(S,t,ts,o,essai){
 const R=realsDispos(S).find(x=>x.nom===o.clip)||{bonus:0,prix:0};
 const pot=potentielReel(t);
 const a=clamp(Math.pow(clamp((ts.q-30)/55,0,1.2),1.15)*(0.55+0.45*pot)+gauss(S)*.11,0.02,1.25);   // attrait du son
 let fanStreams=S.fans*(1+2.5*a);
 let reach=1000000*marche(S)*Math.pow(clamp(S.buzz,1,100)/100,1.5)*(0.12+1.4*Math.pow(clamp(a,0,1.2),1.6));
 reach*=1+R.bonus/14;if(o.teaser)reach*=1.18;if(o.promo)reach*=1+Math.min(.6,o.promo/6000);
 if(t.feat)reach*=1.35;if(o.featx)reach*=1.3;
 {const l=vraiClip(o.clip)&&LIEUX_CLIP.find(x=>x[0]===o.lieu);if(l)reach*=1+l[2]/30}
 if(o.projet)reach*=o.projet;
 const clash=o.clash||0;reach*=1-clash*.45;
 /* le public se lasse si les sons s'enchaînent trop vite ; sans aucune promo, personne n'est au courant */
 {const gap=S.t-S.derniereSortie;if(!o.projet){if(gap<=1){reach*=.55;fanStreams*=.8}else if(gap===2)reach*=.72;else if(gap===3)reach*=.88}}
 if(!o.projet&&!o.teaser&&!o.tiktok&&!(o.promo>0)&&!(R.prix>0))reach*=.7;
 /* Mauvaise surprise : même au sommet, un son peut ne pas prendre (attentes trop hautes, public lassé, mauvais timing) */
 /* plus rare qu'avant, et deux fois moins probable pour un très bon son */
 const pS=(.05+(S.t-S.derniereSortie<=2?.04:0)+(S.buzz>70?.02:0)+(S.fans>2e5?.01:0)-(o.teaser?.015:0))*(a>.75?.5:1),surprise=rnd(S)<pS;
 let viral=false,v=1;
 const pv=clamp(.008+.09*Math.pow(clamp(a,0,1),3)+(o.tiktok?.03*a:0)+(S.buzz>60?.015:0)+.06*Math.pow(pot,3)*a,0,.3);
 if(!surprise&&rnd(S)<pv){viral=true;v=2+Math.exp(gauss(S)*.55)*2.6*(0.5+pot)}
 const r=clamp(.6+.3*Math.pow(clamp(a,0,1),1.4)+(viral?.05:0),.5,.955);
 const k=surprise?.07+rnd(S)*.12:1;
 reach=Math.max(0,reach||0);fanStreams=Math.max(0,fanStreams||0);
 return {peak:(fanStreams+reach)*k,fan:fanStreams*(k+.1),disc:reach*k,a,viral,v,r:surprise?r*.9:r,pot,surprise}
}

function sortir(S,opts){opts=Object.assign({},opts);{const P=[0,300,1000,3000],v=+opts.promo||0;opts.promo=P.reduce((a,x)=>Math.abs(x-v)<Math.abs(a-v)?x:a,0)}opts.teaser=!!opts.teaser;opts.tiktok=!!opts.tiktok;
 const t=DATA().titres.find(x=>x.id===opts.titreId),ts=S.titres[opts.titreId];
 if(!t||!ts||ts.etat!=='pret')return {ok:false,msg:'Ce son n\'est pas prêt.'};
 if(S.sorties.some(x=>x.t===S.t))return {ok:false,msg:'Un son sort déjà vendredi.'};
 if(S.projet&&S.projet.t===S.t)return {ok:false,msg:'Ton '+S.projet.type+' sort ce vendredi : garde ce son pour le projet.'};
 const cout=coutSortie(S,opts);if(S.groupe<cout)return {ok:false,msg:'Pas assez d\'argent ('+r0(cout)+' €).'};
 if(opts.clip&&opts.clip!=='Au téléphone'&&opts.clip!=='Pas de clip'){const R=realsDispos(S).find(x=>x.nom===opts.clip);payer(S,'groupe','Clip · '+R.nom+' · '+t.titre,-R.prix)}
 {const l=vraiClip(opts.clip)&&LIEUX_CLIP.find(x=>x[0]===opts.lieu);if(l&&l[1])payer(S,'groupe','Tournage du clip à '+l[0]+' · '+t.titre,-l[1])}
 if(opts.teaser)payer(S,'groupe','Teasers et extraits · '+t.titre,-150);
 if(opts.promo)payer(S,'groupe','Promo réseaux · '+t.titre,-opts.promo);
 ts.etat='programme';ts.opts=Object.assign({},opts);if(S.featPret&&!t.feat){ts.opts.featx=S.featPret.nom;journal(S,'« '+t.titre+' » avec '+S.featPret.nom+' en feat (simulé).');S.featPret=null}
 S.sorties.push({t:S.t,id:t.id});
 return {ok:true,msg:'Sortie programmée '+venTxt(S,S.t)+' à minuit.'};
}

/* Ce qu'on peut poster : ~70 idées, proposées selon le moment (sortie, concert, saison, école, succès…).
   Chaque semaine, chaque appli propose 4 idées qui collent à ce qui se passe, sans reprendre celles des dernières semaines. */
const _prog=S=>Object.values(S.titres).find(t=>t.etat==='programme'),_pret=S=>Object.values(S.titres).some(t=>t.etat==='pret'),
 _annonce=S=>!!_prog(S)||!!(S.projet&&S.projet.t-S.t<=4),_recent=S=>S.t-S.derniereSortie<=3,_moral=S=>S.membres.forEach(m=>m.moral=clamp(m.moral+3,0,100)),
 _sorti=S=>Object.values(S.titres).filter(t=>t.etat==='sorti').sort((a,b)=>b.sortie-a.sortie)[0],
 _md=S=>{const d=dateOf(S);return (d.getUTCMonth()+1)*100+d.getUTCDate()},_entre=(a,b)=>S=>{const x=_md(S);return a<=b?x>=a&&x<=b:x>=a||x<=b},
 _jour=S=>iso(dateOf(S)),_periode=(a,b)=>S=>{const j=_jour(S);return j>=a&&j<=b},
 _verdict=(...v)=>S=>!!S.dernierVerdict&&S.t-S.dernierVerdict.t<=2&&v.includes(S.dernierVerdict.v),
 _concertBientot=S=>S.concerts.some(c=>c.etat==='vente'&&c.t-S.t<=4&&c.t>=S.t),_concertFait=S=>S.concerts.some(c=>c.etat==='fait'&&S.t-c.t<=2),
 _ecole=S=>S.ecoleQuittee==null&&!enVacances(S),_vac=S=>enVacances(S),_studio=S=>(S.semaine.studio||0)>0,_aStudio=S=>Object.values(S.titres).some(t=>t.seances>0||t.etat==='sorti'),_unSon=S=>Object.values(S.titres).some(t=>t.etat==='sorti'),
 /* un vrai clip (même filmé au téléphone) pour un son programmé ou sorti il y a moins de 4 semaines */
 _clip=S=>Object.values(S.titres).some(t=>t.opts&&t.opts.clip&&t.opts.clip!=='Pas de clip'&&(t.etat==='programme'||(t.etat==='sorti'&&S.t-t.sortie<=3))),
 _certif=S=>(S.certifs||[]).some(c=>S.t-c.t<=3),_contrat=S=>!!S.contrat&&S.t-S.contrat.debut<=4,_projet=S=>!!S.projet&&S.projet.t-S.t<=6&&S.projet.t>=S.t,
 _fans=(a,b)=>S=>S.fans>=a&&S.fans<b,_ans=n=>S=>S.t>=n*52,_fatigue=S=>moy(S.membres,m=>m.moral)<55||moy(S.membres,m=>m.energie)<45,
 _fansPlus=p=>S=>{S.fans=r0(S.fans*(1+p))},_relance=k=>S=>{const ts=_sorti(S);if(ts&&S.t-ts.sortie<=4)ts.disc*=k},_viralise=S=>{const ts=_prog(S);if(ts)ts.opts.tiktok=true},
 _energie=S=>S.membres.forEach(m=>m.energie=clamp(m.energie+6,0,100));
/* p : priorité (3 = l'essentiel du moment, toujours proposé quand c'est possible) · une : une seule fois dans la partie */
const IDEES={
 insta:[
  {id:'annonce',e:'📣',t:'Annoncer la sortie',d:'La cover de « {prog} » et la date en légende. Les fans notent le vendredi.',m:2.2,c:_annonce,p:3,non:'Programme d\'abord une sortie (Distrib).'},
  {id:'merci',e:'🙏',t:'Remercier pour les écoutes',d:'« {sorti} » tourne : un merci sincère, les fans se sentent proches. +1 % de fans.',m:1.4,c:_recent,p:2,fx:_fansPlus(.01)},
  {id:'cover',e:'🖼',t:'Dévoiler la cover',d:'Juste la pochette de « {prog} », sans la date. Les gens devinent.',m:1.6,c:S=>!!_prog(S),p:2},
  {id:'tracklist',e:'📝',t:'Poster la tracklist du projet',d:'Les titres du projet, un par un. Les fans font des théories.',m:2,c:_projet,p:3},
  {id:'billets',e:'🎟',t:'Rappel billetterie',d:'« Plus beaucoup de places pour {salle} ». Ça pousse ceux qui hésitent.',m:1.7,c:_concertBientot,p:3},
  {id:'foule',e:'🙌',t:'Photo de la foule au concert',d:'La salle vue de la scène. Ceux qui étaient là partagent.',m:1.6,c:_concertFait,p:2,fx:_fansPlus(.006)},
  {id:'certif',e:'💿',t:'Le disque encadré',d:'Photo des trois avec la certif. Les fans fêtent ça avec vous.',m:1.8,c:_certif,p:3,fx:_fansPlus(.008)},
  {id:'signature',e:'✍️',t:'Photo de la signature',d:'Les trois autour du contrat. Tout le monde comprend que ça devient sérieux.',m:1.9,c:_contrat,p:3,une:1},
  {id:'hitmerci',e:'🔥',t:'Capture des chiffres',d:'Les écoutes de « {sorti} » en capture : « Merci, c\'est le movie 🐐 ».',m:1.5,c:_verdict('HIT','VIRAL'),p:2},
  {id:'lachepas',e:'⏳',t:'« On lâche rien »',d:'Le son a moins pris que prévu. Un message calme pour la suite : moral du groupe +.',m:.9,c:_verdict('FLOP'),p:2,fx:_moral},
  {id:'cabine',e:'🎙',t:'Photo en cabine',d:'Les fans voient que ça bosse. Petit buzz.',m:1,c:_studio,p:1},
  {id:'quartier',e:'📸',t:'Photo du groupe au Bois-l\'Abbé',d:'Les trois au quartier. Ça fait plaisir au groupe : moral +.',m:.9,fx:_moral},
  {id:'trio',e:'👥',t:'Photo des trois, noir et blanc',d:'Sobre, propre. Le genre de photo qui reste en haut du profil.',m:1},
  {id:'carrousel',e:'🗂',t:'Carrousel de la semaine',d:'Studio, quartier, fou rire : dix photos de la semaine.',m:1.1,r:_aStudio},
  {id:'carnet',e:'📓',t:'Une page du carnet de textes',d:'Une page raturée, un bout de couplet lisible. Les fans essaient de deviner.',m:1},
  {id:'fanart',e:'🎨',t:'Reposter un dessin de fan',d:'Un fan vous a dessinés tous les trois. Vous le mettez en avant.',m:1,r:_unSon,fx:_fansPlus(.003)},
  {id:'toits',e:'🌇',t:'Photo au coucher du soleil',d:'Les trois en haut du bloc, la ville derrière.',m:1},
  {id:'petits',e:'🧒',t:'Avec les petits du quartier',d:'Les petits qui connaissent vos sons par cœur. Moral +.',m:.9,fx:_moral},
  {id:'outfit',e:'🧥',t:'Les tenues du clip',d:'Les fits avant le tournage. Les gens demandent les marques.',m:1,c:_clip},
  {id:'ecran',e:'💻',t:'Capture de la session',d:'L\'écran du logiciel avec les pistes de « {pret} ». Ça intrigue.',m:1.1,c:_pret},
  {id:'ete',e:'☀️',t:'Photo d\'été au city',d:'Les trois au city stade, soleil. Ambiance vacances.',m:.9,c:_entre(701,831),fx:_moral},
  {id:'hiver',e:'🧣',t:'Photo d\'hiver sous les blocs',d:'Doudounes, buée, lumière des fenêtres. Ambiance du 94.',m:.9,c:_entre(1201,228)},
  {id:'noel',e:'🎄',t:'Joyeuses fêtes',d:'Les trois souhaitent de bonnes fêtes aux fans. Simple, ça fait plaisir.',m:.9,c:_entre(1218,1226)},
  {id:'bilan',e:'📅',t:'Bilan de l\'année',d:'Les moments forts de l\'année en photos. Les fans revivent tout.',m:1.3,c:_entre(1227,107)},
  {id:'rentree',e:'🎒',t:'Rentrée : on continue',d:'« Les cours reprennent, la musique aussi. » Les fans de votre âge se reconnaissent.',m:.9,c:S=>S.ecoleQuittee==null&&_entre(901,920)(S)},
  {id:'tbt',e:'🕰',t:'Throwback : la chambre de D2',d:'La photo du tout début, micro USB. Les anciens fans s\'en souviennent.',m:1.3,c:_ans(2)},
  {id:'1k',e:'🎉',t:'Merci pour les 1 000',d:'Premier cap. Un merci écrit à la main en photo.',m:1.2,c:_fans(1000,3000),une:1,fx:_fansPlus(.01)},
  {id:'100k',e:'🏆',t:'100 000 : merci',d:'Une photo du quartier avec « 100K ». Les gens du début sont fiers.',m:1.5,c:_fans(100000,200000),une:1,fx:_fansPlus(.006)}],
 tiktok:[
  {id:'extrait',e:'🎧',t:'Extrait de 15 s du prochain son',d:'Fait monter l\'attente. Si une sortie est programmée : plus de chances qu\'elle devienne virale.',m:2,c:S=>!!_prog(S)||_pret(S),p:3,non:'Il faut un son prêt ou programmé.',fx:_viralise},
  {id:'defi',e:'🔥',t:'Lancer un défi sur le dernier son',d:'Les gens reprennent le refrain de « {sorti} » : relance le son.',m:1.6,c:_recent,p:2,fx:_relance(1.12)},
  {id:'paroles',e:'🔤',t:'Paroles à l\'écran',d:'Le refrain de « {sorti} » en gros. Les gens l\'apprennent en le lisant.',m:1.4,c:_recent,fx:_relance(1.06)},
  {id:'duo',e:'🤝',t:'Répondre aux vidéos des fans',d:'Vous réagissez en duo aux gens qui reprennent « {sorti} ». Ils partagent.',m:1.5,c:_verdict('HIT','VIRAL','CORRECT'),p:2,fx:_relance(1.08)},
  {id:'snippet',e:'🎹',t:'Snippet sans titre',d:'10 secondes d\'un son pas fini. « Vous voulez la suite ? »',m:1.4,c:_studio},
  {id:'compteur',e:'⏳',t:'J-3 avant la sortie',d:'Trois jours, trois extraits. Le dernier tombe la veille.',m:1.8,c:S=>!!_prog(S),p:2,fx:_viralise},
  {id:'scene',e:'🎤',t:'Vidéo du concert',d:'Le refrain repris par la salle. Ceux qui n\'étaient pas là regrettent.',m:1.7,c:_concertFait,p:2},
  {id:'repet',e:'🔊',t:'Répète avant le concert',d:'Vous trois en répète pour {salle}. Ça donne envie de venir.',m:1.4,c:_concertBientot,p:2},
  {id:'coulisses',e:'😂',t:'Coulisses au studio',d:'Une vidéo marrante entre vous trois. Petit buzz.',m:1,r:_aStudio},
  {id:'transition',e:'🔁',t:'Transition tenue quartier → clip',d:'Une transition propre sur le beat. Les gens la refont.',m:1.3,r:_clip},
  {id:'freestyle',e:'🎙',t:'Freestyle 30 s en bas du bloc',d:'Un couplet à l\'arrache. Montre le niveau.',m:1.2},
  {id:'reaction',e:'👀',t:'Réagir aux commentaires',d:'Vous lisez les commentaires les plus drôles. Proche des fans.',m:1.1,r:_unSon},
  {id:'quide',e:'🤔',t:'« Qui de nous trois… »',d:'Qui est toujours en retard ? Qui mange le plus ? Vous vous pointez du doigt.',m:1.2},
  {id:'pov',e:'🎬',t:'POV : un jour avec L2B',d:'Du réveil au studio en 30 secondes.',m:1.1,r:_aStudio},
  {id:'phrase',e:'✍️',t:'Défi : finis la phrase',d:'Vous lancez une phrase de couplet, les gens la finissent en commentaire.',m:1.2},
  {id:'micro',e:'🎤',t:'Test micro raté',d:'Les prises ratées les plus drôles. Ça humanise.',m:1},
  {id:'compo',e:'🎼',t:'Comment on fait un son',d:'De la prod vide au refrain en 60 s. Les beatmakers partagent.',m:1.2,c:_studio},
  {id:'danse',e:'🕺',t:'Petite chorée sur le refrain',d:'Simple à refaire. Si ça prend, tout le monde la fait.',m:1.3,c:S=>_recent(S)||!!_prog(S)},
  {id:'devoirs',e:'📚',t:'Devoirs puis studio',d:'Les cahiers sur la table, le micro à côté. Les gens de votre âge adorent.',m:1.1,c:_ecole},
  {id:'vacances',e:'🏖',t:'Une journée de vacances',d:'Vacances scolaires : vous trois dehors toute la journée. Moral +.',m:1,c:_vac,fx:_moral},
  {id:'match',e:'⚽',t:'Devant le match des Bleus',d:'Vous trois devant le match, réactions en direct.',m:1.3,c:S=>_periode('2018-06-14','2018-07-15')(S)||_periode('2021-06-11','2021-07-11')(S)||_periode('2022-11-20','2022-12-18')(S)||_periode('2024-06-14','2024-07-14')(S)},
  {id:'jo',e:'🏅',t:'Les JO à la maison',d:'Paris accueille les Jeux : vous suivez les épreuves entre deux sessions.',m:1.1,c:_periode('2024-07-26','2024-08-11')},
  {id:'fdlm',e:'🎶',t:'Fête de la musique',d:'Une enceinte en bas du bloc, vos sons à fond. Le quartier passe.',m:1.4,c:_entre(615,622)},
  {id:'calme',e:'🫶',t:'Moment calme entre vous',d:'Pas de musique : juste vous trois qui rigolez. Le groupe souffle. Énergie +.',m:.8,c:_fatigue,p:1,fx:_energie},
  {id:'tbt2',e:'📼',t:'Avant / maintenant',d:'La première vidéo de L2B à côté d\'aujourd\'hui. Les gens voient le chemin.',m:1.5,c:_ans(3)},
  {id:'projetTT',e:'💽',t:'Teaser du projet',d:'Un montage de tous les sons du projet. Les fans comptent les jours.',m:2,c:_projet,p:3}],
 snap:[
  {id:'rebours',e:'⏳',t:'Story : compte à rebours',d:'« Vendredi minuit » en story. Le quartier attend « {prog} ».',m:1.8,c:_annonce,p:3,non:'Programme d\'abord une sortie (Distrib).'},
  {id:'couplet',e:'🎙',t:'Story : un bout de couplet',d:'10 secondes en cabine. Ça intrigue.',m:1,c:_studio,p:1},
  {id:'soiree',e:'🌙',t:'Story : soirée au quartier',d:'Montrer d\'où vous venez. Moral du groupe +.',m:.8,fx:_moral},
  {id:'minuit',e:'🕛',t:'Story : « c\'est sorti »',d:'Minuit pile, « {sorti} » est en ligne. Le lien en story.',m:1.5,c:S=>S.t-S.derniereSortie<=1,p:3},
  {id:'partage',e:'🔁',t:'Story : repartager les fans',d:'Vous repostez les stories des gens qui écoutent « {sorti} ». Ils se sentent vus.',m:1.2,c:_recent,p:1,fx:_fansPlus(.004)},
  {id:'voiture',e:'🚗',t:'Story : le son dans la voiture',d:'« {pret} » en écoute dans la voiture d\'un grand. Personne ne sait ce que c\'est.',m:1.2,c:_pret},
  {id:'loge',e:'🚪',t:'Story : dans la loge',d:'Avant de monter sur scène à {salle}. Les gens voient l\'envers du décor.',m:1.3,c:_concertBientot,p:2},
  {id:'apres',e:'🌃',t:'Story : après le concert',d:'Le retour en voiture, fatigués mais contents.',m:1.1,c:_concertFait,fx:_moral},
  {id:'sondage',e:'📊',t:'Story : sondage',d:'« Prochain son : mélodie ou kickage ? » Les fans votent.',m:1},
  {id:'question',e:'❓',t:'Story : questions des fans',d:'Vous répondez aux questions. Les gens apprennent à vous connaître.',m:1,r:_unSon},
  {id:'repas',e:'🍽',t:'Story : le repas après le studio',d:'Tous les trois à table après la séance.',m:.8,r:_aStudio,fx:_moral},
  {id:'vue',e:'🏙',t:'Story : la vue depuis le bloc',d:'Le Bois-l\'Abbé de nuit, un son de L2B en fond.',m:.9,r:_unSon},
  {id:'console',e:'🎮',t:'Story : partie de console',d:'Un tournoi entre vous trois. Le perdant paie les boissons.',m:.8,fx:_moral},
  {id:'coiffeur',e:'💈',t:'Story : chez le coiffeur',d:'Coupe fraîche avant les photos. Petit teasing.',m:.9},
  {id:'textes',e:'🖊',t:'Story : écriture en cours',d:'Le téléphone ouvert sur les notes, une phrase floutée.',m:1},
  {id:'beat',e:'🥁',t:'Story : le beat du jour',d:'La prod qui tourne au studio, sans voix. « On pose dessus ? »',m:1,c:_studio},
  {id:'bus',e:'🚌',t:'Story : trajet vers le studio',d:'Le bus, les écouteurs, le trajet. Ça montre la vraie vie.',m:.9,r:_aStudio,c:S=>S.palierStudio>=1&&S.semaine.creneaux>0},
  {id:'college',e:'🏫',t:'Story : sortie des cours',d:'Les trois à la sortie des cours, sac sur le dos. Les gens du quartier reconnaissent.',m:.9,c:_ecole},
  {id:'pluie',e:'🌧',t:'Story : jour de pluie au studio',d:'Dehors il pleut, dedans ça travaille.',m:.9,r:_aStudio,c:_entre(1001,331)},
  {id:'chaleur',e:'🥵',t:'Story : canicule',d:'Ventilateur, fenêtres ouvertes, vous enregistrez quand même.',m:.9,c:_entre(701,820)},
  {id:'nouvelan',e:'🎆',t:'Story : bonne année',d:'Minuit, vous trois, les vœux aux fans.',m:1,c:_entre(1231,103)},
  {id:'certifS',e:'💿',t:'Story : la nouvelle tombe',d:'Le moment où vous apprenez la certif. Vos vraies réactions.',m:1.5,c:_certif,p:2},
  {id:'signS',e:'🤫',t:'Story : « grosse nouvelle bientôt »',d:'Une photo floue d\'un bureau de label. Les fans s\'emballent.',m:1.4,c:_contrat,p:2,une:1},
  {id:'repos',e:'😴',t:'Story : journée off',d:'Pas de studio aujourd\'hui, juste récupérer. Énergie +.',m:.7,c:_fatigue,p:1,fx:_energie},
  {id:'merciS',e:'❤️',t:'Story : merci le quartier',d:'Les grands et les petits du quartier qui soutiennent. Moral +.',m:.9,c:_verdict('HIT','VIRAL'),fx:_moral},
  {id:'projetS',e:'🗓',t:'Story : la date du projet',d:'La date du projet en grand, rien d\'autre.',m:1.7,c:_projet,p:3}]};
function hashTxt(x){let h=0;for(const c of String(x))h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)}
function remplirIdee(S,x){const pr=_prog(S),so=_sorti(S),pt=Object.values(S.titres).find(t=>t.etat==='pret'),c=S.concerts.filter(c=>c.etat==='vente'&&c.t>=S.t).sort((a,b)=>a.t-b.t)[0]||S.concerts.filter(c=>c.etat==='fait').slice(-1)[0];
 const nom=ts=>{const d=ts&&DATA().titres.find(y=>y.id===ts.id);return d?d.titre:'le son'};
 return String(x).replace('{prog}',nom(pr)).replace('{sorti}',nom(so)).replace('{pret}',nom(pt)).replace('{salle}',c?c.salle:'la salle')}
/* les 4 idées de la semaine pour une appli (stables toute la semaine) */
function ideesSemaine(S,type){const L=IDEES[type]||[];S.semaine.idees=S.semaine.idees||{};const deja=S.semaine.idees[type];
 const ok=I=>{try{return (!I.c||I.c(S))&&(!I.r||I.r(S))}catch(e){return false}};
 if(deja&&deja.every(id=>{const I=L.find(x=>x.id===id);return I&&ok(I)}))return deja.map(id=>L.find(x=>x.id===id));
 const vus=S.postsVus||{},recent=I=>vus[type+':'+I.id]!=null&&(I.une||S.t-vus[type+':'+I.id]<8),
  E=L.filter(I=>ok(I)&&(I.p>=3||!recent(I))),h=I=>hashTxt(S.t+type+I.id)%997;
 const ctx=E.filter(I=>I.c).sort((a,b)=>(b.p||0)-(a.p||0)||h(a)-h(b)),gen=E.filter(I=>!I.c).sort((a,b)=>h(a)-h(b));
 const out=ctx.slice(0,3);for(const I of gen.concat(ctx.slice(3))){if(out.length>=4)break;if(!out.includes(I))out.push(I)}
 /* pas assez d'idées fraîches : on reprend celles postées il y a le plus longtemps */
 if(out.length<3){const v=I=>vus[type+':'+I.id]==null?-1:vus[type+':'+I.id];L.filter(I=>ok(I)&&!out.includes(I)&&!(I.une&&vus[type+':'+I.id]!=null)).sort((a,b)=>v(a)-v(b)).slice(0,3-out.length).forEach(I=>out.push(I))}
 S.semaine.idees[type]=out.map(I=>I.id);return out}
function poster(S,type,idee){if(S.semaine.posts[type])return {ok:false,msg:'Déjà posté cette semaine.'};
 const L=IDEES[type]||[],I=L.find(x=>x.id===idee)||ideesSemaine(S,type)[0];if(!I)return {ok:false,msg:'Rien à poster.'};if(I.c&&!I.c(S))return {ok:false,msg:I.non||'Ce post ne colle plus au moment.'};
 S.postsVus=S.postsVus||{};S.postsVus[type+':'+I.id]=S.t;
 S.semaine.posts[type]=1;const k=({insta:1.6,tiktok:2.2,snap:.9}[type]||1)*I.m/1.3;const actu=.25+.75*Math.exp(-(S.t-S.derniereSortie)/6);
 S.buzz=clamp(S.buzz+k*actu*(.7+rnd(S)*.6)*(1-S.buzz/110),0,100);if(I.fx)I.fx(S);
 const base=type==='insta'?S.insta:type==='tiktok'?Math.max(S.tiktok,S.fans*.2):S.fans*.4;S.feed=(S.feed||[]).concat({t:S.t,app:type,txt:remplirIdee(S,I.t),e:I.e,vues:r0(Math.max(12,base*(.15+.25*rnd(S))*I.m))}).slice(-30);S.membres.forEach(m=>m.energie=clamp(m.energie-2,0,100));
 if(type==='insta')S.insta+=r0(S.insta*.004+S.fans*.01);if(type==='tiktok')S.tiktok+=r0(S.fans*.03+30*rnd(S));
 return {ok:true,msg:{insta:'Post Instagram publié.',tiktok:'TikTok publié.',snap:'Story Snapchat publiée.'}[type]}}

/* Vacances : le temps passe plusieurs semaines d'un coup (les sons sortis continuent de rapporter) */
/* Semaines avant que le prochain vrai son de L2B devienne disponible (null s'il n'y en a plus) */
function prochainSon(S){const lim=dateOf(S).getTime()+150*DAY,L=DATA().titres.filter(t=>!t.inedit&&!S.titres[t.id]&&Date.parse(t.date)>lim).map(t=>Date.parse(t.date));
 if(!L.length)return null;return Math.max(1,Math.ceil((Math.min(...L)-lim)/(7*DAY)))}
function vacances(S,n){n=clamp(n|0,1,26);const fin=S.t+n,dans=t=>t>=S.t&&t<fin;
 const s=S.sorties.find(x=>dans(x.t));if(s)return {ok:false,msg:'Une sortie est prévue pendant ces semaines. Pars après.'};
 const c=S.concerts.find(x=>(x.etat==='vente'||x.etat==='invite')&&dans(x.t));if(c)return {ok:false,msg:'Vous avez un concert ('+c.salle.split(' (')[0]+') pendant ces semaines.'};
 if(S.projet&&dans(S.projet.t))return {ok:false,msg:'Ton '+S.projet.type+' sort pendant ces semaines. Repousse-le ou pars moins longtemps.'};
 const f0=S.fans;let st=0,rev=0;
 for(let i=0;i<n;i++){S.membres.forEach(m=>{m.energie=clamp(m.energie+25,0,100);m.moral=clamp(m.moral+5,0,100)});S.semaine.creneaux=0;const r=semaineSuivante(S);st+=r.streams;rev+=r.revenus;S.buzz*=.97}
 journal(S,'Vacances : '+n+' semaines loin du studio.');
 return {ok:true,n,streams:st,revenus:rev,fans:S.fans-f0}}
function repos(S){if(S.semaine.repos)return {ok:false,msg:'Déjà au repos cette semaine.'};S.semaine.repos=1;S.membres.forEach(m=>{m.energie=clamp(m.energie+30,0,100);m.moral=clamp(m.moral+6,0,100)});S.buzz*=.96;S.semaine.creneaux=0;return {ok:true,msg:'Semaine off : le groupe recharge.'}}

/* ---------- Concerts ---------- */
function fansIDF(S){return S.fans*.36}  // réglage : part des fans en Île-de-France
function demande(S,salle,prix){const ref=salle.jauge<500?15:salle.jauge<2000?28:salle.jauge<8000?42:62;
 /* lassitude : les mêmes fans ne reviennent pas chaque mois (billets vendus en IDF sur 26 semaines) */
 return fansIDF(S)*.22*Math.pow(ref/prix,1.3)*(0.6+S.buzz/100)*lassitude(S).f*echelle(S,salle).f}
/* échelle des salles : le public suit un groupe qui a déjà rempli une salle au moins un tiers aussi grande (on ne passe pas de l'Olympia au Stade de France) */
function echelle(S,salle){const best=S.concerts.filter(c=>c.etat==='fait'&&!c.cachet&&c.jauge&&c.vendus/c.jauge>=.8).reduce((a,c)=>Math.max(a,c.jauge/(c.soirs||1)),400);const lim=best*3.2;return {best,lim,f:salle.jauge<=lim?1:Math.pow(lim/salle.jauge,1.5)}}
function lassitude(S){const recents=S.concerts.filter(c=>c.etat==='fait'&&!c.cachet&&S.t-c.t<26).reduce((a,c)=>a+c.vendus,0);return {recents,f:Math.exp(-recents/Math.max(1,fansIDF(S)*.12))}}
/* Billetterie : TVA 5,5 %, Sacem spectacle 8,8 %, taxe CNM 3,5 % (taux officiels) ; le reste paie la salle et la prod */
const NET_BILLET=(1/1.055)*(1-.088-.035);
/* soirs : 1 à 3 dates d'affilée dans la même salle (comme les doubles Bercy) ; la demande ne double pas, on vend juste plus de places */
function reserver(S,{salle,semaines,prix,soirs}){const sa=DATA().salles.find(x=>x.nom===salle);if(!sa)return {ok:false,msg:'Salle inconnue.'};soirs=clamp(Math.round(soirs||1),1,3);{const r=sa.jauge<500?15:sa.jauge<2000?28:sa.jauge<8000?42:62,P=[r*.7|0,r,r*1.3|0],v=+prix||r;prix=P.reduce((a,x)=>Math.abs(x-v)<Math.abs(a-v)?x:a,r)}semaines=Math.round(semaines||8);
 semaines=clamp(semaines||8,4,52);
 if(sa.ete){const m=vendredi(S,S.t+semaines).getUTCMonth();if(m<4||m>8)return {ok:false,msg:'Le Stade de France n\'accueille des concerts qu\'entre mai et septembre. Choisis une date en été.'}}const coutT=r0(sa.cout_estime*soirs*(soirs>1?.92:1)),acompte=r0(coutT*.3);
 if(S.concerts.filter(c=>c.etat==='vente'&&c.t>=S.t).length>=3)return {ok:false,msg:'Déjà 3 dates en vente : attends qu\'un concert soit passé avant d\'en poser une autre.'};if(S.groupe<acompte)return {ok:false,msg:'Il faut un acompte de '+acompte+' € (30 % du coût estimé).'};
 payer(S,'groupe','Acompte · '+sa.nom,-acompte);
 S.concerts.push({salle:sa.nom,jauge:sa.jauge*soirs,soirs,cout:coutT,paye:acompte,prix,t:S.t+semaines,annonce:S.t,vendus:0,etat:'vente'});
 S.buzz=clamp(S.buzz+Math.min(12,sa.jauge/2000+2),0,100);
 return {ok:true,msg:(soirs>1?soirs+' dates posées : ':'Date posée : ')+sa.nom+', '+libSemaine(S,S.t+semaines)+'.'}}

/* ---------- Offres (labels, scènes, médias) ---------- */
function repondre(S,id,accepte,contre){const o=S.offres.find(x=>x.id===id);if(!o)return {ok:false};S.offres=S.offres.filter(x=>x!==o);
 if(!accepte){journal(S,'Offre refusée : '+o.titre);return {ok:true,msg:'Refusé.'}}
 if(o.type==='label'){let av=o.avance,pa=o.part;
  if(contre){contre={avance:Math.min(Math.round(o.avance*1.5),Math.max(o.avance,+contre.avance||0)),part:Math.min(.6,o.part+.05,Math.max(o.part,+contre.part||0))};const lev=clamp(S.buzz/100+Math.log10(Math.max(10,S.fans))/7,0,1.5);const exige=(contre.avance/o.avance-1)*.6+(contre.part/o.part-1);
   if(rnd(S)<clamp(.9-exige*1.4+lev*.3,.05,.95)){av=contre.avance;pa=contre.part;msg(S,o.de,'Ok pour vos conditions. On signe.')}
   else{journal(S,o.de+' a refusé la contre-proposition.');msg(S,o.de,'On ne peut pas aller jusque-là. L\'offre initiale tient encore une semaine.');msg(S,'KLN','La VAR est négative pour la contre-proposition. Leur offre de base tient encore une semaine.');o.id=id+'b';o.expire=S.t+1;S.offres.push(o);return {ok:true,msg:'Contre-proposition refusée.'}}}
  S.contrat={label:o.de,type:o.contrat,avance:av,part:pa,recoup:av,debut:S.t,fin:S.t+o.duree*52};
  if(av)payer(S,'groupe','Avance · '+o.de,av);journal(S,'Signature chez '+o.de+' ('+o.contrat+', '+r0(pa*100)+' %, avance '+r0(av)+' €).',o.reel);
  if(o.de==='172 Records'||o.de==='O-Vnee Music x 172 Records')S.palierStudio=Math.max(S.palierStudio,2);
  return {ok:true,msg:'Contrat signé.'}}
 if(o.type==='producteur'){S.producteurs.push(o.nom);journal(S,o.nom+' rejoint l\'équipe.',o.reel);return {ok:true,msg:o.nom+' est dans l\'équipe.'}}
 if(o.type==='scene'){S.concerts.push({salle:o.salle,jauge:o.jauge,cout:0,paye:0,prix:0,cachet:o.cachet,t:S.t+o.dans,vendus:o.jauge,etat:'invite'});if(o.premiere)S.concerts[S.concerts.length-1].premiere=o.premiere;return {ok:true,msg:'Date ajoutée à l\'agenda.'}}
 /* plus de journée libre : le tournage est calé la semaine prochaine (au lieu de redemander l'offre en boucle) */
 if(o.type==='video'){if(S.semaine.creneaux<1){S.tournages=(S.tournages||[]).concat([o]);journal(S,'Tournage calé la semaine prochaine : '+o.de+'.');return {ok:true,msg:'Accepté. Plus de journée libre cette semaine : le tournage est calé la semaine prochaine (il prendra une journée).'}}tourner(S,o);return {ok:true,msg:'Tournage fait : la vidéo sort cette semaine.'}}
 if(o.type==='feat'){S.featPret={nom:o.de};journal(S,'Feat prévu avec '+o.de+' (simulé).');return {ok:true,msg:o.de+' posera sur votre prochain son.'}}
 if(o.type==='media'){S.buzz=clamp(S.buzz+o.buzz,0,100);S.fans+=r0(o.fans);S.membres.forEach(m=>m.energie=clamp(m.energie-6,0,100));journal(S,o.titre,o.reel);return {ok:true,msg:'Fait. Gros coup de projecteur.'}}
 return {ok:true}}

function tourner(S,o){S.semaine.creneaux=Math.max(0,S.semaine.creneaux-1);S.buzz=clamp(S.buzz+o.buzz,0,100);S.fans+=r0(o.fans);S.insta+=r0(o.fans*.5);S.yt=r0(S.yt+o.fans*.3);S.membres.forEach(m=>{m.energie=clamp(m.energie-8,0,100);m.moral=clamp(m.moral+5,0,100)});journal(S,'Vidéo avec '+o.titre.replace(' veut tourner ',' : ').replace(' avec L2B.',''),true);notif(S,'messages',o.de,'La vidéo est en ligne. Les commentaires s\'enflamment.')}
/* ---------- SEMAINE SUIVANTE ---------- */
/* ---------- Agenda des concurrents : comme dans la vraie vie, ils teasent leurs sorties 2 à 4 semaines avant.
   Artistes réels du classement, dates de sortie inventées pour le jeu. ---------- */
const MOISP=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'],venTxt=(S,t)=>{const v=vendredi(S,t);return 'vendredi '+v.getUTCDate()+' '+MOISP[v.getUTCMonth()]};
function rivalDu(S,t){return (S.rivaux||[]).find(r=>r.t===t)||null}
/* Les autres artistes : uniquement leurs VRAIES sorties (titres et dates réels, Deezer), annoncées 2 à 4 semaines avant */
const semDe=d=>Math.round((Date.parse(d)-Date.parse(DATA().debut))/(7*DAY)-4/7);
function majRivaux(S){const C=DATA().concurrents.slice(0,25),R=DATA().sorties_rivaux||[];S.rivaux=(S.rivaux||[]).filter(r=>r.t>=S.t);S.rivVus=S.rivVus||[];
 if(S.t<3)return;
 const a=iso(new Date(dateOf(S).getTime()+14*DAY)),b=iso(new Date(dateOf(S).getTime()+31*DAY));
 const L=R.filter(x=>x[0]>=a&&x[0]<=b&&!S.rivVus.includes(x[0]+x[1]+x[3]));if(!L.length)return;
 /* les albums et EP sont toujours annoncés ; les singles, seulement de temps en temps (sinon trop de notifs) */
 const gros=L.filter(x=>x[2]!=='s'),pris=gros.length?gros.slice(0,2):(rnd(S)<.2+Math.min(.2,S.buzz/250)?[L[Math.floor(rnd(S)*L.length)]]:[]);
 L.filter(x=>x[2]==='s').forEach(x=>{if(!pris.includes(x))S.rivVus.push(x[0]+x[1]+x[3])});
 pris.forEach(x=>{S.rivVus.push(x[0]+x[1]+x[3]);const t=semDe(x[0]),i=Math.max(0,C.findIndex(c=>c.nom===x[1])),album=x[2]!=='s';if(t<=S.t||rivalDu(S,t))return;
  S.rivaux.push({t,nom:x[1],titre:x[3],type:x[2]==='a'?'album':x[2]==='e'?'EP':'son',poids:clamp(.4+.45*(1-i/C.length)+(album?.15:0),.3,1),reel:true});
  notif(S,'agenda',x[1],'sort '+(x[2]==='a'?'son album':x[2]==='e'?'son EP':'son nouveau son')+' « '+x[3]+' » le '+new Date(x[0]).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})+' (vraie sortie). Évite de sortir la même semaine.')});
 if(S.rivVus.length>400)S.rivVus=S.rivVus.slice(-400)}
/* ---------- Projets : EP (4 sons) et album (8 sons), annoncés à l'avance ---------- */
const PROJ={EP:{min:4,f:1.15,buzz:10,fans:.03,sortis:3},Album:{min:8,f:1.3,buzz:18,fans:.06,sortis:6}};
/* Vrais sons de L2B qu'on peut avoir prêts pour un projet qui sort dans `semaines` (déjà prêts + ceux qui arrivent d'ici là) */
function sonsPourProjet(S,semaines){const lim=dateOf(S).getTime()+((semaines||0)*7+150)*DAY;
 return DATA().titres.filter(t=>!t.inedit&&Date.parse(t.date)<=lim&&(!S.titres[t.id]||S.titres[t.id].etat==='pret'||S.titres[t.id].etat==='studio')).length}
const DUREES=[4,6,8,12,16];
function projetsDispos(S){const n=Object.values(S.titres).filter(t=>t.etat==='sorti').length;return Object.keys(PROJ).filter(k=>n>=PROJ[k].sortis&&sonsPourProjet(S,DUREES[DUREES.length-1])>=PROJ[k].min)}
function annoncerProjet(S,{type,semaines,nom}){const P=PROJ[type];if(!P)return {ok:false,msg:'Type inconnu.'};
 if(S.projet)return {ok:false,msg:'Un projet est déjà annoncé.'};
 if(!projetsDispos(S).includes(type))return {ok:false,msg:'Il faut d\'abord '+P.sortis+' sons sortis pour annoncer un '+type+'.'};
 semaines=clamp(semaines||6,3,16);{const n=sonsPourProjet(S,semaines);if(n<P.min)return {ok:false,msg:'Pas assez de vrais sons de L2B d\'ici là ('+n+' sur '+P.min+'). Choisis une date plus lointaine.'}}nom=String(nom||'').trim().slice(0,40)||(type+' '+((S.projets||[]).length+1));
 S.projet={type,nom,t:S.t+semaines,annonce:S.t,singles:0,reports:0};S.buzz=clamp(S.buzz+3,0,100);
 journal(S,'Annonce : '+type+' « '+nom+' » pour '+venTxt(S,S.projet.t)+'.');
 return {ok:true,msg:type+' « '+nom+' » annoncé pour '+venTxt(S,S.projet.t)+'.'}}
function annulerProjet(S){if(!S.projet)return {ok:false,msg:'Aucun projet annoncé.'};const P=S.projet;S.projet=null;S.buzz=clamp(S.buzz-3,0,100);journal(S,P.type+' « '+P.nom+' » annulé.');return {ok:true,msg:P.type+' annulé. Tes sons prêts restent dispo.'}}
function repousserProjet(S){if(!S.projet)return {ok:false,msg:'Aucun projet annoncé.'};S.projet.t++;S.projet.reports++;S.buzz=clamp(S.buzz-2,0,100);
 return {ok:true,msg:'Repoussé au '+venTxt(S,S.projet.t)+'. Les fans râlent un peu.'}}
function rappelProjet(S){const P=S.projet;if(!P)return;const d=P.t-S.t,manque=PROJ[P.type].min-Object.values(S.titres).filter(t=>t.etat==='pret').length;
 if(d===2&&manque>0)msg(S,'KLN','Le '+P.type+' sort dans deux semaines et il manque '+manque+' son'+(manque>1?'s':'')+' 😬 Faut aller au studio.');
 if(d===1)notif(S,'agenda',P.type+' « '+P.nom+' »','sort vendredi prochain.'+(manque>0?' Il manque encore '+manque+' son'+(manque>1?'s':'')+' prêt'+(manque>1?'s':'')+'.':' Tout est prêt.'))}
function sortieProjet(S){const P=S.projet;if(!P||P.t!==S.t)return;const D=DATA(),C=PROJ[P.type];
 const prets=Object.values(S.titres).filter(t=>t.etat==='pret').sort((a,b)=>b.q-a.q).slice(0,P.type==='Album'?14:6);
 if(prets.length<C.min){const m=C.min-prets.length;P.t++;P.reports++;S.buzz=clamp(S.buzz-4,0,100);S.membres.forEach(x=>x.moral=clamp(x.moral-5,0,100));
  if(P.reports>=6){S.projet=null;S.buzz=clamp(S.buzz-6,0,100);journal(S,P.type+' « '+P.nom+' » annulé : trop de retards.');msg(S,'iDS','Frérot on annule le '+P.type+', ça fait trop de fois qu\'on repousse 😔 Les sons prêts restent, on fera mieux la prochaine fois ⭕️');return}
  msg(S,'iDS','Frérot le '+P.type+' devait sortir et il manque '+m+' son'+(m>1?'s':'')+' 😭 On repousse d\'une semaine, les gens attendent ⭕️');return}
 const hype=Math.max(.55,1+.04*Math.min(8,S.t-P.annonce)+.06*Math.min(3,P.singles)-.05*P.reports),rv=rivalDu(S,S.t),f=C.f*hype/(1+.06*prets.length);
 prets.forEach(ts=>{const t=D.titres.find(y=>y.id===ts.id);ts.opts={clip:'Pas de clip',teaser:true,projet:f,clash:rv?rv.poids:0};
  const p=calculPic(S,t,ts,ts.opts);Object.assign(ts,{etat:'sorti',sortie:S.t,peak:p.peak,fan:p.fan,disc:p.disc,a:p.a,viral:p.viral,v:p.v,r:p.r,hist:[],total:0,yt:0,rival:rv&&rv.nom,certif:0,projet:P.nom,surprise:p.surprise});S.sorties.push({t:S.t,id:ts.id})});
 S.buzz=clamp(S.buzz+C.buzz,0,100);S.fans=r0(S.fans*(1+C.fans));S.derniereSortie=S.t;S.membres.forEach(x=>x.moral=clamp(x.moral+10,0,100));
 S.projets=(S.projets||[]).concat({nom:P.nom,type:P.type,t:S.t,n:prets.length});S.projet=null;
 journal(S,P.type+' « '+P.nom+' » : '+prets.length+' sons sortis d\'un coup.');notif(S,'streams',P.type+' « '+P.nom+' »','est en ligne : '+prets.length+' sons.');
 if(rv)msg(S,'DA',rv.nom+' est sorti le même vendredi que votre '+P.type+'. Les deux sont comparés partout.')}

/* ---------- Top France (Spotify) de la semaine : artistes réels, chiffres simulés par le jeu ---------- */
/* Top France à la date du jeu : on part de la popularité réelle d'aujourd'hui, puis
   - un artiste n'existe pas avant ses débuts (1re vraie sortie Deezer, ou début de carrière approximatif pour ceux déjà installés en 2017 / non suivis) ;
   - il monte sur ~2 ans après ses débuts ; les anciens pèsent plus en 2017-2021 ;
   - il est plus haut quand il vient de sortir des sons (vraies sorties datées). Classement simulé. */
const DEBUTS={Ninho:'2016-01',Damso:'2015-01',PLK:'2016-01',PNL:'2015-01',Niska:'2015-01','Aya Nakamura':'2016-01',SCH:'2015-01',Nekfeu:'2013-01','The Weeknd':'2012-01',Lomepal:'2016-01',Hamza:'2015-01','David Guetta':'2002-01','Ed Sheeran':'2011-01','Imagine Dragons':'2012-01','Dua Lipa':'2016-01',Angèle:'2018-01',Leto:'2018-06',"Heuss L'enfoiré":'2018-06',RK:'2018-06',OBOY:'2019-01',Gambi:'2019-06','Billie Eilish':'2019-01',Bouss:'2022-06',Theodora:'2023-06'};
let _sorA=null;
function sortiesArtiste(){if(_sorA)return _sorA;_sorA={};(DATA().sorties_rivaux||[]).forEach(x=>{(_sorA[x[1]]=_sorA[x[1]]||[]).push(x)});Object.values(_sorA).forEach(l=>l.sort((a,b)=>a[0]<b[0]?-1:1));return _sorA}
function debutArtiste(nom){const l=sortiesArtiste()[nom];let d=DEBUTS[nom]||(l&&l[0][0]);if(!d)return '2010-01';if(!DEBUTS[nom]&&d<='2017-12-31')d='2016-01';return d}
function poidsEpoque(nom,d){const db=debutArtiste(nom);if(db>d)return 0;
 const mois=(Date.parse(d)-Date.parse(db))/(30.4*DAY),yr=+d.slice(0,4)+ +d.slice(5,7)/12,
  monte=clamp(.25+.75*mois/24,.25,1),ancien=db<'2017'?1+.6*clamp((2022-yr)/5,0,1):1,
  l=sortiesArtiste()[nom],t0=d,t4=iso(new Date(Date.parse(d)-120*DAY)),t3=iso(new Date(Date.parse(d)-21*DAY));
 let act=.9,ti=null;if(l){const r=l.filter(x=>x[0]>t4&&x[0]<=t0);act=.75+.12*Math.min(r.length,4)+(r.some(x=>x[0]>t3)?.3:0);const z=r[r.length-1];if(z&&z[0]>iso(new Date(Date.parse(d)-70*DAY)))ti=z[3].replace(/\s*[([](feat|ft)\.?[^)\]]*[)\]]/ig,'').trim()||null}
 return {w:monte*ancien*act,ti}}
function classement(S){const D=DATA(),mk=marche(S),rv=rivalDu(S,S.t),sp=(D.plateformes.find(p=>p.id==='spotify')||{part:.42}).part,dj=iso(dateOf(S));
 const C=D.concurrents.slice(0,40).map(c=>({c,p:poidsEpoque(c.nom,dj)})).filter(x=>x.p);
 const L=C.map(({c,p})=>{const sort=rv&&rv.nom===c.nom;return {n:c.nom,ti:sort?(rv.titre||(rv.type==='album'?'Nouvel album':'Nouveau son')):(p.ti||'Titre du moment'),s:r0(c.streams/416*.7*mk*p.w*(.7+rnd(S)*.6)*(sort?2.6:1))}});
 Object.values(S.titres).filter(t=>t.etat==='sorti'&&t.hist&&t.hist.length).forEach(t=>{const d=D.titres.find(x=>x.id===t.id);L.push({n:'L2B',ti:d?d.titre:'?',s:r0(t.hist[t.hist.length-1]*sp),moi:1})});
 L.sort((a,b)=>b.s-a.s);let r=L.findIndex(x=>x.moi)+1;if(r>C.length)r=0;  /* sous le dernier artiste suivi : hors classement */S.top={t:S.t,L:L.slice(0,20),rang:r||null};
 if(r){const av=S.rangMax||999;S.rangMax=Math.min(av,r);const P=[[1,'NUMÉRO 1 en France sur Spotify ! 🥇',15],[3,'dans le top 3 France',8],[10,'dans le top 10 France',5],[20,'dans le top 20 France',3],[50,'dans le top 50 France',2]].find(x=>r<=x[0]&&av>x[0]);
  if(P){notif(S,'streams','Top France',(P[0]===1?'L2B est ':'L2B entre ')+P[1]+' avec « '+L[r-1].ti+' ».');journal(S,'Top France : '+(P[0]===1?'n°1':'top '+P[0])+' avec « '+L[r-1].ti+' ».');S.buzz=clamp(S.buzz+P[2],0,100)}}}
/* ---------- Défis de la semaine : petits objectifs, petites récompenses ---------- */
const DEFIS=[
 {id:'studio2',t:'Faire 2 journées de studio',ok:S=>(S.semaine.studio||0)>=2,c:S=>S.semaine.creneaux>=2,r:{moral:5},rl:'moral du groupe +'},
 {id:'post2',t:'Poster sur 2 réseaux',ok:S=>Object.keys(S.semaine.posts).length>=2,r:{buzz:2},rl:'buzz +'},
 {id:'tiktok',t:'Poster un extrait sur TikTok',ok:S=>!!S.semaine.posts.tiktok,c:S=>Object.values(S.titres).some(t=>t.etat==='pret'||t.etat==='programme'),r:{buzz:3},rl:'buzz +'},
 {id:'sortie',t:'Programmer une sortie',ok:S=>S.sorties.some(x=>x.t===S.t),c:S=>Object.values(S.titres).some(t=>t.etat==='pret')&&S.t-S.derniereSortie>=2,r:{fans:.01},rl:'+1 % de fans'},
 {id:'fort',t:'Amener un son au niveau « Fort »',ok:S=>Object.values(S.titres).some(t=>(t.etat==='pret'||t.etat==='programme')&&t.q>=65),c:S=>S.semaine.creneaux>=1&&!Object.values(S.titres).some(t=>t.etat==='pret'&&t.q>=65),r:{argent:200},rl:'200 € (prime du DA)'},
 {id:'date',t:'Poser une date de concert',ok:S=>S.concerts.some(c=>c.annonce===S.t),c:S=>S.fans>1500&&!S.concerts.some(c=>c.etat==='vente'),r:{buzz:2},rl:'buzz +'},
 {id:'insta',t:'Annoncer une sortie sur Instagram',ok:S=>!!S.semaine.posts.insta,c:S=>S.sorties.some(x=>x.t>=S.t),r:{fans:.005},rl:'fans +'}];
function tirerDefis(S){const L=DEFIS.filter(d=>!d.c||d.c(S));const out=[];while(out.length<2&&L.length){const i=Math.floor(rnd(S)*L.length);out.push(L.splice(i,1)[0].id)}S.semaine.defis=out}
function defisEtat(S){return (S.semaine.defis||[]).map(id=>{const d=DEFIS.find(x=>x.id===id);return d&&{id,t:d.t,rl:d.rl,fait:!!d.ok(S)}}).filter(Boolean)}
function payerDefis(S){defisEtat(S).filter(d=>d.fait).forEach(x=>{const d=DEFIS.find(y=>y.id===x.id),r=d.r;
 if(r.moral)S.membres.forEach(m=>m.moral=clamp(m.moral+r.moral,0,100));if(r.buzz)S.buzz=clamp(S.buzz+r.buzz,0,100);if(r.fans)S.fans=r0(S.fans*(1+r.fans));if(r.argent)payer(S,'groupe','Prime du DA (défi réussi)',r.argent);
 notif(S,'agenda','Défi réussi','« '+d.t+' » : '+d.rl+'.');S.defisFaits=(S.defisFaits||0)+1})}

function semaineSuivante(S){
 S.notifs=[];S.nfVus=0;majPalier(S);payerDefis(S);const D=DATA(),PL=D.platforms||D.plateformes;
 /* 1. Sorties de vendredi */
 S.sorties.filter(x=>x.t===S.t).forEach(x=>{const t=D.titres.find(y=>y.id===x.id),ts=S.titres[x.id];
  const rv=rivalDu(S,S.t),rival=rv&&{nom:rv.nom};ts.opts.clash=rv?rv.poids:0;if(S.projet&&S.t<S.projet.t)S.projet.singles++;
  ts.att=attendu(S);ts.aRef=(S.aHist||[]).length>=2?refA(S):0;ts.gap=S.t-S.derniereSortie;const p=calculPic(S,t,ts,ts.opts);S.aHist=(S.aHist||[]).concat([p.a]).slice(-4);Object.assign(ts,{etat:'sorti',sortie:S.t,peak:p.peak,fan:p.fan,disc:p.disc,a:p.a,viral:p.viral,v:p.v,r:p.r,hist:[],total:0,yt:0,rival:rival&&rival.nom,certif:0,surprise:p.surprise});
  S.derniereSortie=S.t;notif(S,'streams',t.titre,'est en ligne. Les premiers chiffres arrivent.');
  if(rival)msg(S,'DA',rival.nom+' est sorti le même vendredi, comme il l\'avait teasé. Ça va piquer la première semaine.');
 });
 sortieProjet(S);
 /* 2. Écoutes de la semaine (toutes plateformes) */
 let sem=0,ytv=0,nouveaux=0;
 const sortis=Object.values(S.titres).filter(x=>x.etat==='sorti');
 /* Écoute du catalogue par les fans : plus il y a de sons, plus ils écoutent (réglage : jusqu'à 10 écoutes/fan/semaine) */
 const catalogue=S.fans*4*Math.min(1,sortis.length/18);
 const poids=sortis.map(ts=>(.01+Math.pow(ts.a,4)+(ts.viral?1:0))*(1+2*Math.exp(-(S.t-ts.sortie)/20))),somme=poids.reduce((a,b)=>a+b,0)||1;
 sortis.forEach((ts,i)=>{const w=S.t-ts.sortie;
  let disc=ts.disc*Math.pow(ts.r,w);
  if(ts.viral){const g=w<2?.5+w*.5:w<8?1.4-(w-2)*.07:1*Math.pow(.85,w-8);disc+=Math.min(ts.disc*(ts.v-1),6.5e6*marche(S))*g}
  const bump=ts.fan*Math.pow(.55,w),cat=catalogue*poids[i]/somme;
  let s=r0((disc+bump+cat)*(.92+rnd(S)*.16));
  ts.hist.push(s);ts.total+=s;const y=r0(s*ytRatio(S)*(w===0?1.4:1)*(ts.opts&&ts.opts.clip==='Pas de clip'?.3:1));ts.yt+=y;sem+=s;ytv+=y;
  nouveaux+=disc*.0013*(.5+ts.a);
  const eq=ts.total*.8;const c=D.certifs.single;const niv=c.filter(z=>eq>=z[1]).length;
  if(niv>ts.certif){ts.certif=niv;const t=D.titres.find(z=>z.id===ts.id);S.certifs.push({t:S.t,titre:t.titre,niveau:c[niv-1][0]});
   notif(S,'streams','SNEP',t.titre+' est certifié single de '+c[niv-1][0].toLowerCase()+' !');journal(S,t.titre+' : single de '+c[niv-1][0].toLowerCase()+'.');S.buzz=clamp(S.buzz+6*niv,0,100);S.membres.forEach(m=>m.moral=clamp(m.moral+10,0,100))}
 });
/* 2 bis. EP et albums : ventes (1 vente = 1 500 écoutes de ses sons, règle SNEP) + CD, vinyles et téléchargements, certifications d'album */
 (S.projets||[]).forEach(P=>{const w=S.t-P.t;if(w<0)return;const sons=sortis.filter(ts=>ts.projet===P.nom),st=sons.reduce((a,ts)=>a+(ts.hist[ts.hist.length-1]||0),0);
  const phys=r0(S.fans*(P.type==='Album'?.035:.015)*Math.pow(.62,w)*(.9+rnd(S)*.2));  // réglage : achats des fans, surtout la 1re semaine
  P.ventes=(P.ventes||0)+st/D.certifs.stream_par_vente+phys;P.phys=(P.phys||0)+phys;
  if(phys>0)payer(S,'groupe','Ventes CD, vinyles, téléchargements · '+P.nom+' ('+phys+')',phys*(S.contrat?4:7));  // réglage : part du groupe par exemplaire
  const C=D.certifs.album,niv=C.filter(z=>P.ventes>=z[1]).length;
  if(niv>(P.certif||0)){P.certif=niv;const n=C[niv-1][0];S.certifs.push({t:S.t,titre:P.nom,niveau:n,album:true});S.buzz=clamp(S.buzz+5+3*niv,0,100);S.fans=r0(S.fans*1.02);
   S.membres.forEach(m=>m.moral=clamp(m.moral+12,0,100));payer(S,'groupe','Prime de certification · '+P.nom,(S.contrat?1500:800)*niv);
   notif(S,'streams','SNEP',P.type+' « '+P.nom+' » certifié '+n.toLowerCase()+' ! ('+Math.round(P.ventes).toLocaleString('fr-FR')+' ventes)');journal(S,P.type+' « '+P.nom+' » : '+n.toLowerCase()+'.');
   msg(S,'KLN',niv>=5?'UN PROJET DIAMANT FRÉROT 💎🐐':'Projet '+n.toLowerCase()+' frérot 🐐 On l\'a fait ensemble.')}});
 /* 3. Argent : chaque écoute est payée au taux de sa plateforme ; une partie est gratuite et paie ~4× moins */
 const parPF=PL.map(p=>({id:p.id,nom:p.nom,streams:r0(sem*p.part),eur:sem*p.part*((1-D.part_gratuit)+D.part_gratuit*D.facteur_gratuit)*p.eur_1000/1000}));
 let brut=parPF.reduce((s,p)=>s+p.eur,0),net;
 if(S.contrat){const part=brut*S.contrat.part;if(S.contrat.recoup>0){const r=Math.min(S.contrat.recoup,part);S.contrat.recoup-=r;net=part-r}else net=part}
 else net=brut*.9;  // distributeur numérique : ~10 % (réglage)
 const yt=ytv*D.youtube_eur_1000_vues/1000;
 if(net>.5)payer(S,'groupe','Streams · '+(S.contrat?S.contrat.label:'distributeur'),net);
 if(yt>.5)payer(S,'groupe','YouTube · publicités',yt);
 /* plus de commission manager : tout l'argent reste au groupe */
 /* Chaque mois : comptable dès que ça rapporte, et versement aux membres d'une part des revenus du mois */
 if(S.t%4===3){const mois=S.hist.slice(-4).reduce((a,h)=>a+h.revenus,0);if(mois>2000)payer(S,'groupe','Comptable',-180);
  /* versement aux membres : 30 % des revenus du mois seulement, et jamais en dessous de 15 000 € sur le compte */
  const v=r0(Math.min(mois*.4,Math.max(0,S.groupe-15000)));if(v>50){payer(S,'groupe','Versement aux membres (40 % des revenus du mois)',-v);notif(S,'banque','Banque','Versement du mois aux membres : '+v+' € (40 % des revenus).')}}
 /* 4. Fans, buzz, abonnés */
 const fansAv=S.fans;const FANS_MAX=1.1e6;S.fans=r0(S.fans*.996+(nouveaux+S.buzz*.25)*Math.pow(Math.max(0,1-S.fans/FANS_MAX),2));S.buzz=clamp(S.buzz*.88+Math.log10(1+sem)*.3,0,100);
 S.yt=r0(S.yt+ytv*.0016);S.insta=r0(S.insta+(S.fans-fansAv)*.35+S.buzz*.5);
 /* 5. Concerts : ventes et soirées */
 S.concerts.filter(c=>c.etat==='vente').forEach(c=>{const sa=D.salles.find(x=>x.nom===c.salle);const restant=c.t-S.t;const d=demande(S,sa,c.prix);
  c.vendus=r0(Math.min(c.jauge,c.vendus+Math.max(0,d-c.vendus)*(restant<=1?.6:.22)))});
 S.concerts.filter(c=>c.t===S.t&&(c.etat==='vente'||c.etat==='invite')).forEach(c=>{
  if(c.etat==='invite'){payer(S,'groupe','Cachet · '+c.salle,c.cachet||0);S.fans+=r0(c.jauge*.04);S.buzz=clamp(S.buzz+8,0,100);c.etat='fait';journal(S,(c.premiere?'Première partie de '+c.premiere+' · ':'')+c.salle,!!c.premiere);
   S.membres.forEach(m=>{m.energie=clamp(m.energie-20,0,100);m.niveau+=1.2;m.moral=clamp(m.moral+8,0,100)});notif(S,'agenda',c.salle,'Concert fait. Le public a kiffé.');return}
  const rec=c.vendus*c.prix*NET_BILLET,merch=c.vendus*D.merch_par_spectateur*.4,reste=c.cout-c.paye;
  payer(S,'groupe','Billetterie · '+c.salle+' ('+c.vendus+' billets)',rec);payer(S,'groupe','Merch · '+c.salle,merch);payer(S,'groupe','Solde salle, son, sécurité · '+c.salle,-reste);
  const plein=c.vendus/c.jauge;c.etat='fait';S.fans+=r0(c.vendus*.08);S.buzz=clamp(S.buzz+(plein>.95?14:plein>.7?6:-4),0,100);
  S.membres.forEach(m=>{m.energie=clamp(m.energie-25-((c.soirs||1)-1)*10,0,100);m.niveau+=1.5*(c.soirs||1);m.moral=clamp(m.moral+(plein>.8?12:-8),0,100)});
  journal(S,c.salle+((c.soirs||1)>1?' ('+c.soirs+' soirs)':'')+' : '+c.vendus+' / '+c.jauge+(plein>=.999?' (complet)':''));notif(S,'agenda',c.salle,((c.soirs||1)>1?c.soirs+' soirs, ':'')+c.vendus+' personnes. '+(plein>=.999?'COMPLET.':r0(plein*100)+' % de remplissage.'))});
 /* 6. Membres */
 /* récupération : un peu chaque semaine, et 6 d'énergie en plus par jour laissé libre (une semaine sans rien faire repose vraiment) */
 const vac=enVacances(S),libres=clamp(S.semaine.creneaux|0,0,7);S.recup=libres*6;S.membres.forEach(m=>{m.energie=clamp(m.energie+(vac?14:9)+libres*6,0,100);m.moral=clamp(m.moral+(m.energie<30?-4:1)+(sem>attendu(S)?1:0),0,100);m.niveau=clamp(m.niveau+.08,0,100)});
 /* 7. Opportunités réelles et offres */
 opportunites(S);S.offres=S.offres.filter(o=>o.expire>S.t);
 /* 8. Bilan, historique, temps */
 const sp=parPF.find(p=>p.id==='spotify').streams;
 S.hist.push({t:S.t,streams:sem,yt:ytv,revenus:eur(net+yt),fans:S.fans,buzz:r0(S.buzz),spotify:sp,pf:parPF.map(p=>p.streams)});
 S.auditeurs=r0(S.hist.slice(-4).reduce((s,h)=>s+h.spotify,0)/8);  // réglage : ~8 écoutes par auditeur et par mois
 classement(S);
 const limAvant=dateOf(S).getTime()+150*DAY;
 S.t++;S.semaine={creneaux:creneaux(S),posts:{},actions:[]};
 /* nouveaux vrais sons qui deviennent disponibles au studio cette semaine : le groupe prévient */
 {const limApres=dateOf(S).getTime()+150*DAY,nv=DATA().titres.filter(t=>!t.inedit&&!S.titres[t.id]&&Date.parse(t.date)>limAvant&&Date.parse(t.date)<=limApres);
  if(nv.length){const n=nv.map(t=>'« '+t.titre+' »').slice(0,3).join(', ');msg(S,'iDS','Frérot on a '+(nv.length>1?'des nouveaux sons':'un nouveau son')+' : '+n+'. On va au studio ? ⭕️')}}if(S.tournages&&S.tournages.length){S.tournages.forEach(o=>tourner(S,o));S.tournages=[]}majRivaux(S);rappelProjet(S);tirerDefis(S);
 if(S.t%4===0&&rnd(S)<.5)petitMessage(S);
 return {streams:sem,yt:ytv,revenus:net+yt,fans:S.fans-fansAv,parPF};
}

/* Messages du quotidien dans le style public des membres (aucune parole recopiée) */
function petitMessage(S){const k=pick(S,['KLN','iDS','D2']);const m=S.membres.find(x=>x.id===k);
 if(m.energie<30)return msg(S,k,{KLN:'Je suis rincé, on peut souffler un peu ?',iDS:'Frérot on est cramés, faut une pause.',D2:'Je dors debout là ⏳ on se pose une semaine ?'}[k]);
 const T=Object.values(S.titres),pret=T.some(t=>t.etat==='pret');
 const L={KLN:['J\'ai une mélodie dans la tête depuis ce matin 🐐','Faut qu\'on retourne au studio, j\'ai un refrain ✨','On fait pas les petios, on le sort grando 🐐','J\'ai capté un délire pour le prochain son ✨','Ce soir je reste dans mon coin, j\'écris 🐐','Le prochain refrain va régaler les gens, je te dis ✨','Faut level up frérot. Paris nous attend 🐐','Mets-toi sur le prochain son, celui-là c\'est le movie ✨','La fami a écouté le dernier son, ils ont capté le délire 🐐'],
  iDS:['Frérot t\'es pas dynamique là, on bouge quand ? ⭕️','Le Bois nous suit, faut envoyer 🧨','Tout pour l\'équipe frérot ⭕️','Je suis dynamique aujourd\'hui, on dynamise tout ⭕️🧨','Bois-l\'Abbé c\'est le noyau, on oublie jamais ⭕️','J\'ai un couplet, ça va booster le son 🧨','Les grandos du quartier ont écouté. Ils ont dit c\'est dynamique ⭕️','Fast life frérot, on ralentit pas 🧨','Réponds au bigo frérot 😭⭕️'],
  D2:['Wsh je suis dynamique moi, on va au studio ou quoi ⏳','Tu captes la VAR ? Faut un clip là 👀','La graille chez moi ce soir, après on bosse ⏳','On est des anciens jeunes maintenant, faut assumer 👀','J\'ai cette VAR pour le prochain délire ⏳','Chacun fait parler son univers, c\'est ça L2B 👀','Ça nous booste de voir les gens chanter nos sons ⏳']};
 const pool=L[k].slice();if(pret&&!S.projet)pool.push({KLN:'Le son il est prêt, on attend quoi pour le sortir ? 🐐',iDS:'Frérot le son est prêt, sors-le ⭕️',D2:'On sort quand ?? Le son il est prêt ⏳👀'}[k]);
 if(pret&&S.projet)pool.push({KLN:'On garde les sons pour le '+S.projet.type+', ça va être lourd 🐐',iDS:'Le '+S.projet.type+' arrive frérot, on lâche rien ⭕️',D2:'Les gens vont rien comprendre quand le '+S.projet.type+' va sortir ⏳'}[k]);
 {const der=T.filter(t=>t.etat==='sorti'&&S.t-t.sortie<=3).sort((a,b)=>b.sortie-a.sortie)[0],kk=der&&der.att?der.peak/der.att:1,ti=der&&(DATA().titres.find(x=>x.id===der.id)||{}).titre;
  if(der&&(der.viral||kk>1.75))pool.push({KLN:'« '+ti+' » tourne de partout frérot, les gens ont capté 🐐',iDS:'Tout le Bois chante « '+ti+' » ⭕️🧨',D2:'« '+ti+' » c\'est validé. On enchaîne, on lâche rien ⏳'}[k]);
  else if(der&&kk<.72)pool.push({KLN:'« '+ti+' » a pas pris comme on voulait. Le prochain on le travaille encore plus 🐐',iDS:'On reste soudés frérot, le prochain va boom ⭕️',D2:'Un son qui prend pas c\'est rien. On retourne au studio, on revient plus forts ⏳'}[k]);
  const cB=S.concerts.find(c=>c.etat==='vente'&&c.t>=S.t&&c.t-S.t<=3);
  if(cB)pool.push({KLN:'Faut répéter pour '+cB.salle+', je veux que ce soit carré 🐐',iDS:'Les gens vont être chauds à '+cB.salle+' ⭕️🧨',D2:'J\'ai déjà la setlist dans la tête pour '+cB.salle+' ⏳'}[k]);}
 S.msgVus=S.msgVus||[];let libres=pool.filter(x=>!S.msgVus.includes(x));if(!libres.length){S.msgVus=S.msgVus.filter(x=>!pool.includes(x));libres=pool}
 const t=pick(S,libres);S.msgVus.push(t);if(S.msgVus.length>60)S.msgVus.shift();msg(S,k,t)}

/* Vraies émissions et chaînes YouTube qui ont fait des vidéos avec L2B (le moment dans la partie est simulé) */
const VIDEOS=[{id:'krew',ch:'Krew TV',fmt:'La Boîte',min:3000,b:5},{id:'raprnb',ch:'RapRnB',fmt:'Interview au quartier',min:4000,b:5},{id:'booska-1son',ch:'Booska-P',fmt:'1 son en 1 h',min:20000,b:9},
 {id:'dose-bloc',ch:'Dose Rap',fmt:'Le Bloc',min:30000,b:8},{id:'dose-geo',ch:'Dose Rap',fmt:'GeoGuessr au Bois-l\'Abbé',min:50000,b:8},{id:'planete-rap',ch:'Planète Rap (Skyrock)',fmt:'Semaine spéciale L2B',min:60000,b:12},
 {id:'trace',ch:'Trace',fmt:'Fact check',min:60000,b:8},{id:'slash',ch:'Slash Musique',fmt:'Le face-à-face',min:80000,b:8},{id:'booska-gova',ch:'Booska-P',fmt:'Dans la gova',min:120000,b:10},
 {id:'konbini',ch:'Konbini',fmt:'Interview',min:150000,b:12},{id:'justriadh',ch:'Just Riadh',fmt:'48 h avec L2B',min:200000,b:13},{id:'redbull',ch:'Red Bull Binks',fmt:'Sur mesure',min:250000,b:12},
 {id:'shades',ch:'Shades France',fmt:'Interview croisée',min:300000,b:11},{id:'legendes',ch:'Légendes urbaines (France 24 / RFI)',fmt:'Portrait de L2B',min:400000,b:13}];
/* Artistes avec qui L2B a vraiment fait des sons (le feat proposé dans la partie est simulé) */
const FEATS=[['Koba LaD',90000],['Rsko',90000],['Franglish',120000],['SDM',150000],['Keblack',150000],['Bramsito',150000],['La Mano 1.9',200000],['Gazo',250000],['Niska',300000]];
/* Lieux de tournage des clips : à l'étranger seulement quand le groupe a percé (prix et bonus = réglages) */
const LIEUX_CLIP=[['Au quartier',0,0,0],['Paris',800,2,0],['Marrakech',9000,6,1],['Barcelone',12000,6,1],['Londres',15000,7,1],['Bangkok',30000,9,1],['Dubaï',35000,10,1],['New York',45000,11,1]];
function lieuxClip(S){const loin=S.fans>=150000||!!S.contrat;return LIEUX_CLIP.filter(l=>!l[3]||loin)}
const vraiClip=c=>c&&c!=='Au téléphone'&&c!=='Pas de clip';
function opportunites(S){const D=DATA(),d=iso(dateOf(S));let id=S.t+'-';
 D.opportunites.forEach((o,i)=>{if(S.dejaOpp.includes(i)||d<o.date)return;
  const pret=o.type==='label'?S.fans>(o.nom==='Kyoh Productions'?2500:6000):o.type==='premiere_partie'?S.fans>(o.nom==='4Keus'?3000:40000):o.type==='producteur'?S.fans>15000:S.fans>30000;
  const finFenetre=(+o.date.slice(0,4)+1)+o.date.slice(4);if(d>finFenetre){S.dejaOpp.push(i);return}if(!pret)return;S.dejaOpp.push(i);
  if(o.type==='label'){const gros=o.nom==='172 Records';S.offres.push({id:id+i,type:'label',de:o.nom,titre:o.texte,contrat:gros?'Licence (label maison)':'Licence courte',avance:gros?3000:1500,part:gros?.5:.3,duree:gros?3:1,expire:S.t+3,reel:true});msg(S,gros?'Tonton · 172 Records':o.nom,o.texte+' Regarde l\'offre dans Contrats.')}
  if(o.type==='premiere_partie'){const sa=D.salles.find(x=>x.nom===o.salle);S.offres.push({id:id+i,type:'scene',titre:o.texte,salle:o.salle,jauge:sa?sa.jauge:1500,cachet:o.nom==='4Keus'?500:1500,dans:3,premiere:o.nom,expire:S.t+2,reel:true});msg(S,'Booker',o.texte+' Tu valides ?')}
  if(o.type==='producteur'){S.offres.push({id:id+i,type:'producteur',nom:o.nom,titre:o.texte,expire:S.t+4,reel:true});msg(S,'Dany Synthé','J\'ai écouté vos sons. On peut faire des choses ensemble.')}
  if(o.type==='media'){S.offres.push({id:id+i,type:'media',titre:o.texte,buzz:12,fans:S.fans*.03,expire:S.t+2,reel:true});msg(S,'Attachée de presse',o.texte)}
 });
 /* Showcases : petits cachets, indispensables au début (réglage : cachet selon l'audience) */
 if(S.fans>1500&&rnd(S)<.08&&!S.offres.some(o=>o.type==='scene')){const c=r0(clamp(S.auditeurs*.004,150,30000)/50)*50;
  const sal=pick(S,['Soirée à Créteil','Showcase à Évry','Soirée à Paris 13e','Showcase à Champigny']);S.offres.push({id:id+'sc',type:'scene',titre:sal+' ('+c+' € de cachet)',salle:sal,jauge:300,cachet:c,dans:2,expire:S.t+2});
  msg(S,'Booker',pick(S,['On me propose ','J\'ai une date pour vous : ','Plan de dernière minute : '])+sal.replace(/^Soirée/,'une soirée').replace(/^Showcase/,'un showcase')+' dans deux semaines, '+c+' € de cachet. '+pick(S,['Ça te va ?','Je confirme ?','Tu me dis vite ?']))}
 /* Vidéos YouTube proposées par de vrais médias */
 S.vidFaites=S.vidFaites||[];S.featsFaits=S.featsFaits||[];
 if(rnd(S)<.07&&!S.offres.some(o=>o.type==='video')){const L=VIDEOS.filter(v=>S.fans>=v.min&&!S.vidFaites.includes(v.id));if(L.length){const v=L[L.length-1-Math.floor(rnd(S)*Math.min(3,L.length))];S.vidFaites.push(v.id);
  S.offres.push({id:id+'v'+v.id,type:'video',vid:v.id,de:v.ch,titre:v.ch+' veut tourner « '+v.fmt+' » avec L2B.',buzz:v.b,fans:r0(S.fans*v.b/400),expire:S.t+3,reel:true});
  msg(S,'Attachée de presse',v.ch+' veut faire une vidéo avec vous : « '+v.fmt+' ». Ça prend une journée. On y va ?');msg(S,'iDS','Frérot '+v.ch+' veut nous ⭕️ On est dynamiques là')}}
 /* Feats : des artistes proposent un son ensemble */
 if(rnd(S)<.05&&!S.featPret&&!S.offres.some(o=>o.type==='feat')){const L=FEATS.filter(f=>S.fans>=f[1]&&!S.featsFaits.includes(f[0]));if(L.length){const f=L[Math.floor(rnd(S)*L.length)][0];S.featsFaits.push(f);
  S.offres.push({id:id+'f'+f,type:'feat',de:f,titre:f+' propose un feat à L2B.',expire:S.t+3});msg(S,f,'Wesh L2B, j\'ai kiffé vos derniers sons. On fait un feat ?');msg(S,'KLN','Frérot '+f+' veut un feat avec nous 🐐')}}
 /* Grande maison de disques quand le groupe pèse vraiment (termes réels non publics : contrat de marché) */
 if(S.auditeurs>400000&&!S.contrat?.label?.includes('Capitol')&&!S.offres.some(o=>o.de==='Capitol Music France')&&rnd(S)<.06){
  const av=r0(clamp(S.auditeurs*.15,60000,400000)/1000)*1000;S.offres.push({id:id+'cap',type:'label',de:'Capitol Music France',titre:'Capitol Music France (Universal) propose un contrat de licence.',contrat:'Licence (major)',avance:av,part:.28,duree:3,expire:S.t+4});
  msg(S,'Capitol Music France','On suit L2B de près. On vous propose une licence avec une avance de '+av.toLocaleString('fr-FR')+' €.')}
}

/* ---------- Actions venues de l'interface (passent par le moteur pour que le serveur puisse rejouer la partie) ---------- */
function actionLieu(S,k){if(S.semaine.creneaux<1)return {ok:false};S.semaine.creneaux--;S.semaine.actions.push(String(k));
 if(k==='soiree')appliquer(S,{moral:7,energie:4});
 if(k==='freestyle')appliquer(S,{buzz:(1.5+rnd(S)*2)*(1-S.buzz/110),insta:S.insta*.01+S.fans*.004,energie:-6});
 if(k==='devoirs')appliquer(S,{levee:1,moral:-2});return {ok:true}}
function retirerOffre(S,id){S.offres=S.offres.filter(x=>x.id!==id);return {ok:true}}
function noterVerdict(S,v){S.dernierVerdict={t:S.t,v:String(v.v),id:v.id,neg:Array.isArray(v.neg)?v.neg.slice(0,8).map(String):[]};return {ok:true}}

/* ---------- Effets des scènes : bornés par le moteur lui-même (même calcul sur le téléphone et sur le serveur) ----------
   jamais d'argent gagné, 4 effets au plus par semaine, gains plafonnés */
const nb=x=>typeof x==='number'&&isFinite(x);
function effetScene(S,e){if(!e||typeof e!=='object')return {ok:false};const W=S.semaine;W.fx=(W.fx||0)+1;if(W.fx>4)return {ok:false};
 const o={},b=(x,a,c)=>Math.min(c,Math.max(a,x));
 if(nb(e.argent)&&e.argent<0)o.argent=Math.max(e.argent,-5000);if(typeof e.lib==='string')o.lib=e.lib.slice(0,80);
 if(nb(e.fans)&&!W.fxFans){o.fans=b(e.fans,0,S.fans*.03+10);if(o.fans>0)W.fxFans=1}
 if(nb(e.insta))o.insta=b(e.insta,0,S.fans*.35+S.insta*.01+500);
 if(nb(e.buzz)){const reste=Math.max(0,8-(W.fxBuzz||0));o.buzz=b(e.buzz,-15,Math.min(6,reste));if(o.buzz>0)W.fxBuzz=(W.fxBuzz||0)+o.buzz}
 if(nb(e.creneaux)){o.creneaux=b(Math.round(e.creneaux),-9,W.fxCr?0:1);if(o.creneaux>0)W.fxCr=1}
 if(nb(e.levee))o.levee=b(e.levee,0,1);if(e.quitteEcole===1||e.quitteEcole===true)o.quitteEcole=1;
 if(Array.isArray(e.malus)&&e.malus.length===2&&e.malus.every(nb))o.malus=[b(e.malus[0],0,3),b(e.malus[1],0,8)];
 const MAX={moral:12,energie:30,confiance:6,niveau:3};W.fxS=W.fxS||{};
 for(const k in MAX){const v=e[k],reste=Math.max(0,MAX[k]-(W.fxS[k]||0));let haut=0;
  if(nb(v)){o[k]=b(v,-30,reste);haut=o[k]}else if(v&&typeof v==='object'){const m={};['KLN','iDS','D2'].forEach(id=>{if(nb(v[id])){m[id]=b(v[id],-30,reste);haut=Math.max(haut,m[id])}});o[k]=m}
  if(haut>0)W.fxS[k]=(W.fxS[k]||0)+haut}
 if(typeof e.journal==='string')o.journal=e.journal.slice(0,120);
 if(e.repos)repos(S);appliquer(S,o);return {ok:true}}
/* ---------- Hasard : chaque action tire ses dés à partir de la graine de la carrière, de la semaine et de l'action.
   Refaire des tirages, changer l'ordre des actions ou rejouer une semaine ne change donc pas le résultat. */
function h32(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,0x5bd1e995);return (h^h>>>15)|0}
function des(S,nom,a){if(S.graine==null)S.graine=S.rng|0;const W=S.semaine||(S.semaine={});W.k=W.k||{};let cle=nom;try{cle+=JSON.stringify(a).slice(0,160)}catch(e){}
 const n=W.k[cle]=(W.k[cle]||0)+1;S.rng=h32(S.graine+'|'+S.t+'|'+cle+'|'+n)}
const AVEC_DES=['actionLieu','retirerOffre','noterVerdict','jeterSon','annulerProjet','vacances','ecrireSon','annoncerProjet','repousserProjet','semaineSuivante','seance','sortir','poster','repos','reserver','repondre','effetScene'];
const API={FINITIONS_MAX,effetScene,actionLieu,retirerOffre,noterVerdict,qualStudio,ideesSemaine,remplirIdee,finitionStudio,estFinition,jeterSon,defisEtat,tirerDefis,annulerProjet,sonsPourProjet,DUREES,prochainSon,vacances,ecrireSon,syncInedits,IDEES,rivalDu,projetsDispos,annoncerProjet,repousserProjet,venTxt,PROJ,scolarite,appliquer,tousStudios,majPalier,alea:rnd,nouvellePartie,semaineSuivante,seance,sortir,poster,repos,reserver,repondre,chances,coutSortie,
 titresDispos,studiosDispos,chambreOk,lieuxClip,beatmakersDispos,realsDispos,libSemaine,vendredi,enVacances,creneaux,demande,lassitude,echelle,avisDA,dateOf,iso,potentielReel,attendu};
AVEC_DES.forEach(k=>{const f=API[k];API[k]=function(S,...a){if(S&&typeof S==='object'&&S.semaine)des(S,k,a);return f(S,...a)}});delete API.alea;delete API.appliquer;delete API.tirerDefis;delete API.majPalier;
root.Moteur=Object.freeze(API);if(typeof module!=='undefined')module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
