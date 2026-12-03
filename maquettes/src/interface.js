/* L2B Manager — interface : chaque appli de l'iPhone lit et modifie la partie (Moteur). Sauvegarde automatique. */
const M=window.Moteur, DD=window.L2B_DATA;
const CLE='l2b-manager-partie-1';
let S=null;
function sauver(){try{localStorage.setItem(CLE,JSON.stringify(S))}catch(e){}}
function charger(){try{const j=localStorage.getItem(CLE);if(j){const s=JSON.parse(j);if(s&&s.v===1)return s}}catch(e){}return null}
S=charger()||M.nouvellePartie((Math.random()*2**31)|0);sauver();

/* ---------- Formats ---------- */
const nf=n=>Math.round(n).toLocaleString('fr-FR');
const eu=n=>(n<0?'−':'')+Math.abs(n).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
const eu0=n=>(n<0?'−':'')+Math.round(Math.abs(n)).toLocaleString('fr-FR')+' €';
const kfmt=n=>n>=1e9?(n/1e9).toFixed(2).replace('.',',')+' Md':n>=1e6?(n/1e6).toFixed(n>=1e7?0:1).replace('.',',')+' M':n>=1e4?Math.round(n/1e3)+' k':n>=1e3?(n/1e3).toFixed(1).replace('.',',')+' k':String(Math.round(n));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const T=id=>DD.titres.find(t=>t.id===id);
const MEM={KLN:'#e11d48',iDS:'#2563eb',D2:'#d97706'};
const av=(id,sz)=>`<div class="av" style="background:${MEM[id]||'#4b5563'};${sz?`width:${sz}px;height:${sz}px;font-size:${sz*.33}px`:''}">${esc(id.length>4?id.split(/[ ·]/)[0].slice(0,3).toUpperCase():id)}</div>`;
const PHOTO={'Studio LaChambre':'{{studio-lachambre}}','Desmarest Studios':'{{studio-desmarest}}','Studio Guillaume Tell':'{{studio-guillaume-tell}}','Chambre de D2 (micro USB)':'{{studio-micro}}'};
const JOURS=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'],MOISL=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
function dateLongue(){const d=M.dateOf(S);return JOURS[d.getUTCDay()]+' '+d.getUTCDate()+' '+MOISL[d.getUTCMonth()]}
function semLabel(){return 'Sem. du '+M.libSemaine(S)}
function seg(name,opts,val){return `<div class="seg" data-name="${name}">${opts.map(o=>`<div data-v="${esc(o[0])}" class="${String(o[0])===String(val)?'on':''}">${o[1]}</div>`).join('')}</div>`}
function chips(name,opts,val){return `<div class="chips" data-name="${name}">${opts.map(o=>`<div data-v="${esc(o[0])}" class="${String(o[0])===String(val)?'on':''}${o[2]?' dis':''}">${o[1]}</div>`).join('')}</div>`}
function bar(p,col){return `<div class="pbar"><i style="width:${Math.max(0,Math.min(100,p))}%;background:${col||'var(--blue)'}"></i></div>`}
function navb(back,title,right){return `<div class="navb"><span class="bk" data-go="${back}">‹ ${back==='home'?'Accueil':back==='msglist'?'Messages':back==='studio'?'Studio':'Retour'}</span><b>${title}</b><span>${right||''}</span></div>`}
function put(id,html){document.getElementById(id).innerHTML=html}

/* ---------- Écran verrouillé ---------- */
const APPNOTIF={messages:['messages','msglist'],streams:['streams','streams'],agenda:['agenda','agenda'],banque:['banque','bank'],contrats:['contrats','contract']};
function renderLock(){
 put('lkDate',dateLongue());
 const N=S.notifs.slice(-4).reverse();
 put('lkNotifs',N.map(n=>{const a=APPNOTIF[n.app]||APPNOTIF.messages;return `<div class="notif" data-go="${a[1]}">${icon(a[0],38)}<div class="tx"><div class="hd">${esc(n.titre)} <span>${n===N[0]?'maintenant':'cette semaine'}</span></div><p>${esc(n.texte)}</p></div></div>`}).join('')+(S.notifs.length>4?`<div class="notif-more">+${S.notifs.length-4} autres notifications</div>`:''));
}
/* ---------- Accueil ---------- */
function prochain(){const p=S.sorties.find(x=>x.t===S.t);if(p)return ['Vendredi','Sortie de '+T(p.id).titre];
 const c=S.concerts.filter(c=>c.etat==='vente'||c.etat==='invite').sort((a,b)=>a.t-b.t)[0];if(c)return [M.libSemaine(S,c.t).replace(/ \d{4}$/,''),c.salle.split(' (')[0]];
 return ['Rien de prévu','Studio, sortie ou concert ?']}
