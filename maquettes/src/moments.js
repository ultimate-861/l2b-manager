/* L2B Manager — les moments forts : écran titre, son (WebAudio), la prise en studio (jeu de rythme),
   la nuit de sortie en direct, et le chapitre 1 guidé. */

/* ---------- Son : tout est synthétisé (aucun fichier audio) ---------- */
const AU=(()=>{let ctx=null,out=null,noise=null,muet=false;
 try{muet=localStorage.getItem('l2b-son')==='0'}catch(e){}
 /* iPhone : sans ça, le bouton silencieux coupe tout le son du jeu */
 function debloquerIOS(){try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch(e){}}
 function init(){debloquerIOS();if(ctx){if(ctx.state!=='running')ctx.resume().catch(()=>{});return ctx}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx=new C();
  out=ctx.createGain();out.gain.value=muet?0:.8;const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;out.connect(comp);comp.connect(ctx.destination);
  noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return ctx}
 const env=(g,t,a,v,dec)=>{g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+dec)};
 function osc(type,f,t,v,dec,dest,glide){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(glide?f*glide:f,t);if(glide)o.frequency.exponentialRampToValueAtTime(f,t+.04);
  env(g,t,.004,v,dec);o.connect(g);g.connect(dest||out);o.start(t);o.stop(t+dec+.05);return o}
 function bruit(t,dur,v,type,f,q,dest){const s=ctx.createBufferSource(),fl=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;fl.type=type;fl.frequency.value=f;fl.Q.value=q||.7;
  env(g,t,.002,v,dur);s.connect(fl);fl.connect(g);g.connect(dest||out);s.start(t,Math.random()*.5);s.stop(t+dur+.05)}
 const sat=(()=>{let ws=null;return()=>{if(ws&&ws._o===out)return ws;ws=ctx.createWaveShaper();ws._o=out;const c=new Float32Array(256);for(let i=0;i<256;i++){const x=i/128-1;c[i]=Math.tanh(x*2.2)}ws.curve=c;ws.connect(out);return ws}})();
 const I={
  kick(t,v=1){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(170,t);o.frequency.exponentialRampToValueAtTime(42,t+.11);env(g,t,.002,v,.42);o.connect(g);g.connect(out);o.start(t);o.stop(t+.5)},
  b808(t,f,dur,v=.55){osc('sine',f,t,v,dur,sat(),1.6)},
  clap(t,v=.5){[0,.011,.022].forEach((d,i)=>bruit(t+d,i<2?.03:.2,v,'bandpass',1400,.8))},
  hat(t,v=.13,open){bruit(t,open?.18:.035,v,'highpass',7500)},
  bell(t,f,v=.07){osc('sine',f,t,v,.9);osc('sine',f*3.01,t,v*.25,.25)},
  pad(t,f,dur,v=.05){[1,1.5,2.005].forEach(k=>{const o=ctx.createOscillator(),g=ctx.createGain(),fl=ctx.createBiquadFilter();o.type='sawtooth';o.frequency.value=f*k;fl.type='lowpass';fl.frequency.value=700;
   g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v/k,t+dur*.4);g.gain.linearRampToValueAtTime(0.0001,t+dur);o.connect(fl);fl.connect(g);g.connect(out);o.start(t);o.stop(t+dur+.05)})},
  foule(t,dur,v=.35){const s=ctx.createBufferSource(),fl=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;s.loop=true;fl.type='bandpass';fl.frequency.value=900;fl.Q.value=.4;
   g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+dur*.35);g.gain.linearRampToValueAtTime(v*.8,t+dur*.8);g.gain.linearRampToValueAtTime(0.0001,t+dur);s.connect(fl);fl.connect(g);g.connect(out);s.start(t);s.stop(t+dur+.05)},
  ding(t){osc('sine',1318.5,t,.16,.35);osc('sine',1760,t+.09,.14,.5)},
  tick(t){osc('square',2200,t,.025,.02)},
  tap(t,f){osc('triangle',f,t,.12,.09);bruit(t,.02,.08,'highpass',3000)},
  rate(t){osc('sine',110,t,.18,.12,null,1.8)},
  impact(t){I.kick(t,1.2);bruit(t,1.2,.35,'lowpass',2500);osc('sine',55,t,.5,1.4,sat())},
  tampon(t){I.kick(t,1);bruit(t,.25,.3,'lowpass',1800)}};
 /* Prod trap originale à 140 BPM, la mineur. Renvoie l'heure du premier temps. */
 function prod(t0,mesures,intro){const b=60/140,s=b/4,ROOT=[55,43.65,65.41,49],ARP=[[440,523.25,659.25,523.25],[349.23,440,523.25,440],[523.25,659.25,783.99,659.25],[392,493.88,587.33,493.88]];
  const K=[[0,10],[0,7,10],[0,3,10,13],[0,7,11]];
  for(let m=-intro;m<mesures;m++){const t=t0+m*16*s,c=((m%4)+4)%4;
   if(m<0){for(let i=0;i<4;i++)I.tick(t+i*b);I.hat(t+12*s,.08);continue}
   K[m%4].forEach(k=>{I.kick(t+k*s);I.b808(t+k*s,ROOT[c],k===0?1.1:.5)});
   I.clap(t+8*s);if(m%4===3)I.clap(t+15*s,.25);
   for(let i=0;i<16;i++){if(m%2===1&&i>=12){I.hat(t+i*s,.1);I.hat(t+(i+.5)*s,.07);continue}I.hat(t+i*s,i%4===2?.15:.09)}
   if(m%8===7)I.hat(t+14*s,.12,true);
   ARP[c].forEach((f,i)=>I.bell(t+i*4*s+(i%2?s*2:0),f))}
  return t0}
 return {init,get ctx(){return ctx},get muet(){return muet},I,prod,
  ok:()=>!!ctx&&!muet,
  now:()=>ctx?ctx.currentTime:performance.now()/1000,
  lat:()=>ctx?(ctx.outputLatency||0)+(ctx.baseLatency||0):0,
  basculer(){muet=!muet;try{localStorage.setItem('l2b-son',muet?'0':'1')}catch(e){}if(out)out.gain.value=muet?0:.8;setTimeout(()=>window.RADIO&&RADIO.son(),0);return muet},
  stop(){if(out){const g=out;g.gain.cancelScheduledValues(ctx.currentTime);g.gain.setValueAtTime(g.gain.value,ctx.currentTime);g.gain.linearRampToValueAtTime(0.0001,ctx.currentTime+1.1);
   out=ctx.createGain();out.gain.value=muet?0:.8;const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;out.connect(comp);comp.connect(ctx.destination);setTimeout(()=>g.disconnect(),1300)}},
  jouer(fn){if(!ctx||muet)return;try{fn(I,ctx.currentTime+.02)}catch(e){}}}})();
window.AU=AU;

/* ---------- Écran titre ---------- */
/* Diaporama du menu : vraies photos de L2B (scène, clips), en fondu */
const TI_SLIDES=["club-jikasq6vmvk-2", "clip-5zcajwr9wje-3", "clip-0t2ne754ygq-1", "club-sjuxrdvqg6u-2", "quartier-gjlusdyojsa-2", "quartier-skcjfxqxwuo-1", "quartier-ns43binl8gi-3"];
function diapoTitre(E){const A=document.getElementById('tiBgA'),B=document.getElementById('tiBgB'),cap0=document.getElementById('tiCap').textContent;
 const L=[[null,cap0]].concat(TI_SLIDES.map(n=>{const v=VR.find(x=>x[1]===n);return v?[VR_BASE+n+'.jpg',v[2]]:null}).filter(Boolean));
 put('tiDots',L.map((_,k)=>`<i class="${k?'':'on'}"></i>`).join(''));let k=0,cur=A;
 const pre=n=>{if(L[n]&&L[n][0]){const im=new Image();im.src=L[n][0]}};pre(1);
 clearInterval(window._tiDiapo);window._tiDiapo=setInterval(()=>{if(!E.isConnected||!E.classList.contains('on')||!document.getElementById('tiCap'))return clearInterval(window._tiDiapo);
  k=(k+1)%L.length;const nx=cur===A?B:A;if(L[k][0])nx.style.backgroundImage=`url(${L[k][0]})`;else nx.style.backgroundImage=A.dataset.b0||getComputedStyle(A).backgroundImage;
  nx.classList.add('vis');cur.classList.remove('vis');cur=nx;const c=document.getElementById('tiCap');c.style.opacity=0;setTimeout(()=>{c.textContent=L[k][1];c.style.opacity=1},500);
  document.querySelectorAll('#tiDots i').forEach((d,n)=>d.classList.toggle('on',n===k));pre((k+1)%L.length)},6000);
 if(!A.dataset.b0)A.dataset.b0=getComputedStyle(A).backgroundImage}
function ecranTitre(){const E=document.getElementById('titre'),encours=S.t>0||S.scenes.fait.includes('intro');
 const carte=()=>{let O=[];try{O=OBJC()}catch(e){}const f=O.filter(o=>o[1]).length,sortis=Object.values(S.titres).filter(t=>t.etat==='sorti').length,pc=O.length?Math.round(f/O.length*100):0;
  return `<div class="ti-car"><div class="tc-h"><span>TA CARRIÈRE</span><b>${esc(dateLongue())} ${M.dateOf(S).getUTCFullYear()}</b></div>
   <div class="tc-s"><div><b>${esc(eu0(S.groupe))}</b><small>Compte</small></div><div><b>${esc(kfmt(S.fans))}</b><small>Fans</small></div><div><b>${sortis}</b><small>Son${sortis>1?'s':''} sorti${sortis>1?'s':''}</small></div></div>
   <div class="tc-p"><i style="width:${Math.max(3,pc)}%"></i></div><div class="tc-l"><span>Vers la légende</span><span>${f} / ${O.length} objectifs</span></div></div>`};
 const son=()=>AU.muet?'Son coupé':'Son activé';
 put('tiBtns',encours?`${carte()}<button class="ti-go" id="tiCont"><span class="pl"></span><span>Continuer</span></button><div class="ti-sec"><span id="tiNew">Nouvelle carrière</span><span id="tiSon">${son()}</span></div>`
  :`<button class="ti-go" id="tiNew"><span class="pl"></span><span>Lancer la carrière</span></button><div class="ti-sec"><span id="tiCode">J'ai un code de sauvegarde</span><span id="tiSon">${son()}</span></div>`);
 E.classList.add('on');diapoTitre(E);setTimeout(()=>window.armTitre&&armTitre(),50);
 {const c=document.getElementById('tiCode');if(c)c.onclick=e=>{e.stopPropagation();window.boiteCode&&boiteCode('entrer')}}
 document.getElementById('tiSon').onclick=e=>{e.stopPropagation();AU.basculer();put('tiSon',son())};
 const partir=fn=>{clearInterval(window._tiDiapo);AU.init();RADIO.demarrer();E.classList.add('out');setTimeout(()=>{E.classList.remove('on','out');fn()},450)};
 if(encours)document.getElementById('tiCont').onclick=()=>partir(reprendre);
 /* rechargement après une correction du serveur ou une mise à jour : on reprend directement la partie, sans repasser par le menu */
 if(encours){let r=null;try{r=sessionStorage.getItem('l2b-reprise');sessionStorage.removeItem('l2b-reprise')}catch(e){}if(r){clearInterval(window._tiDiapo);E.classList.remove('on');try{AU.init();RADIO.demarrer()}catch(e){}reprendre();return}}
 document.getElementById('tiNew').onclick=e=>{const b=e.currentTarget;if(encours&&!b.dataset.sur){b.dataset.sur=1;b.textContent='Touche encore : ta carrière sera effacée';b.classList.add('dang');return}
  if(encours){try{localStorage.removeItem(CLE)}catch(e){}location.reload();return}
  partir(()=>ouverture(debutChapitre1))}}
