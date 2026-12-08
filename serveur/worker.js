/* L2B Manager · serveur anti-triche (Cloudflare Worker + D1)
   - POST /api/sync      : le jeu envoie sa progression ; le serveur la vérifie et remet à zéro les tricheurs
   - GET  /admin         : interface admin (mot de passe ADMIN_MDP, secret du Worker)
   - /api/admin/...      : liste des parties, remise à zéro, suppression
   Les règles de vérification sont dans verifier() : elles ne font jamais confiance au téléphone. */

import { VERSION, creerMoteur } from './moteur-serveur.js';
const CAISSE_DEPART = 350;
const ORIGINES = ['https://financialife.tech', 'https://www.financialife.tech', 'https://ultimate-861.github.io', 'null'];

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

/* ---------- Rejeu des actions ----------
   Seules ces actions du moteur peuvent être rejouées ; leurs arguments sont nettoyés (le moteur borne déjà le reste). */
const ACTIONS = new Set(['jeterSon','tirerDefis','annulerProjet','ecrireSon','annoncerProjet','repousserProjet','appliquer','majPalier','alea','semaineSuivante','seance','sortir','poster','repos','reserver','repondre','actionLieu','retirerOffre','noterVerdict','vacances']);
const borne = (x, a, b) => num(x) ? Math.min(b, Math.max(a, x)) : undefined;
/* les effets des scènes : jamais d'argent gagné, fans et buzz plafonnés */
function effetPropre(S, e) {
  if (!e || typeof e !== 'object') return null;
  const o = {};
  if (num(e.argent) && e.argent < 0) o.argent = Math.max(e.argent, -5000);
  if (typeof e.lib === 'string') o.lib = e.lib.slice(0, 80);
  if (num(e.fans)) o.fans = borne(e.fans, 0, S.fans * 0.031 + 10);
  if (num(e.insta)) o.insta = borne(e.insta, 0, S.fans * 0.5 + S.insta * 0.02 + 100000);
  if (num(e.buzz)) o.buzz = borne(e.buzz, -15, 10);
  if (num(e.creneaux)) o.creneaux = borne(Math.round(e.creneaux), -9, 1);
  if (num(e.levee)) o.levee = borne(e.levee, 0, 1);
  if (e.quitteEcole === true) o.quitteEcole = true;
  if (Array.isArray(e.malus) && e.malus.length === 2 && e.malus.every(num)) o.malus = [borne(e.malus[0], 0, 3), borne(e.malus[1], 0, 8)];
  for (const k of ['moral', 'energie', 'confiance', 'niveau']) {
    const v = e[k];
    if (num(v)) o[k] = borne(v, -100, 100);
    else if (v && typeof v === 'object') { const m = {}; for (const id of ['KLN', 'iDS', 'D2']) if (num(v[id])) m[id] = borne(v[id], -30, 30); o[k] = m; }
  }
  return o;
}
function rejouer(E, S, log) {
  for (let i = 0; i < log.length; i++) {
    const x = log[i];
    if (!Array.isArray(x) || typeof x[0] !== 'string' || !ACTIONS.has(x[0]) || !Array.isArray(x[1]) || x[1].length > 4) return 'Action inconnue dans le journal (' + String(x && x[0]).slice(0, 30) + ').';
    let args = x[1];
    if (x[0] === 'appliquer') args = [effetPropre(S, args[0])];
    try { E[x[0]](S, ...args); } catch (e) { return 'Action impossible à rejouer (' + x[0] + ').'; }
  }
  return null;
}
const ecart = (S, c) => !c || S.t !== c.t || S.rng !== c.rng || Math.abs(S.groupe - c.groupe) > 0.05 || Math.abs(S.fans - c.fans) > 1 || S.ledger.length !== c.n;
/* écart en faveur du joueur = triche ; petit écart (arrondis d'un autre navigateur) = la version du serveur remplace la sienne */
const trop = (S, c) => num(c.groupe) && num(c.fans) && (c.groupe - S.groupe > 500 || c.fans - S.fans > Math.max(500, S.fans * 0.05));

