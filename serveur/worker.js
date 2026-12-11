/* L2B Manager · serveur anti-triche (Cloudflare Worker + D1)
   - POST /api/sync      : le jeu envoie sa progression ; le serveur la vérifie et remet à zéro les tricheurs
   - GET  /admin         : interface admin (mot de passe vérifié par son empreinte ADMIN_HASH, jamais stocké en clair)
   - /api/admin/...      : liste des parties, remise à zéro, suppression
   La partie est rejouée par le serveur avec le même moteur : c'est sa copie qui fait foi, jamais les chiffres du téléphone. */

import { VERSION, creerMoteur } from './moteur-serveur.js';
const EL_GRACE_MAX = 12;
const ORIGINES = ['https://financialife.tech', 'https://www.financialife.tech', 'https://ultimate-861.github.io', 'null'];

const json = (o, st = 200, h = {}) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', ...h } });
const num = x => typeof x === 'number' && Number.isFinite(x);
const cors = req => {
  const o = req.headers.get('origin') || '';
  return { 'access-control-allow-origin': ORIGINES.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) ? o : ORIGINES[0],
    'access-control-allow-methods': 'POST, GET, OPTIONS', 'access-control-allow-headers': 'content-type, x-admin', 'vary': 'origin' };
};

/* l'admin n'accepte que la page https://financialife.tech/admin (ou la page /admin du Worker lui-même, même origine) */
const ORIGINES_ADMIN = ['https://financialife.tech', 'https://www.financialife.tech'];
const corsAdmin = req => {
  const o = req.headers.get('origin') || '';
  return ORIGINES_ADMIN.includes(o) ? { 'access-control-allow-origin': o, 'access-control-allow-methods': 'POST, GET, OPTIONS', 'access-control-allow-headers': 'content-type, x-admin', 'vary': 'origin' } : { 'vary': 'origin' };
};
/* ---------- Graine des carrières ----------
   Le hasard d'une carrière vient d'une graine tirée par le serveur (HMAC secret + identifiant de carrière).
   Le téléphone ne peut pas choisir une « bonne » graine, et les nouvelles carrières sont limitées par IP et par jour. */
async function graineDe(env, pid) {
  const sel = env.SEL || 'l2b';
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(sel), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('graine|' + pid)));
  return ((sig[0] << 24) | (sig[1] << 16) | (sig[2] << 8) | sig[3]) | 0;
}
const MAX_CARRIERES_JOUR = 15;
async function quotaCarriere(env, ip) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS carrieres (ip TEXT, jour TEXT, n INTEGER, PRIMARY KEY (ip, jour))').run();
  const jour = new Date().toISOString().slice(0, 10);
  const r = await env.DB.prepare('SELECT n FROM carrieres WHERE ip=? AND jour=?').bind(ip, jour).first();
  if (r && r.n >= MAX_CARRIERES_JOUR) return false;
  await env.DB.prepare('INSERT INTO carrieres VALUES (?,?,1) ON CONFLICT(ip, jour) DO UPDATE SET n=n+1').bind(ip, jour).run();
  return true;
}

async function journal(env, id, pseudo, ip, quoi) {
  await env.DB.prepare('INSERT INTO journal VALUES (?,?,?,?,?)').bind(Date.now(), id, pseudo || '', ip || '', quoi).run();
}

/* ---------- Rejeu des actions ----------
   Seules ces actions du moteur peuvent être rejouées ; leurs arguments sont nettoyés (le moteur borne déjà le reste). */
const ACTIONS = new Set(['jeterSon','annulerProjet','ecrireSon','annoncerProjet','repousserProjet','effetScene','semaineSuivante','seance','sortir','poster','repos','reserver','repondre','actionLieu','retirerOffre','noterVerdict','vacances']);
/* les arguments sont bornés par le moteur lui-même (effets des scènes, prix, promo, contre-propositions) */
function rejouer(E, S, log) {
  for (let i = 0; i < log.length; i++) {
    const x = log[i];
    if (!Array.isArray(x) || typeof x[0] !== 'string' || !ACTIONS.has(x[0]) || !Array.isArray(x[1]) || x[1].length > 4) return 'Action inconnue dans le journal (' + String(x && x[0]).slice(0, 30) + ').';
    let args = x[1];
    try { E[x[0]](S, ...args); } catch (e) { return 'Action impossible à rejouer (' + x[0] + ').'; }
  }
  return null;
}
/* l'état du hasard n'est pas comparé : chaque action retire ses dés depuis la graine (voir moteur), il n'influence rien */
/* semaines jouées dans ce journal : un clic « semaine suivante » ou « vacances » = une action du joueur.
   Les vacances font passer jusqu'à 26 semaines d'un coup : on ne les compte que pour une, sinon une
   partie honnête qui part en vacances juste après une synchro était prise pour de la triche. */