function reprendre(){majMonde();if(S.chap1&&S.chap1!=='fini')return chap1Suite();if(!S.scenes.fait.includes('intro'))return debutChapitre1();if(!S.tuto)setTimeout(tutoHub,500)}

/* ---------- Ouverture : courte, avec le son ---------- */
COLD.length=0;COLD.push(
 {ph:'{{reel/l2b/yt-zen-entree}}',cap:'Photo réelle : entrée sur scène de L2B au Zénith, 28 nov. 2025 (vidéo de fan, YouTube)',son:'foule',l:['28 novembre 2025 · Zénith de Paris','Complet.','KLN. iDS. D2. L2B.']},
 {ph:'{{rue-banlieue-nuit}}',cap:'Photo d\'illustration',son:'nuit',l:['Huit ans plus tôt · Champigny-sur-Marne','Ils ont 13 ans. Pas de studio. Pas d\'argent.','Juste un son enregistré au téléphone.']});
function ouverture(fin0){RADIO.suspendre();const fin=()=>{RADIO.reprendre();fin0()};const C=document.getElementById('cold');C.classList.add('on');let f=0,i=0,tm=null,stop=false;
 const fini=()=>{if(stop)return;stop=true;clearTimeout(tm);AU.stop();C.classList.remove('on');if(!S.scenes.fait.includes('cold'))S.scenes.fait.push('cold');sauver();fin()};
 const notif=()=>{put('coldTx','');document.getElementById('coldBg').style.opacity=.3;put('coldCap','');AU.jouer((I,t)=>I.ding(t));navigator.vibrate&&navigator.vibrate([40,60,40]);
  document.getElementById('coldTx').innerHTML=`<div class="cnotif">${icon('messages',38)}<div><div class="hd">iDS <span>maintenant</span></div><p>Frérot viens chez D2 vite. Faut que t'écoutes un truc 😭⭕️</p></div></div><div class="ctap">Touche pour y aller</div>`;
  C.onclick=fini};
 const ligne=()=>{const F=COLD[f];if(i<F.l.length){document.getElementById('coldTx').insertAdjacentHTML('beforeend',`<p class="cl">${esc(F.l[i++])}</p>`);tm=setTimeout(ligne,i===1?900:1250)}
  else{f++;i=0;tm=setTimeout(f<COLD.length?cadre:notif,f<COLD.length?900:700)}};
 const cadre=()=>{const F=COLD[f],bg=document.getElementById('coldBg');bg.style.opacity=0;
  AU.jouer((I,t)=>{if(F.son==='foule'){I.foule(t,5.2,.32);I.impact(t+.1)}else{AU.stop();AU.jouer((I2,t2)=>{I2.pad(t2,55,6,.05);I2.kick(t2+.4,.6);I2.kick(t2+1.1,.45)})}});
  setTimeout(()=>{bg.style.backgroundImage=F.ph?`url(${F.ph})`:'radial-gradient(ellipse at 30% 0%,rgba(255,40,80,.85),transparent 55%),radial-gradient(ellipse at 75% 5%,rgba(120,60,255,.8),transparent 50%),radial-gradient(ellipse at 50% 100%,rgba(255,180,60,.35),transparent 60%)';bg.style.opacity=.8;put('coldCap',esc(F.cap));put('coldTx','');ligne()},400)};
 C.onclick=e=>{if(e.target.id==='coldSkip')return;clearTimeout(tm);ligne()};
 document.getElementById('coldSkip').onclick=e=>{e.stopPropagation();fini()};cadre()}

/* ---------- Carte de chapitre ---------- */
function carteChap(sur,titre,sous,fn,ms){const el=document.getElementById('chap');put('chap',`<small>${esc(sur)}</small><b>${esc(titre)}</b>${sous?`<p>${esc(sous)}</p>`:''}`);
 el.classList.remove('on');void el.offsetWidth;el.classList.add('on');AU.jouer((I,t)=>I.tampon(t));let fait=false;const go=()=>{if(fait)return;fait=true;el.onclick=null;el.classList.remove('on');fn&&fn()};
 el.onclick=go;setTimeout(go,ms||2600)}

/* ---------- Chapitre 1 : du son au téléphone à la première sortie ---------- */
function quartierL(){return (window._L||lieux()).find(x=>x.id==='quartier')}
function debutChapitre1(){majMonde();const sc=SCENES.find(x=>x.id==='intro');if(!S.scenes.fait.includes('intro'))S.scenes.fait.push('intro');S.chap1='intro';sauver();
 jouer(sc,quartierL(),()=>{fermerScene();S.chap1='studio';sauver();chap1Suite()})}
function chap1Suite(){const T0=Object.values(S.titres),prog=S.sorties.some(x=>x.t>=S.t),sorti=T0.some(t=>t.etat==='sorti');
 if(sorti){S.chap1='fini';sauver();return majMonde()}
 if(prog){S.chap1='sortie';sauver();majMonde();return carteChap('Vendredi','00:00','Le son sort à minuit. Tout le monde est devant son téléphone.',()=>document.getElementById('finSem').click(),2400)}
 if(T0.some(t=>t.etat==='pret')){S.chap1='decision';sauver();return sceneSortie()}
 S.chap1='studio';sauver();
 carteChap('Chapitre 1','Le premier son',libJour()+' · Studio LaChambre, Champigny',()=>{const st=M.studiosDispos(S).find(s=>s.nom==='Studio LaChambre');ouvrirStudio(st&&S.groupe>=135?st.nom:M.studiosDispos(S)[0].nom)},2800)}
function sceneSortie(){const t=Object.values(S.titres).find(x=>x.etat==='pret');if(!t)return chap1Suite();const ti=T(t.id).titre;
 if(STU_OUVERT){STU_OUVERT=false;document.getElementById('wStudio').classList.remove('on');RADIO.desarmer()}
 ouvrirScene(PHOTO[t.studio]||'{{studio-lachambre}}',ti+' · c\'est dans la boîte',t.studio||'',false);
 dialogue([['',`${ti}. Une journée de studio. Le DA réécoute la prise : « ${M.avisDA(t.q)} »`],['KLN','On le sort quand frérot ?'],['iDS','Ce vendredi. Moi j\'attends plus, capte ⭕️'],['D2','Faut que les gens sachent qu\'il arrive. Sinon personne l\'écoute ⏳']],
  ()=>choix([{t:'Clip filmé au téléphone + teasers TikTok toute la semaine (150 €)',o:{teaser:true,clip:'Au téléphone'}},{t:'Clip filmé au téléphone, sans dépenser plus',o:{teaser:false,clip:'Au téléphone'}},{t:'Pas de clip : juste l\'audio',o:{teaser:false,clip:'Pas de clip'}}],c=>{
   const opts=Object.assign({titreId:t.id,tiktok:true,promo:0},c.o);if(opts.teaser&&S.groupe<150)opts.teaser=false;
   const a=snap(),r=M.sortir(S,opts);sauver();conclure(a,[['',r.ok?'C\'est programmé. Tu l\'envoies au distributeur ce soir : il sortira sur toutes les plateformes en même temps.':r.msg]],false,()=>{fermerScene();chap1Suite()})}))}
function finChapitre1(){S.chap1='fini';sauver();majMonde();
 carteChap('Chapitre 1 terminé','Tu es leur manager.','Maintenant c\'est toi qui décides. Chaque jour libre, choisis où aller : studio, quartier, réseaux. Le but : partir du 94 et devenir number one partout. Jusqu\'à la retraite, en légendes.',()=>{majMonde();setTimeout(tutoHub,350)},6000)}

/* ---------- La prise : jeu de rythme en studio ---------- */
const FLOWS=[[0,2,4,6,8,10,12],[0,3,6,8,10,12,14],[2,4,6,8,11,14],[0,2,4,7,10,12],[0,4,6,8,10,13],[2,5,8,10,12,14],[0,3,6,9,12,14],[0,2,6,8,10,14],[4,6,8,10,12,14],[0,2,4,6,10,12,14]];
const ADLIB={KLN:'🐐',iDS:'⭕️',D2:'⏳'};
/* ---------- La prise : une prod composée pour CE son, et des notes posées sur SA mélodie ----------
   Chaque son a sa prod (tempo, accords, mélodie tirés de son identifiant). Les ronds tombent sur les notes de la mélodie :
   colonne de gauche = note grave, milieu = médium, droite = aiguë. Toucher la bonne colonne au bon moment joue la note. */
function graine(x){let h=2166136261>>>0;for(const c of String(x||'l2b'))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return ()=>{h^=h<<13;h>>>=0;h^=h>>>17;h^=h<<5;h>>>=0;return h/4294967296}}
const RYTHMES=[[0,3,6,8,11,14],[0,2,4,8,10,12],[0,4,6,10,12],[0,3,6,10,12,14],[2,4,8,10,14],[0,6,8,12,14],[0,3,8,11],[0,2,6,8,12,14],[0,4,8,10,12]];
const PROGS=[[0,8,3,10],[0,5,8,7],[0,8,5,7],[0,3,8,10]],MINEUR=[0,2,3,5,7,8,10];
function compoSon(id,parts){const r=graine(id),pick=L=>L[Math.floor(r()*L.length)];
 const C={bpm:pick([130,136,140,144,150]),racine:pick([55,51.91,58.27,49,61.74]),prog:pick(PROGS),K:pick([[0,10],[0,7,10],[0,3,10,13],[0,7,11],[0,6,10]]),M:[]};
 C.deg=i=>{const o=Math.floor(i/7),k=((i%7)+7)%7;return C.racine*8*Math.pow(2,o+MINEUR[k]/12)};
 parts.forEach(pt=>{let p=2+Math.floor(r()*4);const mk=R=>R.map(st=>{p=Math.max(0,Math.min(9,p+pick([-3,-2,-1,-1,0,1,1,2,3])));return {st,i:p}}),mo=[mk(pick(RYTHMES)),mk(pick(RYTHMES))];
  for(let m=pt.de;m<pt.a;m++){const v=m-pt.de>=2&&r()<.4,der=m===pt.a-1;C.M[m]={id:pt.id,mel:mo[(m-pt.de)%2].filter(n=>!(der&&n.st>=12)).map(n=>({st:n.st,i:Math.max(0,Math.min(9,n.i+(v&&r()<.45?pick([-1,1,2]):0)))}))}}});
 return C}
