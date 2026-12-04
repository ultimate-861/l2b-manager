/* L2B Manager — le monde : carte de Paris et du 94, lieux réels, scènes à choix. Le téléphone est ton outil de manager. */
const jour=()=>M.iso(M.dateOf(S)),entre=(a,b)=>{const d=jour();return d>=a&&d<=b};
S.scenes=S.scenes||{fait:[],attente:[]};
const moyM=k=>S.membres.reduce((a,m)=>a+m[k],0)/3;

/* ---------- Carte : projection des vraies coordonnées ---------- */
/* Projection Web Mercator au zoom 13 : la même que les vraies tuiles de carte (OpenStreetMap), pour que tout tombe pile */
const LON0=2.19,LAT0=48.915,LON1=2.575,LAT1=48.772,ZT=13,W13=256*2**ZT;
const mx=lon=>(lon+180)/360*W13,my=lat=>{const s=Math.sin(lat*Math.PI/180);return (.5-Math.log((1+s)/(1-s))/(4*Math.PI))*W13};
const X0=mx(LON0),Y0=my(LAT0);
const P=(lat,lon)=>[mx(lon)-X0,my(lat)-Y0];
const MW=Math.round(mx(LON1)-X0),MH=Math.round(my(LAT1)-Y0);
const ligne=(pts,attr)=>`<polyline points="${pts.map(p=>P(p[0],p[1]).map(v=>v.toFixed(0)).join(',')).join(' ')}" ${attr}/>`;
const poly=(pts,attr)=>`<polygon points="${pts.map(p=>P(p[0],p[1]).map(v=>v.toFixed(0)).join(',')).join(' ')}" ${attr}/>`;
/* ---------- Géographie (vraies coordonnées, tracées à la main : précision ~200 m) ---------- */
const SEINE=[[48.770,2.414],[48.782,2.411],[48.795,2.407],[48.806,2.405],[48.8165,2.4120],[48.822,2.398],[48.8285,2.3825],[48.8340,2.3755],[48.8395,2.3700],[48.8445,2.3655],[48.8490,2.3600],[48.8515,2.3545],[48.8545,2.3480],[48.8570,2.3415],[48.8585,2.3355],[48.8605,2.3290],[48.8635,2.3215],[48.8642,2.3125],[48.8640,2.3020],[48.8610,2.2950],[48.8565,2.2885],[48.8515,2.2820],[48.8460,2.2760],[48.8395,2.2705],[48.8340,2.2625],[48.8290,2.2530],[48.8265,2.2420],[48.8300,2.2310],[48.8385,2.2240],[48.8500,2.2210],[48.8620,2.2225],[48.8730,2.2275],[48.8820,2.2370],[48.8880,2.2490],[48.8950,2.2620],[48.9030,2.2760],[48.9100,2.2900],[48.9160,2.3050],[48.9200,2.3220],[48.9230,2.3360]];
const ILES=[[[48.8565,2.3405],[48.8555,2.3450],[48.8535,2.3510],[48.8520,2.3530],[48.8530,2.3480],[48.8548,2.3425]],[[48.8530,2.3545],[48.8517,2.3575],[48.8505,2.3600],[48.8500,2.3585],[48.8515,2.3555]]];
const MARNE=[[48.8165,2.4120],[48.8152,2.4230],[48.8175,2.4370],[48.8210,2.4520],[48.8215,2.4650],[48.8160,2.4730],[48.8075,2.4700],[48.7985,2.4620],[48.7900,2.4660],[48.7860,2.4790],[48.7880,2.4950],[48.7950,2.5060],[48.8060,2.5110],[48.8170,2.5150],[48.8260,2.5170],[48.8360,2.5220],[48.8440,2.5310],[48.8510,2.5440],[48.8560,2.5600],[48.8600,2.5750]];
const LAC=[[48.7800,2.4515],[48.7795,2.4555],[48.7775,2.4570],[48.7760,2.4545],[48.7768,2.4508],[48.7785,2.4500]];
const PERIPH=[[48.8780,2.2795],[48.8865,2.2915],[48.8920,2.3045],[48.8990,2.3200],[48.9010,2.3370],[48.8990,2.3590],[48.8985,2.3700],[48.8960,2.3880],[48.8870,2.3990],[48.8775,2.4070],[48.8650,2.4105],[48.8530,2.4110],[48.8460,2.4155],[48.8370,2.4110],[48.8300,2.3960],[48.8250,2.3790],[48.8200,2.3600],[48.8180,2.3460],[48.8215,2.3270],[48.8270,2.3080],[48.8320,2.2930],[48.8360,2.2780],[48.8410,2.2600],[48.8480,2.2550],[48.8580,2.2580],[48.8690,2.2650]];
const VINC=[[48.8460,2.4160],[48.8455,2.4330],[48.8430,2.4470],[48.8385,2.4640],[48.8320,2.4730],[48.8240,2.4670],[48.8215,2.4500],[48.8260,2.4330],[48.8310,2.4180],[48.8370,2.4120]],BOUL=[[48.8790,2.2560],[48.8735,2.2680],[48.8650,2.2715],[48.8560,2.2650],[48.8465,2.2570],[48.8480,2.2420],[48.8570,2.2340],[48.8690,2.2390],[48.8770,2.2470]];
const PARCS=[[48.8800,2.3830,9],[48.8935,2.3905,11],[48.8465,2.3370,9],[48.8635,2.3270,8],[48.8215,2.3380,8],[48.8580,2.2980,7],[48.8410,2.3600,6],[48.8220,2.5230,10],[48.8400,2.4880,8]];
const AUTO={A4:[[48.8330,2.3940],[48.8260,2.4060],[48.8210,2.4250],[48.8205,2.4450],[48.8230,2.4620],[48.8285,2.4800],[48.8320,2.5000],[48.8335,2.5250],[48.8360,2.5500],[48.8380,2.5750]],
 A86:[[48.7700,2.4380],[48.7830,2.4480],[48.7960,2.4560],[48.8100,2.4600],[48.8230,2.4620],[48.8400,2.4790],[48.8560,2.4880],[48.8720,2.4880],[48.8880,2.4800],[48.9050,2.4600]],
 A3:[[48.8640,2.4100],[48.8700,2.4300],[48.8800,2.4550],[48.8920,2.4800],[48.9050,2.5100]],A1:[[48.8990,2.3590],[48.9100,2.3600],[48.9250,2.3630]],A6:[[48.8200,2.3600],[48.8050,2.3640],[48.7900,2.3700],[48.7720,2.3760]],A13:[[48.8470,2.2560],[48.8440,2.2400],[48.8400,2.2200],[48.8380,2.1950]],
 N4:[[48.8430,2.4380],[48.8330,2.4560],[48.8225,2.4700],[48.8190,2.4900],[48.8150,2.5100],[48.8095,2.5280],[48.8050,2.5450],[48.8000,2.5700]]};
const BLVD=[[[48.8738,2.2950],[48.8700,2.3070],[48.8656,2.3212],[48.8620,2.3320],[48.8590,2.3420],[48.8565,2.3550],[48.8532,2.3690],[48.8500,2.3830],[48.8483,2.3960],[48.8470,2.4100]],
 [[48.8700,2.3250],[48.8715,2.3320],[48.8710,2.3430],[48.8700,2.3530],[48.8675,2.3630],[48.8600,2.3670],[48.8532,2.3690]],
 [[48.8615,2.3180],[48.8565,2.3270],[48.8538,2.3330],[48.8515,2.3420],[48.8495,2.3520],[48.8475,2.3580]],
 [[48.8760,2.3580],[48.8690,2.3530],[48.8600,2.3490],[48.8535,2.3440],[48.8440,2.3400],[48.8340,2.3320],[48.8230,2.3250]],
 [[48.8738,2.2950],[48.8810,2.3150],[48.8840,2.3330],[48.8840,2.3500],[48.8830,2.3700],[48.8770,2.3700],[48.8675,2.3630]],
 [[48.8738,2.2950],[48.8640,2.2880],[48.8560,2.2780],[48.8470,2.2700]],[[48.8320,2.3550],[48.8330,2.3700],[48.8370,2.3850],[48.8483,2.3960]]];