function renderHome(){
 const p=prochain();
 put('hmWeek',semLabel());put('hmAud',kfmt(S.auditeurs||0));put('hmInsta',kfmt(S.insta));put('hmBuzz',Math.round(S.buzz));
 put('hmMem',S.membres.map(m=>`<div class="mem">${av(m.id)}<div>${m.id}<div class="bar"><i style="width:${m.energie}%;background:${m.energie<30?'#ff453a':m.energie<55?'#ffd60a':'#30d158'}"></i></div></div></div>`).join(''));
 put('hmCash',eu0(S.groupe));put('hmPerso','Ton compte : '+eu0(S.perso));put('hmNextT',esc(p[0]));put('hmNext',esc(p[1]));
 const unread=S.inbox.filter(m=>!m.lu).length,offres=S.offres.length;
 document.querySelectorAll('#home .app').forEach(a=>{const b=a.querySelector('.badge');const n=a.dataset.go==='msglist'?unread:a.dataset.go==='contract'?offres:0;if(b)b.remove();if(n)a.insertAdjacentHTML('beforeend',`<div class="badge">${n}</div>`)});
}
/* ---------- Messages ---------- */
const GROUPE='L2B ⭕️🐐⏳';
const conv=m=>['KLN','iDS','D2'].includes(m.de)?GROUPE:m.de;
let chatAvec=GROUPE;
function renderMsglist(){
 const C={};S.inbox.forEach(m=>{const k=conv(m);(C[k]=C[k]||[]).push(m)});
 const L=Object.entries(C).sort((a,b)=>b[1][b[1].length-1].t-a[1][a[1].length-1].t);
 put('convs',L.map(([k,ms])=>{const l=ms[ms.length-1],u=ms.some(m=>!m.lu);const ago=S.t-l.t;
  return `<div class="conv${u?' unread':''}" data-chat="${esc(k)}">${u?'<div class="dot"></div>':''}${k===GROUPE?'<div class="av" style="background:#374151">L2B</div>':av(k)}<div class="body"><div class="l1"><b>${esc(k)}</b><span>${ago===0?'cette sem.':ago===1?'sem. passée':'il y a '+ago+' sem.'}</span></div><p>${k===GROUPE?esc(l.de)+' : ':''}${esc(l.texte)}</p></div></div>`}).join('')||'<p class="vide">Aucun message.</p>');
}
function renderChat(){
 const ms=S.inbox.filter(m=>conv(m)===chatAvec);ms.forEach(m=>m.lu=true);sauver();
 put('chatH',`<span class="back" data-go="msglist">‹</span><div class="grp">${chatAvec===GROUPE?['KLN','iDS','D2'].map(x=>av(x)).join(''):av(chatAvec,34)}</div><small>${esc(chatAvec)}</small>`);
 let last=null;put('chatMsgs',ms.slice(-40).map(m=>{const w=last!==m.t?`<div class="when">${M.libSemaine(S,m.t)}</div>`:'';last=m.t;
  return w+(chatAvec===GROUPE?`<div class="who">${m.de}</div>`:'')+`<div class="m">${av(m.de,26)}<div class="bub">${esc(m.texte)}</div></div>`}).join(''));
 const el=document.getElementById('chatMsgs');el.scrollTop=el.scrollHeight;
}
/* ---------- Studio ---------- */
const ST={titre:null,studio:null,beat:null,qui:['KLN','iDS','D2'],n:1,avis:null};
function renderStudio(){
 const dispo=M.titresDispos(S).filter(t=>!S.titres[t.id]||S.titres[t.id].etat!=='programme');
 if(!dispo.find(t=>t.id===ST.titre))ST.titre=dispo[0]&&dispo[0].id;
 const studios=M.studiosDispos(S);if(!studios.find(s=>s.nom===ST.studio))ST.studio=studios[Math.min(1,studios.length-1)].nom;
 const beats=M.beatmakersDispos(S);if(!beats.find(b=>b.nom===ST.beat))ST.beat=beats[0].nom;
 const st=studios.find(s=>s.nom===ST.studio),bm=beats.find(b=>b.nom===ST.beat),ts=ST.titre&&S.titres[ST.titre];
 const h=Math.max(st.heures_min||2,3),prix=st.prix_h*h*ST.n+(ts&&ts.beat===bm.nom?0:bm.prix);
 document.getElementById('stuBg').style.backgroundImage=`url(${PHOTO[st.nom]||'{{studio-console}}'})`;
 put('stuPlace',esc(st.nom)+' · '+esc((st.adresse||'').split(',').pop().trim()));put('stuTitle',ST.titre?esc(T(ST.titre).titre):'Aucun titre');
 put('stuSheet',`
  <div class="lbl">Le son</div>${chips('titre',dispo.map(t=>{const x=S.titres[t.id];return [t.id,esc(t.titre)+(x?` <small>${x.seances} séance${x.seances>1?'s':''}</small>`:'')]}),ST.titre)}
  <div class="lbl">Studio ${PHOTO[st.nom]?'':'<small>(photo d\'illustration)</small>'}</div>${chips('studio',studios.map(s=>[s.nom,esc(s.nom.replace(' (micro USB)',''))+` <small>${s.prix_h?s.prix_h+' €/h':'gratuit'}</small>`]),ST.studio)}
  <div class="lbl">Prod</div>${chips('beat',beats.map(b=>[b.nom,esc(b.nom)+` <small>${b.prix} €</small>`]),ST.beat)}
  <div class="lbl">Qui pose</div><div class="pose-row">${['KLN','iDS','D2'].map(id=>{const m=S.membres.find(x=>x.id===id);return `<div class="card pose${ST.qui.includes(id)?'':' off'}" data-qui="${id}">${av(id)}<span>${id}<small>${Math.round(m.energie)} % d'énergie</small></span></div>`}).join('')}</div>
  <div class="lbl">Séances (${S.semaine.creneaux} jour${S.semaine.creneaux>1?'s':''} dispo cette semaine${M.enVacances(S)?'':' · cours au collège'})</div>${seg('n',[[1,'1 séance'],[2,'2 séances'],[3,'3 séances']],ST.n)}
  <div class="da"><div class="av" style="background:#4b5563">DA</div><div><small>Ton DA</small><p>${ts&&ts.seances?esc(M.avisDA(ts.q)):'On attaque quand tu veux. '+esc(st.note||'')}</p></div></div>
  <div class="row2"><div class="btn" id="stuGo">Enregistrer · ${eu0(prix)}</div>${ts&&ts.etat==='pret'?'<div class="btn gray" data-go="release">Préparer la sortie ›</div>':''}</div>
  <p class="src">Prix réels du studio (${esc(st.source?st.source.replace(/^https?:\/\/(www\.)?/,'').split('/')[0]:'inventé')}) · prods : estimations de marché.</p>`);
}
function studioAction(){const r=M.seance(S,{titreId:ST.titre,studio:ST.studio,beat:ST.beat,qui:ST.qui,seances:ST.n});
 if(!r.ok){toast(`<span>${esc(r.msg)}</span>`);return}sauver();toast(icon('studio',30)+`<span>${ST.n} séance${ST.n>1?'s':''} · −${eu0(r.cout)}</span>`);renderStudio()}
/* ---------- Sortie ---------- */
const RL={titre:null,clip:'Au téléphone',teaser:true,tiktok:true,promo:0};
function renderRelease(){
 const prets=Object.values(S.titres).filter(t=>t.etat==='pret');
 if(!prets.find(t=>t.id===RL.titre))RL.titre=prets[0]&&prets[0].id;
 const reals=M.realsDispos(S);if(!reals.find(r=>r.nom===RL.clip))RL.clip=reals[0].nom;
 if(!RL.titre){put('relBody',navb('studio','Sortie')+'<p class="vide">Aucun son prêt. Passe d\'abord au studio.</p>');return}
 const t=T(RL.titre),ts=S.titres[RL.titre],cout=M.coutSortie(S,RL),ch=M.chances(S,{titreId:RL.titre,clip:RL.clip,teaser:RL.teaser,tiktok:RL.tiktok,promo:RL.promo});
 const deja=S.sorties.some(x=>x.t===S.t),fri=M.vendredi(S);
 put('relBody',navb('studio','Sortie')+`
  <div class="cover" style="background-image:url(https://i.ytimg.com/vi/${t.id}/hqdefault.jpg)"></div>
  <div style="text-align:center"><b style="font-size:20px">${esc(t.titre)}</b><div class="mut">L2B · ${ts.seances} séance${ts.seances>1?'s':''} · ${esc(ts.beat||'')}</div></div>
  ${chips('rtitre',prets.map(x=>[x.id,esc(T(x.id).titre)]),RL.titre)}
  <div class="card">
   <div class="li"><span style="color:#fff">Date</span><span>vendredi ${fri.getUTCDate()} ${MOISL[fri.getUTCMonth()]} · 00:00</span></div>
   <div class="lbl" style="margin-top:8px">Clip</div>${chips('clip',reals.map(r=>[r.nom,esc(r.nom)+` <small>${r.prix?eu0(r.prix):'gratuit'}</small>`]),RL.clip)}
   <div class="li"><span style="color:#fff">Teasers 5 jours avant <small class="mut">150 €</small></span><div class="tog${RL.teaser?'':' off'}" data-tog="teaser"></div></div>
   <div class="li"><span style="color:#fff">Extrait TikTok</span><div class="tog${RL.tiktok?'':' off'}" data-tog="tiktok"></div></div>
   <div class="lbl">Promo réseaux</div>${seg('promo',[[0,'0 €'],[300,'300 €'],[1000,'1 000 €'],[3000,'3 000 €']],RL.promo)}
  </div>
  <div class="card"><b style="font-size:14.5px">Chances estimées par ton DA</b>
   <div class="chance"><i style="width:${ch.flop}%;background:#ff453a"></i><i style="width:${ch.correct}%;background:#8e8e93"></i><i style="width:${ch.hit}%;background:#30d158"></i><i style="width:${ch.viral}%;background:#ffd60a"></i></div>
   <div class="legend"><span><i style="background:#ff453a"></i>Flop ${ch.flop} %</span><span><i style="background:#8e8e93"></i>Correct ${ch.correct} %</span><span><i style="background:#30d158"></i>Hit ${ch.hit} %</span><span><i style="background:#ffd60a"></i>Viral ${ch.viral} %</span></div></div>
  <div class="btn" id="relGo"${deja?' style="opacity:.4"':''}>${deja?'Un son sort déjà vendredi':'Programmer la sortie · '+eu0(cout)}</div>
  <p class="src">Réalisateurs réels crédités sur la chaîne de L2B ; tarifs estimés.</p>`);
}
/* ---------- Streams ---------- */
ICONS.amazon=u=>[lin(u,'#2fd5f0','#1173ff'),'<path d="M7 9.6l5 2.4 5-2.4M12 12v5" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M6.4 15.6c3.4 2.4 7.8 2.4 11.2 0" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>'];
ICONS.ytmusic=u=>[lin(u,'#ff2d2d','#d50000'),'<circle cx="12" cy="12" r="6.6" fill="none" stroke="#fff" stroke-width="1.3"/><path d="M10.3 9.4v5.2l4.4-2.6z" fill="#fff"/>'];
const PFI={spotify:'spotify',deezer:'deezer',apple:'streams',ytmusic:'ytmusic',amazon:'amazon'};
function renderStreams(){
 const h=S.hist,last=h[h.length-1]||{streams:0,pf:[0,0,0,0,0],revenus:0},prev=h[h.length-2];
 const pts=h.slice(-26).map(x=>x.streams),mx=Math.max(1,...pts);
 const sp=pts.length>1?pts.map((v,i)=>`${(i/(pts.length-1)*340).toFixed(1)},${(100-v/mx*92).toFixed(1)}`).join(' '):'';
 const top=Object.values(S.titres).filter(t=>t.etat==='sorti').sort((a,b)=>b.total-a.total).slice(0,12);
 const CE=['','🥇 Or','💿 Platine','💎 Diamant'];
 put('stBody',navb('home','Streams')+`
  <div class="mut" style="font-size:13px">Auditeurs mensuels (Spotify)</div><div class="big">${nf(S.auditeurs||0)}</div>
  <div class="mut" style="font-size:13px">Cette semaine : <b style="color:#fff">${nf(last.streams)}</b> écoutes${prev?` <span class="${last.streams>=prev.streams?'pos':'neg'}">${last.streams>=prev.streams?'↑':'↓'} ${prev.streams?Math.abs(Math.round((last.streams/prev.streams-1)*100)):0} %</span>`:''}</div>
  ${sp?`<svg class="spark" viewBox="0 0 340 100" preserveAspectRatio="none"><polyline points="${sp}" fill="none" stroke="#fa2d48" stroke-width="2.5" stroke-linejoin="round"/></svg>`:'<div class="vide">Pas encore de son sorti.</div>'}
  <div class="lbl">Par plateforme · semaine passée</div><div class="card">${DD.plateformes.map((p,i)=>`<div class="plat">${icon(PFI[p.id],28)}${p.nom}<b>${nf(last.pf?last.pf[i]:0)}</b></div>`).join('')}</div>
  <div class="lbl">Tes titres</div><div class="card">${top.map(t=>`<div class="li"><span style="color:#fff">${esc(T(t.id).titre)} ${t.certif?`<small>${CE[t.certif]}</small>`:''}</span><span>${kfmt(t.total)}</span></div>`).join('')||'<p class="vide">Rien pour l\'instant.</p>'}</div>
  <p class="src">Répartition par plateforme et taux : estimations recoupées (SNEP, Apple, Muzisecur). Certifications : seuils SNEP réels.</p>`);
}
/* ---------- Bilan de la semaine ---------- */
let BILAN=null;
function renderBilan(){if(!BILAN){put('bilBody','');return}const b=BILAN;
 put('bilBody',`<div class="verdict"><div class="lab">${esc(b.lab)}</div><h2>${esc(b.verdict)}</h2><p class="mut" style="margin-top:6px">${esc(b.sous)}</p></div>
  <div class="pad" style="padding-top:0">${b.raisons.length?`<div class="lbl">Pourquoi</div><div class="card">${b.raisons.map(r=>`<div class="why"><b class="${r[0]==='+'?'pos':'neg'}">${r[0]==='+'?'+':'−'}</b> ${esc(r.slice(1))}</div>`).join('')}</div>`:''}
  <div class="lbl">La semaine en chiffres</div><div class="card kpis3"><div><b>${kfmt(b.streams)}</b><small>écoutes</small></div><div><b>${eu0(b.revenus)}</b><small>revenus</small></div><div><b>${b.fans>=0?'+':''}${kfmt(b.fans)}</b><small>fans</small></div></div>
  <div class="btn" data-go="home">Continuer</div></div>`)}
function faireBilan(r,sortiesAvant){const sor=Object.values(S.titres).find(t=>t.etat==='sorti'&&t.sortie===S.t-1);
 if(!sor){BILAN=null;return}const t=T(sor.id),k=sor.hist[0]/Math.max(1,M.attendu(Object.assign({},S,{t:S.t-1})));
 const verdict=sor.viral?'VIRAL':k>1.6?'HIT':k<.55?'FLOP':'CORRECT',R=[];
 if(sor.a>.7)R.push('+Le son est fort : ton DA y croyait.');else if(sor.a<.35)R.push('-Le son n\'était pas encore au niveau.');
 if(sor.opts.clip&&sor.opts.clip!=='Au téléphone')R.push('+Clip signé '+sor.opts.clip+'.');else R.push('-Pas de vrai clip.');
 if(sor.opts.teaser)R.push('+Les teasers ont fait monter l\'attente.');else R.push('-Sortie sans teaser.');
 if(sor.rival)R.push('-'+sor.rival+' sortait le même vendredi.');if(sor.viral)R.push('+L\'extrait a pris sur TikTok.');
 BILAN={lab:'BILAN · J+7',verdict,sous:t.titre+' · '+nf(sor.hist[0])+' écoutes en 7 jours',raisons:R,streams:r.streams,revenus:r.revenus,fans:r.fans}}
/* ---------- Réseaux ---------- */
function renderReseau(id){const cfg={insta:['Instagram','insta','l2b_gang',S.insta,'abonnés','Publier une photo'],tiktok:['TikTok','tiktok','l2b',S.tiktok,'abonnés','Poster un extrait'],snap:['Snapchat','snap','l2b.gang',null,'','Poster une story']}[id];
 const fait=S.semaine.posts[id];
 put(id+'Body',navb('home',cfg[0])+`<div class="prof">${icon(cfg[1],64)}<div><b>@${cfg[2]}</b>${cfg[3]!=null?`<div class="mut">${nf(cfg[3])} ${cfg[4]}</div>`:''}<div class="mut">Buzz : ${Math.round(S.buzz)}/100</div></div></div>
  <div class="btn${fait?' gray':''}" data-post="${id}">${fait?'Déjà posté cette semaine ✓':cfg[5]}</div>
  <p class="mut" style="font-size:13px;margin-top:12px">Un post nourrit le buzz, surtout autour d'une sortie. Sans actu, l'effet est faible.</p>
  <div class="gal">${Object.values(S.titres).filter(t=>t.etat==='sorti').slice(-9).reverse().map(t=>`<div style="background-image:url(https://i.ytimg.com/vi/${t.id}/mqdefault.jpg)"></div>`).join('')}</div>`)}
/* ---------- Banque ---------- */
function renderBank(){const L=S.ledger.slice(-60).reverse();
 put('bkBody',`<div class="bank-top"><span class="bk" data-go="home" style="color:#a7f3d0">‹ Accueil</span><small style="display:block;margin-top:10px">Compte L2B · solde disponible</small><b>${eu(S.groupe)}</b><div class="acc"><div>Ton compte perso<b>${eu(S.perso)}</b></div><div>Ta commission<b>${Math.round(S.commission*100)} %</b></div></div></div>
  <div class="pad" style="padding-top:12px"><div class="lbl">Opérations</div>${L.map(x=>`<div class="btx"><div class="ti">${x.montant>=0?'↓':'↑'}</div><div>${esc(x.lib)}<small>${x.compte==='perso'?'Compte perso · ':''}${M.libSemaine(S,x.t)}</small></div><b class="${x.montant>=0?'pos':'neg'}">${x.montant>=0?'+':''}${eu(x.montant)}</b></div>`).join('')||'<p class="vide">Aucune opération.</p>'}</div>`)}
/* ---------- Contrats ---------- */
function renderContract(){const c=S.contrat;
 put('ctBody',navb('home','Contrats')+(c?`<div class="card"><small class="mut">Contrat en cours</small><div style="font-size:18px;font-weight:700;margin:2px 0">${esc(c.label)}</div><div class="li"><span>Type</span><span>${esc(c.type)}</span></div><div class="li"><span>Votre part</span><span>${Math.round(c.part*100)} %</span></div><div class="li"><span>Avance à rembourser</span><span>${eu0(c.recoup)}</span></div><div class="li"><span>Fin</span><span>${M.libSemaine(S,c.fin)}</span></div></div>`:'<div class="card"><b>Indépendant</b><div class="mut" style="font-size:13px">Un distributeur numérique prend ~10 %. Vous financez tout.</div></div>')+
 '<div class="lbl">Propositions</div>'+(S.offres.map(o=>`<div class="card offre"><small class="mut">${o.reel?'✓ fait réel · ':''}${o.type==='label'?'Contrat':o.type==='scene'?'Scène':o.type==='media'?'Média':'Équipe'} · répondre avant ${M.libSemaine(S,o.expire)}</small><div style="font-weight:700;margin:3px 0 6px">${esc(o.titre)}</div>${o.type==='label'?`<div class="li"><span>Type</span><span>${esc(o.contrat)}</span></div><div class="li"><span>Avance</span><span>${eu0(o.avance)}</span></div><div class="li"><span>Votre part</span><span>${Math.round(o.part*100)} %</span></div><div class="li"><span>Durée</span><span>${o.duree} an${o.duree>1?'s':''}</span></div>`:o.cachet?`<div class="li"><span>Cachet</span><span>${eu0(o.cachet)}</span></div>`:''}
  <div class="row2"><div class="btn gray" data-offre="${o.id}" data-rep="non">Refuser</div><div class="btn" data-offre="${o.id}" data-rep="oui">Accepter</div></div>${o.type==='label'?`<div class="btn gray" style="margin-top:8px" data-offre="${o.id}" data-rep="contre">Contre-proposer (+50 % d'avance, +5 pts)</div>`:''}</div>`).join('')||'<p class="vide">Aucune proposition pour l\'instant. Elles arrivent quand le groupe pèse.</p>')+
 '<p class="src">Contrats réels de L2B non publics : offres réalistes du marché (avance remboursable, part de l\'artiste).</p>')}
function vote(o){/* le groupe vote à la majorité ; chacun selon sa confiance en toi et l'offre */
 return S.membres.map(m=>({id:m.id,pour:(m.confiance/100)*.7+(o.type==='label'?o.part:.3)+Math.random()*.25>.75}))}
/* ---------- Billetterie ---------- */
const CC={salle:null,prix:null,sem:10};
function prixRef(sa){return sa.jauge<500?15:sa.jauge<2000?28:sa.jauge<8000?42:62}
function renderConcert(){const sal=DD.salles;if(!CC.salle)CC.salle=sal[0].nom;const sa=sal.find(s=>s.nom===CC.salle);if(!CC.prix||CC.prix._s!==sa.nom)CC.prix={v:prixRef(sa),_s:sa.nom};
 const d=Math.min(sa.jauge,M.demande(S,sa,CC.prix.v)),plan=S.concerts.filter(c=>c.etat==='vente'||c.etat==='invite').sort((a,b)=>a.t-b.t),fait=S.concerts.filter(c=>c.etat==='fait').slice(-6).reverse();
 put('ccBody',navb('home','Billetterie')+(plan.length?'<div class="lbl">À venir</div>'+plan.map(c=>`<div class="card"><div style="display:flex;justify-content:space-between"><b>${esc(c.salle.split(' (')[0])}</b><span class="mut">${M.libSemaine(S,c.t)}</span></div>${c.etat==='invite'?`<div class="mut" style="font-size:13px">${c.premiere?'Première partie de '+esc(c.premiere):'Invitation'} · cachet ${eu0(c.cachet)}</div>`:`${bar(c.vendus/c.jauge*100,'#a855f7')}<div class="mut" style="font-size:13px">${nf(c.vendus)} / ${nf(c.jauge)} billets · ${c.prix} €</div>`}</div>`).join(''):'')+
 `<div class="lbl">Organiser une date</div><div class="card">${chips('salle',sal.map(s=>[s.nom,esc(s.nom.split(' (')[0])+` <small>${nf(s.jauge)}</small>`]),CC.salle)}
  <div class="li"><span>Coût estimé (salle, son, sécurité)</span><span>${eu0(sa.cout_estime)}</span></div>
  <div class="lbl">Prix de la place</div>${seg('prix',[[prixRef(sa)*.7|0,(prixRef(sa)*.7|0)+' €'],[prixRef(sa),prixRef(sa)+' €'],[prixRef(sa)*1.3|0,(prixRef(sa)*1.3|0)+' €']],CC.prix.v)}
  <div class="lbl">Dans</div>${seg('sem',[[6,'6 sem.'],[10,'10 sem.'],[16,'16 sem.']],CC.sem)}
  <div class="li"><span>Remplissage estimé</span><span class="${d/sa.jauge>.8?'pos':d/sa.jauge<.5?'neg':''}">${Math.round(d/sa.jauge*100)} %</span></div>
  <div class="btn" id="ccGo">Poser la date · acompte ${eu0(sa.cout_estime*.3)}</div></div>`+
 (fait.length?'<div class="lbl">Déjà faits</div><div class="card">'+fait.map(c=>`<div class="li"><span style="color:#fff">${esc(c.salle.split(' (')[0])}</span><span>${nf(c.vendus)} / ${nf(c.jauge)}</span></div>`).join('')+'</div>':'')+
 '<p class="src">Jauges réelles (Wikipédia, Paris.fr). Coûts de salle non publics : estimations. Billetterie : TVA 5,5 %, Sacem 8,8 %, CNM 3,5 %.</p>')}
/* ---------- Agenda ---------- */
function renderAgenda(){const vac=M.enVacances(S);
 put('agBody',navb('home','Agenda')+`<h2 class="h2">${esc(dateLongue())}</h2><div class="card"><div class="li"><span style="color:#fff">${M.iso(M.dateOf(S))>='2022-07-01'?'Plus de cours : 100 % musique':vac?'Vacances scolaires':'Semaine de cours'}</span><span>${S.semaine.creneaux} jour${S.semaine.creneaux>1?'s':''} dispo</span></div>
  ${S.sorties.filter(x=>x.t>=S.t).map(x=>`<div class="li"><span style="color:#fff">Ven. 00:00 · Sortie</span><span>${esc(T(x.id).titre)}</span></div>`).join('')}
  ${S.concerts.filter(c=>c.etat==='vente'||c.etat==='invite').map(c=>`<div class="li"><span style="color:#fff">${M.libSemaine(S,c.t)}</span><span>${esc(c.salle.split(' (')[0])}</span></div>`).join('')}</div>
  <div class="lbl">Le groupe</div><div class="card">${S.membres.map(m=>`<div class="memrow">${av(m.id)}<div style="flex:1"><div style="display:flex;justify-content:space-between"><b>${m.id}</b><small class="mut">niveau ${Math.round(m.niveau)}</small></div><small class="mut">Énergie ${Math.round(m.energie)} %</small>${bar(m.energie,m.energie<30?'#ff453a':'#30d158')}<small class="mut">Moral ${Math.round(m.moral)} %</small>${bar(m.moral,'#0a84ff')}</div></div>`).join('')}</div>
  <div class="btn" id="agRepos">Semaine off : tout le monde se repose</div>
  <p class="src">Vacances scolaires officielles de l'académie de Créteil (data.education.gouv.fr).</p>`)}
/* ---------- Journal (Photos) ---------- */
function renderPhotos(){put('phBody',navb('home','Journal')+`<h2 class="h2">Ta carrière</h2>`+S.journal.slice().reverse().map(j=>`<div class="jr"><small>${M.libSemaine(S,j.t)}${j.reel?' · <span class="reel">✓ fait réel</span>':''}</small><div>${esc(j.texte)}</div></div>`).join(''))}
/* ---------- YouTube ---------- */
let YTP=null;
function renderYt(){const L=Object.values(S.titres).filter(t=>t.etat==='sorti').sort((a,b)=>b.sortie-a.sortie);
 put('ytBody',navb('home','L2B · chaîne',nf(S.yt)+' abonnés')+`<div id="ytPlayer" class="yt-player">${YTP?`<iframe src="https://www.youtube-nocookie.com/embed/${YTP}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`:'<div class="pl"><b>Touche un clip pour voir le vrai clip de L2B</b></div>'}</div>`+
 (L.map(t=>{const d=T(t.id);return `<div class="yt-it" data-yt="${d.id}"><div class="th" style="background-image:url(https://i.ytimg.com/vi/${d.id}/mqdefault.jpg)"></div><div><b>${esc(d.titre)}</b><p>${kfmt(t.yt)} vues dans ta partie · ${M.libSemaine(S,t.sortie)}</p><p>Vraies vues : ${kfmt(d.vues)}${d.real?' · Réal. '+esc(d.real):''}</p></div></div>`}).join('')||'<p class="vide">Aucun clip sorti pour l\'instant.</p>'))}
/* ---------- Réglages ---------- */
function renderReglages(){put('rgBody',navb('home','Réglages')+`<div class="card"><div class="li"><span style="color:#fff">Partie</span><span>${esc(semLabel())}</span></div><div class="li"><span style="color:#fff">Sauvegarde</span><span>automatique</span></div></div>
 <div class="btn gray" id="rgNew" style="color:#ff453a">Nouvelle partie</div>
 <div class="lbl">Sources</div><div class="card src" style="margin:0">Vrais titres, vues et crédits : chaîne YouTube officielle de L2B. Écoutes réelles : kworb (Spotify), API Deezer. Certifications et marché : SNEP. Taux Apple : lettre officielle 2021. Salles : Wikipédia, Paris.fr. Studios : sites des studios et Studiomap. Vacances : Éducation nationale. Ce qui est estimé est indiqué dans chaque appli.</div>`)}

/* ---------- Rendu à l'ouverture d'un écran ---------- */
const RENDUS={lock:renderLock,home:renderHome,msglist:renderMsglist,chat:renderChat,studio:renderStudio,release:renderRelease,streams:renderStreams,bilan:renderBilan,
 insta:()=>renderReseau('insta'),tiktok:()=>renderReseau('tiktok'),snap:()=>renderReseau('snap'),bank:renderBank,contract:renderContract,concert:renderConcert,agenda:renderAgenda,photos:renderPhotos,yt:renderYt,reglages:renderReglages};
window.RENDER=id=>{const f=RENDUS[id];if(f)f()};
function rafraichir(){window.RENDER(cur);if(cur!=='home')renderHome()}

/* ---------- Interactions ---------- */
document.addEventListener('click',e=>{
 const c=e.target.closest('.chips>div,.seg>div');
 if(c&&!c.classList.contains('dis')){const n=c.parentElement.dataset.name,v=c.dataset.v;
  if(n==='titre')ST.titre=v;if(n==='studio')ST.studio=v;if(n==='beat')ST.beat=v;if(n==='n')ST.n=+v;
  if(n==='rtitre')RL.titre=v;if(n==='clip')RL.clip=v;if(n==='promo')RL.promo=+v;
  if(n==='salle'){CC.salle=v;CC.prix=null}if(n==='prix')CC.prix.v=+v;if(n==='sem')CC.sem=+v;
  rafraichir();return}
 const q=e.target.closest('[data-qui]');if(q){const id=q.dataset.qui;ST.qui=ST.qui.includes(id)?ST.qui.filter(x=>x!==id):ST.qui.concat(id);if(!ST.qui.length)ST.qui=[id];renderStudio();return}
 const tg=e.target.closest('[data-tog]');if(tg){RL[tg.dataset.tog]=!RL[tg.dataset.tog];renderRelease();return}
 if(e.target.closest('#stuGo'))return studioAction();
 if(e.target.closest('#relGo')){const r=M.sortir(S,Object.assign({titreId:RL.titre},RL));toast(`<span>${esc(r.msg)}</span>`);if(r.ok){sauver();setTimeout(()=>go('home'),700)}else renderRelease();return}
 const cv=e.target.closest('[data-chat]');if(cv){chatAvec=cv.dataset.chat;go('chat');return}
 const p=e.target.closest('[data-post]');if(p){const r=M.poster(S,p.dataset.post);toast(`<span>${esc(r.msg)}</span>`);sauver();rafraichir();return}
 const of=e.target.closest('[data-offre]');if(of){const o=S.offres.find(x=>x.id===of.dataset.offre);if(!o)return;const rep=of.dataset.rep;
  if(rep!=='non'&&(o.type==='label')){const v=vote(o),pour=v.filter(x=>x.pour).length;toast(`<span>Vote du groupe : ${v.map(x=>x.id+(x.pour?' ✓':' ✗')).join(' · ')}</span>`,2600);if(pour<2){S.offres=S.offres.filter(x=>x!==o);sauver();setTimeout(()=>toast('<span>Le groupe a dit non (majorité). L\'offre est refusée.</span>'),2700);rafraichir();return}}
  const r=M.repondre(S,o.id,rep!=='non',rep==='contre'?{avance:Math.round(o.avance*1.5),part:Math.min(.6,o.part+.05)}:null);sauver();setTimeout(()=>toast(`<span>${esc(r.msg||'OK')}</span>`),o.type==='label'&&rep!=='non'?2700:0);rafraichir();return}
 if(e.target.closest('#ccGo')){const r=M.reserver(S,{salle:CC.salle,semaines:CC.sem,prix:CC.prix.v});toast(`<span>${esc(r.msg)}</span>`);if(r.ok)sauver();rafraichir();return}
 if(e.target.closest('#agRepos')){const r=M.repos(S);toast(`<span>${esc(r.msg)}</span>`);sauver();rafraichir();return}
 const y=e.target.closest('[data-yt]');if(y){YTP=y.dataset.yt;renderYt();document.getElementById('yt').scrollTop=0;return}
 if(e.target.closest('#rgNew')){if(confirm('Effacer la partie en cours et recommencer en 2017 ?')){S=M.nouvellePartie((Math.random()*2**31)|0);sauver();BILAN=null;go('lock')}return}
},true);

/* ---------- Semaine suivante ---------- */
document.getElementById('nextWeek').addEventListener('click',e=>{e.stopPropagation();
 const r=M.semaineSuivante(S);faireBilan(r);sauver();
 const w=document.getElementById('week'),d=M.dateOf(S);
 put('wkT',dateLongue().replace(/^\w+ /,''));put('wkP',(BILAN?BILAN.sous+' · ':'')+nf(r.streams)+' écoutes cette semaine · '+(r.fans>=0?'+':'')+nf(r.fans)+' fans');
 w.classList.add('on');setTimeout(()=>{w.classList.remove('on');if(BILAN){go('bilan')}else go('lock')},1900);
},true);