const colonne=i=>i<=3?0:i<=6?1:2;
function jouerCompo(C,t0,mes,intro){const I=AU.I,b=60/C.bpm,s=b/4;
 for(let m=-intro;m<mes;m++){const t=t0+m*16*s,c=((m%4)+4)%4,root=C.racine*Math.pow(2,C.prog[c]/12);
  if(m<0){for(let i=0;i<4;i++)I.tick(t+i*b);I.hat(t+12*s,.08);continue}
  C.K.forEach(k=>{I.kick(t+k*s);I.b808(t+k*s,root,k===0?1.1:.5)});I.clap(t+8*s);if(m%4===3)I.clap(t+15*s,.25);
  for(let i=0;i<16;i++){if(m%2===1&&i>=12){I.hat(t+i*s,.1);I.hat(t+(i+.5)*s,.07);continue}I.hat(t+i*s,i%4===2?.15:.09)}
  if(m%8===7)I.hat(t+14*s,.12,true);I.pad(t,root*4,16*s,.03);
  (C.M[m]||{mel:[]}).mel.forEach(n=>I.bell(t+n.st*s,C.deg(n.i),.03))}}
function prise(opts,fin0){RADIO.suspendre();const fin=p=>{RADIO.reprendre();fin0(p)};const E=document.getElementById('take'),qui=opts.qui.length?opts.qui:['KLN','iDS','D2'],MES=12,PCM=matchMedia('(hover:hover) and (pointer:fine)').matches,AV=PCM?1.7:1.3,W1=PCM?.09:.07,W2=PCM?.17:.14,W3=PCM?.21:.17;
 const parMembre=qui.map((id,i)=>Math.round(MES*(i+1)/qui.length)-Math.round(MES*i/qui.length)),parts=[];let m0=0;qui.forEach((id,k)=>{parts.push({id,de:m0,a:m0+parMembre[k]});m0+=parMembre[k]});
 const C=compoSon(opts.id||opts.titre,parts),b=60/C.bpm,s=b/4,notes=[];
 C.M.forEach((x,m)=>x&&x.mel.forEach(n=>notes.push({t:m*16*s+n.st*s,id:x.id,col:colonne(n.i),f:C.deg(n.i),etat:0})));
 /* jouable : pas deux ronds trop rapprochés (encore plus espacés sur ordinateur, au clavier ou à la souris) */
 {const G=PCM?.34:.24,g=[];let last=-9;notes.sort((a,b)=>a.t-b.t).forEach(n=>{if(n.t-last>=G){g.push(n);last=n.t}});notes.length=0;g.forEach(n=>notes.push(n))}
 let t0=0,raf=0,fini=false,combo=0,cmax=0,P=0,B=0,R=0,F=0;
 const pc=matchMedia('(hover:hover) and (pointer:fine)').matches;
 put('take',`<div class="tk-bg" style="background-image:url(${opts.photo})"></div><div class="tk-top"><div><small>${esc(opts.studio)} · ${C.bpm} BPM</small><b>${esc(opts.titre)}</b></div><div class="tk-r"><div class="tk-skip" id="tkSkip">Séance rapide ›</div><div id="tkSon">${AU.muet?'🔇':'🔊'}</div></div></div>
  <div class="tk-mic" id="tkMic"></div><div class="tk-prog"><i id="tkProg"></i></div>
  <div class="tk-lane tk3" id="tkLane"><i class="tk-col" style="left:0"></i><i class="tk-col" style="left:33.33%"></i><i class="tk-col" style="left:66.66%"></i><div class="tk-line"></div>${[0,1,2].map(c=>`<div class="tk-ring" id="tkRing${c}" style="left:${16.66+c*33.33}%"><span>${['grave','médium','aigu'][c]}${PCM?'<em>'+['D ou ←','F ou ↓','K ou →'][c]+'</em>':''}</span></div>`).join('')}</div>
  <div class="tk-fb" id="tkFb"></div><div class="tk-combo" id="tkCombo"></div>
  <div class="tk-help" id="tkHelp"><b>La prise</b>Les ronds tombent sur les notes de la mélodie : <b style="display:inline;font-size:inherit">grave à gauche, aigu à droite</b>.<br>Touche la bonne colonne quand le rond arrive sur la ligne.${pc?'<br><small>Clavier : ← ↓ → ou D F K</small>':''}</div>
`);
 E.classList.add('on');
 const lane=document.getElementById('tkLane'),bulles=notes.map(n=>{const d=document.createElement('div');d.className='tk-n';d.style.background=MEM[n.id];d.style.left=(16.66+n.col*33.33)+'%';lane.appendChild(d);return d});
 document.getElementById('tkSon').onclick=e=>{e.stopPropagation();put('tkSon',AU.basculer()?'🔇':'🔊')};
 const ctx=AU.init(),lat=()=>AU.lat(),LEAD=2.4+4*b;
 /* horloge de l'écran : performance.now (avance toujours, même si l'audio est bloqué) ; la prod est calée dessus */
 const now=()=>performance.now()/1000-lat()-t0;t0=performance.now()/1000+LEAD;
 const lancer=()=>{const rest=t0-performance.now()/1000;if(!fini&&rest>.05)jouerCompo(C,AU.now()+rest,MES+1,rest>4*b+.05?1:0)};
 if(ctx){if(ctx.state==='running')lancer();else ctx.resume().then(lancer).catch(()=>{})}
 const fb=(txt,cl)=>{const el=document.getElementById('tkFb');el.textContent=txt;el.className='tk-fb '+cl;void el.offsetWidth;el.classList.add('on')};
 const majCombo=()=>put('tkCombo',combo>=4?`${combo} <small>combo</small>`:'');
 function frappe(col){if(fini)return;const x=now();let best=null,bd=1,autre=1;notes.forEach(n=>{if(n.etat)return;const d=Math.abs(n.t-x);if(n.col===col){if(d<bd){bd=d;best=n}}else if(d<autre)autre=d});
  const ring=document.getElementById('tkRing'+col);ring.classList.remove('hit');void ring.offsetWidth;ring.classList.add('hit');
  if(!best||bd>W3){if(x>-.2){F++;combo=0;majCombo();fb(autre<.12?'MAUVAISE NOTE':'HORS TEMPS','r');AU.jouer((I,t)=>I.rate(t))}return}const i=notes.indexOf(best);
  if(bd<=W1){best.etat=1;P++;combo++;fb('PARFAIT','p');if(combo%8===0)fb(ADLIB[best.id]+' PARFAIT','p')}else if(bd<=W2){best.etat=2;B++;combo++;fb('BIEN','b')}else{best.etat=3;R++;combo=0;fb('RATÉ','r');AU.jouer((I,t)=>I.rate(t));majCombo();bulles[i].className='tk-n x';return}
  cmax=Math.max(cmax,combo);majCombo();navigator.vibrate&&navigator.vibrate(8);bulles[i].className='tk-n ok';AU.jouer((I,t)=>{I.tap(t,best.f);I.bell(t,best.f,.1)})}
 E.onpointerdown=e=>{if(fini)return;if(e.target&&(e.target.id==='tkSkip'||e.target.id==='tkSon'))return;if(e.cancelable)e.preventDefault();
  const r=lane.getBoundingClientRect(),c=Math.max(0,Math.min(2,Math.floor((e.clientX-r.left)/(r.width/3))));frappe(c)};
 const TOUCHES={d:0,s:0,q:0,ArrowLeft:0,f:1,j:1,' ':1,ArrowDown:1,ArrowUp:1,k:2,l:2,ArrowRight:2};
 const kd=e=>{if(e.repeat)return;const c=TOUCHES[e.key.length===1?e.key.toLowerCase():e.key];if(c!=null){e.preventDefault();frappe(c)}};addEventListener('keydown',kd);
 window._prise={notes,now,frappe};
 function boucle(){if(fini)return;const x=now(),h=lane.clientHeight;
  if(x>-AV-.1)document.getElementById('tkHelp').classList.add('off');
  const p=parts.find(q=>x>=q.de*16*s-b&&x<q.a*16*s)||parts[0];
  const mic=document.getElementById('tkMic');if(mic.dataset.id!==p.id){mic.dataset.id=p.id;mic.innerHTML=`${av(p.id,44)}<div><small>Au micro</small><b style="color:${MEM[p.id]}">${p.id}</b></div>`;mic.classList.remove('pop');void mic.offsetWidth;mic.classList.add('pop')}
  document.getElementById('tkProg').style.width=Math.max(0,Math.min(100,x/(MES*16*s)*100))+'%';
  notes.forEach((n,i)=>{const dt=n.t-x,el=bulles[i];
   if(!n.etat&&dt<-W2){n.etat=3;R++;combo=0;majCombo();el.className='tk-n x';fb('RATÉ','r')}
   if(dt>AV||dt<-.4){el.style.display='none';return}el.style.display='block';el.style.transform=`translate(-50%,${((1-dt/AV)*h*.82).toFixed(1)}px)`});
  if(x>MES*16*s+.5)return terminer();raf=requestAnimationFrame(boucle)}
 function terminer(rapide){if(fini)return;fini=true;cancelAnimationFrame(raf);removeEventListener('keydown',kd);E.onpointerdown=null;AU.stop();
  const n=notes.length,perf=rapide?null:Math.max(0,(P+.6*B-(PCM?.25:.5)*F)/n),pc=perf==null?null:Math.round(perf*100);
  const g=perf==null?['Prise rapide','Le DA garde une prise moyenne.','#aeaeb2']:perf>=.9?['Prise parfaite','iDS : « Je suis dynamique ⭕️ »','#0a84ff']:perf>=.72?['Grosse prise','KLN : « Ça c\'est dynamique ! »','#30d158']:perf>=.5?['Prise correcte','Quelques décalages, mais ça passe.','#ffd60a']:['Prise ratée','D2 : « T\'es pas dynamique là frérot. »','#ff453a'];
  if(perf!=null)setTimeout(()=>AU.jouer((I,t)=>{I.tampon(t);if(perf>=.72){I.bell(t+.1,659.25,.12);I.bell(t+.22,880,.12)}}),1150);
  E.insertAdjacentHTML('beforeend',`<div class="tk-end"><small>${esc(opts.titre)}</small><b style="color:${g[2]}">${g[0]}</b><p>${g[1]}</p>${perf!=null?`<p style="font-size:13px;color:${perf<.35?'#ff453a':perf<.6?'#ffd60a':'#30d158'}">${perf<.35?((S.titres[opts.id]||{}).seances?'Prestation ratée : le son ne gagne rien cette fois (il n\'est pas abîmé).':'Prestation ratée : le son va en souffrir.'):perf<.6?'Prestation moyenne : le son sera juste correct.':'Bonne prestation : le son en profite.'}</p>`:''}${perf!=null?`<div class="tk-st"><span><b>${pc} %</b>précision</span><span><b>${P}</b>parfait</span><span><b>${B}</b>bien</span><span><b>${cmax}</b>combo max</span></div>`:''}<div class="btn" id="tkOk">Voir le résultat ›</div></div>`);
  document.getElementById('tkOk').onclick=e=>{e.stopPropagation();E.classList.remove('on');put('take','');fin(perf)}}
 document.getElementById('tkSkip').onclick=e=>{e.stopPropagation();terminer(true)};
 raf=requestAnimationFrame(boucle)}