const ARR=[[1,48.8625,2.3365],[2,48.8682,2.3430],[3,48.8630,2.3600],[4,48.8545,2.3570],[5,48.8445,2.3500],[6,48.8490,2.3330],[7,48.8565,2.3120],[8,48.8727,2.3120],[9,48.8770,2.3375],[10,48.8762,2.3605],[11,48.8590,2.3800],[12,48.8350,2.3960],[13,48.8285,2.3620],[14,48.8290,2.3265],[15,48.8400,2.2930],[16,48.8600,2.2620],[17,48.8870,2.3070],[18,48.8925,2.3480],[19,48.8870,2.3850],[20,48.8635,2.4010]];
const MONU=[['Tour Eiffel',48.8584,2.2945,'▲'],['Arc de Triomphe',48.8738,2.2950,'◆'],['Notre-Dame',48.8530,2.3499,'✚'],['Sacré-Cœur',48.8867,2.3431,'✚'],['Château de Vincennes',48.8427,2.4366,'♜'],['La Défense',48.8920,2.2380,'▮']];
const A4=AUTO.A4;
const VILLES=[['PARIS',48.8590,2.3470,26],['Champigny-sur-Marne',48.8210,2.5050,13],['Créteil',48.7900,2.4520,12],['Saint-Maur-des-Fossés',48.8030,2.4880,11],['Vincennes',48.8500,2.4390,11],['Montreuil',48.8620,2.4460,12],['Nanterre',48.8920,2.2050,11],['Suresnes',48.8720,2.2180,10],['Saint-Cloud',48.8420,2.2130,10],['Boulogne',48.8360,2.2420,11],['Charenton',48.8215,2.4160,10],['Noisy-le-Grand',48.8480,2.5560,11],['Chennevières',48.7970,2.5400,10],['Saint-Denis',48.9130,2.3560,12],['Ivry',48.8130,2.3850,11],['Vitry',48.7880,2.3950,11],['Joinville',48.8250,2.4700,10],['Nogent',48.8380,2.4820,10],['Fontenay',48.8500,2.4750,10],['Bry',48.8390,2.5230,10],['Villiers',48.8300,2.5450,10],['Bagnolet',48.8700,2.4220,10],['Pantin',48.8940,2.4080,10],['Neuilly',48.8850,2.2680,10],['Levallois',48.8950,2.2870,10],['Issy',48.8240,2.2700,10],['Maisons-Alfort',48.8060,2.4380,10],['Bobigny',48.9060,2.4400,10],['Rosny',48.8730,2.4870,10]];
const STC={'Studio LaChambre':[48.8115,2.5285],'Home studio dans une chambre':[48.864,2.398],'Vibes Studio':[48.784,2.463],'Studio Ice':[48.792,2.447],'Studio immersif':[48.823,2.497],'Amsem Records':[48.872,2.360],'SaintZer Studio':[48.896,2.352],'Studio Minuit':[48.841,2.296],'Studio Feenix':[48.884,2.379],'Studios des frères Emara':[48.822,2.418],'Studio console analogique':[48.889,2.346],'Studio Saint-Germain-des-Prés':[48.853,2.333],'Desmarest Studios':[48.845,2.219],'Studio Guillaume Tell':[48.871,2.226]};
const SAL={"Salle des fêtes du quartier (Bois-l'Abbé)":[48.8035,2.5395,'{{salle-petite}}',0],'La Place (Châtelet, Paris 1er)':[48.8622,2.3466,'{{salle-petite}}',0],'Élysée Montmartre':[48.8834,2.3436,'{{salle-petite}}',0],'La Cigale':[48.8822,2.3405,'{{salle-petite}}',0],'Bataclan':[48.8631,2.3708,'{{reel/bataclan/bataclan-02}}',1],'Olympia':[48.8702,2.3283,'{{reel/olympia/olympia-02}}',1],'Zénith Paris – La Villette':[48.8941,2.3933,'{{reel/zenith/zenith-01}}',1],'Accor Arena (Bercy)':[48.8386,2.3786,'{{reel/bercy/bercy-06}}',1],'Plenitude Arena (ex-Paris La Défense Arena)':[48.8957,2.2295,'{{reel/defense-arena/defense-arena-01}}',1],'Stade de France':[48.9245,2.3601,'{{reel/stade-de-france/stade-de-france-03}}',1]};
function lieux(){const sc=M.scolarite(S),L=[
 {id:'quartier',type:'quartier',nom:"Bois-l'Abbé",sous:'Champigny-sur-Marne (94) · votre quartier',lat:48.8075,lon:2.5335,ic:'🏠',photo:'{{rue-banlieue-nuit}}'},
 {id:'label',type:'label',nom:'Bureaux des labels',sous:'Paris 8e · rendez-vous d\'affaires',lat:48.873,lon:2.309,ic:'💼',photo:'{{bureau-label}}',ill:1},
 {id:'radio',type:'radio',nom:'Radios et médias',sous:'Paris · interviews, freestyles, plateaux',lat:48.8526,lon:2.2786,ic:'🎙️',photo:'{{banque/media/interview-camera-01}}',ill:1}];
 if(!sc.fini)L.push({id:'ecole',type:'ecole',nom:sc.ecole==='lycée'?'Lycée':'Collège',sous:'Champigny · '+sc.classe,lat:48.8138,lon:2.5225,ic:'🎒',photo:'{{banque/ecole/classroom-02}}',ill:1});
 M.tousStudios().forEach(s=>{const c=STC[s.nom];if(c)L.push({id:'studio:'+s.nom,type:'studio',nom:s.nom,sous:s.adresse,lat:c[0],lon:c[1],ic:'🎙',photo:PHOTO[s.nom]||'{{studio-console}}',ill:!PHOTO[s.nom],studio:s,ouvert:s.palier<=S.palierStudio})});
 DD.salles.forEach(s=>{const c=SAL[s.nom];if(c)L.push({id:'salle:'+s.nom,type:'salle',nom:s.nom.split(' (')[0],sous:nf(s.jauge)+' places',lat:c[0],lon:c[1],ic:'🎤',photo:c[2],ill:!c[3],salle:s})});
 L.forEach(l=>{[l.x,l.y]=P(l.lat,l.lon)});
 for(let it=0;it<30;it++)for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;if(d<70){const k=(70-d)/2/d;a.x-=dx*k;a.y-=dy*k;b.x+=dx*k;b.y+=dy*k}}
 return L}
const COUL={quartier:'#ff9f0a',ecole:'#64d2ff',studio:'#bf5af2',salle:'#ff375f',label:'#30d158',radio:'#ffd60a'};

