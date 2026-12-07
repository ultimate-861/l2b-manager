/* L2B Manager · serveur anti-triche (Cloudflare Worker + D1)
   - POST /api/sync      : le jeu envoie sa progression ; le serveur la vérifie et remet à zéro les tricheurs
   - GET  /admin         : interface admin (mot de passe ADMIN_MDP, secret du Worker)
   - /api/admin/...      : liste des parties, remise à zéro, suppression
   Les règles de vérification sont dans verifier() : elles ne font jamais confiance au téléphone. */

const CAISSE_DEPART = 350;
const ORIGINES = ['https://ultimate-861.github.io', 'null'];

const json = (o, st = 200, h = {}) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', ...h } });
const num = x => typeof x === 'number' && Number.isFinite(x);
const cors = req => {
  const o = req.headers.get('origin') || '';
  return { 'access-control-allow-origin': ORIGINES.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) ? o : ORIGINES[0],
    'access-control-allow-methods': 'POST, GET, OPTIONS', 'access-control-allow-headers': 'content-type, x-admin', 'vary': 'origin' };
};

/* ---------- Vérification d'une synchro ----------
   base : ce que le serveur sait déjà de la carrière (ou le départ d'une nouvelle carrière)
   b    : ce que le jeu envoie (seulement les nouvelles lignes du relevé et de l'historique) */
function verifier(base, b, now, nouvelle) {
  if (!num(b.t) || !num(b.groupe) || !num(b.fans) || b.t < 0 || b.fans < 0) return 'Données invalides.';
  if (!Array.isArray(b.ledger) || !Array.isArray(b.hist)) return 'Données invalides.';
  if (b.t < base.t) return 'Retour en arrière dans le temps (ancienne sauvegarde remise).';
  /* temps réel : une semaine de jeu prend au moins ~1,2 s (écrans, animations) */
  if (!nouvelle && base.vu && b.t - base.t > (now - base.vu) / 1200 + 4) return 'Trop de semaines jouées en trop peu de temps.';
  /* historique des fans : semaine par semaine, croissance plafonnée */
  let fPrev = base.hist_fans, tPrev = base.hist_t;
  const fansA = new Map();
  for (const h of b.hist) {
    if (!h || !num(h.t) || !num(h.f)) return 'Historique invalide.';
    if (tPrev != null && h.t !== tPrev + 1) return 'Historique des semaines incohérent.';
    if (h.f > 1.3 * (fPrev + 2000) + 3000) return 'Fans qui augmentent trop vite (semaine ' + h.t + ').';
    if (h.f > 5000 + 250 * Math.pow(Math.max(1, h.t), 1.6)) return 'Trop de fans pour ce moment de la carrière.';
    fansA.set(h.t, h.f); fPrev = h.f; tPrev = h.t;
  }
  if (b.fans > 1.3 * (fPrev + 2000) + 3000) return 'Fans ajoutés en dehors du jeu.';
  /* relevé bancaire : lignes ajoutées seulement, revenus de chaque semaine plafonnés par les fans */
  let somme = base.ledger_sum, tMin = Math.max(0, base.t - 1);
  const parSem = new Map();
  for (const x of b.ledger) {
    if (!x || !num(x.t) || !num(x.m) || typeof x.c !== 'string') return 'Relevé invalide.';
    if (x.t < tMin - 1 || x.t > b.t + 1) return 'Ligne du relevé à une date impossible.';
    if (x.c !== 'groupe') continue;
    somme += x.m;
    if (x.m > 0) parSem.set(x.t, (parSem.get(x.t) || 0) + x.m);
  }
  const fansVers = t => { let m = Math.max(1000, base.hist_fans || 0); for (const d of [-1, 0, 1]) if (fansA.has(t + d)) m = Math.max(m, fansA.get(t + d)); return m; };
  for (const [t, v] of parSem) if (v > 3000 + 6 * fansVers(t)) return 'Revenus impossibles en semaine ' + t + ' (' + Math.round(v).toLocaleString('fr-FR') + ' €).';
  if (Math.abs(somme - b.groupe) > 1) return 'Caisse modifiée : ' + Math.round(b.groupe).toLocaleString('fr-FR') + ' € au lieu de ' + Math.round(somme).toLocaleString('fr-FR') + ' €.';
  return { somme, fPrev, tPrev };
}