const semainesJouees = log => log.reduce((n, x) => n + (Array.isArray(x) && (x[0] === 'semaineSuivante' || x[0] === 'vacances') ? 1 : 0), 0);
const ecart = (S, c) => !c || S.t !== c.t || Math.abs(S.groupe - c.groupe) > 0.05 || Math.abs(S.fans - c.fans) > 1 || S.ledger.length !== c.n;
/* écart en faveur du joueur = triche ; petit écart (arrondis d'un autre navigateur) = la version du serveur remplace la sienne */
const trop = (S, c) => num(c.groupe) && num(c.fans) && (c.groupe - S.groupe > 500 || c.fans - S.fans > Math.max(500, S.fans * 0.05));

/* ---------- Sauvegardes ----------
   Le serveur garde les 2 dernières copies de chaque partie (une au plus toutes les 10 minutes, et toujours une juste avant
   une remise à zéro). Elles survivent aux remises à zéro : l'admin peut en rendre une au joueur en cas de bug. */
const NB_SAUVEGARDES = 2;
async function sauvegarder(env, id, S, raison, date) {
  if (!S || !(S.t > 2)) return;  /* une carrière qui vient de commencer ne remplace pas une vraie sauvegarde */
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS sauvegardes (id TEXT, quand INTEGER, t INTEGER, groupe REAL, fans INTEGER, date_jeu TEXT, raison TEXT, etat TEXT)').run();
  const now = Date.now();
  if (raison === 'auto') {
    const d = await env.DB.prepare('SELECT MAX(quand) q FROM sauvegardes WHERE id=?').bind(id).first();
    if (d && d.q && now - d.q < 10 * 60e3) return;
  }
  await env.DB.prepare('INSERT INTO sauvegardes VALUES (?,?,?,?,?,?,?,?)').bind(id, now, S.t, S.groupe, Math.round(S.fans), String(date || ''), raison === 'auto' ? '' : raison, JSON.stringify(S)).run();
  await env.DB.prepare('DELETE FROM sauvegardes WHERE id=? AND quand NOT IN (SELECT quand FROM sauvegardes WHERE id=? ORDER BY quand DESC LIMIT ?)').bind(id, id, NB_SAUVEGARDES).run();
}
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
  /* partie rendue par l'admin (remise à zéro par erreur) : le téléphone reçoit la copie du serveur, rattachée à sa carrière actuelle */
  if (row && await env.DB.prepare('SELECT 1 FROM bannis WHERE cle=? AND type=?').bind(id, 'rendre').first()) {
    const R = await lireEtat(env, id);
    await env.DB.prepare('DELETE FROM bannis WHERE cle=? AND type=?').bind(id, 'rendre').run();
    if (R) {
      R.pid = pid;
      await ecrireEtat(env, id, R);
      await env.DB.prepare("UPDATE joueurs SET pid=?,etat='ok',raison='',t=?,groupe=?,fans=?,vu=? WHERE id=?").bind(pid, R.t, R.groupe, Math.round(R.fans), now, id).run();
      await journal(env, id, pseudo, ip, 'Partie rendue au joueur (semaine ' + R.t + ')');
      return { action: 'correction', logN: row.log_n, etat: R };
    }
  }
  const meme = row && row.pid === pid;
  const log = Array.isArray(b.log) ? b.log : [], c = b.claim || {}, meta = b.meta || {};
  const E = creerMoteur();
  let S = null, mode = '', importee = meme ? row.importee : 0, raison = null;

  let force = false;
  if (b.etat && typeof b.etat === 'object') {
    /* ancienne version du jeu ou journal perdu : c'est la copie du serveur qui fait foi, les actions non vérifiées sont perdues */
    const ancien = meme ? await lireEtat(env, id) : null;
    if (!ancien) {
      await journal(env, id, pseudo, ip, 'Ancienne sauvegarde non vérifiable refusée (semaine ' + (num(b.etat.t) ? b.etat.t : '?') + ')');
      return { action: 'reset', raison: 'Cette sauvegarde n\'a jamais été vérifiée par le serveur du jeu : elle ne peut pas être reprise. Nouvelle carrière.' };
    }
    return { action: 'correction', logN: row.log_n, etat: ancien };
  } else if (meme) {
    if (b.logFrom !== row.log_n) return { action: 'resync', logN: row.log_n };
    S = await lireEtat(env, id);
    if (!S) return { action: 'resync', logN: -1 };
    if (log.length > 20000) raison = 'Journal trop long.';
    else if (semainesJouees(log) > (now - row.vu) / 1200 + 4) {
      /* joué très vite : on ne sanctionne pas, on attend simplement la prochaine synchro (le journal reste sur le téléphone) */
      return { action: 'attente' };
    } else {
      E.syncInedits(S); raison = rejouer(E, S, log); mode = 'rejeu';
      /* actions d'une ancienne version du jeu : jamais de sanction ; si elles ne se rejouent pas, la copie du serveur fait foi */
      if (b.vieux === true) { force = true; if (raison) { S = await lireEtat(env, id); raison = null; } }
    }
  } else {
    /* nouvelle carrière : le serveur la crée avec SA graine et rejoue les premières actions */
    if (b.logFrom !== 0) return { action: 'resync', logN: -1 };
    const g = await graineDe(env, pid);
    if (b.seed !== g && !(await quotaCarriere(env, ip))) return { action: 'attente', msg: 'Trop de nouvelles carrières aujourd\'hui.' };
    /* une carrière déjà avancée n'est jamais perdue : on en garde une copie avant de la remplacer */
    if (row && row.etat === 'ok' && row.t > 4) { const vieil = await lireEtat(env, id); if (vieil) { await env.DB.prepare('CREATE TABLE IF NOT EXISTS archives (id TEXT, pid TEXT, t INTEGER, quand INTEGER, etat TEXT, log_n INTEGER)').run(); await env.DB.prepare('INSERT INTO archives VALUES (?,?,?,?,?,?)').bind(id, row.pid, row.t, now, JSON.stringify(vieil), row.log_n).run(); } }
    S = E.nouvellePartie(g); S._seed = g; S.pid = pid;
    raison = rejouer(E, S, log); mode = 'nouvelle'; importee = 0;
    if (!raison && S.t > EL_GRACE_MAX) raison = 'Trop de semaines jouées sans connexion.';
    force = b.seed !== g;  /* dés différents : la partie du serveur remplace celle du téléphone, sans sanction */
  }

  const ips = row && row.ips ? row.ips.split(',') : [];
  if (ip && !ips.includes(ip)) ips.unshift(ip);
  if (!raison && !force && ecart(S, c) && trop(S, c))
    raison = 'Chiffres du téléphone différents de la partie rejouée : ' + Math.round(c.groupe).toLocaleString('fr-FR') + ' € au lieu de ' + Math.round(S.groupe).toLocaleString('fr-FR') + ' €, ' + Math.round(c.fans).toLocaleString('fr-FR') + ' fans au lieu de ' + Math.round(S.fans).toLocaleString('fr-FR') + '.';
  if (raison) {
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(pid, 'pid', now, raison).run();
    await env.DB.prepare(`INSERT INTO joueurs (id,pseudo,ip,ips,pays,ua,pid,t,groupe,fans,date_jeu,obj,legende,log_n,cree,vu,etat,raison,resets,importee,syncs)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,'triche',?,1,0,1)
      ON CONFLICT(id) DO UPDATE SET pseudo=excluded.pseudo,ip=excluded.ip,ips=excluded.ips,pays=excluded.pays,ua=excluded.ua,pid=excluded.pid,t=excluded.t,groupe=excluded.groupe,fans=excluded.fans,date_jeu=excluded.date_jeu,vu=excluded.vu,etat='triche',raison=excluded.raison,resets=joueurs.resets+1,syncs=joueurs.syncs+1`)
      .bind(id, pseudo, ip, ips.slice(0, 8).join(','), pays, ua, pid, num(c.t) ? c.t : 0, num(c.groupe) ? c.groupe : 0, Math.round(num(c.fans) ? c.fans : 0), String(meta.date || ''), meta.obj | 0, String(meta.legende || ''), now, now, raison).run();
    { const vieil = meme ? await lireEtat(env, id) : null; if (vieil) { await env.DB.prepare('CREATE TABLE IF NOT EXISTS archives (id TEXT, pid TEXT, t INTEGER, quand INTEGER, etat TEXT, log_n INTEGER)').run(); await env.DB.prepare('INSERT INTO archives VALUES (?,?,?,?,?,?)').bind(id, row.pid, row.t, now, JSON.stringify(vieil), row.log_n).run(); } }
    await sauvegarder(env, id, await lireEtat(env, id), 'Avant remise à zéro : ' + raison, row && row.date_jeu);
    await env.DB.prepare('DELETE FROM etats WHERE id=?').bind(id).run();
    await journal(env, id, pseudo, ip, 'Triche détectée, carrière remise à zéro : ' + raison);
    return { action: 'reset', raison: 'Partie non conforme : le serveur du jeu n\'a pas pu la valider.' };
  }
  const logN = (meme && mode === 'rejeu' ? row.log_n : 0) + log.length;
  const corrige = force || ecart(S, c);
  await ecrireEtat(env, id, S);
  await sauvegarder(env, id, S, 'auto', meta.date);
  await env.DB.prepare(`INSERT INTO joueurs (id,pseudo,ip,ips,pays,ua,pid,t,groupe,fans,date_jeu,obj,legende,log_n,cree,vu,etat,raison,resets,importee,syncs)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'ok','',0,?,1)
    ON CONFLICT(id) DO UPDATE SET pseudo=excluded.pseudo,ip=excluded.ip,ips=excluded.ips,pays=excluded.pays,ua=excluded.ua,pid=excluded.pid,t=excluded.t,groupe=excluded.groupe,fans=excluded.fans,date_jeu=excluded.date_jeu,obj=excluded.obj,legende=excluded.legende,
      log_n=excluded.log_n,vu=excluded.vu,etat='ok',raison=CASE WHEN joueurs.pid=excluded.pid THEN joueurs.raison ELSE '' END,importee=excluded.importee,syncs=joueurs.syncs+1`)
    .bind(id, pseudo, ip, ips.slice(0, 8).join(','), pays, ua, pid, S.t, S.groupe, Math.round(S.fans), String(meta.date || ''), meta.obj | 0, String(meta.legende || ''), logN, now, now, importee).run();
  if (mode === 'nouvelle') await journal(env, id, pseudo, ip, 'Nouvelle carrière');
  if (corrige) { await journal(env, id, pseudo, ip, 'Partie corrigée par le serveur (écart ' + Math.round(c.groupe - S.groupe) + ' €)'); return { action: 'correction', logN, etat: S }; }
  return { action: 'ok', logN };
}