/* ---------- Scènes ---------- */
const N=(t)=>['',t];
const SCENES=[
 {id:'intro',lieu:'quartier',quand:()=>S.t===0,photo:'{{fond-ecran-nuit}}',titre:'Chambre de D2 · octobre 2017',
  lignes:[N('Un soir d\'octobre 2017. La chambre de D2, au Bois-l\'Abbé. Toi, t\'es le grand frère d\'iDS.'),['iDS','Frérot écoute ça, tu vas capter. On l\'a fait cet aprèm, au tel ⭕️'],N('Le son démarre. Ça grésille, la voix sature. Mais le refrain… le refrain reste.'),['KLN','Dis-moi que c\'est pas lourd 🐐'],['D2','Faut un vrai studio. Et quelqu\'un qui gère tout. Toi.']],
  choix:[{t:'« Ok. Je vous manage. On le refait dans un vrai studio. »',eff:{confiance:5,moral:5,journal:'Tu acceptes de manager L2B.'},rep:[['iDS','Je capte cette VAR. On va être dynamiques ⭕️🧨'],['KLN','Le studio LaChambre, à Champigny. 35 € de l\'heure.'],N('Ta mission : rendre L2B number one partout, jusqu\'à la retraite en légendes. Sur le compte du groupe : '+'350 €.')]},
   {t:'« Je gère. Mais vous lâchez rien à l\'école. »',eff:{confiance:{KLN:3,iDS:6,D2:3},journal:'Tu acceptes de manager L2B, à une condition : l\'école.'},rep:[['D2','J\'ai cette VAR. Le mercredi et le week-end, c\'est musique ⏳'],N('Ta mission : rendre L2B number one partout, jusqu\'à la retraite en légendes. Sur le compte du groupe : '+'350 €.')]}]},
 {id:'paris',lieu:'quartier',quand:()=>!!S.carte,titre:'Direction Paris',duree:30,
  lignes:[N('Les sons tournent. On commence à vous appeler de Paris : studios, salles, labels, médias.'),['KLN','Bois-l\'Abbé c\'est le noyau. Maintenant on level up : Paris 🐐']],
  choix:[{t:'Ouvrir la carte de Paris',eff:{journal:'Paris s\'ouvre au groupe.'},rep:[N('La carte de Paris et du 94 est débloquée.')]}]},
 {id:'bulletin',lieu:'ecole',quand:()=>entre('2017-12-11','2018-01-21'),titre:'Fin du premier trimestre',
  lignes:[N('Les bulletins de 4e tombent.'),['Prof principal','Ils sont souvent épuisés le lundi. Il paraît qu\'ils font de la musique tout le week-end ?'],N('À la sortie, les parents t\'attendent. C\'est à toi qu\'ils demandent des comptes.')],
  choix:[{t:'Promettre : studio seulement le mercredi, le week-end et les vacances',eff:{confiance:3,moral:-2,journal:'Promesse aux parents : l\'école d\'abord.'},rep:[N('Les parents sont rassurés. Le rythme ne change pas.')]},
   {t:'Défendre le projet : « Ils ont un vrai talent »',eff:{moral:6,malus:[1,4]},rep:[N('Les parents serrent la vis : un jour de musique en moins pendant 4 semaines.'),['iDS','Frérot t\'as voulu bien faire, mais là on fait les petios 😭']]},
   {t:'Organiser les devoirs ensemble avant chaque séance',eff:{energie:-8,confiance:2},rep:[['D2','Les maths avant le studio ? J\'ai cette VAR ⏳']]}]},
 {id:'lycee',lieu:'ecole',quand:()=>entre('2019-09-02','2019-10-06'),titre:'Rentrée 2019 · le lycée',
  lignes:[N('Seconde. Plus d\'heures de cours, plus de trajets, mais plus de liberté.'),['KLN','Le mercredi après-midi c\'est mort maintenant, on a cours.'],['iDS','On peut sécher le vendredi aprèm, fais pas le petio.']],
  choix:[{t:'« Non. Le week-end et les vacances, c\'est déjà bien. »',eff:{confiance:2,moral:-2},rep:[['D2','T\'es un vrai grando toi 😭']]},
   {t:'« Une fois de temps en temps… »',eff:{creneaux:1,moral:4,malus:[1,6]},rep:[N('Le lycée appelle les parents trois semaines plus tard. Un jour de musique en moins pendant 6 semaines.')]}]},
 {id:'brevet',lieu:'ecole',quand:()=>entre('2019-06-10','2019-06-30'),reel:1,titre:'Juin 2019 · le brevet',
  lignes:[N('Le brevet approche. Avec la canicule, les épreuves viennent d\'être repoussées aux 1er et 2 juillet (fait réel).'),['KLN','On a un son à finir, on peut pas tout lâcher maintenant.'],['iDS','Si je le rate, la fami va me tuer.']],
  choix:[{t:'Pause musique jusqu\'au brevet',eff:{energie:15,moral:-4,creneaux:-9,journal:'Pause musique pour réviser le brevet.'},rep:[['iDS','Après le brevet on revient plus fort ⭕️']]},
   {t:'Réviser le matin, studio le soir',eff:{energie:-15,niveau:1},rep:[['D2','Je dors plus mais on est des anciens jeunes, ça va le faire ⏳']]}]},
 {id:'confinement',lieu:'quartier',quand:()=>entre('2020-03-16','2020-04-26'),reel:1,titre:'17 mars 2020 · confinement',
  lignes:[N('Le pays est confiné (fait réel). Plus de studio, plus de concerts, plus de lycée en classe.'),['D2','On a toujours le micro USB dans ma chambre.'],['KLN','Tout le monde est sur le bigo en ce moment. On a capté qu\'il y avait un jeu à faire.']],
  choix:[{t:'Tout miser sur les réseaux : un post par jour',eff:{buzz:6,insta:400,energie:-6,journal:'Confinement : les réseaux à fond.'},rep:[N('Les vues montent. Les gens s\'ennuient et découvrent des sons.')]},
   {t:'Écrire un maximum pour la suite',eff:{niveau:3,moral:2},rep:[['iDS','J\'ai trois couplets d\'avance frérot. Chacun fait parler son univers ⭕️']]}]},
 {id:'quitter',lieu:'ecole',quand:()=>S.ecoleQuittee==null&&jour()>='2020-09-01'&&(S.fans>=15000||!!S.contrat||S.palierStudio>=2),titre:'Rentrée · l\'école ou la musique ?',
  lignes:[N('Ils ont 16 ans : l\'école n\'est plus obligatoire. Les sons tournent, les dates s\'enchaînent, et les cours prennent toute la semaine.'),['KLN','Frérot, on peut pas faire les deux à fond. Les gens attendent nos sons.'],['iDS','On a parlé avec la fami. C\'est chaud, mais on veut tenter notre chance ⭕️'],['D2','Si on arrête, c\'est pour tout donner. Pas pour traîner ⏳'],N('Dans la vraie vie, L2B a quitté l\'école pour la musique.')],
  choix:[{t:'« On arrête l\'école. 100 % musique, comme dans la vraie vie. »',eff:{quitteEcole:1,moral:8,confiance:3,journal:'L2B quitte l\'école pour se consacrer à la musique.'},rep:[N('Plus de cours : 6 jours de musique par semaine.'),['KLN','On a plus le droit à l\'erreur maintenant. On y va ensemble 🐐']]},
   {t:'« Encore un peu. On en reparle plus tard. »',eff:{confiance:{KLN:-2,iDS:-2,D2:-2}},rep:[['iDS','Ok… mais on en reparle vite frérot.']]}]},
 {id:'quitter2',lieu:'ecole',quand:()=>S.ecoleQuittee==null&&jour()>='2020-09-01'&&(S.fans>=15000||!!S.contrat||S.palierStudio>=2)&&jour()>='2021-01-04'&&S.scenes.fait.includes('quitter'),titre:'Le choix, encore',
  lignes:[N('Les absences s\'accumulent. Le groupe ne pense plus qu\'à la musique.'),['D2','Frérot, on est sûrs de nous. On arrête.']],
  choix:[{t:'« Ok. On arrête l\'école. »',eff:{quitteEcole:1,moral:8,journal:'L2B quitte l\'école pour se consacrer à la musique.'},rep:[N('Plus de cours : 6 jours de musique par semaine.')]},
   {t:'« On va jusqu\'au bac. »',eff:{moral:-6},rep:[['KLN','Bon. On fera avec.']]}]},
 {id:'bac',lieu:'ecole',quand:()=>S.ecoleQuittee==null&&entre('2022-06-01','2022-06-14'),reel:1,titre:'Juin 2022 · le bac',
  lignes:[N('Le bac : philosophie le 15 juin, grand oral jusqu\'à fin juin (vraies dates). Dernière ligne droite.'),['KLN','Après ça, plus jamais de cours. 100 % musique.']],
  choix:[{t:'Pause musique jusqu\'au bac',eff:{energie:15,moral:-3,creneaux:-9,journal:'Pause musique pour le bac.'},rep:[['D2','On finit ça proprement ⏳']]},
   {t:'Continuer à petit rythme',eff:{energie:-10},rep:[['iDS','Je capte cette VAR. On gère les deux ⭕️']]}]},
 {id:'finCours',lieu:'quartier',quand:()=>entre('2022-07-01','2022-08-31'),titre:'Été 2022 · plus de cours',
  lignes:[N('Plus de cours. Six jours par semaine pour la musique.'),['KLN','Plus de cours. Fast life maintenant 🐐']],
  choix:[{t:'« Studio tous les jours dès la semaine prochaine »',eff:{niveau:2,energie:-10,journal:'Fin des cours : L2B passe à plein temps.'},rep:[['iDS','J\'ai cette VAR. On va tout casser ⭕️🧨']]},
   {t:'« D\'abord des vraies vacances »',eff:{energie:30,moral:10},rep:[['D2','Enfin. La graille, le soleil, on se régale ⏳👀']]}]},
 {id:'hit',lieu:'quartier',cle:()=>'hit'+S.dernierVerdict.t,quand:()=>S.dernierVerdict&&S.dernierVerdict.t>=S.t-2&&['HIT','VIRAL'].includes(S.dernierVerdict.v),titre:'Le quartier en parle',ctx:()=>S.dernierVerdict.id,
  lignes:(l,id)=>[N('Au Bois-l\'Abbé, les petits connaissent déjà les paroles de '+T(id||S.dernierVerdict.id).titre+'.'),['KLN','Frérot, au quartier tout le monde le chante 🐐'],['iDS','Faut enchaîner. On reste dynamiques ⭕️']],
  choix:[{t:'Tourner une vidéo avec tout le quartier',eff:{buzz:6,fans:S=>S.fans*.03,energie:-8},rep:[N('La vidéo tourne dans tous les groupes Snap du 94.')]},
   {t:'Rester concentrés : retour au studio',eff:{niveau:1,moral:3},rep:[['D2','Le prochain doit être encore plus fort ⏳']]}]},
 {id:'flop',lieu:'quartier',cle:()=>'flop'+S.dernierVerdict.t,quand:()=>S.dernierVerdict&&S.dernierVerdict.t>=S.t-2&&S.dernierVerdict.v==='FLOP',titre:'Coup dur',ctx:()=>S.dernierVerdict.id,
  lignes:(l,id)=>[N(T(id||S.dernierVerdict.id).titre+' n\'a pas pris. Le groupe est en bas du bloc, personne ne parle.'),['D2','On a pas été dynamiques sur ce coup.'],['KLN','La VAR est négative. C\'est le son ou c\'est nous ?']],
  choix:[{t:'« Posez-vous, on regarde ensemble ce qui a coincé »',eff:{moral:8,confiance:2},rep:()=>[N('Vous ouvrez le bilan sur ton téléphone. '+((S.dernierVerdict&&S.dernierVerdict.neg&&S.dernierVerdict.neg.length)?'Ce qui a coincé : '+S.dernierVerdict.neg.join(' ').replace(/\.$/,'')+'.':'Le son n\'était juste pas assez fort.')),['iDS','Je capte. Le prochain, on corrige tout ça ⭕️']]},
   {t:'« On retourne au studio dès demain »',eff:{niveau:1.5,energie:-10,moral:-2},rep:[['KLN','J\'ai cette VAR. Mais le prochain on le travaille vraiment.']]}]},
 {id:'fatigue',lieu:'quartier',cle:()=>'fat'+Math.floor(S.t/6),quand:()=>S.membres.some(m=>m.energie<25),titre:'Ils sont à bout',
  lignes:()=>{const m=S.membres.slice().sort((a,b)=>a.energie-b.energie)[0];return [N(m.id+' s\'est endormi en cabine, casque sur les oreilles.'),[m.id,'Frérot j\'suis plus dynamique là. Laisse-moi souffler une semaine.']]},
  choix:[{t:'Semaine off pour tout le monde',eff:{repos:1},rep:[N('Pas de studio, pas de posts. Le groupe recharge.')]},
   {t:'« Encore une semaine, après on souffle »',eff:{moral:-7,energie:-3},rep:[N('Ils obéissent. Sans grand sourire.')]}]},
 {id:'moral',lieu:'quartier',cle:()=>'mor'+Math.floor(S.t/8),quand:()=>moyM('moral')<40,titre:'Ça tire la gueule',
  lignes:[N('L\'ambiance est lourde. Les messages du groupe sont devenus secs.'),['iDS','On fait de la musique pour kiffer, là on kiffe plus.']],
  choix:[{t:'Soirée foot et grec, sans parler musique',eff:{moral:10,argent:-60,lib:'Soirée avec le groupe'},rep:[['KLN','Ça dynamise, ça. On se régale 🐐']]},
   {t:'Leur montrer les chiffres qui montent',eff:{moral:4,confiance:3},rep:[['D2','Ah ouais quand même. Ça nous booste ⏳👀']]}]},
 {id:'argent',lieu:'quartier',quand:()=>S.groupe>15000,titre:'Premier vrai argent',
  lignes:()=>[N('Le compte du groupe dépasse '+eu0(S.groupe)+'.'),['iDS','Frérot on peut se faire plaisir un peu non ?'],['KLN','Moi je dis on investit tout dans les clips.']],
  choix:[{t:'Tout réinvestir dans la musique',eff:{confiance:{KLN:5,iDS:-4,D2:0},journal:'Tout l\'argent est réinvesti.'},rep:[['iDS','Bon… j\'ai cette VAR. T\'es le manager.']]},
   {t:'Une prime de 500 € chacun',eff:{argent:-1500,lib:'Prime aux membres',moral:10,confiance:6},rep:[['D2','Ça c\'est dynamique. Merci frérot ⏳👀']]}]},
 {id:'fans',lieu:'quartier',quand:()=>S.fans>30000,titre:'À l\'arrêt de bus',
  lignes:[N('Des collégiens les reconnaissent à l\'arrêt de bus et sortent leurs téléphones.'),['Un fan','C\'est vous L2B ?! Une photo s\'il vous plaît !']],
  choix:[{t:'« Vas-y, on fait des photos avec vous »',eff:{insta:S=>S.fans*.01,buzz:3,energie:-3},rep:[['KLN','Partagez la story hein. C\'est le movie 🐐']]},
   {t:'Une photo vite fait, on est en retard',eff:{moral:1},rep:[N('Ils filent au studio.')]}]},
 {id:'tournage',lieu:'quartier',cle:()=>'clip'+S.t,quand:()=>S.sorties.some(x=>x.t===S.t&&S.titres[x.id].opts&&S.titres[x.id].opts.clip&&!['Au téléphone','Pas de clip'].includes(S.titres[x.id].opts.clip)),titre:'Tournage du clip',ctx:()=>S.sorties.find(x=>x.t===S.t).id,
  lignes:(l,id)=>{const x=S.titres[id]||{};return [N('Jour de tournage du clip de '+T(id).titre+(x.opts&&x.opts.clip?' avec '+x.opts.clip:'')+'.'),['Réalisateur','On le fait où ? Ici au quartier, ou dans Paris ?']]},
  choix:[{t:'Au Bois-l\'Abbé, avec tout le quartier derrière',eff:{buzz:5,fans:S=>S.fans*.02,energie:-6},rep:[N('Cinquante personnes dans le plan. Ça respire le 94.')]},
   {t:'Dans Paris, plus propre (600 €)',eff:{argent:-600,lib:'Lieu de tournage à Paris',buzz:3,moral:3},rep:[['iDS','Ça fait clip de grandos ça. C\'est dynamique ⭕️']]}]},
 {id:'clash',lieu:'radio',cle:()=>'clash'+S.t,quand:()=>Object.values(S.titres).some(t=>t.etat==='sorti'&&t.rival&&t.sortie===S.t-1),titre:'Même vendredi',ctx:()=>Object.values(S.titres).find(t=>t.rival&&t.sortie===S.t-1).id,
  lignes:(l,id)=>{const t=S.titres[id];return [N(t.rival+' est sorti le même vendredi que '+T(t.id).titre+'. Les comptes de rap comparent les chiffres.'),['iDS','On répond ou quoi ?']]},
  choix:[{t:'Rester classe : féliciter en story',eff:{buzz:2,moral:1},rep:[N('Les commentaires saluent la classe du groupe.')]},
   {t:'Jouer la carte de la compétition',eff:{buzz:5,moral:3,confiance:-2},rep:[N('Ça fait parler. Pas toujours en bien.')]}]},
];
/* Scènes à l'entrée d'un studio */
const SC_STUDIO=[
 {id:'premierStudio',quand:l=>l.studio.palier>=1,titre:'Premier vrai studio',
  lignes:l=>[N(l.nom+'. Une cabine, un vrai micro, un ingé son.'),['Ingé son','Trois heures minimum. On enregistre voix par voix. Qui passe en premier ?']],
  choix:[{t:'KLN, pour poser le refrain',eff:{moral:{KLN:5},q:2},rep:[['KLN','Je vais le tuer ce refrain 🐐']]},{t:'iDS, pour lancer l\'énergie',eff:{moral:{iDS:5},q:2},rep:[['iDS','Lance la prod ⭕️🧨']]},{t:'D2, il est le plus stressé',eff:{moral:{D2:7},confiance:{D2:3}},rep:[['D2','Merci frérot ⏳']]}]},
 {id:'dispute',cle:()=>'disp'+Math.floor(S.t/10),quand:()=>Object.values(S.titres).some(t=>t.etat==='pret'&&t.seances>=2)&&M.alea(S)<.35,titre:'Le refrain',
  lignes:[N('En cabine, deux idées de refrain tournent. Ils te demandent ton avis.'),['KLN','J\'ai une mélodie pour le refrain, écoute ✨'],['iDS','Et si on le faisait à trois ? Tout pour l\'équipe ⭕️'],['D2','Les deux sont lourdes, choisis frérot ⏳']],
  choix:[{t:'La mélodie de KLN',eff:{moral:3,q:2},rep:[['iDS','Validé, elle est trop forte cette mélodie 🧨'],['D2','On pose nos ad-libs dessus ⏳']]},{t:'Le refrain à trois voix',eff:{moral:4,q:2},rep:[['D2','Les trois sur le refrain, c\'est ça L2B ⏳'],['KLN','Ensemble 🐐']]},{t:'Essayer les deux versions (1 jour)',eff:{creneaux:-1,q:4,energie:-8},rep:[N('Ils écoutent les deux versions ensemble et gardent la meilleure. Tout le monde valide.')]}]},
];
function cleDe(sc){return sc.cle?sc.cle():sc.id}
function planifier(){const A=S.scenes;A.attente=A.attente.filter(p=>{if(A.fait.includes(p.cle))return false;if(p.exp<S.t){A.fait.push(p.cle);return false}return true});
 SCENES.forEach(sc=>{try{if(!sc.quand())return}catch(e){return}const k=cleDe(sc);if(A.fait.includes(k)||A.attente.some(p=>p.cle===k))return;A.attente.push({id:sc.id,cle:k,lieu:sc.lieu,exp:S.t+(sc.duree||3),ctx:sc.ctx?sc.ctx():undefined})})}