window.PRISE=prise;
function lancerPrise(){const studios=M.studiosDispos(S),st=studios.find(x=>x.nom===ST.studio),ts=S.titres[ST.titre],bm=M.beatmakersDispos(S).find(b=>b.nom===ST.beat);
 if(!ST.titre||!st||!STU_OUVERT)return;if(ts&&(ts.etat==='sorti'||ts.etat==='programme')){RADIO.desarmer();return wtoast('Ce son est déjà '+(ts.etat==='sorti'?'sorti':'programmé')+' : on ne le retravaille plus.')}const prix=st.prix_h*Math.max(st.heures_min||2,3)+(ts&&ts.beat===bm.nom?0:bm.prix);
 if(S.semaine.creneaux<1)return wtoast('Plus de journée libre cette semaine. Passe à la semaine suivante.');
 if(S.groupe<prix)return wtoast('Pas assez d\'argent sur le compte du groupe ('+eu0(S.groupe)+' pour '+eu0(prix)+').');
 const o={id:ST.titre,titre:T(ST.titre).titre,studio:st.nom.replace(' (micro USB)',''),photo:PHOTO[st.nom]||'{{studio-console}}',qui:ST.qui.length?ST.qui:['KLN','iDS','D2']};
 const auto=typeof stuAuto==='function'&&stuAuto();
 if(!ts||!ts.seances)return auto?studioAction(null):prise(o,perf=>studioAction(perf));
 /* Son déjà enregistré : on ne réenregistre pas forcément, on peaufine */
 const E=document.getElementById('take'),F=ts.fin||{},use=k=>(F[k]||0)>=2,J=[['mix','🎚','Mixage','Équilibrer les voix et la prod pour que tout sonne propre.'],['voix','🎛','Justesse des voix','Caler les voix sur la mélodie, comme un ingé son.'],['prise','🎙','Nouvelles prises','Réenregistrer les passages qui ne vont pas.']];
 const conseil=J.filter(j=>!F[j[0]])[0];
 if(auto){const k=(conseil||J.slice().sort((a,b)=>(F[a[0]]||0)-(F[b[0]]||0))[0])[0];ts.fin=Object.assign({},ts.fin);ts.fin[k]=(ts.fin[k]||0)+1;return studioAction(null)}
 put('take',`<div class="tk-bg" style="background-image:url(${o.photo})"></div><div class="pk"><small>${esc(o.studio)} · ${esc(o.titre)}</small><b>On fait quoi aujourd'hui ?</b><p>Le son est déjà enregistré. Choisis ce que vous peaufinez. <b style="display:inline;font-size:inherit">${prix?'Chaque choix coûte '+eu0(prix)+' et prend 1 jour':'Gratuit ici : chaque choix prend juste 1 jour'}</b> (il t'en reste ${S.semaine.creneaux}, le compte a ${eu0(S.groupe)}).${(()=>{const e=M.estFinition(S,ST.titre,st.nom,bm.nom,ST.qui);return e?' Ici : <b style="display:inline;font-size:inherit">'+esc(e.label)+'</b>'+(e.auPlafond?' (ton son est déjà plus haut que ce studio : presque rien à gagner).':', environ +'+Math.max(0,Math.round(e.min))+' à +'+Math.max(1,Math.round(e.max))+'.'):''})()}${conseil?' Le DA conseille : <b style="display:inline;font-size:inherit">'+conseil[2].toLowerCase()+'</b>.':''}</p>
  ${J.map(j=>`<div class="pk-c" data-k="${j[0]}"><span class="e">${j[1]}</span><div><b>${j[2]}<span style="display:block;font-weight:600;color:${prix?'#ffd60a':'#30d158'};font-size:12.5px;margin:1px 0 2px">${prix?eu0(prix):'Gratuit'} · 1 jour</span></b><small>${j[3]}${use(j[0])?' <i>Déjà fait 2 fois : ça apporte moins.</i>':''}</small></div></div>`).join('')}
  <div class="pk-c" data-k="auto"><span class="e">⏩</span><div><b>Séance rapide<span style="display:block;font-weight:600;color:${prix?'#ffd60a':'#30d158'};font-size:12.5px;margin:1px 0 2px">${prix?eu0(prix):'Gratuit'} · 1 jour</span></b><small>Sans mini-jeu : le DA fait ce qu'il conseille, résultat moyen.</small></div></div>
  <div class="pk-x" id="pkX">Annuler</div></div>`);
 E.classList.add('on');
 document.getElementById('pkX').onclick=()=>{E.classList.remove('on');put('take','');if(window.RADIO)RADIO.finLire()};
 E.querySelectorAll('.pk-c').forEach(c=>c.onclick=()=>{if(c.dataset.k==='auto'){const k=(conseil||J[0])[0];E.classList.remove('on');put('take','');ts.fin=Object.assign({},ts.fin);ts.fin[k]=(ts.fin[k]||0)+1;return studioAction(null)}const k=c.dataset.k,mul=use(k)?.8:1,ok=perf=>{ts.fin=Object.assign({},ts.fin);ts.fin[k]=(ts.fin[k]||0)+1;studioAction(perf==null?null:perf*mul)};
  E.classList.remove('on');put('take','');(k==='mix'?mixage:k==='voix'?justesse:prise)(o,ok)})}
/* ---------- Finitions : fond sonore, écran de fin commun ---------- */
function sonFinition(o){if(window.RADIO)RADIO.lire(o.id,30,ok=>{if(!ok){const c=AU.init();if(c){const go=()=>AU.prod(AU.now()+.2,12,0);c.state==='running'?go():c.resume().then(go).catch(()=>{})}}})}
function finFinition(E,o,perf,quoi,stats,fin){AU.stop();if(window.RADIO)RADIO.finLire();const pc=perf==null?null:Math.round(perf*100);
 const g=perf==null?['Séance rapide','Le DA fait le minimum.','#aeaeb2']:perf>=.85?[quoi+' parfait','KLN : « Là c\'est propre 🐐 »','#0a84ff']:perf>=.65?[quoi+' réussi','iDS : « Ça sonne dynamique ⭕️ »','#30d158']:perf>=.45?[quoi+' correct','Ça avance. Encore un peu de travail.','#ffd60a']:[quoi+' à refaire','D2 : « On reprendra, tranquille ⏳ »','#ff453a'];
 if(perf!=null)AU.jouer((I,t)=>{I.tampon(t);if(perf>=.65){I.bell(t+.1,659.25,.12);I.bell(t+.22,880,.12)}});
 E.insertAdjacentHTML('beforeend',`<div class="tk-end"><small>${esc(o.titre)}</small><b style="color:${g[2]}">${g[0]}</b><p>${g[1]}</p>${perf!=null?`<p style="font-size:13px;color:${perf<.35?'#ff453a':perf<.6?'#ffd60a':'#30d158'}">${perf<.35?'Prestation ratée : le son ne gagne rien cette fois (il n\'est pas abîmé).':perf<.6?'Prestation moyenne : petit gain.':'Bonne prestation : le son en profite.'}</p>`:''}${perf!=null?`<div class="tk-st"><span><b>${pc} %</b>précision</span>${stats}</div>`:''}<div class="btn" id="tkOk">Écouter le résultat ›</div></div>`);
 document.getElementById('tkOk').onclick=e=>{e.stopPropagation();E.classList.remove('on');put('take','');fin(perf)}}
/* Mixage : chaque piste a sa zone verte qui bouge avec le son ; garde les curseurs dedans */
function mixage(o,fin){const E=document.getElementById('take'),P=o.qui.concat('Prod'),DUR=20,ATT=3;let fini=false,raf=0,acc=0,n=0,vert=0;
 const C=P.map(()=>({b:.3+Math.random()*.4,ph:Math.random()*6,v:.5+Math.random()*.5})),V=P.map(()=>Math.random()<.5?.08+Math.random()*.15:.77+Math.random()*.15),H=.16;
 put('take',`<div class="tk-bg" style="background-image:url(${o.photo})"></div><div class="tk-top"><div><small>${esc(o.studio)} · mixage</small><b>${esc(o.titre)}</b></div></div>
  <div class="tk-prog" style="top:calc(env(safe-area-inset-top) + 70px)"><i id="tkProg"></i></div><div class="mx-q">Mix : <b id="mxQ">–</b></div>
  <div class="mx" id="mx">${P.map((p,i)=>`<div class="mx-f" data-i="${i}"><div class="mx-tr" id="mxT${i}"><div class="mx-z" id="mxZ${i}"></div><div class="mx-k" id="mxK${i}"></div></div><b style="color:${MEM[p]||'#fff'}">${p==='Prod'?'Prod':p}</b></div>`).join('')}</div>
  <div class="tk-help" id="tkHelp"><b>Le mixage</b>Glisse chaque curseur dans sa zone verte.<br>Le son bouge : les zones aussi, ajuste en continu.</div><div class="tk-skip" id="tkSkip">Séance rapide ›</div>`);
 E.classList.add('on');sonFinition(o);const t0=performance.now()/1000+ATT,drag={};
 const pos=(i,y)=>{const r=document.getElementById('mxT'+i).getBoundingClientRect();V[i]=Math.max(0,Math.min(1,1-(y-r.top)/r.height))};
 E.querySelectorAll('.mx-f').forEach(f=>f.onpointerdown=e=>{e.preventDefault();const i=+f.dataset.i;drag[e.pointerId]=i;pos(i,e.clientY)});
 const mv=e=>{if(drag[e.pointerId]!=null){e.preventDefault();pos(drag[e.pointerId],e.clientY)}},up=e=>{delete drag[e.pointerId]};
 addEventListener('pointermove',mv,{passive:false});addEventListener('pointerup',up);addEventListener('pointercancel',up);
 function boucle(){if(fini)return;const t=performance.now()/1000-t0;if(t>-.6)document.getElementById('tkHelp').classList.add('off');let s=0;
  P.forEach((p,i)=>{const c=C[i],cible=Math.max(H/2,Math.min(1-H/2,c.b+.28*Math.sin(c.ph+Math.max(0,t)*c.v)));const d=Math.abs(V[i]-cible),ok=d<H/2;
   const z=document.getElementById('mxZ'+i),k=document.getElementById('mxK'+i);z.style.bottom=((cible-H/2)*100)+'%';z.style.height=(H*100)+'%';z.classList.toggle('ok',ok);
   k.style.bottom=`calc(${V[i]*100}% - 14px)`;k.classList.toggle('ok',ok);s+=Math.max(0,1-d/.3)});
  if(t>0){acc+=s/P.length;n++;const m=acc/n;put('mxQ',Math.round(m*100)+' %');document.getElementById('tkProg').style.width=Math.min(100,t/DUR*100)+'%'}
  if(t>DUR)return terminer();raf=requestAnimationFrame(boucle)}
 function terminer(rapide){if(fini)return;fini=true;cancelAnimationFrame(raf);removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
  const m=n?acc/n:0,perf=rapide?null:Math.max(0,Math.min(1,(m-.3)/.6));finFinition(E,o,perf,'Mix',`<span><b>${P.length}</b>pistes</span>`,fin)}
 document.getElementById('tkSkip').onclick=e=>{e.stopPropagation();terminer(true)};raf=requestAnimationFrame(boucle)}