/* ---------- Code de sauvegarde : reprendre sa carrière sur un autre appareil ----------
   Le code est tiré de l'identifiant du compte avec le sel secret (HMAC) : impossible à deviner à partir du pseudo.
   Essais limités par IP (10 par 15 min) et au total (200 par heure). */
const B32 = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
async function codeDe(env, id) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SEL || 'l2b'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('code|' + id)));
  let c = ''; for (let i = 0; i < 12; i++) c += B32[sig[i] % B32.length];
  return c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8, 12);
}
async function tablesCodes(env) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS codes (code TEXT PRIMARY KEY, id TEXT)').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS essais (ip TEXT PRIMARY KEY, n INTEGER, depuis INTEGER)').run();
}
async function monCode(req, env) {
  let b = {}; try { b = await req.json(); } catch (e) {}
  const id = String(b.id || '');
  if (!/^[a-z0-9-]{8,64}$/i.test(id)) return { erreur: 'Compte inconnu.' };
  const row = await env.DB.prepare('SELECT etat FROM joueurs WHERE id=?').bind(id).first();
  if (!row || row.etat !== 'ok' || !(await lireEtat(env, id))) return { erreur: 'Ta partie n\'est pas encore enregistrée sur le serveur. Joue une ou deux semaines avec internet, puis réessaie.' };
  await tablesCodes(env);
  const code = await codeDe(env, id);
  await env.DB.prepare('INSERT OR REPLACE INTO codes VALUES (?,?)').bind(code, id).run();
  return { code };
}
async function recuperer(req, env) {
  await tablesCodes(env);
  const ip = 'code|' + (req.headers.get('cf-connecting-ip') || '?'), now = Date.now();
  const es = await env.DB.prepare('SELECT * FROM essais WHERE ip=?').bind(ip).first();
  const tous = await env.DB.prepare('SELECT * FROM essais WHERE ip=?').bind('code|*').first();
  if ((es && es.n >= 10 && now - es.depuis < 15 * 60e3) || (tous && tous.n >= 200 && now - tous.depuis < 3600e3)) return { erreur: 'Trop de codes faux. Réessaie dans 15 minutes.' };
  let b = {}; try { b = await req.json(); } catch (e) {}
  const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})(.{4})$/, '$1-$2-$3');
  const r = /^.{4}-.{4}-.{4}$/.test(code) ? await env.DB.prepare('SELECT id FROM codes WHERE code=?').bind(code).first() : null;
  const row = r ? await env.DB.prepare('SELECT * FROM joueurs WHERE id=?').bind(r.id).first() : null;
  const S = row && row.etat === 'ok' ? await lireEtat(env, row.id) : null;
  if (!S) {
    const neuf = !es || now - es.depuis >= 15 * 60e3, neufT = !tous || now - tous.depuis >= 3600e3;
    await env.DB.prepare('INSERT OR REPLACE INTO essais VALUES (?,?,?)').bind(ip, neuf ? 1 : es.n + 1, neuf ? now : es.depuis).run();
    await env.DB.prepare('INSERT OR REPLACE INTO essais VALUES (?,?,?)').bind('code|*', neufT ? 1 : tous.n + 1, neufT ? now : tous.depuis).run();
    return { erreur: 'Code inconnu. Vérifie les 12 caractères.' };
  }
  await journal(env, row.id, row.pseudo, req.headers.get('cf-connecting-ip') || '', 'Partie reprise sur un autre appareil (semaine ' + S.t + ')');
  return { id: row.id, pseudo: row.pseudo, logN: row.log_n, etat: S };
}

