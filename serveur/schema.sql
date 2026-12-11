-- L2B Manager · serveur anti-triche (Cloudflare D1)
CREATE TABLE IF NOT EXISTS joueurs (
  id TEXT PRIMARY KEY,          -- identifiant de l'appareil (aléatoire)
  pseudo TEXT,
  ip TEXT, ips TEXT, pays TEXT, ua TEXT,
  pid TEXT,                     -- identifiant de la carrière en cours
  t INTEGER, groupe REAL, fans INTEGER, date_jeu TEXT, obj INTEGER, legende TEXT,
  log_n INTEGER DEFAULT 0,
  cree INTEGER, vu INTEGER, etat TEXT, raison TEXT,
  resets INTEGER DEFAULT 0, importee INTEGER DEFAULT 0, syncs INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS bannis (cle TEXT PRIMARY KEY, type TEXT, quand INTEGER, raison TEXT);
CREATE TABLE IF NOT EXISTS journal (quand INTEGER, id TEXT, pseudo TEXT, ip TEXT, quoi TEXT);
CREATE TABLE IF NOT EXISTS etats (id TEXT PRIMARY KEY, etat TEXT);  -- copie de chaque partie tenue par le serveur (c'est elle qui fait foi)
CREATE TABLE IF NOT EXISTS sauvegardes (id TEXT, quand INTEGER, t INTEGER, groupe REAL, fans INTEGER, date_jeu TEXT, raison TEXT, etat TEXT);  -- 2 dernières copies de chaque partie, gardées même après une remise à zéro