/* Justesse : la mélodie défile, garde la voix (le point) sur la ligne en glissant le doigt */
function justesse(o,fin){const E=document.getElementById('take'),DUR=20,ATT=3,TOL=.07;let fini=false,raf=0,acc=0,n=0,dans=0,val=.5;
 const notes=[];let tt=-2;while(tt<DUR+4){const d=.45+Math.random()*.5;notes.push({t:tt,d,y:.2+Math.random()*.6});tt+=d}
 const cible=t=>{const i=notes.findIndex(x=>t<x.t+x.d);if(i<1)return notes[Math.max(0,i)].y;const a=notes[i-1],b=notes[i],k=Math.min(1,(t-b.t)/.14);return a.y+(b.y-a.y)*(k<0?0:(1-Math.cos(k*Math.PI))/2)};
 put('take',`<div class="tk-bg" style="background-image:url(${o.photo})"></div><div class="tk-top"><div><small>${esc(o.studio)} · justesse des voix</small><b>${esc(o.titre)}</b></div></div>
  <div class="tk-mic" id="tkMic"></div><div class="tk-prog"><i id="tkProg"></i></div><canvas class="ju" id="ju"></canvas>
  <div class="tk-help" id="tkHelp"><b>La justesse</b>Glisse le doigt en haut ou en bas pour garder le point sur la ligne.<br>Sur la ligne = voix juste.</div><div class="tk-skip" id="tkSkip">Séance rapide ›</div>`);
 E.classList.add('on');sonFinition(o);const cv=document.getElementById('ju'),cx=cv.getContext('2d'),t0=performance.now()/1000+ATT;
 const taille=()=>{const r=cv.getBoundingClientRect(),k=devicePixelRatio||1;cv.width=r.width*k;cv.height=r.height*k;cx.setTransform(k,0,0,k,0,0)};taille();
 const pos=e=>{const r=cv.getBoundingClientRect();val=Math.max(0,Math.min(1,1-(e.clientY-r.top)/r.height))};
 E.onpointerdown=e=>{if(e.target.id==='tkSkip')return;e.preventDefault();pos(e)};const mv=e=>{if(e.buttons||e.pointerType==='touch')pos(e)};addEventListener('pointermove',mv);
 function boucle(){if(fini)return;const t=performance.now()/1000-t0;if(t>-.6)document.getElementById('tkHelp').classList.add('off');
  const r=cv.getBoundingClientRect(),W=r.width,Hh=r.height,X=W*.3,SEC=W/3.2,Y=y=>(1-y)*Hh;cx.clearRect(0,0,W,Hh);
  const qi=o.qui[Math.min(o.qui.length-1,Math.floor(Math.max(0,t)/DUR*o.qui.length))],col=MEM[qi]||'#fff';
  const mic=document.getElementById('tkMic');if(mic.dataset.id!==qi){mic.dataset.id=qi;mic.innerHTML=`${av(qi,44)}<div><small>Voix de</small><b style="color:${col}">${qi}</b></div>`}
  cx.lineWidth=TOL*2*Hh;cx.lineCap='round';cx.strokeStyle='rgba(255,255,255,.08)';cx.beginPath();for(let x=0;x<=W;x+=4){const y=Y(cible(t+(x-X)/SEC));x?cx.lineTo(x,y):cx.moveTo(x,y)}cx.stroke();
  cx.lineWidth=3;cx.strokeStyle=col;cx.shadowColor=col;cx.shadowBlur=12;cx.beginPath();for(let x=0;x<=W;x+=4){const y=Y(cible(t+(x-X)/SEC));x?cx.lineTo(x,y):cx.moveTo(x,y)}cx.stroke();cx.shadowBlur=0;
  const d=Math.abs(val-cible(t)),ok=d<TOL;cx.fillStyle=ok?'#30d158':'#ff453a';cx.beginPath();cx.arc(X,Y(val),13,0,7);cx.fill();cx.strokeStyle='#fff';cx.lineWidth=3;cx.stroke();
  if(t>0&&t<DUR){acc+=Math.max(0,1-d/(TOL*3));n++;if(ok)dans++;document.getElementById('tkProg').style.width=(t/DUR*100)+'%'}
  if(t>DUR)return terminer();raf=requestAnimationFrame(boucle)}
 function terminer(rapide){if(fini)return;fini=true;cancelAnimationFrame(raf);removeEventListener('pointermove',mv);E.onpointerdown=null;
  const m=n?acc/n:0,perf=rapide?null:Math.max(0,Math.min(1,(m-.2)/.65));finFinition(E,o,perf,'Calage',`<span><b>${n?Math.round(dans/n*100):0} %</b>sur la ligne</span>`,fin)}
 document.getElementById('tkSkip').onclick=e=>{e.stopPropagation();terminer(true)};raf=requestAnimationFrame(boucle)}
window.lancerPrise=lancerPrise;
window.apresStudio=()=>{if(S.chap1==='studio'){setTimeout(()=>{S.chap1='decision';sauver();sceneSortie()},350);return}passerJour()};

/* ---------- Nuit de sortie : le compteur en direct ---------- */
const COMM={FLOP:[['D2','La VAR est négative… ça bouge pas trop 👀'],['Un pote du quartier','Je l\'ai partagé dans le groupe du bât.'],['KLN','Attends, le week-end ça va monter.'],['iDS','On a pas été dynamiques sur ce coup 😭'],['D2','« {t} » c\'est pas mort, faut juste le pousser ⏳'],['Un fan','perso je kiffe « {t} », les gens ont pas capté'],['iDS','On analyse et on revient plus forts ⭕️'],['KLN','Frérot on lâche rien. Le prochain sera le bon 🐐'],['Un fan','sous-coté ce son'],['D2','Ma mère l\'a écouté trois fois, c\'est déjà ça 😭'],['iDS','Les chiffres c\'est pas tout. On reste soudés.'],['Un pote du quartier','Le refrain il est lourd pourtant']],
 CORRECT:[['iDS','Ça tourne tranquille. Faut dynamiser la promo ⭕️'],['Un fan','le refrain reste dans la tête, c\'est dynamique'],['D2','Des gens de Créteil l\'ont repost ⏳'],['KLN','On construit. On reste dynamiques.'],['Un fan','« {t} » dans ma playlist direct'],['iDS','J\'ai entendu « {t} » dans le bus frérot ⭕️'],['Un fan','vous êtes sur la bonne voie les gars'],['D2','Un DJ de Vitry l\'a joué ce soir ⏳'],['KLN','Petit à petit on level up 🐐'],['Un fan','le couplet de iDS est propre'],['Un pote du quartier','Tout le bât connaît les paroles maintenant'],['D2','On garde le rythme, on lâche rien']],
 HIT:[['KLN','FRÉROT REGARDE LES CHIFFRES. ON EST DYNAMIQUES 🐐'],['Un fan','en boucle depuis ce matin 🔥'],['iDS','Tout le quartier est dessus ⭕️🧨'],['Un fan','Bois-l\'Abbé représente 🔥'],['D2','Toute la fami l\'écoute 😭'],['Un fan','« {t} » c\'est le son de l\'année'],['iDS','Les petits du foot chantent « {t} » à l\'entraînement ⭕️'],['KLN','Une radio veut nous inviter frérot 🐐'],['Un fan','vous êtes trop forts L2B'],['D2','Des gens de Lyon me parlent du son ⏳'],['Un pote du quartier','Le son passe dans toutes les voitures'],['iDS','C\'est le movie frérot ⭕️🧨'],['Un fan','j\'ai mis « {t} » en sonnerie 😭']],
 VIRAL:[['iDS','ON EST PARTOUT SUR TIKTOK 😭⭕️'],['Un fan','qui sont ces petits ?? ils vont tout casser'],['KLN','Frérot des gens de Marseille font des vidéos sur le son. C\'est le movie 🐐'],['Un fan','le couplet de D2 💀'],['D2','Mon bigo arrête pas de vibrer ⏳'],['Un fan','« {t} » partout sur mon fil'],['iDS','Un footballeur a posté « {t} » en story 😭⭕️'],['KLN','On est en tendance frérot. EN TENDANCE 🐐'],['Un fan','même ma prof connaît « {t} »'],['D2','On reste humbles. Bois-l\'Abbé c\'est le noyau ⏳'],['Un fan','la France entière chante ce refrain'],['Un pote du quartier','Le quartier est fier de vous']]};
/* Messages de la nuit de sortie : tirés au hasard, sans reprendre ceux des dernières sorties */
function tirerComm(v,titre){const P=(COMM[v]||COMM.CORRECT).map((m,i)=>[m,v+i]),vus=S.commVus||[];
 let L=P.filter(x=>!vus.includes(x[1]));if(L.length<4)L=P;L=L.sort(()=>Math.random()-.5).slice(0,4);
 S.commVus=vus.concat(L.map(x=>x[1])).slice(-30);return L.map(x=>[x[0][0],x[0][1].replace('{t}',titre)])}