function enAttente(lid){const L=[];
 S.scenes.attente.filter(p=>p.lieu===lid).sort((a,b)=>(b.id==='paris')-(a.id==='paris')).forEach(p=>L.push({k:'scene',p}));
 S.offres.forEach(o=>{if(lieuOffre(o)===lid)L.push({k:'offre',o})});
 S.concerts.filter(c=>c.etat==='fait'&&!c.vu&&c.t>=S.t-2).forEach(c=>{if(('salle:'+c.salle)===lid||(!SAL[c.salle]&&lid==='quartier'))L.push({k:'concert',c})});
 return L}
const VPH={'krew':'{{reel/medias/krew}}','raprnb':'{{reel/medias/raprnb}}','booska-1son':'{{reel/medias/booska-1son}}','dose-bloc':'{{reel/medias/dose-bloc}}','dose-geo':'{{reel/medias/dose-geo}}','planete-rap':'{{reel/medias/planete-rap}}','trace':'{{reel/medias/trace}}','slash':'{{reel/medias/slash}}','booska-gova':'{{reel/medias/booska-gova}}','konbini':'{{reel/medias/konbini}}','justriadh':'{{reel/medias/justriadh}}','redbull':'{{reel/medias/redbull}}','shades':'{{reel/medias/shades}}','legendes':'{{reel/medias/legendes}}'};
function lieuOffre(o){return o.type==='label'?'label':o.type==='media'||o.type==='video'?'radio':o.type==='feat'?'quartier':o.type==='scene'?(SAL[o.salle]?'salle:'+o.salle:'quartier'):'quartier'}