/* ---------- Admin ---------- */
function egal(a, b) { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

/* le mot de passe admin n'est stocké nulle part en clair : seulement son empreinte PBKDF2 (100 000 tours, sel secret) */
async function empreinte(mdp, sel) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp.slice(0, 200)), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('admin|' + sel), iterations: 100000 }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function admin(req, env, url) {
  /* anti force brute : 5 essais ratés par IP et par 15 minutes, puis blocage */
  const ip = req.headers.get('cf-connecting-ip') || '?', now = Date.now();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS essais (ip TEXT PRIMARY KEY, n INTEGER, depuis INTEGER)').run();
  const es = await env.DB.prepare('SELECT * FROM essais WHERE ip=?').bind(ip).first();
  if (es && es.n >= 5 && now - es.depuis < 15 * 60e3) return json({ erreur: 'Trop d\'essais ratés. Réessaie dans 15 minutes.' }, 429);
  /* et 40 essais ratés au total (toutes IP confondues) par heure : changer d'IP ne permet pas de tester des milliers de mots de passe */
  const tous = await env.DB.prepare('SELECT * FROM essais WHERE ip=?').bind('*').first();
  if (tous && tous.n >= 40 && now - tous.depuis < 3600e3) return json({ erreur: 'Page admin verrouillée pendant une heure (trop d\'essais ratés).' }, 429);
  if (!env.ADMIN_HASH || !env.SEL || !egal(await empreinte(req.headers.get('x-admin') || '', env.SEL), env.ADMIN_HASH)) {
    const neuf = !es || now - es.depuis >= 15 * 60e3, neufT = !tous || now - tous.depuis >= 3600e3;
    await env.DB.prepare('INSERT OR REPLACE INTO essais VALUES (?,?,?)').bind(ip, neuf ? 1 : es.n + 1, neuf ? now : es.depuis).run();
    await env.DB.prepare('INSERT OR REPLACE INTO essais VALUES (?,?,?)').bind('*', neufT ? 1 : tous.n + 1, neufT ? now : tous.depuis).run();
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
  if (p === '/api/admin/sauvegardes') {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS sauvegardes (id TEXT, quand INTEGER, t INTEGER, groupe REAL, fans INTEGER, date_jeu TEXT, raison TEXT, etat TEXT)').run();
    const r = await env.DB.prepare('SELECT quand,t,groupe,fans,date_jeu,raison FROM sauvegardes WHERE id=? ORDER BY quand DESC').bind(row.id).all();
    return json({ sauvegardes: r.results });
  }
  if (p === '/api/admin/restaurer') {
    /* remet la sauvegarde choisie comme copie du serveur ; au prochain lancement, le téléphone la récupère (voir « partie rendue » dans sync) */
    const sv = await env.DB.prepare('SELECT * FROM sauvegardes WHERE id=? AND quand=?').bind(row.id, Number(b.quand) || 0).first();
    if (!sv) return json({ erreur: 'Sauvegarde introuvable.' }, 404);
    await ecrireEtat(env, row.id, JSON.parse(sv.etat));
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(row.id, 'rendre', Date.now(), 'Sauvegarde restaurée par l\'admin').run();
    await env.DB.prepare('DELETE FROM bannis WHERE cle=? AND type=?').bind(row.pid, 'pid').run();
    await journal(env, row.id, row.pseudo, row.ip, 'Sauvegarde restaurée par l\'admin (semaine ' + sv.t + ')');
    return json({ ok: true });
  }
  if (p === '/api/admin/reset') {
    await sauvegarder(env, row.id, await lireEtat(env, row.id), 'Avant remise à zéro par l\'admin', row.date_jeu);
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(row.pid, 'pid', Date.now(), 'Remise à zéro par l\'admin').run();
    await env.DB.prepare('DELETE FROM etats WHERE id=?').bind(row.id).run();
    await env.DB.prepare("UPDATE joueurs SET etat='reset',raison='Remise à zéro par l''admin',resets=resets+1 WHERE id=?").bind(row.id).run();
    await journal(env, row.id, row.pseudo, row.ip, 'Remise à zéro par l\'admin');
    return json({ ok: true });
  }
  if (p === '/api/admin/rendre') {
    /* à utiliser après avoir remis la base à l'heure d'avant la remise à zéro (D1 Time Travel) : au prochain lancement, le téléphone récupère sa partie */
    if (!(await lireEtat(env, row.id))) return json({ erreur: 'Aucune copie de cette partie sur le serveur.' }, 404);
    await env.DB.prepare('INSERT OR REPLACE INTO bannis VALUES (?,?,?,?)').bind(row.id, 'rendre', Date.now(), 'Partie rendue par l\'admin').run();
    await env.DB.prepare('DELETE FROM bannis WHERE cle=? AND type=?').bind(row.pid, 'pid').run();
    await journal(env, row.id, row.pseudo, row.ip, 'Partie à rendre au joueur (admin)');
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
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: url.pathname.startsWith('/api/admin/') ? corsAdmin(req) : h });
    try {
      if (url.pathname === '/api/sync' && req.method === 'POST') return json(await sync(req, env), 200, h);
      if (url.pathname === '/api/code' && req.method === 'POST') return json(await monCode(req, env), 200, h);
      if (url.pathname === '/api/recuperer' && req.method === 'POST') return json(await recuperer(req, env), 200, h);
      if (url.pathname === '/api/graine' && req.method === 'POST') {
        let b = {}; try { b = await req.json(); } catch (e) {}
        const pid = String(b.pid || '');
        if (!/^[a-z0-9-]{4,64}$/i.test(pid)) return json({ erreur: 'pid' }, 400, h);
        if (!(await quotaCarriere(env, req.headers.get('cf-connecting-ip') || '?'))) return json({ erreur: 'Trop de nouvelles carrières aujourd\'hui.' }, 429, h);
        return json({ graine: await graineDe(env, pid) }, 200, h);
      }
      if (url.pathname.startsWith('/api/admin/')) { const r = await admin(req, env, url); for (const [k, v] of Object.entries(corsAdmin(req))) r.headers.set(k, v); return r; }
      if (url.pathname === '/admin' || url.pathname === '/admin/') return new Response(ADMIN_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' } });
      if (url.pathname === '/') return new Response('L2B Manager · serveur', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      return new Response('Introuvable', { status: 404 });
    } catch (e) { console.error(e); return json({ action: 'erreur' }, 500, h); }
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
  '<code>'+e(p.ua)+'<br>id '+e(p.id)+'</code><div class="act"><button class="g" data-a="reset" data-id="'+e(p.id)+'">Remettre à zéro</button><button class="g" data-a="sauvegardes" data-id="'+e(p.id)+'">Sauvegardes</button><button class="r" data-a="supprimer" data-id="'+e(p.id)+'">Supprimer le compte</button></div>'+svHtml(p.id)+'</div>').join('')||'<div class="m">Aucune partie.</div>';
 $('jr').innerHTML=D.journal.map(j=>'<div class="j"><span class="m">'+dt(j.quand)+'</span> · <b>'+e(j.pseudo||j.id.slice(0,8))+'</b> '+e(j.ip)+' · '+e(j.quoi)+'</div>').join('')||'<div class="m">Rien pour l\\'instant.</div>'}
$('go').onclick=()=>{MDP=$('mdp').value;charger()};$('mdp').onkeydown=k=>{if(k.key==='Enter')$('go').click()};
$('rf').onclick=charger;$('q').oninput=rendre;$('sus').onchange=rendre;
/* sauvegardes du serveur (les 2 dernières) : ouvertes sous la carte du joueur, chacune peut lui être rendue */
const SV={};
function svHtml(id){const L=SV[id];if(!L)return '';return '<div style="margin-top:10px;border-top:1px solid var(--t);padding-top:8px">'+(L.length?L.map(s=>'<div class="l1" style="align-items:center;margin:4px 0"><span style="font-size:13px"><b>Sem. '+s.t+'</b> · '+e(s.date_jeu)+' · '+nf(s.groupe)+' € · '+nf(s.fans)+' fans<br><span class="m">Sauvée le '+dt(s.quand)+(s.raison?' · '+e(s.raison):'')+'</span></span><button class="g" data-a="restaurer" data-q="'+s.quand+'" data-id="'+e(id)+'" style="padding:6px 10px;font-size:13px">Restaurer</button></div>').join(''):'<div class="m">Aucune sauvegarde pour l\\'instant.</div>')+'</div>'}
$('liste').onclick=async ev=>{const b=ev.target.closest('button[data-a]');if(!b)return;const p=D.parties.find(x=>x.id===b.dataset.id),a=b.dataset.a;
 if(a==='sauvegardes'){if(SV[p.id]){delete SV[p.id];rendre();return}try{SV[p.id]=(await api('/api/admin/sauvegardes',{id:p.id})).sauvegardes;rendre()}catch(x){alert(x.message)}return}
 if(a==='restaurer'){const s=(SV[p.id]||[]).find(x=>String(x.quand)===b.dataset.q);if(!s||!confirm('Rendre à '+(p.pseudo||p.id)+' sa sauvegarde de la semaine '+s.t+' ? Il la retrouvera en rouvrant le jeu.'))return;
  try{await api('/api/admin/restaurer',{id:p.id,quand:s.quand});delete SV[p.id];charger()}catch(x){alert(x.message)}return}
 if(!confirm(({reset:'Remettre à zéro la carrière de ',supprimer:'Supprimer le compte de '}[a])+(p.pseudo||p.id)+' ?'+(a==='supprimer'?' Sa partie sera effacée sur son appareil à la prochaine connexion.':'')))return;
 try{await api('/api/admin/'+a,{id:p.id});charger()}catch(x){alert(x.message)}};
if(MDP)charger();
setInterval(()=>{if(MDP&&!document.hidden&&!$('app').classList.contains('hid'))charger()},20000); /* mise à jour automatique toutes les 20 s */
</script></body></html>`;