async function journal(env, id, pseudo, ip, quoi) {
  await env.DB.prepare('INSERT INTO journal VALUES (?,?,?,?,?)').bind(Date.now(), id, pseudo || '', ip || '', quoi).run();
}

async function sync(req, env) {
  let b; try { b = await req.json(); } catch (e) { return { action: 'erreur', msg: 'JSON' }; }
  const now = Date.now(), ip = req.headers.get('cf-connecting-ip') || '', pays = (req.cf && req.cf.country) || '', ua = (req.headers.get('user-agent') || '').slice(0, 160);
  const id = String(b.id || '').slice(0, 64), pid = String(b.pid || '').slice(0, 64), pseudo = String(b.pseudo || '').replace(/[<>]/g, '').trim().slice(0, 24);
  if (!/^[a-z0-9-]{8,64}$/i.test(id) || !/^[a-z0-9-]{4,64}$/i.test(pid)) return { action: 'erreur', msg: 'id' };
  if (await env.DB.prepare('SELECT 1 FROM bannis WHERE cle=? AND type=?').bind(id, 'id').first()) return { action: 'reset', nouvelId: true, raison: 'Ton compte a été supprimé par l\'admin.' };
  if (await env.DB.prepare('SELECT 1 FROM bannis WHERE cle=? AND type=?').bind(pid, 'pid').first()) return { action: 'reset', raison: 'Cette carrière a été remise à zéro (triche).' };
  const row = await env.DB.prepare('SELECT * FROM joueurs WHERE id=?').bind(id).first();
  const memePartie = row && row.pid === pid;
  /* nouvelle carrière (ou première connexion de cet appareil) : on repart de l'état de départ */
  let base, importee = 0;
  if (memePartie) {
    if (b.ledgerFrom !== row.ledger_n || b.histFrom !== row.hist_n) return { action: 'resync', ledgerN: row.ledger_n, histN: row.hist_n };
    base = { t: row.t, vu: row.vu, ledger_sum: row.ledger_sum, hist_fans: row.hist_fans, hist_t: row.hist_n ? row.hist_n - 1 : null };
  } else {
    if (b.ledgerFrom !== 0 || b.histFrom !== 0) return { action: 'resync', ledgerN: 0, histN: 0 };
    base = { t: 0, vu: 0, ledger_sum: CAISSE_DEPART, hist_fans: 0, hist_t: null };
    importee = b.t > 3 ? 1 : 0; /* partie commencée avant le serveur : vérifiée depuis le début */
  }
  const r = verifier(base, b, now, !memePartie);
  const ips = row && row.ips ? row.ips.split(',') : [];
  if (ip && !ips.includes(ip)) ips.unshift(ip);
  if (typeof r === 'string') {
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(pid, 'pid', now, r).run();
    await env.DB.prepare(`INSERT INTO joueurs (id,pseudo,ip,ips,pays,ua,pid,t,groupe,fans,date_jeu,obj,legende,ledger_n,ledger_sum,hist_n,hist_fans,cree,vu,etat,raison,resets,importee,syncs)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,0,0,?,?,'triche',?,1,0,1)
      ON CONFLICT(id) DO UPDATE SET pseudo=excluded.pseudo,ip=excluded.ip,ips=excluded.ips,pays=excluded.pays,ua=excluded.ua,pid=excluded.pid,t=excluded.t,groupe=excluded.groupe,fans=excluded.fans,date_jeu=excluded.date_jeu,vu=excluded.vu,etat='triche',raison=excluded.raison,resets=joueurs.resets+1,syncs=joueurs.syncs+1`)
      .bind(id, pseudo, ip, ips.slice(0, 8).join(','), pays, ua, pid, b.t, b.groupe, Math.round(b.fans), String(b.date || ''), b.obj | 0, String(b.legende || ''), CAISSE_DEPART, now, now, r).run();
    await journal(env, id, pseudo, ip, 'Triche détectée, carrière remise à zéro : ' + r);
    return { action: 'reset', raison: r };
  }
  const ln = b.ledgerFrom + b.ledger.length, hn = b.histFrom + b.hist.length;
  await env.DB.prepare(`INSERT INTO joueurs (id,pseudo,ip,ips,pays,ua,pid,t,groupe,fans,date_jeu,obj,legende,ledger_n,ledger_sum,hist_n,hist_fans,cree,vu,etat,raison,resets,importee,syncs)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'ok','',0,?,1)
    ON CONFLICT(id) DO UPDATE SET pseudo=excluded.pseudo,ip=excluded.ip,ips=excluded.ips,pays=excluded.pays,ua=excluded.ua,pid=excluded.pid,t=excluded.t,groupe=excluded.groupe,fans=excluded.fans,date_jeu=excluded.date_jeu,obj=excluded.obj,legende=excluded.legende,
      ledger_n=excluded.ledger_n,ledger_sum=excluded.ledger_sum,hist_n=excluded.hist_n,hist_fans=excluded.hist_fans,vu=excluded.vu,
      etat='ok',raison=CASE WHEN joueurs.pid=excluded.pid THEN joueurs.raison ELSE '' END,importee=CASE WHEN joueurs.pid=excluded.pid THEN joueurs.importee ELSE excluded.importee END,syncs=joueurs.syncs+1`)
    .bind(id, pseudo, ip, ips.slice(0, 8).join(','), pays, ua, pid, b.t, b.groupe, Math.round(b.fans), String(b.date || ''), b.obj | 0, String(b.legende || ''), ln, r.somme, hn, r.fPrev, now, now, importee).run();
  if (!memePartie) await journal(env, id, pseudo, ip, importee ? 'Partie existante importée (semaine ' + b.t + ')' : 'Nouvelle carrière');
  return { action: 'ok', ledgerN: ln, histN: hn };
}