/* ---------- Monde : rendu ---------- */
const WL=document.getElementById('world');
function construireCarte(){
 const pth=(pts,attr)=>ligne(pts,attr),F='font-family="-apple-system,Segoe UI,Roboto,Arial"',kmPx=1000/(156543.03*Math.cos(48.85*Math.PI/180)/2**ZT);
 const txt=(t,la,lo,sz,fill,extra='')=>{const[x,y]=P(la,lo);return `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" font-size="${sz}" fill="${fill}" text-anchor="middle" ${F} ${extra}>${t}</text>`};
 const svg=`<svg width="${MW}" height="${MH}" viewBox="0 0 ${MW} ${MH}" class="carte">
  <defs>
   <radialGradient id="cgBg" cx="45%" cy="45%" r="75%"><stop offset="0" stop-color="#1d222b"/><stop offset="1" stop-color="#101318"/></radialGradient>
   <pattern id="cgRues" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path d="M0 0H22M0 0V22" stroke="rgba(255,255,255,.035)" stroke-width="1"/></pattern>
   <pattern id="cgRuesP" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M0 0H12M0 0V12" stroke="rgba(255,255,255,.05)" stroke-width="1"/></pattern>
   <filter id="cgGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
   <linearGradient id="cgEau" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e4f7d"/><stop offset="1" stop-color="#173f66"/></linearGradient>
  </defs>
  <rect width="${MW}" height="${MH}" fill="url(#cgBg)"/><rect width="${MW}" height="${MH}" fill="url(#cgRues)"/>
  ${poly(PERIPH,'fill="#1e232c"')}${poly(PERIPH,'fill="url(#cgRuesP)"')}
  ${poly(VINC,'fill="#1b3a29" stroke="#24503a" stroke-width="2"')}${poly(BOUL,'fill="#1b3a29" stroke="#24503a" stroke-width="2"')}
  ${PARCS.map(([la,lo,r])=>{const[x,y]=P(la,lo);return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r*1.6}" fill="#1b3a29" stroke="#24503a" stroke-width="1.5"/>`}).join('')}
  ${ARR.map(([n,la,lo])=>txt(n+(n===1?'er':'e'),la,lo,15,'rgba(255,255,255,.13)','font-weight="800"')).join('')}
  ${BLVD.map(b=>pth(b,'fill="none" stroke="#343c49" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"')).join('')}
  ${Object.entries(AUTO).map(([n,a])=>pth(a,'fill="none" stroke="#2a2618" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"')+pth(a,`fill="none" stroke="${n==='N4'?'#6f6448':'#9c7f3a'}" stroke-width="${n==='N4'?2.5:3}" stroke-linecap="round" stroke-linejoin="round"`)).join('')}
  ${poly(PERIPH,'fill="none" stroke="#e0b040" stroke-width="10" stroke-linejoin="round" opacity=".35" filter="url(#cgGlow)"')}${poly(PERIPH,'fill="none" stroke="#e0b040" stroke-width="4.5" stroke-linejoin="round"')}
  ${pth(SEINE,'fill="none" stroke="#2c6aa3" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" opacity=".35" filter="url(#cgGlow)"')}
  ${pth(SEINE,'fill="none" stroke="url(#cgEau)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"')}
  ${pth(MARNE,'fill="none" stroke="url(#cgEau)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"')}${poly(LAC,'fill="#1e4f7d"')}
  ${ILES.map(il=>poly(il,'fill="#1e232c"')).join('')}
  ${Object.entries(AUTO).map(([n,a])=>{const m=a[Math.floor(a.length*.6)],[x,y]=P(m[0],m[1]);return `<g transform="translate(${x.toFixed(0)},${y.toFixed(0)})"><rect x="-15" y="-9" width="30" height="17" rx="4" fill="${n==='N4'?'#6b6046':'#b8411f'}" stroke="#fff" stroke-width="1.2"/><text y="4" font-size="10.5" font-weight="800" fill="#fff" text-anchor="middle" ${F}>${n}</text></g>`}).join('')}
  ${txt('Seine',48.8130,2.4030,12,'rgba(120,180,240,.75)','font-style="italic" font-weight="600"')}${txt('Marne',48.8300,2.5180,12,'rgba(120,180,240,.75)','font-style="italic" font-weight="600"')}
  ${txt('Bois de Vincennes',48.8340,2.4420,11,'rgba(120,210,150,.6)','font-style="italic"')}${txt('Bois de Boulogne',48.8630,2.2520,11,'rgba(120,210,150,.6)','font-style="italic"')}
  ${MONU.map(([n,la,lo,ic])=>{const[x,y]=P(la,lo);return `<g opacity=".85"><text x="${x.toFixed(0)}" y="${(y+5).toFixed(0)}" font-size="14" fill="#f2d27a" text-anchor="middle" ${F}>${ic}</text><text x="${x.toFixed(0)}" y="${(y+19).toFixed(0)}" font-size="9.5" fill="rgba(242,210,122,.75)" text-anchor="middle" font-weight="600" ${F}>${n}</text></g>`}).join('')}
  ${VILLES.map(([n,la,lo,f])=>txt(n,la,lo,f,f>14?'rgba(255,255,255,.16)':'rgba(255,255,255,.55)',`font-weight="${f>14?900:700}" letter-spacing="${f>14?12:.4}" paint-order="stroke" stroke="rgba(0,0,0,.55)" stroke-width="${f>14?0:3}"`)).join('')}
  <g transform="translate(${MW-70},${MH-90})"><circle r="26" fill="rgba(0,0,0,.35)" stroke="rgba(255,255,255,.25)"/><path d="M0 -20 L6 0 L0 -4 L-6 0Z" fill="#ff453a"/><path d="M0 20 L6 0 L0 4 L-6 0Z" fill="rgba(255,255,255,.6)"/><text y="-30" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" ${F}>N</text></g>
  <g transform="translate(${MW-30-kmPx*2},${MH-28})"><rect x="-6" y="-16" width="${kmPx*2+12}" height="26" rx="6" fill="rgba(0,0,0,.35)"/><path d="M0 0H${(kmPx*2).toFixed(0)}" stroke="#fff" stroke-width="2"/><path d="M0 -5V0M${kmPx.toFixed(0)} -3V0M${(kmPx*2).toFixed(0)} -5V0" stroke="#fff" stroke-width="2"/><text x="${(kmPx*2).toFixed(0)}" y="-6" font-size="9.5" fill="#fff" text-anchor="end" ${F}>2 km</text></g>
  <text x="12" y="${MH-12}" font-size="10" fill="rgba(255,255,255,.35)" ${F}>Paris et Val-de-Marne · tracé d'après les vraies coordonnées</text></svg>`;
 document.getElementById('mapIn').innerHTML=svg+'<div id="pins"></div>';
 document.getElementById('mapIn').style.cssText=`width:${MW}px;height:${MH}px`;
}
function majPins(){const L=lieux();window._L=L;
 /* Code couleur sur la carte : anneau vert / jaune / rouge, ★ sur la meilleure salle */
 const SO=L.filter(l=>l.type==='studio'&&l.ouvert),NS={},NSa={};let top=-1e12,topId=null;
 SO.forEach(l=>{NS[l.id]=noteNiv(l.studio.palier,SO.map(x=>x.studio.palier),l.studio.prix_h*Math.max(l.studio.heures_min||2,3)>S.groupe)});
 L.filter(l=>l.type==='salle').forEach(l=>{const n=noteSalle(l.salle);NSa[l.id]=n[0];if(n[0]==='c-g'&&n[2]>top){top=n[2];topId=l.id}});
 document.getElementById('pins').innerHTML=L.map(l=>{const note=NS[l.id]||NSa[l.id]||'',best=l.id===topId;const n=enAttente(l.id).length,lock=l.type==='studio'&&!l.ouvert,prog=l.type==='salle'&&S.concerts.some(c=>c.salle===l.salle.nom&&(c.etat==='vente'||c.etat==='invite'));
  return `<div class="pin p-${l.type}${lock?' lock':''}${note&&!lock?' r-'+note:''}" data-lieu="${esc(l.id)}" style="left:${l.x.toFixed(0)}px;top:${l.y.toFixed(0)}px"><div class="b" style="background:${COUL[l.type]}">${lock?'🔒':l.ic}${n?`<div class="n">${n}</div>`:prog?'<div class="n g">📅</div>':''}</div>${lock?'':`<small>${best?'★ ':''}${esc(l.nom)}</small>`}</div>`}).join('')}
/* ---------- Les journées : chaque action prend un vrai jour de la semaine ---------- */
const JN=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
function joursLibres(){const sc=M.scolarite(S),base=sc.fini?[0,1,2,3,4,5]:sc.examen?[5]:M.enVacances(S)?[0,1,2,3,4]:[2,5];
 const n=Math.min(base.length,M.creneaux(S));return base.slice(base.length-n)}
function jourCourant(){const L=joursLibres(),c=Math.min(S.semaine.creneaux,L.length);return c>0?L[L.length-c]:null}
function dateJour(j){const d=new Date(M.dateOf(S).getTime()+(j==null?6:j)*864e5);return d.getUTCDate()+' '+MOISL[d.getUTCMonth()]+' '+d.getUTCFullYear()}
function libJour(){const j=jourCourant(),sc=M.scolarite(S);if(j==null)return 'Dimanche '+dateJour(6);return JN[j]+(j===2&&!sc.fini&&!M.enVacances(S)?' après-midi':'')+' '+dateJour(j)}
function passerJour(av0){const j=jourCourant();majMonde();const el=document.getElementById('dayT');
 put('dayT',j==null?'<small>Fin de la semaine</small><b>Plus de journée libre</b>':`<small>Le jour suivant</small><b>${esc(libJour())}</b>`);el.classList.remove('on');void el.offsetWidth;el.classList.add('on')}
window.apresStudio=()=>passerJour();
function majHud(){const sc=M.scolarite(S),vac=M.enVacances(S),c=S.semaine.creneaux,L=joursLibres(),jc=jourCourant(),prog=S.sorties.some(x=>x.t===S.t);
 put('hudDate',esc(libJour()));
 put('hudSco',sc.fini?'Plus de cours · 100 % musique':esc(sc.examen?sc.examen:(vac?'Vacances scolaires · '+sc.classe:sc.classe+' · cours en semaine')));
 put('hudJours',JN.map((n,i)=>{const libre=L.includes(i),passe=libre&&(jc==null||i<jc),cl=i===jc?'auj':libre&&!passe?'libre':libre?'fait':(!sc.fini&&!vac&&i<5)?'cours':'off';
  return `<i class="${cl}" title="${n}">${n[0]}${i===4&&prog?'<u>♪</u>':''}</i>`}).join('')+`<span class="leg">${c?c+' jour'+(c>1?'s':'')+' libre'+(c>1?'s':''):'semaine finie'} ⓘ</span>`);
 put('hudArgent',eu0(S.groupe));
 const u=S.inbox.filter(m=>!m.lu).length+S.offres.length;const b=document.getElementById('telBadge');b.textContent=u;b.style.display=u?'grid':'none'}
/* ---------- Début : le quartier seulement. La carte s'ouvre quand le groupe perce ---------- */
function dansHub(l){return l.type==='quartier'||l.type==='ecole'||(l.type==='studio'&&l.ouvert&&/\b94\d{3}\b/.test(l.sous))||(l.type==='salle'&&/^Salle des fêtes/.test(l.salle.nom))}
function majCarte(){if(!S.carte&&(S.palierStudio>=2||S.contrat||S.fans>=8000||S.offres.some(o=>o.type==='label'||o.type==='media'||o.type==='video'))){S.carte=true;sauver()}
 const ok=S.carte&&S.scenes.fait.includes('paris');document.body.classList.toggle('hubmode',!ok);return ok}