async function lireEtat(env, id) { const r = await env.DB.prepare('SELECT etat FROM etats WHERE id=?').bind(id).first(); return r ? JSON.parse(r.etat) : null; }
async function ecrireEtat(env, id, S) { await env.DB.prepare('INSERT OR REPLACE INTO etats VALUES (?,?)').bind(id, JSON.stringify(S)).run(); }

async function sync(req, env) {
  let b; try { b = await req.json(); } catch (e) { return { action: 'erreur', msg: 'JSON' }; }
  const now = Date.now(), ip = req.headers.get('cf-connecting-ip') || '', pays = (req.cf && req.cf.country) || '', ua = (req.headers.get('user-agent') || '').slice(0, 160);
  const id = String(b.id || '').slice(0, 64), pid = String(b.pid || '').slice(0, 64), pseudo = String(b.pseudo || '').replace(/[<>]/g, '').trim().slice(0, 24);
  if (!/^[a-z0-9-]{8,64}$/i.test(id) || !/^[a-z0-9-]{4,64}$/i.test(pid)) return { action: 'erreur', msg: 'id' };
  if (b.ver !== VERSION) return { action: 'version', ver: VERSION };
  if (await env.DB.prepare('SELECT 1 FROM bannis WHERE cle=? AND type=?').bind(id, 'id').first()) return { action: 'reset', nouvelId: true, raison: 'Ton compte a été supprimé par l\'admin.' };
  if (await env.DB.prepare('SELECT 1 FROM bannis WHERE cle=? AND type=?').bind(pid, 'pid').first()) return { action: 'reset', raison: 'Cette carrière a été remise à zéro.' };
  const row = await env.DB.prepare('SELECT * FROM joueurs WHERE id=?').bind(id).first();
  const meme = row && row.pid === pid;
  const log = Array.isArray(b.log) ? b.log : [], c = b.claim || {}, meta = b.meta || {};
  const E = creerMoteur();
  let S = null, mode = '', importee = meme ? row.importee : 0, raison = null;

  if (b.etat && typeof b.etat === 'object') {
    /* partie sans journal (commencée avant le serveur, ou actions d'une ancienne version du jeu) : contrôle de vraisemblance */
    const N = b.etat;
    if (!Array.isArray(N.ledger) || !Array.isArray(N.hist) || !num(N.groupe) || !num(N.fans) || !num(N.t)) raison = 'Partie invalide.';
    else {
      const ancien = meme ? await lireEtat(env, id) : null;
      let base, L = N.ledger, H = N.hist;
      if (ancien) {
        if (L.length < ancien.ledger.length || H.length < ancien.hist.length) raison = 'Relevé raccourci (ancienne sauvegarde remise).';
        else {
          const somme = ancien.ledger.reduce((a, x) => x.compte === 'groupe' ? a + x.montant : a, CAISSE_DEPART);
          const somme2 = L.slice(0, ancien.ledger.length).reduce((a, x) => x.compte === 'groupe' ? a + x.montant : a, CAISSE_DEPART);
          if (Math.abs(somme - somme2) > 1) raison = 'Anciennes lignes du relevé modifiées.';
          base = { t: ancien.t, vu: row.vu, ledger_sum: somme, hist_fans: ancien.hist.length ? ancien.hist[ancien.hist.length - 1].fans : 0, hist_t: ancien.hist.length ? ancien.hist[ancien.hist.length - 1].t : null };
          L = L.slice(ancien.ledger.length); H = H.slice(ancien.hist.length);
        }
      } else { base = { t: 0, vu: 0, ledger_sum: CAISSE_DEPART, hist_fans: 0, hist_t: null }; importee = 1; }
      if (!raison) {
        const v = verifier(base, { t: N.t, groupe: N.groupe, fans: N.fans, ledger: L.map(x => ({ t: x.t, c: x.compte, m: x.montant })), hist: H.map(h => ({ t: h.t, f: h.fans })) }, now, !ancien);
        if (typeof v === 'string') raison = v;
      }
      if (!raison) { S = N; delete S._log; delete S._import; mode = ancien ? 'rebase' : 'import'; }
    }
  } else if (meme) {
    if (b.logFrom !== row.log_n) return { action: 'resync', logN: row.log_n };
    S = await lireEtat(env, id);
    if (!S) return { action: 'resync', logN: -1 };
    if (log.length > 20000) raison = 'Journal trop long.';
    else if (num(c.t) && c.t - S.t > (now - row.vu) / 1200 + 4) raison = 'Trop de semaines jouées en trop peu de temps.';
    else { E.syncInedits(S); raison = rejouer(E, S, log); mode = 'rejeu'; }
  } else {
    /* nouvelle carrière : le serveur la recrée à partir de sa graine et rejoue tout */
    if (!num(b.seed) || b.logFrom !== 0) return { action: 'resync', logN: -1 };
    S = E.nouvellePartie(b.seed); S._seed = b.seed; S.pid = pid;
    raison = rejouer(E, S, log); mode = 'nouvelle'; importee = 0;
  }

  const ips = row && row.ips ? row.ips.split(',') : [];
  if (ip && !ips.includes(ip)) ips.unshift(ip);
  if (!raison && mode !== 'import' && mode !== 'rebase' && ecart(S, c) && trop(S, c))
    raison = 'Chiffres du téléphone différents de la partie rejouée : ' + Math.round(c.groupe).toLocaleString('fr-FR') + ' € au lieu de ' + Math.round(S.groupe).toLocaleString('fr-FR') + ' €, ' + Math.round(c.fans).toLocaleString('fr-FR') + ' fans au lieu de ' + Math.round(S.fans).toLocaleString('fr-FR') + '.';
  if (raison) {
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(pid, 'pid', now, raison).run();
    await env.DB.prepare(`INSERT INTO joueurs (id,pseudo,ip,ips,pays,ua,pid,t,groupe,fans,date_jeu,obj,legende,log_n,cree,vu,etat,raison,resets,importee,syncs)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,'triche',?,1,0,1)
      ON CONFLICT(id) DO UPDATE SET pseudo=excluded.pseudo,ip=excluded.ip,ips=excluded.ips,pays=excluded.pays,ua=excluded.ua,pid=excluded.pid,t=excluded.t,groupe=excluded.groupe,fans=excluded.fans,date_jeu=excluded.date_jeu,vu=excluded.vu,etat='triche',raison=excluded.raison,resets=joueurs.resets+1,syncs=joueurs.syncs+1`)
      .bind(id, pseudo, ip, ips.slice(0, 8).join(','), pays, ua, pid, num(c.t) ? c.t : 0, num(c.groupe) ? c.groupe : 0, Math.round(num(c.fans) ? c.fans : 0), String(meta.date || ''), meta.obj | 0, String(meta.legende || ''), now, now, raison).run();
    await env.DB.prepare('DELETE FROM etats WHERE id=?').bind(id).run();
    await journal(env, id, pseudo, ip, 'Triche détectée, carrière remise à zéro : ' + raison);
    return { action: 'reset', raison };
  }
  const logN = (meme && mode === 'rejeu' ? row.log_n : 0) + (mode === 'import' || mode === 'rebase' ? (meme ? row.log_n : 0) : log.length);
  const corrige = mode !== 'import' && mode !== 'rebase' && ecart(S, c);
  await ecrireEtat(env, id, S);
  await env.DB.prepare(`INSERT INTO joueurs (id,pseudo,ip,ips,pays,ua,pid,t,groupe,fans,date_jeu,obj,legende,log_n,cree,vu,etat,raison,resets,importee,syncs)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'ok','',0,?,1)
    ON CONFLICT(id) DO UPDATE SET pseudo=excluded.pseudo,ip=excluded.ip,ips=excluded.ips,pays=excluded.pays,ua=excluded.ua,pid=excluded.pid,t=excluded.t,groupe=excluded.groupe,fans=excluded.fans,date_jeu=excluded.date_jeu,obj=excluded.obj,legende=excluded.legende,
      log_n=excluded.log_n,vu=excluded.vu,etat='ok',raison=CASE WHEN joueurs.pid=excluded.pid THEN joueurs.raison ELSE '' END,importee=excluded.importee,syncs=joueurs.syncs+1`)
    .bind(id, pseudo, ip, ips.slice(0, 8).join(','), pays, ua, pid, S.t, S.groupe, Math.round(S.fans), String(meta.date || ''), meta.obj | 0, String(meta.legende || ''), logN, now, now, importee).run();
  if (mode === 'nouvelle') await journal(env, id, pseudo, ip, 'Nouvelle carrière');
  if (mode === 'import') await journal(env, id, pseudo, ip, 'Partie existante importée (semaine ' + S.t + ')');
  if (corrige) { await journal(env, id, pseudo, ip, 'Partie corrigée par le serveur (écart ' + Math.round(c.groupe - S.groupe) + ' €)'); return { action: 'correction', logN, etat: S }; }
  return { action: 'ok', logN };
}