function nuitSortie(B,sor,fin){const E=document.getElementById('nuit'),ti=T(sor.id),tot=B.fait!=null?B.fait:(sor.hist[0]||0),v=B.verdict,col={FLOP:'#ff453a',CORRECT:'#ffd60a',HIT:'#30d158',VIRAL:'#bf5af2'}[v];
 const fond=PHOTO[sor.studio]||'{{studio-console}}',img=`url(${poch(ti.id)}),url(${fond})`;
 put('nuit',`<div class="nu-bg" id="nuBg" style="background-image:${img}"></div><div class="nu-sh"></div>
  <div class="nu-skip" id="nuSkip">Passer ›</div>
  <div class="nu-c"><div class="nu-h" id="nuH">Jeudi · 23:59:57</div><div class="nu-cov" id="nuCov" style="background-image:${img}"></div>
   <div class="nu-ti"><b>${esc(B.nom||ti.titre)}</b><span>L2B${B.liste?' · '+B.liste.length+' sons':''}</span></div>
   <div class="nu-k" id="nuK">Tout le monde attend devant son téléphone.</div><div class="nu-lab" id="nuLab"></div>
   <div class="nu-notifs" id="nuN"></div><div id="nuV"></div></div>`);
 E.classList.add('on');AU.init();let tm=[],fini=false,raf=0;const T_=(f,ms)=>tm.push(setTimeout(f,ms));
 const notif=(qui,txt)=>{const n=document.getElementById('nuN');n.insertAdjacentHTML('afterbegin',`<div class="cnotif nu-no">${qui.length<4?av(qui,34):icon(qui==='Distrib'?'distrib':'messages',34)}<div><div class="hd">${esc(qui)} <span>maintenant</span></div><p>${esc(txt)}</p></div></div>`);while(n.children.length>3)n.lastElementChild.remove();AU.jouer((I,t)=>I.ding(t))};
 [0,1,2].forEach(k=>T_(()=>{put('nuH','Jeudi · 23:59:5'+(7+k));AU.jouer((I,t)=>I.tick(t))},k*800));
 T_(()=>{put('nuH','Vendredi · 00:00');put('nuK','<span class="nu-out">C\'EST SORTI</span>');document.getElementById('nuCov').classList.add('on');AU.jouer((I,t)=>I.impact(t));RADIO.lire(sor.id,25,ok=>{if(!ok&&!fini)AU.jouer((I,t)=>AU.prod(t+.1,8,0))});navigator.vibrate&&navigator.vibrate(120);compteur()},2400);
 const JN2=['Vendredi','Samedi','Dimanche','Lundi','Mardi','Mercredi','Jeudi'],DUR=9500,paliers=[1000,10000,100000,1000000,10000000].filter(p=>p<=tot);let pi=0;
 const msgs=tirerComm(v,ti.titre);
 function compteur(){const d0=performance.now();let ni=0;
  const f=()=>{if(fini)return;const k=Math.min(1,(performance.now()-d0)/DUR),e=1-Math.pow(1-k,2.2),val=Math.round(tot*e),jour=Math.min(6,Math.floor(k*7)),h=Math.min(23,Math.floor((k*7-jour)*24));
   put('nuK',`<span class="nu-num">${nf(val)}</span><small>écoutes</small>`);put('nuLab',`${JN2[jour]} · ${String(h).padStart(2,'0')}:00`);
   if(pi<paliers.length&&val>=paliers[pi]){notif('Distrib',`Cap des ${nf(paliers[pi])} écoutes passé sur ${ti.titre}.`);pi++}
   else if(ni<msgs.length&&k>(ni+.4)/(msgs.length+.6)){notif(msgs[ni][0],msgs[ni][1]);ni++}
   if(k<1)raf=requestAnimationFrame(f);else T_(verdict,500)};raf=requestAnimationFrame(f)}
 function verdict(){if(fini)return;AU.stop();AU.jouer((I,t)=>I.tampon(t));put('nuN','');put('nuLab','7 jours après la sortie');
  put('nuV',`<div class="nu-stamp" style="color:${col};border-color:${col}">${v}</div><div class="nu-r">${B.raisons.map(r=>`<div class="${r[0]==='+'?'pos':'neg'}">${esc(r.slice(1))}</div>`).join('')}</div>
   <div class="nu-st"><span><b>+${nf(Math.max(0,B.fans))}</b>fans</span><span><b>${eu0(B.revenus)}</b>revenus</span></div><div class="btn" id="nuOk">Continuer</div>`);
  document.getElementById('nuOk').onclick=fermer}
 function fermer(){fini=true;tm.forEach(clearTimeout);cancelAnimationFrame(raf);AU.stop();RADIO.finLire();E.classList.remove('on');put('nuit','');fin()}
 document.getElementById('nuSkip').onclick=()=>{fini=true;tm.forEach(clearTimeout);cancelAnimationFrame(raf);put('nuK',`<span class="nu-num">${nf(tot)}</span><small>écoutes en 7 jours</small>`);put('nuLab','Jeudi · 23:59');document.getElementById('nuCov').classList.add('on');document.getElementById('nuSkip').remove();fini=false;verdict()}}

/* Soirée de concert en direct : les portes, la salle qui se remplit, le show, puis le bilan */
function nuitConcert(c,fin){const E=document.getElementById('nuit'),lv=photoLive(c.salle,c.jauge/(c.soirs||1),c.t),nom=c.salle.split(' (')[0],inv=c.cachet&&!c.prix,plein=c.vendus>=c.jauge*.97,
 tot=inv?c.jauge:c.vendus,pct=Math.round(tot/c.jauge*100),col=plein?'#30d158':pct>=70?'#ffd60a':'#ff453a',
 gain=S.ledger.filter(x=>x.t===c.t&&x.compte==='groupe'&&x.lib.indexOf(c.salle)>=0).reduce((a,x)=>a+x.montant,0);
 put('nuit',`<div class="nu-bg" style="background-image:url(${lv[0]})"></div><div class="nu-sh"></div><div class="nu-spot"></div>
  <div class="nu-skip" id="nuSkip">Passer ›</div>
  <div class="nu-c"><div class="nu-h" id="nuH">${esc(samediTxt(c.t))} · 19:30</div>
   <div class="nu-cov on nu-live" style="background-image:url(${lv[0]})"></div><div class="nu-cap">${esc(lv[1])}</div>
   <div class="nu-ti"><b>${esc(nom)}</b><span>${inv?(c.premiere?'Première partie de '+esc(c.premiere):'L2B invités'):'L2B en concert'+((c.soirs||1)>1?' · '+c.soirs+' soirs':'')} · ${nf(c.jauge)} places</span></div>
   <div class="nu-k" id="nuK">Les portes ouvrent.</div><div class="nu-lab" id="nuLab"></div>
   <div class="nu-notifs" id="nuN"></div><div id="nuV"></div></div>`);
 E.classList.add('on');AU.init();let tm=[],fini=false,raf=0;const T_=(f,ms)=>tm.push(setTimeout(f,ms));
 const say=(qui,txt)=>{const n=document.getElementById('nuN');if(!n)return;n.insertAdjacentHTML('afterbegin',`<div class="cnotif nu-no">${qui.length<4?av(qui,34):icon('messages',34)}<div><div class="hd">${esc(qui)} <span>en direct</span></div><p>${esc(txt)}</p></div></div>`);while(n.children.length>3)n.lastElementChild.remove();AU.jouer((I,t)=>I.ding(t))};
 const L=[['iDS','Frérot regarde la queue dehors ⭕️'],['D2','Les loges sont prêtes. On se concentre ⏳'],['KLN','Écoute… ils chantent déjà 🐐'],['','Les lumières s\'éteignent.'],['KLN','BOIS-L\'ABBÉ, VOUS ÊTES LÀ ?!'],['','Toute la salle reprend le refrain.']];
 const DUR=8000,d0=performance.now()+600;let li=0;
 const f=()=>{if(fini)return;const k=Math.min(1,Math.max(0,(performance.now()-d0)/DUR)),e=1-Math.pow(1-k,2),val=Math.round(tot*e),h=19*60+30+Math.round(k*150);
  put('nuK',`<span class="nu-num">${nf(val)}</span><small>personnes dans la salle</small>`);put('nuH',`${esc(samediTxt(c.t))} · ${Math.floor(h/60)}:${String(h%60).padStart(2,'0')}`);
  if(li<L.length&&k>li/L.length){say(L[li][0]||'Salle',L[li][1]);if(li===3)AU.jouer((I,t)=>I.impact(t));if(li>=4)AU.jouer((I,t)=>I.foule(t,3,.35));li++}
  if(k<1)raf=requestAnimationFrame(f);else T_(bilan,600)};
 T_(()=>{AU.jouer((I,t)=>I.foule(t,4,.3));raf=requestAnimationFrame(f)},300);
 function bilan(){if(fini)return;fini=true;AU.stop();AU.jouer((I,t)=>I.tampon(t));put('nuN','');put('nuLab','Fin du concert');
  put('nuK',`<span class="nu-num">${nf(tot)}</span><small>personnes</small>`);
  put('nuV',`<div class="nu-stamp" style="color:${col};border-color:${col}">${plein?'COMPLET':pct+' %'}</div>
   <div class="nu-st"><span><b>+${nf(Math.round(tot*(inv?.04:.08)))}</b>fans</span><span><b class="${gain>=0?'':'neg'}">${gain>=0?'+':''}${eu0(gain)}</b>pour le groupe</span></div><div class="btn" id="nuOk">Après le concert ›</div>`);
  document.getElementById('nuOk').onclick=fermer}
 function fermer(){fini=true;tm.forEach(clearTimeout);cancelAnimationFrame(raf);AU.stop();E.classList.remove('on');put('nuit','');jouerConcert(c,{nom},fin)}
 document.getElementById('nuSkip').onclick=()=>{tm.forEach(clearTimeout);cancelAnimationFrame(raf);document.getElementById('nuSkip').remove();bilan()}}
window.nuitConcert=nuitConcert;
/* La fin de semaine passe par la nuit de sortie quand un son est sorti */
(function(){const B0=document.getElementById('finSem'),old=B0.onclick;
 B0.onclick=()=>{TR('clic',FIN);if(FIN)return;if(typeof horsLigneBloque==='function'&&horsLigneBloque())return;const avant=S.t;FIN=true;
  const r=M.semaineSuivante(S);faireBilan(r);planifier();sauver();
  const sor=BILAN&&Object.values(S.titres).find(t=>t.etat==='sorti'&&t.sortie===avant);
  const suite=()=>{TR('suite');FIN=false;majMonde();{const O=OBJC(),f=O.filter(o=>o[1]).map(o=>o[0]),av=S.objFaits||[];if(S.objFaits){const nv=f.filter(x=>!av.includes(x));if(nv.length){toast(`<span>Objectif atteint : ${esc(nv[0])} (${f.length}/${O.length})</span>`,3200);S.journal.push({t:S.t,texte:'Objectif atteint : '+nv[0]+'.',reel:false})}}S.objFaits=f;sauver()}if(S.chap1==='sortie')return finChapitre1();if(legende())return finLegende();fermerScene();{const nv=niveau();if(S.nivVu==null)S.nivVu=S.chap1==='fini'?nv.i:0;if(S.chap1==='fini'&&nv.i>S.nivVu){S.nivVu=nv.i;S.journal.push({t:S.t,texte:'Le groupe passe un cap : '+nv.nom+'.',reel:false});sauver();navigator.vibrate&&navigator.vibrate([80,60,140]);return carteChap('Le groupe monte · '+(nv.i+1)+'/'+NIV.length,nv.nom,nv.txt+(nv.prochain?' Prochaine étape : '+nv.prochain+'.':''),()=>{majMonde();majHud()},4200)}}{const n=S.notifs.length-(S.nfVus||0);if(n>0){toast(`<span>${n} notification${n>1?'s':''} sur ton téléphone</span>`,2600);navigator.vibrate&&navigator.vibrate(60)}}majHud()};
  const cc=S.concerts.filter(c=>c.t===avant&&c.etat==='fait'&&!c.vu),apres=()=>cc.length?nuitConcert(cc[0],suite):suite();
  TR('ss',!!sor,cc.length);if(sor&&BILAN){S.notifs=S.notifs.filter(n=>n.go!=='bilan');return nuitSortie(BILAN,sor,apres)}
  if(cc.length)return nuitConcert(cc[0],suite);
  const w=fondSemaine();put('wkT',esc(dateLongue(true).replace(/^\S+ /,'')));recapSemaine(r);
  w.classList.add('on');let fini=false;const go=()=>{if(fini)return;fini=true;w.onclick=null;w.classList.remove('on');suite()};w.onclick=go;setTimeout(go,3300)}})();