function objectif(){const T0=Object.values(S.titres),pret=T0.find(t=>t.etat==='pret'),prog=S.sorties.find(x=>x.t>=S.t),sortis=T0.filter(t=>t.etat==='sorti').length,carte=document.body.classList.contains('hubmode')?false:true;
 const L=window._L||lieux(),pend=L.find(l=>enAttente(l.id).length&&(carte||dansHub(l)));
 if(!S.scenes.fait.includes('intro'))return ['Écoute le son des petits','Ils t\'attendent dans la chambre de D2.',()=>ouvrirLieu('quartier')];
 if(pend&&pend.id==='quartier'&&S.scenes.attente.some(p=>p.id==='paris'))return ['Paris s\'ouvre','Passe au quartier : la carte se débloque.',()=>ouvrirLieu('quartier')];
 if(!T0.length)return S.groupe>=135?['Enregistre ton premier son','Studio LaChambre (35 €/h, 3 h minimum)'+(M.chambreOk(S)?' ou gratuitement dans la chambre de D2.':'.'),()=>ouvrirLieu('studio:Studio LaChambre')]:['Enregistre ton premier son','Dans la chambre de D2 : gratuit.',()=>ouvrirStudio(M.studiosDispos(S)[0].nom)];
 if(prog&&!S.semaine.creneaux)return ['Vendredi, ça sort','La sortie est programmée. Touche « Semaine suivante ».',null];
 if(pret&&!sortis)return ['Sors ton son','Sors le téléphone › Distrib › Programmer une sortie.',()=>ouvrirTel('release')];
 if(pend)return ['On t\'attend : '+pend.nom,'Touche le lieu avec la pastille rouge.',()=>ouvrirLieu(pend.id)];
 if(S.membres.some(m=>m.energie<25))return ['Le groupe est épuisé','Laisse-les souffler : téléphone › Agenda › Semaine off.',()=>ouvrirTel('agenda')];
 if(S.projet){const P=S.projet,man=M.PROJ[P.type].min-T0.filter(t=>t.etat==='pret').length,d=P.t-S.t,aFaire=M.titresDispos(S).some(t=>!t.inedit&&(!S.titres[t.id]||S.titres[t.id].etat==='studio'));if(man>0&&aFaire&&S.semaine.creneaux>0)return ['Ton '+P.type+' sort dans '+d+' sem.','Il manque '+man+' son'+(man>1?'s':'')+' prêt'+(man>1?'s':'')+'. Va au studio.',()=>ouvrirLieu('studio:Studio LaChambre')]}
 if(!S.projet&&!S.projetVu&&M.projetsDispos(S).length){return ['Prépare un EP','Avec du buzz, faut s\'organiser : annonce un EP (Distrib › Sortie) et enregistre les sons d\'ici la date.',()=>{S.projetVu=true;sauver();ouvrirTel('release')}]}
 if(!pret&&!prog&&!M.titresDispos(S).some(t=>!t.inedit&&(!S.titres[t.id]||S.titres[t.id].etat!=='programme'))){const n=M.prochainSon(S);if(n)return ['Plus de vrai son à enregistrer','Le prochain arrive dans '+n+' semaine'+(n>1?'s':'')+'. Partez en vacances en attendant.',()=>ouvrirStudio(M.studiosDispos(S)[0].nom)]}
 if(pret)return ['Un son est prêt','Programme-le dans Distrib, ou fais une séance de plus pour l\'améliorer.',()=>ouvrirTel('release')];
 if(S.semaine.creneaux>0)return S.groupe>=135?['Enregistre le prochain son',S.semaine.creneaux+' jour'+(S.semaine.creneaux>1?'s':'')+' de musique cette semaine.',()=>ouvrirLieu('studio:Studio LaChambre')]:['Plus beaucoup d\'argent','Enregistre gratuitement dans la chambre de D2, ou attends les revenus.',()=>ouvrirStudio(M.studiosDispos(S)[0].nom)];
 return ['La semaine est finie','Plus de journée libre. Touche « Semaine suivante ».',null]}
let OBJ=null;
function majObjectif(){const o=objectif();OBJ=o;put('finSem',S.semaine.creneaux?'Finir la semaine ›':'Semaine suivante ›');put('obj',`<small>Objectif</small><b>${esc(o[0])}</b><p>${esc(o[1])}</p>${o[2]?'<div class="obtn">Y aller ›</div>':''}${(()=>{const D=M.defisEtat(S);return D.length&&S.chap1==='fini'?'<div class="obj-d"><small>Défis de la semaine</small>'+D.map(d=>`<span class="${d.fait?'ok':''}">${d.fait?'✓':'○'} ${esc(d.t)}</span>`).join('')+'</div>':''})()}`);document.getElementById('finSem').classList.toggle('glow',!o[2]);placerObj()}
function placerObj(){const h=document.getElementById('hud'),o=document.getElementById('obj');if(!h||!o)return;const b=h.getBoundingClientRect().bottom;if(b>0)o.style.top=Math.round(b+8)+'px';
 requestAnimationFrame(()=>{const hi=document.querySelector('.hub-in'),ob=o.getBoundingClientRect().bottom;if(hi&&ob>0)hi.style.paddingTop=Math.round(ob+16)+'px'})}
addEventListener('resize',()=>requestAnimationFrame(placerObj));
document.getElementById('obj').onclick=()=>{if(OBJ&&OBJ[2])OBJ[2]()};
function majHub(){const L0=(window._L||lieux()).filter(dansHub),stus=L0.filter(l=>l.type==='studio'),pref=stus.find(l=>l.nom===ST.studio)||stus[0];
 /* un seul « Studio » : le choix du studio se fait dans l'écran studio */
 const L=L0.filter(l=>l.type!=='studio');if(pref)L.splice(1,0,Object.assign({},pref,{hubStudio:1}));put('hubQ',S.semaine.creneaux?'Qu\'est-ce que vous faites aujourd\'hui ?':'Plus de journée libre cette semaine.');
 put('hubTiles',L.map(l=>{const n=enAttente(l.id).length;const off=l.hubStudio&&S.semaine.creneaux<1;return `<div class="tile${off?' off':''}" data-lieu="${esc(l.id)}"><div class="th" style="background-image:url(${l.photo})"></div><div class="tx"><b>${esc(l.hubStudio?'Studio':l.nom)}</b><small>${esc(l.hubStudio?(S.semaine.creneaux<1?'Plus de jour libre cette semaine':'Enregistrer un son · '+l.nom):l.sous)}</small></div>${n?`<div class="n">${n}</div>`:''}</div>`}).join(''))}
document.getElementById('hub').addEventListener('click',e=>{const t=e.target.closest('[data-lieu]');if(t)ouvrirLieu(t.dataset.lieu)});
function majMonde(){majCarte();planifier();const ok=majCarte();majPins();majHud();if(!ok)majHub();majObjectif();if(STU_OUVERT)renderStudio()}
window.majMonde=majMonde;window.apresStudio=()=>{};

/* ---------- Toast du monde ---------- */
function wtoast(html,ms=3000){const t=document.getElementById('wtoast');t.innerHTML=html;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),ms)}
window.wtoast=wtoast;

/* ---------- Lieu : menu ou scène ---------- */
const SCN=document.getElementById('scene');let LIEU=null;
function ouvrirScene(photo,titre,sous,ill){SCN.classList.add('on');const r=document.body.classList.contains('hubmode')?'‹ Quartier':'‹ Carte';put('scBack',r);put('stuBack',r);document.getElementById('scBg').style.backgroundImage=`url(${photo})`;
 put('scT',esc(titre));put('scS',esc(sous||'')+(ill?' · photo d\'illustration':''));put('scPanel','');document.getElementById('scPanel').scrollTop=0}
function fermerScene(){SCN.classList.remove('on');LIEU=null;majMonde()}
function ouvrirLieu(id){const l=(window._L||lieux()).find(x=>x.id===id);if(!l)return;LIEU=l;
 const att=enAttente(l.id);
 if(att.length){const a=att[0];if(a.k==='scene'){const sc=SCENES.find(x=>x.id===a.p.id);S.scenes.attente=S.scenes.attente.filter(p=>p!==a.p);S.scenes.fait.push(a.p.cle);sauver();return jouer(sc,l,null,a.p.ctx)}
  if(a.k==='offre')return jouerOffre(a.o,l);if(a.k==='concert')return jouerConcert(a.c,l)}
 if(l.type==='studio'&&S.semaine.creneaux<1&&!Object.values(S.titres).some(t=>t.etat==='pret'))return plusDeJours();
 if(l.type==='studio'&&l.ouvert){const sc=SC_STUDIO.find(x=>{const k=cleDe(x);if(S.scenes.fait.includes(k))return false;try{return x.quand(l)}catch(e){return false}});
  if(sc){S.scenes.fait.push(cleDe(sc));sauver();return jouer(sc,l,()=>ouvrirStudio(l.studio.nom))}return ouvrirStudio(l.studio.nom)}
 menuLieu(l)}
function act(lib,dispo,id,sous){return `<div class="ch${dispo?'':' dis'}" data-act="${id}">${lib}${sous?`<small>${sous}</small>`:''}</div>`}
function menuLieu(l){ouvrirScene(l.photo,l.nom,l.sous,l.ill);const c=S.semaine.creneaux,fait=a=>S.semaine.actions.includes(a);let h='';
 if(l.type==='quartier'){h=`<p class="sc-p">Le quartier. C'est ici que tout a commencé.</p>
  ${act('Traîner ensemble au quartier',c>0&&!fait('soiree'),'soiree',fait('soiree')?'Déjà fait cette semaine':'Prend la journée · moral et énergie')}
  ${act('Filmer un freestyle au téléphone',c>0&&!fait('freestyle'),'freestyle',fait('freestyle')?'Déjà fait cette semaine':'Prend la journée · un peu de buzz')}
  ${M.chambreOk(S)?act('Enregistrer dans la chambre de D2',c>0,'chambre','Prend la journée · gratuit · micro USB'):'<p class="sc-p mut">La chambre de D2, c\'était le début. Maintenant L2B enregistre en vrai studio.</p>'}`}
 else if(l.type==='ecole'){const sc=M.scolarite(S),pv=prochainesVacances();h=`<p class="sc-p"><b>${esc(sc.texte)}</b>. Ils sont nés en 2004 : en 2017 ils entrent en 4e. Classe supposée sans redoublement.</p>
  <div class="card"><div class="li"><span style="color:#fff">Semaine de cours</span><span>mer. après-midi + week-end = 2 jours</span></div><div class="li"><span style="color:#fff">Vacances</span><span>5 jours de musique</span></div>${pv?`<div class="li"><span style="color:#fff">Prochaines vacances</span><span>${esc(pv[0])} · ${pv[1]} sem.</span></div>`:''}<div class="li"><span style="color:#fff">Examens</span><span>brevet 2019 · bac 2022</span></div></div>
  ${S.malus&&S.t<S.malus.jusqu?act('Faire les devoirs ensemble pour calmer les parents',c>0,'devoirs','1 jour · lève la punition'):''}
  <p class="src">Calendrier officiel des vacances de l'académie de Créteil (data.education.gouv.fr).</p>`}
 else if(l.type==='studio'){const s=l.studio;h=`<p class="sc-p">${esc(s.note||'')}</p><div class="card"><div class="li"><span style="color:#fff">Tarif</span><span>${s.prix_h} €/h${s.estime?' (estimé)':''}</span></div><div class="li"><span style="color:#fff">Se débloque</span><span>${esc(s.condition||'')}</span></div></div><p class="sc-p mut">Pas encore accessible pour L2B. ${esc(s.nom_palier||'')}.</p>`}
 else if(l.type==='salle'){const s=l.salle,pc=S.concerts.filter(x=>x.salle===s.nom&&(x.etat==='vente'||x.etat==='invite')),ref=s.jauge<500?15:s.jauge<2000?28:s.jauge<8000?42:62,d=Math.min(s.jauge,M.demande(S,s,ref));
  h=`<div class="card"><div class="li"><span style="color:#fff">Jauge</span><span>${nf(s.jauge)} places</span></div><div class="li"><span style="color:#fff">Coût estimé d'une date</span><span>${eu0(s.cout_estime)}</span></div><div class="li"><span style="color:#fff">Remplissage estimé à ${ref} €</span><span class="${d/s.jauge>.8?'pos':d/s.jauge<.5?'neg':''}">${Math.round(d/s.jauge*100)} %</span></div></div>
  ${pc.map(x=>`<div class="card"><b>${x.t===S.t?'Ce samedi soir':samediTxt(x.t).replace(/^s/,'S')}</b>${x.t===S.t?'<div style="font-size:13px;color:#ffd60a">Le concert a lieu à la fin de la semaine : touche « Finir la semaine ».</div>':''}<div class="mut" style="font-size:13px">${x.etat==='invite'?'Invités · cachet '+eu0(x.cachet):nf(x.vendus)+' / '+nf(x.jauge)+' billets vendus'}</div></div>`).join('')}
  ${act('Réserver une date (téléphone · Billetterie)',true,'reserver','Le booking se fait par téléphone')}
  <p class="src">Jauge réelle. Coût de location non public : estimation.</p>`}
 else if(l.type==='label'){const c2=S.contrat;h=c2?`<div class="card"><small class="mut">Votre label</small><div style="font-weight:700;font-size:17px">${esc(c2.label)}</div><div class="li"><span>Votre part</span><span>${Math.round(c2.part*100)} %</span></div><div class="li"><span>Avance restant à rembourser</span><span>${eu0(c2.recoup)}</span></div></div>`:'<p class="sc-p">Personne ne vous attend ici pour l\'instant. Les labels viennent quand le groupe pèse : fans, écoutes, buzz.</p>'}
 else if(l.type==='radio'){h=`<p class="sc-p">Les médias viendront vers vous quand le buzz sera là.</p><div class="lbl">Ils ont reçu L2B dans la réalité</div><div class="card">${DD.medias.filter(m=>['média','radio','télé'].includes(m.type)).slice(0,8).map(m=>`<div class="li"><span style="color:#fff">${esc(m.chaine)}</span><span>${kfmt(m.vues)} vues</span></div>`).join('')}</div>`}
 put('scPanel',h)}
