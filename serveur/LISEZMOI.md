# Serveur anti-triche de L2B Manager

Cloudflare Worker + base D1 (gratuit). Il vérifie chaque partie et sert l'interface admin.

- `POST /api/sync` : le jeu envoie sa progression (nouvelles lignes du relevé bancaire, fans semaine par semaine).
  Le serveur recompte la caisse depuis 350 €, plafonne les revenus et les fans de chaque semaine,
  refuse les retours en arrière et les semaines jouées trop vite. Si ça ne colle pas : la carrière est remise à zéro.
- `GET /admin` : toutes les parties (pseudo, IP, pays, appareil, caisse, fans, date dans le jeu),
  avec « Remettre à zéro » et « Supprimer le compte ». Mot de passe : seule son empreinte est stockée (secret `ADMIN_HASH`).

Déploiement : `wrangler d1 create l2b-manager`, mettre l'id dans `wrangler.toml`,
`wrangler d1 execute l2b-manager --remote --file=schema.sql`, `wrangler secret put ADMIN_HASH` (empreinte PBKDF2 du mot de passe, voir empreinte() dans worker.js), `wrangler secret put SEL` (secret des graines de carrière), `wrangler deploy`,
puis mettre l'adresse du Worker dans `SERVEUR_URL` (maquettes/src/enligne.js) et reconstruire le jeu.

## Code de sauvegarde
- `POST /api/code` `{id}` : code permanent (HMAC du compte avec `SEL`) pour reprendre la carrière ailleurs.
- `POST /api/recuperer` `{code}` : renvoie la carrière vérifiée ; 10 essais faux par IP / 15 min, 200 au total / heure.