/* Récap de la semaine : chiffres qui défilent, record, et où en est le groupe */
function recapSemaine(r){const rec=S.t>3&&r.streams>(S.recSem||0)&&r.streams>500;if(r.streams>(S.recSem||0))S.recSem=r.streams;const nv=niveau();
 const C=[[r.streams,'écoutes',''],[r.fans,'fans',r.fans>=0?'+':''],[Math.round(r.revenus||0),'€ gagnés','+']];
 put('wkP',`<span class="wk-s">${C.map(c=>`<span><em data-n="${+c[0]||0}" data-p="${c[2]}">0</em>${c[1]}</span>`).join('')}</span>${rec?'<span class="wk-rec">Record : votre meilleure semaine d\'écoutes</span>':''}${S.recup>0?`<span class="wk-rec" style="color:#30d158">${S.recup/6} jour${S.recup>6?'s':''} libre${S.recup>6?'s':''} : le groupe récupère (énergie +${S.recup})</span>`:''}<span class="wk-niv"><span>${esc(nv.nom)}</span><i><u style="width:${Math.round(nv.pct*100)}%"></u></i>${nv.prochain?`<small>Prochaine étape : ${esc(nv.prochain)}${nv.aide?' · '+esc(nv.aide):''}</small>`:''}</span><small class="wk-tap">Touche pour continuer</small>`);
 const E=[...document.querySelectorAll('#wkP em[data-n]')],t0=performance.now();const f=now=>{const k=Math.min(1,(now-t0)/1100),e=1-Math.pow(1-k,3);E.forEach(x=>{const n=+x.dataset.n;x.textContent=x.dataset.p+nf(Math.round(n*e))});if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
/* Les paliers de la carrière : on monte avec les objectifs de carrière (Journal) */
function niveau(){const O=OBJC(),n=O.filter(o=>o[1]).length;let i=0;NIV.forEach((v,k)=>{if(n>=v[0])i=k});const a=NIV[i][0],b=NIV[i+1]?NIV[i+1][0]:a,pro=O.find(o=>!o[1]),m=pro&&pro[0].match(/^([\d ]+) fans$/);
 return {i,nom:NIV[i][1],txt:NIV[i][2],n,tot:O.length,pct:b>a?Math.min(1,(n-a+(m?Math.min(.95,S.fans/+m[1].replace(/ /g,'')):0))/(b-a)):1,prochain:pro?pro[0]:'',aide:m?kfmt(S.fans)+' / '+kfmt(+m[1].replace(/ /g,'')):''}}
window.niveau=niveau;

/* ---------- Fin : number one partout, puis la retraite ---------- */
/* Number one partout : un long chemin (voir les objectifs de carrière dans le Journal) */
function legende(){if(S.legende)return false;return OBJC().every(o=>o[1])}
function OBJC(){const T=Object.values(S.titres),C=S.concerts.filter(c=>c.etat==='fait'),dia=T.filter(t=>t.certif>=3).length,P=S.projets||[],salle=(re,k)=>C.some(c=>!c.cachet&&re.test(c.salle)&&c.jauge&&c.vendus/c.jauge>=(k||0));
 return [['Sortir un premier son',T.some(t=>t.etat==='sorti')],['10 000 fans',S.fans>=1e4],['Premier concert',C.length>0],['Sortir un EP',P.some(p=>p.type==='EP')],['Remplir l\'Olympia',salle(/Olympia/,.9)],['Un single d\'or',T.some(t=>t.certif>=1)],['100 000 fans',S.fans>=1e5],['Sortir un album',P.some(p=>p.type==='Album')],['Remplir le Zénith',salle(/Zénith/,.9)],['Entrer dans le top 10 France',(S.rangMax||999)<=10],['Un single de diamant',dia>=1],['Remplir Bercy (Accor Arena)',salle(/Accor/,.9)],['500 000 fans',S.fans>=5e5],['Un 2e album',P.filter(p=>p.type==='Album').length>=2],['Trois singles de diamant',dia>=3],['Numéro 1 en France',S.rangMax===1],['Remplir le Stade de France',salle(/Stade de France/,.9)],['800 000 fans',S.fans>=8e5],[OBJ_DUREE,M.dateOf(S).getTime()>=DATE_FL]]}
window.OBJC=OBJC;
function finLegende(){S.legende='vu';sauver();const T=Object.values(S.titres),dia=T.filter(t=>t.certif>=3).length;
 carteChap('Number one','Partout.','Trois singles de diamant, deux albums, le Stade de France rempli, '+nf(S.fans)+' fans. Du 94 à toute la France.',()=>{
  ouvrirScene('{{reel/l2b/l2b-accor-public}}','Le sommet','Photo réelle : le public de L2B à l\'Accor Arena, mars 2026 (Le Parisien)',false);document.getElementById('scBack').style.display='none';/* la dernière décision ne se saute pas */
  dialogue([['KLN','Frérot… on l\'a fait. Number one partout 🐐'],['iDS','Je suis dynamique ⭕️ On est tous dynamiques.'],['D2','Bois-l\'Abbé c\'est le noyau. On a level up jusqu\'en haut ⏳'],['','Il reste une seule décision. Elle est à toi.']],
   ()=>choix([{t:'Prendre la retraite, en légendes',o:1},{t:'Continuer encore',o:0}],c=>{
    if(!c.o){fermerScene();return wtoast('Vous continuez. La carrière ne s\'arrête pas là.',3200)}
    S.legende='retraite';sauver();fermerScene();document.getElementById('chap').classList.add('fin');setTimeout(()=>document.getElementById('chap').classList.remove('fin'),12000);
    carteChap('Fin','L2B · Légendes',(dia>1?dia+' singles de diamant':'Un single de diamant')+' · '+nf(S.fans)+' fans. Trois petits de Bois-l\'Abbé, partis du téléphone. Merci, manager.',()=>{},9000)}))},6500)}

/* Scène : toucher n'importe où fait avancer le dialogue (pas seulement la bulle) */
document.getElementById('scene').addEventListener('click',e=>{if(e.target.closest('#scPanel,.sc-back'))return;const pn=document.getElementById('scPanel');if(pn.onclick)pn.onclick(e)});

/* ---------- Les jours libres : expliqués, et le studio bloqué quand il n'y en a plus ---------- */
function explJours(){const sc=M.scolarite(S),vac=M.enVacances(S);
 if(sc.fini)return 'Plus de cours : ils ont 6 jours par semaine pour la musique.';
 if(sc.examen)return 'Semaine d\'examen : un seul jour pour la musique.';
 if(vac)return 'Vacances scolaires : 5 jours par semaine pour la musique.';
 return 'Ils sont encore en '+sc.classe+'. En semaine de cours, il reste 2 jours pour la musique : le mercredi après-midi et le samedi.'}
function plusDeJours(){AU.jouer((I,t)=>I.rate(t));navigator.vibrate&&navigator.vibrate([30,40,30]);
 carteChap('Cette semaine','Plus de jour libre',explJours()+' Chaque journée de studio (ou sortie au quartier) en prend un. Touche « Finir la semaine » pour passer à la suivante.',()=>{const b=document.getElementById('finSem');b.classList.remove('pulse');void b.offsetWidth;b.classList.add('pulse')},5200)}
window.plusDeJours=plusDeJours;
document.getElementById('hudJours').addEventListener('click',e=>{e.stopPropagation();const c=S.semaine.creneaux;
 carteChap('Les jours libres',c?c+' jour'+(c>1?'s':'')+' libre'+(c>1?'s':'')+' cette semaine':'Semaine finie',explJours()+' En vert : les jours qui restent. Chaque action (studio, quartier) prend une journée. Quand il n\'y en a plus, finis la semaine.',null,6500)});
document.addEventListener('click',e=>{if(e.target.id==='stuWhy'||e.target.id==='stuNoDay'){e.stopPropagation();plusDeJours()}},true);

/* ---------- Tuto du hub : on montre chaque élément, un par un ---------- */
function coach(etapes,fin){let i=0;const o=document.createElement('div');o.id='coach';document.body.appendChild(o);
 const couvert=el=>{const r=el.getBoundingClientRect();if(!r.width||r.bottom<0||r.top>innerHeight)return true;o.style.display='none';const h=document.elementFromPoint(Math.min(innerWidth-1,Math.max(0,r.left+r.width/2)),Math.min(innerHeight-1,Math.max(0,r.top+Math.min(r.height/2,40))));o.style.display='';return !h||!(el.contains(h)||h.contains(el))};
 const aff=()=>{const E=etapes[i],el=document.querySelector(E.sel);if(!el||couvert(el)){i++;return i<etapes.length?aff():finir()}
  const r=el.getBoundingClientRect(),m=6,bas=r.top+r.height/2>innerHeight*.55;
  o.innerHTML=`<div class="co-hole" style="left:${r.left-m}px;top:${r.top-m}px;width:${r.width+2*m}px;height:${r.height+2*m}px"></div>
   <div class="co-b" style="${bas?'bottom:'+(innerHeight-r.top+m+14)+'px':'top:'+(r.bottom+m+14)+'px'}"><small>${i+1} / ${etapes.length}</small><b>${esc(E.t)}</b><p>${esc(E.p)}</p><div class="btn" id="coOk">${i<etapes.length-1?'Suivant ›':'C\'est parti'}</div></div>`;
  AU.jouer((I,t)=>I.tick(t));document.getElementById('coOk').onclick=ev=>{ev.stopPropagation();i++;i<etapes.length?aff():finir()}};
 const finir=()=>{o.remove();fin&&fin()};o.onclick=e=>e.stopPropagation();aff()}
const ecranOccupe=()=>!!document.querySelector('#scene.on,#wStudio.on,#take.on,#nuit.on,#cold.on,#titre.on,#chap.on,#week.on,#coach,#pause.on')||document.body.classList.contains('tel');
function tutoHub(){if(S.tuto)return;if(ecranOccupe()){clearTimeout(tutoHub._t);tutoHub._t=setTimeout(tutoHub,1000);return}S.tuto=1;sauver();
 coach([{sel:'#obj',t:'L\'objectif',p:'Ce que tu dois faire maintenant. Touche « Y aller » : le jeu t\'emmène au bon endroit.'},
  {sel:'#hudJours',t:'Les jours libres',p:explJours()+' Chaque journée de studio ou au quartier en prend un. Touche ici pour revoir l\'explication.'},
  {sel:'#hubTiles',t:'Les lieux',p:'Le studio pour enregistrer, le quartier pour voir le groupe, l\'école… Une pastille rouge veut dire que quelqu\'un t\'attend là-bas.'},
  {sel:'#telBtn',t:'Ton téléphone',p:'C\'est ton outil de manager : les messages du groupe, sortir un son, les réseaux, les contrats, les concerts. La pastille rouge = du nouveau.'},
  {sel:'#finSem',t:'Finir la semaine',p:'Quand tes jours sont utilisés, finis la semaine : les écoutes tombent, l\'argent arrive, et une nouvelle semaine commence.'}])}
window.tutoHub=tutoHub;

/* ---------- Radio L2B : les vrais sons en fond, via le lecteur YouTube officiel (visible, comme l'exigent les conditions YouTube) ---------- */
const RADIO=(()=>{let yt=null,pret=false,veut=false,pause=0,ferme=false,enPause=false,arme=null,bloque=false,fadeT=null;
 /* Fondu de volume : la musique ne se coupe ni ne démarre jamais d'un coup */
 const fondu=(to,ms,then)=>{clearInterval(fadeT);if(!pret){then&&then();return}let v=to;try{v=yt.getVolume();if(yt.isMuted&&yt.isMuted())yt.unMute()}catch(e){}
  const n=Math.max(1,Math.round(ms/50)),d=(to-v)/n;let k=0;fadeT=setInterval(()=>{k++;v+=d;try{yt.setVolume(Math.max(0,Math.min(100,Math.round(v))))}catch(e){}if(k>=n){clearInterval(fadeT);fadeT=null;then&&then()}},50)};
 function placer(){const f=document.getElementById('rdPl');if(!f)return;const b=arme&&document.querySelector(arme.sel);
  if(!b||!b.offsetParent){f.classList.remove('arme');return}const r=b.getBoundingClientRect();
  /* lecteur grand, centré sur le bouton, et découpé à la taille du bouton : on ne peut toucher que le milieu de la vidéo
     (qui lance le son), jamais le titre ni le logo YouTube (qui ouvrent youtube.com) */
  const W=Math.max(640,r.width+320),H=Math.max(360,r.height+260);
  [['--ax',r.left+r.width/2-W/2],['--ay',r.top+r.height/2-H/2],['--aw',W],['--ah',H],['--cx',(W-r.width)/2],['--cy',(H-r.height)/2]].forEach(([k,v])=>f.style.setProperty(k,v+'px'));f.classList.add('arme')}
 setInterval(()=>{if(arme)placer()},200);
 /* toucher reçu par le lecteur (la page perd le focus) mais YouTube ne démarre pas : on lance quand même l'action */
 addEventListener('blur',()=>{if(!arme)return;const a=arme,bt=document.querySelector(a.sel);if(!bt||!bt.offsetParent||document.querySelector('#coach,#pause.on,#take.on'))return;setTimeout(()=>{if(arme===a){arme=null;placer();a.onPlay()}},1500)});
 const ids=()=>{const L=DD.titres.filter(t=>t.artiste==='L2B'&&t.vues&&!t.inedit&&!/^dz-/.test(t.id)).sort((a,b)=>b.vues-a.vues).slice(0,30).map(t=>t.id);for(let i=L.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[L[i],L[j]]=[L[j],L[i]]}return L};
 const el=document.createElement('div');el.id='radio';const pl=document.createElement('div');pl.id='rdPl';document.body.appendChild(pl);el.innerHTML='<div class="rd-b"><span id="rdT">Radio L2B</span><i id="rdP" aria-label="Pause">❚❚</i><i id="rdN">⏭</i><i id="rdX">✕</i></div>';document.body.appendChild(el);
 const pill=document.createElement('div');pill.id='rdPill';pill.textContent='♪ Radio L2B';document.body.appendChild(pill);
 const libre=()=>!document.querySelector('#scene.on,#wStudio.on,#take.on,#nuit.on,#cold.on,#titre.on,#chap.on,#week.on,#coach')&&!document.body.classList.contains('tel');
 const maj=()=>{const l=libre(),ht=document.querySelector('.hub-t'),hub=document.body.classList.contains('hubmode')&&ht;
  [el,pill].forEach(x=>{const dans=x.parentNode===ht;if(hub&&!dans)ht.appendChild(x);else if(!hub&&dans)document.body.appendChild(x);x.classList.toggle('inhub',!!hub)});el.classList.toggle('on',veut&&!ferme&&l);pill.classList.toggle('on',(ferme||bloque)&&!!yt&&l);pill.textContent=bloque&&!ferme?'♪ Remettre la musique':'♪ Radio L2B';const bp=document.getElementById('rdP');if(bp){const t=enPause?'▶\uFE0E':'❚❚';if(bp.textContent!==t){bp.textContent=t;bp.setAttribute('aria-label',enPause?'Lecture':'Pause')}}el.classList.toggle('pz',enPause)};setInterval(maj,400);
 const titre=()=>{try{const d=yt.getVideoData(),t=DD.titres.find(x=>x.id===d.video_id);put('rdT',t?esc(t.titre):'Radio L2B')}catch(e){}};
 window.onYouTubeIframeAPIReady=()=>{yt=new YT.Player('rdPl',{width:200,height:113,playerVars:{playsinline:1,controls:0,rel:0,modestbranding:1},
  events:{onReady:()=>{pret=true;yt.setVolume(55);window.armTitre&&armTitre();if(veut&&!pause&&!AU.muet)jouer()},
   onStateChange:e=>{if(arme&&(e.data===1||e.data===3)){const a=arme;arme=null;placer();a.onPlay()}if(e.data===1)titre();if(e.data===0){if(!charge){if(!pause)setTimeout(jouer,400)}else yt.nextVideo()}},onError:()=>{erreurs++;if(arme){arme=null;placer()}try{yt.nextVideo()}catch(e){}}}})};let erreurs=0;
 const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.async=true;s.onerror=()=>{};document.head.appendChild(s);
 let charge=false;const jouer=()=>{if(pret&&!pause&&!ferme&&!enPause&&!AU.muet)try{let st=-1;try{st=yt.getPlayerState()}catch(e){}if(st!==1)yt.setVolume(0);if(!charge){charge=true;yt.loadPlaylist(ids())}else yt.playVideo();fondu(55,1600)}catch(e){}},
  arret=()=>{if(pret)fondu(0,1000,()=>{try{yt.pauseVideo()}catch(e){}})};
 /* Retour dans l'appli (iPhone : appli fermée puis rouverte) : on relance la musique ; si l'iPhone bloque, un bouton « Remettre la musique » apparaît */
 const relancer=()=>{if(!pret||!veut||ferme||enPause||pause||AU.muet||document.hidden)return;jouer();verif()},
  verif=()=>setTimeout(()=>{let st=-1;try{st=yt.getPlayerState()}catch(e){}if(st!==1&&st!==3&&!document.hidden&&veut&&!ferme&&!enPause&&!pause){bloque=true;maj();RADIO.armer('#rdPill',null,0,()=>{bloque=false;fondu(55,1600);maj()},true)}},2200);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(relancer,300)});addEventListener('pageshow',e=>{if(e.persisted)setTimeout(relancer,300)});
 addEventListener('pointerdown',()=>{const c=AU.ctx;if(c&&c.state!=='running')c.resume().catch(()=>{})},true);
 /* bouton pause / lecture : la musique s'arrête et revient en fondu, et reste en pause tant qu'on ne la relance pas */
 document.getElementById('rdP').onclick=e=>{e.stopPropagation();enPause=!enPause;if(enPause)arret();else{jouer();verif()}maj()};
 document.getElementById('rdN').onclick=e=>{e.stopPropagation();if(pret){if(enPause){enPause=false;maj()}yt.nextVideo();fondu(55,800)}};
 document.getElementById('rdX').onclick=e=>{e.stopPropagation();ferme=true;arret();maj()};
 pill.onclick=e=>{e.stopPropagation();ferme=false;bloque=false;enPause=false;maj();jouer()};
 return {demarrer(){veut=true;maj();jouer()},
  suspendre(){pause++;arret()},reprendre(){pause=Math.max(0,pause-1);if(!pause)jouer()},
  /* joue LE son du joueur (studio, nuit de sortie) ; cb(true) dès que ça joue, cb(false) si YouTube ne répond pas */
  /* iPhone : un son ne peut démarrer que si on touche le lecteur lui-même → on le pose, invisible, sur le bouton */
  armer(sel,id,debut,onPlay,liste){if(!pret||AU.muet||erreurs>=2||(id&&/^(ined|dz-)/.test(id)))return false;arme={sel,onPlay};try{if(liste){yt.cuePlaylist(ids());charge=true}else{yt.cueVideoById({videoId:id,startSeconds:debut||0});charge=false}}catch(e){}placer();return true},
  desarmer(){if(!arme)return;arme=null;placer();charge=false;jouer()},
  /* le son du joueur remplace la playlist : quand il se termine, la radio recharge la playlist (charge=false) */
  lire(id,debut,cb){if(!pret||AU.muet||!id||/^(ined|dz-)/.test(id)){cb&&cb(false);return}charge=false;
   let deja=false;try{deja=yt.getVideoData().video_id===id}catch(e){}
   if(deja){try{if(yt.getPlayerState()!==1)yt.playVideo()}catch(e){}fondu(90,800);cb&&cb(true);return}
   fondu(0,450,()=>{try{yt.loadVideoById({videoId:id,startSeconds:debut||0});fondu(90,900)}catch(e){cb&&cb(false);return}
    const t0=Date.now(),poll=()=>{let st=-1;try{st=yt.getPlayerState()}catch(e){}if(st===1){cb&&cb(true);return}if(Date.now()-t0>4500){cb&&cb(false);return}setTimeout(poll,120)};poll()})},
  /* fin du son du joueur : il s'éteint en fondu, puis la radio revient doucement */
  finLire(){el.classList.remove('prise');if(!pret)return;fondu(0,1400,()=>{try{yt.pauseVideo()}catch(e){}charge=false;maj();setTimeout(jouer,500)})},
  son(){AU.muet?arret():jouer()},fondu,etat(){try{return [pret?yt.getPlayerState():-9,pause,veut,ferme,AU.muet,enPause].join(',')}catch(e){return 'err '+e.message}}}})();