/* ---------- Admin ---------- */
function egal(a, b) { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

async function admin(req, env, url) {
  /* anti force brute : 5 essais ratés par IP et par 15 minutes, puis blocage */
  const ip = req.headers.get('cf-connecting-ip') || '?', now = Date.now();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS essais (ip TEXT PRIMARY KEY, n INTEGER, depuis INTEGER)').run();
  const es = await env.DB.prepare('SELECT * FROM essais WHERE ip=?').bind(ip).first();
  if (es && es.n >= 5 && now - es.depuis < 15 * 60e3) return json({ erreur: 'Trop d\'essais ratés. Réessaie dans 15 minutes.' }, 429);
  if (!env.ADMIN_MDP || !egal(req.headers.get('x-admin') || '', env.ADMIN_MDP)) {
    const neuf = !es || now - es.depuis >= 15 * 60e3;
    await env.DB.prepare('INSERT OR REPLACE INTO essais VALUES (?,?,?)').bind(ip, neuf ? 1 : es.n + 1, neuf ? now : es.depuis).run();
    if (!neuf && es.n + 1 >= 5) await journal(env, '', '', ip, 'Page admin : 5 mots de passe faux, IP bloquée 15 min');
    return json({ erreur: 'Mot de passe incorrect.' }, 401);
  }
  if (es) await env.DB.prepare('DELETE FROM essais WHERE ip=?').bind(ip).run();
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
    await env.DB.prepare('DELETE FROM etats WHERE id=?').bind(row.id).run();
    await env.DB.prepare("UPDATE joueurs SET etat='reset',raison='Remise à zéro par l''admin',resets=resets+1 WHERE id=?").bind(row.id).run();
    await journal(env, row.id, row.pseudo, row.ip, 'Remise à zéro par l\'admin');
    return json({ ok: true });
  }
  if (p === '/api/admin/supprimer') {
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(row.id, 'id', Date.now(), 'Supprimé par l\'admin').run();
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(row.pid, 'pid', Date.now(), 'Supprimé par l\'admin').run();
    await env.DB.prepare('DELETE FROM joueurs WHERE id=?').bind(row.id).run();
    await env.DB.prepare('DELETE FROM etats WHERE id=?').bind(row.id).run();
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
      if (url.pathname.startsWith('/api/admin/')) { const r = await admin(req, env, url); for (const [k, v] of Object.entries(h)) r.headers.set(k, v); return r; }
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
const API=/workers\.dev$/.test(location.hostname)?'':'https://l2b-manager.diongueahmadou11.workers.dev';
async function api(p,b){const r=await fetch(API+p,{method:b?'POST':'GET',headers:{'x-admin':MDP,'content-type':'application/json'},body:b?JSON.stringify(b):undefined});const j=await r.json().catch(()=>({erreur:'Réponse invalide'}));if(!r.ok)throw new Error(j.erreur||r.status);return j}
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
setInterval(()=>{if(MDP&&!document.hidden&&!$('app').classList.contains('hid'))charger()},20000); /* mise à jour automatique toutes les 20 s */
</script></body></html>`;