document.getElementById('scPanel').addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a)return;if(a.classList.contains('dis')){const why=(a.querySelector('small')||{}).textContent||'';if(S.semaine.creneaux<1&&!/Déjà/.test(why))return plusDeJours();return wtoast(why&&!/^Prend/.test(why)?esc(why):'Pas possible pour l\'instant.')}const k=a.dataset.act,l=LIEU;
 if(k==='chambre')return ouvrirStudio(M.studiosDispos(S)[0].nom);
 if(k==='reserver'){CC.salle=l.salle.nom;CC.prix=null;fermerScene();return ouvrirTel('concert')}
 if(S.semaine.creneaux<1)return wtoast('Plus de journée libre cette semaine. Passe à la semaine suivante.');
 const av0=snap();S.semaine.creneaux--;S.semaine.actions.push(k);
 if(k==='soiree')M.appliquer(S,{moral:7,energie:4});
 if(k==='freestyle'){M.appliquer(S,{buzz:(1.5+M.alea(S)*2)*(1-S.buzz/110),insta:S.insta*.01+S.fans*.004,energie:-6})}
 if(k==='devoirs')M.appliquer(S,{levee:1,moral:-2});
 sauver();wtoast(diff(av0).map(x=>x[0]).join(' · ')||'Fait.');menuLieu(l);passerJour()});

/* ---------- Dialogue ---------- */
function snap(){return {groupe:S.groupe,buzz:S.buzz,fans:S.fans,insta:S.insta,moral:moyM('moral'),energie:moyM('energie'),confiance:moyM('confiance'),jours:S.semaine.creneaux}}
function diff(a){const b=snap(),R=[],f=(k,lib,fmt,mini)=>{const d=b[k]-a[k];if(Math.abs(d)>=(mini||.5))R.push([`${lib} ${d>0?'+':'−'}${fmt(Math.abs(d))}`,d>0])};
 f('groupe','Compte',eu0,1);f('buzz','Buzz',x=>Math.round(x));f('fans','Fans',kfmt,1);f('insta','Insta',kfmt,1);f('moral','Moral',x=>Math.round(x));f('energie','Énergie',x=>Math.round(x));f('confiance','Confiance',x=>Math.round(x));f('jours','Jours',x=>Math.round(x));return R}
function bulle([qui,txt]){if(!qui)return `<div class="dl nar">${esc(txt)}</div>`;
 const mem=['KLN','iDS','D2'].includes(qui);return `<div class="dl">${av(mem?qui:qui.replace(/^Un /,''),34)}<div class="bb"><small style="color:${MEM[qui]||'#aeaeb2'}">${esc(qui)}</small>${esc(txt)}</div></div>`}
function dialogue(lignes,fin){const pn=document.getElementById('scPanel');let i=0;
 const suite=()=>{pn.querySelector('.tap')?.remove();if(i<lignes.length){pn.insertAdjacentHTML('beforeend',bulle(lignes[i++]));if(i<lignes.length)pn.insertAdjacentHTML('beforeend','<div class="tap">Touche pour continuer ▸</div>');pn.scrollTop=pn.scrollHeight;if(i>=lignes.length){pn.onclick=null;setTimeout(fin,250)}}};
 pn.onclick=e=>{if(e.target.closest('.ch'))return;suite()};suite()}
function choix(L,onPick){const pn=document.getElementById('scPanel');pn.insertAdjacentHTML('beforeend',`<div class="chs">${L.map((c,i)=>`<div class="ch" data-c="${i}">${esc(c.t)}</div>`).join('')}</div>`);pn.scrollTop=pn.scrollHeight;
 const t0=Date.now();pn.querySelector('.chs').addEventListener('click',e=>{const c=e.target.closest('[data-c]');if(!c||Date.now()-t0<450)return;pn.querySelector('.chs').remove();pn.insertAdjacentHTML('beforeend',`<div class="dl me"><div class="bb">${esc(L[+c.dataset.c].t)}</div></div>`);onPick(L[+c.dataset.c])})}
function effet(e){if(!e)return;const x=Object.assign({},e);['fans','insta'].forEach(k=>{if(typeof x[k]==='function')x[k]=x[k](S)});if(x.repos){M.repos(S);delete x.repos}M.appliquer(S,x)}
function conclure(av0,rep,reel,ensuite){const pn=document.getElementById('scPanel');let k=0;
 const step=()=>{if(k<rep.length){pn.insertAdjacentHTML('beforeend',bulle(rep[k++]));pn.scrollTop=pn.scrollHeight;setTimeout(step,650);return}
  const D=diff(av0);pn.insertAdjacentHTML('beforeend',`${D.length?`<div class="res">${D.map(d=>`<span class="${d[1]?'pos':'neg'}">${d[0]}</span>`).join('')}</div>`:''}${reel?'<div class="res"><span class="reel">✓ Fait réel</span></div>':''}<div class="btn" id="scOk">Continuer</div>`);pn.scrollTop=pn.scrollHeight;
  document.getElementById('scOk').onclick=e=>{e.stopPropagation();sauver();if(S.scenes.fait.includes('paris')&&document.body.classList.contains('hubmode')){fermerScene();centrer(48.8075,2.5335,false);return}if(ensuite)ensuite();else if(LIEU&&enAttente(LIEU.id).length)ouvrirLieu(LIEU.id);else if(LIEU&&!['studio'].includes(LIEU.type))menuLieu(LIEU);else fermerScene();majHud()}};
 step()}
function jouer(sc,l,ensuite,ctx){let lignes;try{lignes=typeof sc.lignes==='function'?sc.lignes(l,ctx):sc.lignes}catch(e){return ensuite?ensuite():menuLieu(l)}ouvrirScene(sc.photo||l.photo,sc.titre,l.nom,!sc.photo&&l.ill);
 dialogue(lignes,()=>choix(sc.choix,c=>{const a=snap();effet(c.eff);sauver();conclure(a,(typeof c.rep==='function'?c.rep():c.rep)||[],sc.reel,ensuite)}))}