window.RADIO=RADIO;

/* Armement du lecteur sur les boutons qui lancent du son */
function armTitre(){const T=document.getElementById('titre');if(!T||!T.classList.contains('on'))return;const b=document.getElementById('tiCont')||(!document.getElementById('tiCont')&&document.getElementById('tiNew'));
 if(b)RADIO.armer('#'+b.id,null,0,()=>{b.click()},true)}
window.armTitre=armTitre;
(function(){const _rs=renderStudio;window.renderStudio=renderStudio=function(){_rs.apply(this,arguments);
  const go=document.getElementById('stuGo'),dj=ST.titre&&S.titres[ST.titre]&&S.titres[ST.titre].seances>0;if(go&&dj&&S.semaine.creneaux>0)RADIO.armer('#stuGo',ST.titre,30,()=>{if(!STU_OUVERT||!document.getElementById('wStudio').classList.contains('on'))return;if(window.lancerPrise)lancerPrise();setTimeout(()=>{if(!document.getElementById('take').classList.contains('on'))RADIO.finLire()},300)});else RADIO.desarmer()};
 const _fs=fermerStudio;window.fermerStudio=fermerStudio=function(){RADIO.desarmer();return _fs.apply(this,arguments)}})();

/* ---------- Démarrage ---------- */
requestAnimationFrame(()=>{centrer(48.8075,2.5335,false);ecranTitre()});