/* ---------- Admin ---------- */
function egal(a, b) { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

async function admin(req, env, url) {
  if (!env.ADMIN_MDP || !egal(req.headers.get('x-admin') || '', env.ADMIN_MDP)) return json({ erreur: 'Mot de passe incorrect.' }, 401);
  const p = url.pathname;
  if (p === '/api/admin/parties') {
    const r = await env.DB.prepare('SELECT * FROM joueurs ORDER BY vu DESC LIMIT 1000').all();
    const j = await env.DB.prepare('SELECT * FROM journal ORDER BY quand DESC LIMIT 200').all();
    return json({ parties: r.results, journal: j.results });
  }
  const b = await req.json().catch(() => ({}));
  const row = b.id ? await env.DB.prepare('SELECT * FROM joueurs WHERE id=?').bind(String(b.id)).first() : null;
  if (!row) return json({ erreur: 'Partie introuvable.' }, 404);
  if (p === '/api/admin/reset') {
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(row.pid, 'pid', Date.now(), 'Remise à zéro par l\'admin').run();
    await env.DB.prepare("UPDATE joueurs SET etat='reset',raison='Remise à zéro par l''admin',resets=resets+1 WHERE id=?").bind(row.id).run();
    await journal(env, row.id, row.pseudo, row.ip, 'Remise à zéro par l\'admin');
    return json({ ok: true });
  }
  if (p === '/api/admin/supprimer') {
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(row.id, 'id', Date.now(), 'Supprimé par l\'admin').run();
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(row.pid, 'pid', Date.now(), 'Supprimé par l\'admin').run();
    await env.DB.prepare('DELETE FROM joueurs WHERE id=?').bind(row.id).run();
    await journal(env, row.id, row.pseudo, row.ip, 'Compte supprimé par l\'admin');
    return json({ ok: true });
  }
  return json({ erreur: 'Action inconnue.' }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), h = cors(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    try {
      if (url.pathname === '/api/sync' && req.method === 'POST') return json(await sync(req, env), 200, h);
      if (url.pathname.startsWith('/api/admin/')) return admin(req, env, url);
      if (url.pathname === '/admin' || url.pathname === '/admin/') return new Response(ADMIN_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' } });
      if (url.pathname === '/') return new Response('L2B Manager · serveur', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      return new Response('Introuvable', { status: 404 });
    } catch (e) { return json({ action: 'erreur', msg: String(e && e.message || e) }, 500, h); }
  }
};

const ADMIN_HTML = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>L2B Manager · Admin</title><style>
:root{--f:#000;--c:#1c1c1e;--t:rgba(255,255,255,.1);--m:#8e8e93;--r:#ff453a;--o:#ff9f0a;--v:#30d158;--b:#0a84ff}
*{box-sizing:border-box}body{margin:0;background:var(--f);color:#fff;font:15px -apple-system,system-ui,Segoe UI,Roboto,sans-serif;padding:16px;max-width:1100px;margin:auto}
h1{font-size:26px;margin:8px 0 4px}.m{color:var(--m);font-size:13px}input,button{font:inherit;border-radius:10px;border:0;padding:10px 14px}
input{background:var(--c);color:#fff;width:100%;max-width:320px;border:1px solid var(--t)}button{background:#fff;color:#000;font-weight:600;cursor:pointer}
button.r{background:var(--r);color:#fff}button.g{background:var(--c);color:#fff;border:1px solid var(--t)}
.bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0}.stats{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}
.st{background:var(--c);border-radius:12px;padding:10px 14px}.st b{display:block;font-size:20px}
.card{background:var(--c);border-radius:14px;padding:12px 14px;margin:8px 0;border:1px solid var(--t)}
.l1{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.p{font-weight:700;font-size:16px}
.tag{font-size:12px;padding:2px 8px;border-radius:99px;background:var(--t)}.tag.triche,.tag.reset{background:var(--r)}.tag.ok{background:#1f3d27;color:var(--v)}.tag.imp{background:#3d2f12;color:var(--o)}
.g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:4px 14px;margin:8px 0;font-size:13px}.g2 span{color:var(--m)}
.act{display:flex;gap:8px;margin-top:8px}.act button{padding:8px 12px;font-size:14px}code{font-size:12px;color:var(--m);word-break:break-all}
.j{font-size:13px;border-bottom:1px solid var(--t);padding:6px 0}.hid{display:none}
</style></head><body>
<h1>L2B Manager · Admin</h1><div class="m">Toutes les parties synchronisées avec le serveur. Page privée : ne partage pas le mot de passe.</div>
<div id="log" class="bar"><input id="mdp" type="password" placeholder="Mot de passe admin" autocomplete="current-password"><button id="go">Entrer</button><span id="err" class="m"></span></div>
<div id="app" class="hid">
 <div class="stats" id="stats"></div>
 <div class="bar"><input id="q" placeholder="Chercher un pseudo, une IP…"><button class="g" id="rf">Actualiser</button><label class="m"><input type="checkbox" id="sus" style="width:auto"> Seulement les triches</label></div>
 <div id="liste"></div>
 <h2 style="margin-top:24px">Journal</h2><div id="jr"></div>
</div>
<script>
let MDP=sessionStorage.getItem('l2b-admin')||'',D={parties:[],journal:[]};
const $=id=>document.getElementById(id),e=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const nf=n=>Math.round(n||0).toLocaleString('fr-FR'),dt=ms=>ms?new Date(ms).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'';
async function api(p,b){const r=await fetch(p,{method:b?'POST':'GET',headers:{'x-admin':MDP,'content-type':'application/json'},body:b?JSON.stringify(b):undefined});const j=await r.json().catch(()=>({erreur:'Réponse invalide'}));if(!r.ok)throw new Error(j.erreur||r.status);return j}
async function charger(){try{D=await api('/api/admin/parties');sessionStorage.setItem('l2b-admin',MDP);$('log').classList.add('hid');$('app').classList.remove('hid');rendre()}catch(x){$('err').textContent=x.message;$('log').classList.remove('hid')}}
function rendre(){const q=$('q').value.toLowerCase(),sus=$('sus').checked,P=D.parties.filter(p=>(!sus||p.etat!=='ok')&&(!q||[p.pseudo,p.ip,p.ips,p.id,p.pays].join(' ').toLowerCase().includes(q)));
 const jour=Date.now()-864e5;$('stats').innerHTML=[['Parties',D.parties.length],['Actives 24 h',D.parties.filter(p=>p.vu>jour).length],['Triches / resets',D.parties.filter(p=>p.etat!=='ok').length],['Importées',D.parties.filter(p=>p.importee).length]].map(s=>'<div class="st"><span class="m">'+s[0]+'</span><b>'+s[1]+'</b></div>').join('');
 $('liste').innerHTML=P.map(p=>'<div class="card"><div class="l1"><span class="p">'+e(p.pseudo||'Sans pseudo')+'</span><span><span class="tag '+e(p.etat)+'">'+({ok:'OK',triche:'Triche détectée',reset:'Remis à zéro'}[p.etat]||e(p.etat))+'</span>'+(p.importee?' <span class="tag imp">Importée</span>':'')+'</span></div>'+
  (p.raison?'<div class="m" style="color:#ff6961;margin-top:4px">'+e(p.raison)+'</div>':'')+
  '<div class="g2"><div><span>IP</span><br>'+e(p.ip)+(p.pays?' · '+e(p.pays):'')+'</div><div><span>Autres IP</span><br>'+e((p.ips||'').split(',').slice(1).join(', ')||'—')+'</div><div><span>Dernière connexion</span><br>'+dt(p.vu)+'</div><div><span>Créé</span><br>'+dt(p.cree)+'</div>'+
  '<div><span>Date dans le jeu</span><br>'+e(p.date_jeu)+' (sem. '+p.t+')</div><div><span>Caisse</span><br>'+nf(p.groupe)+' €</div><div><span>Fans</span><br>'+nf(p.fans)+'</div><div><span>Objectifs</span><br>'+(p.obj||0)+(p.legende?' · '+e(p.legende):'')+'</div><div><span>Resets</span><br>'+(p.resets||0)+'</div><div><span>Synchros</span><br>'+(p.syncs||0)+'</div></div>'+
  '<code>'+e(p.ua)+'<br>id '+e(p.id)+'</code><div class="act"><button class="g" data-a="reset" data-id="'+e(p.id)+'">Remettre à zéro</button><button class="r" data-a="supprimer" data-id="'+e(p.id)+'">Supprimer le compte</button></div></div>').join('')||'<div class="m">Aucune partie.</div>';
 $('jr').innerHTML=D.journal.map(j=>'<div class="j"><span class="m">'+dt(j.quand)+'</span> · <b>'+e(j.pseudo||j.id.slice(0,8))+'</b> '+e(j.ip)+' · '+e(j.quoi)+'</div>').join('')||'<div class="m">Rien pour l\\'instant.</div>'}
$('go').onclick=()=>{MDP=$('mdp').value;charger()};$('mdp').onkeydown=k=>{if(k.key==='Enter')$('go').click()};
$('rf').onclick=charger;$('q').oninput=rendre;$('sus').onchange=rendre;
$('liste').onclick=async ev=>{const b=ev.target.closest('button[data-a]');if(!b)return;const p=D.parties.find(x=>x.id===b.dataset.id),a=b.dataset.a;
 if(!confirm((a==='reset'?'Remettre à zéro la carrière de ':'Supprimer le compte de ')+(p.pseudo||p.id)+' ?'+(a==='supprimer'?' Sa partie sera effacée sur son appareil à la prochaine connexion.':'')))return;
 try{await api('/api/admin/'+a,{id:p.id});charger()}catch(x){alert(x.message)}};
if(MDP)charger();
</script></body></html>`;