/* Offres reçues : rendez-vous en personne */
function jouerOffre(o,l){const D={label:[[o.de||'Le label',o.titre],[o.de||'Le label',`${o.contrat} · avance ${eu0(o.avance)} · votre part ${Math.round(o.part*100)} % · ${o.duree} an${o.duree>1?'s':''}.`],['KLN','Faut pas signer n\'importe quoi frérot. Tu captes ?']],
  media:[['Attachée de presse',o.titre],['iDS','Capte, ça peut nous faire connaître ⭕️']],scene:[['Booker',o.titre],['Booker',`${o.salle}, ${nf(o.jauge)} personnes. Cachet ${eu0(o.cachet)}.`]],producteur:[[o.nom,o.titre],[o.nom,'J\'ai des prods pour vous. On essaie ?']],
  video:[['Attachée de presse',o.titre],['Attachée de presse','Une journée de tournage. Ça va faire parler de vous.'],['D2','On est des anciens jeunes, on assume la caméra ⏳']],
  feat:[[o.de,'Wesh L2B, j\'ai kiffé vos derniers sons. On fait un feat ?'],['KLN','Frérot, c\'est un vrai level up 🐐'],['','S\'il accepte, il posera sur votre prochain son (feat simulé).']]}[o.type]||[[ '',o.titre]];
 if(o.type==='video'&&VPH[o.vid])ouvrirScene(VPH[o.vid],o.de,'Vraie vidéo de '+o.de+' avec L2B (miniature YouTube) · moment de la partie simulé',false);else ouvrirScene(l.photo,o.type==='label'?'Rendez-vous · '+(o.de||''):o.titre,l.nom,l.ill);
 const C=o.type==='label'?[{t:'Accepter (vote du groupe)',r:'oui'},{t:'Contre-proposer : +50 % d\'avance, +5 points',r:'contre'},{t:'Refuser',r:'non'}]:[{t:'Accepter',r:'oui'},{t:'Refuser',r:'non'}];
 dialogue(D,()=>choix(C,c=>{const a=snap();let rep=[];
  if(c.r!=='non'&&o.type==='label'){const v=vote(o),pour=v.filter(x=>x.pour).length;rep.push(['',`Vote : ${v.map(x=>x.id+(x.pour?' pour':' contre')).join(', ')}.`]);
   if(pour<2){S.offres=S.offres.filter(x=>x!==o);rep.push(['','Le groupe dit non à la majorité. L\'offre est refusée.'],['KLN','La VAR est négative, frérot.']);sauver();return conclure(a,rep,o.reel)}}
  const r=M.repondre(S,o.id,c.r!=='non',c.r==='contre'?{avance:Math.round(o.avance*1.5),part:Math.min(.6,o.part+.05)}:null);rep.push(['',r.msg||'C\'est noté.']);sauver();conclure(a,rep,o.reel)}))}
function jouerConcert(c,l,ensuite){c.vu=true;const plein=c.vendus>=c.jauge*.97,lv=photoLive(c.salle,c.jauge,c.t);
 ouvrirScene(lv[0],c.salle.split(' (')[0]+' · après le concert',lv[1],false);
 dialogue([['',`${nf(c.vendus)} personnes sur ${nf(c.jauge)}.${plein?' Complet.':''}`],[plein?'KLN':'D2',plein?'T\'as entendu le bruit frérot ?! 🐐':'C\'était pas plein, mais ceux qui étaient là ont kiffé ⏳']],
  ()=>choix([{t:'Remercier les fans en story',eff:{insta:c.vendus*.3,buzz:2}},{t:'Fêter ça avec le groupe (200 €)',eff:{moral:8,argent:-200,lib:'Soirée après concert'}},{t:'Débrief : préparer la prochaine date',eff:{confiance:3,niveau:.5}}],
   x=>{const a=snap();effet(x.eff);sauver();conclure(a,[],false,ensuite)}))}

/* ---------- Studio dans le monde ---------- */
let STU_OUVERT=false;
function ouvrirStudio(nom){ST.studio=nom;put('stuBack',document.body.classList.contains('hubmode')?'‹ Quartier':'‹ Carte');STU_OUVERT=true;SCN.classList.remove('on');document.getElementById('wStudio').classList.add('on');renderStudio();document.querySelector('#wStudio .sheet').scrollTop=0}
function fermerStudio(){STU_OUVERT=false;document.getElementById('wStudio').classList.remove('on');LIEU=null;majMonde()}
document.getElementById('stuBack').onclick=fermerStudio;
document.getElementById('scBack').onclick=fermerScene;

/* ---------- Téléphone : le sortir, le ranger ---------- */
const PW=document.getElementById('phoneWrap');let TEL=false,telAnim=null;
function ouvrirTel(id){finishBusy();if(id){if(id==='lock'){hideAll('lock');show('lock');cur='lock';$('#padlock').classList.remove('open');setClock('lock');renderLock()}
  else{hideAll(id);show(id);cur=id;setClock(id);window.RENDER(id);if(id!=='home')renderHome()}}
 if(TEL)return;TEL=true;PW.classList.remove('off');document.body.classList.add('tel');fit();if(telAnim)telAnim.stop();
 telAnim=spring({from:1,to:0,response:.48,damping:.86,onUpdate:x=>{PW.style.transform=`translateY(${x*100}%)`;PW.style.setProperty('--bd',1-x)},onDone:()=>{PW.style.transform=''}})}
function rangerTel(){if(!TEL)return;finishBusy();TEL=false;if(telAnim)telAnim.stop();document.body.classList.remove('tel');
 telAnim=spring({from:0,to:1,response:.42,damping:1,onUpdate:x=>{PW.style.transform=`translateY(${x*100}%)`;PW.style.setProperty('--bd',1-x)},onDone:()=>{PW.classList.add('off');PW.style.transform=''}});majMonde()}
window.ouvrirTel=ouvrirTel;
document.getElementById('telBtn').onclick=()=>ouvrirTel(S.notifs.length>(S.nfVus||0)?'lock':cur==='lock'?'home':null);
document.getElementById('rangeBtn').onclick=rangerTel;
PW.addEventListener('click',e=>{if(e.target===PW)rangerTel()});

/* ---------- Fin de semaine ---------- */
let FIN=false;
document.getElementById('finSem').onclick=()=>{if(FIN)return;FIN=true;
 const r=M.semaineSuivante(S);faireBilan(r);planifier();sauver();
 const w=document.getElementById('week');put('wkT',esc(dateLongue().replace(/^\S+ /,'')));
 put('wkP',(BILAN?esc(BILAN.sous)+' · ':'')+nf(r.streams)+' écoutes cette semaine · '+(r.fans>=0?'+':'')+nf(r.fans)+' fans');
 w.classList.add('on');setTimeout(()=>{w.classList.remove('on');FIN=false;majMonde();if(S.notifs.length){ouvrirTel('lock');navigator.vibrate&&navigator.vibrate(60)}},1900)};

/* ---------- Carte : glisser à la souris, recentrer ---------- */
const MAP=document.getElementById('map');
MAP.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;const x0=e.clientX,y0=e.clientY,sl=MAP.scrollLeft,st=MAP.scrollTop;let m=false;
 const mv=ev=>{const dx=ev.clientX-x0,dy=ev.clientY-y0;if(Math.hypot(dx,dy)>4)m=true;MAP.scrollLeft=sl-dx;MAP.scrollTop=st-dy};
 const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);if(m){MAP._drag=true;setTimeout(()=>MAP._drag=false,30)}};addEventListener('pointermove',mv);addEventListener('pointerup',up)});
MAP.addEventListener('click',e=>{if(MAP._drag)return;const p=e.target.closest('[data-lieu]');if(p)ouvrirLieu(p.dataset.lieu)});
function centrer(lat,lon,lisse){const[x,y]=P(lat,lon);MAP.scrollTo({left:x-MAP.clientWidth/2,top:y-MAP.clientHeight/2,behavior:lisse?'smooth':'auto'})}
document.getElementById('recentre').onclick=()=>centrer(48.8075,2.5335,true);
document.getElementById('versParis').onclick=()=>centrer(48.862,2.345,true);

/* ---------- Dossier Musique (comme un dossier iOS) ---------- */
const FAPPS=[['spotify','Spotify for Artists','pf-spotify'],['streams','Apple Music for Artists','pf-apple'],['deezer','Deezer for Creators','pf-deezer'],['amazon','Amazon Music for Artists','pf-amazon'],['ytmusic','YouTube Music','pf-ytmusic'],['ytstudio','YouTube Studio','pf-ytstudio']];
(function(){const g=document.getElementById('grid'),f=document.createElement('div');f.className='app';f.id='fldMus';
 f.innerHTML=`<div class="fico">${FAPPS.map(a=>icon(a[0],13)).join('')}</div><span>Musique</span>`;g.insertBefore(f,g.children[4]||null);
 const ov=document.getElementById('folder');ov.innerHTML=`<div class="fd-t">Musique</div><div class="fd-p">${FAPPS.map(a=>`<div class="app" data-fgo="${a[2]}">${icon(a[0],60)}<span>${a[1]}</span></div>`).join('')}</div>`;
 const P2=ov.querySelector('.fd-p');let fa=null;
 const anim=(ouvre)=>{const r=relRect(f.firstElementChild),pr=relRect(P2),sx=r.w/pr.w,dx=r.x+r.w/2-(pr.x+pr.w/2),dy=r.y+r.h/2-(pr.y+pr.h/2);if(fa)fa.stop();
  fa=spring({from:ouvre?0:1,to:ouvre?1:0,response:.42,damping:ouvre?.8:1,onUpdate:t=>{const k=clamp(t,0,1.2);P2.style.transform=`translate(${dx*(1-k)}px,${dy*(1-k)}px) scale(${sx+(1-sx)*k})`;ov.style.setProperty('--o',clamp(t,0,1))},onDone:()=>{if(!ouvre)ov.classList.remove('on')}})};
 f.addEventListener('click',e=>{if(dragged)return;e.stopPropagation();ov.classList.add('on');anim(true)});
 ov.addEventListener('click',e=>{const a=e.target.closest('[data-fgo]');if(a){if(fa)fa.stop();ov.classList.remove('on');go(a.dataset.fgo,f);return}if(!e.target.closest('.fd-p'))anim(false)});
})();

/* ---------- Démarrage ---------- */
construireCarte();planifier();majMonde();
/* ---------- Ouverture : le Zénith en 2025, puis retour en 2017 ---------- */
const COLD=[
 {ph:'{{reel/zenith/zenith-01}}',cap:'Photo réelle : le Zénith de Paris (Commons)',l:['28 novembre 2025.','Zénith de Paris. 6 804 places. Complet.','Toute la salle chante chaque mot.','Sur scène : KLN, iDS et D2. L2B.']},
 {ph:'{{reel/l2b/l2b-01-hd}}',cap:'Photo réelle : L2B en concert (Beauregard 2026, Commons CC BY-SA)',l:['Trois gars de Bois-l\'Abbé, à Champigny.','Des centaines de millions d\'écoutes.','Mais tout a commencé dans une chambre.']},
 {ph:'{{rue-banlieue-nuit}}',cap:'',l:['Huit ans plus tôt.','Champigny-sur-Marne, octobre 2017.','Ils ont 13 ans. Toi, tu es le grand frère d\'iDS.','Ton téléphone vibre.']}];
