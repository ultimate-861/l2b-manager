# Génère donnees.js (window.L2B_DATA) à partir des CSV de maquettes/donnees et du catalogue.
# Règle : chaque chiffre porte sa source ; ce qui est estimé est marqué "estimation".
import csv, json, os, re, unicodedata
here = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(here, '..', 'donnees')
def rd(name):
    with open(os.path.join(D, name), encoding='utf-8-sig') as f:
        return list(csv.DictReader(f, delimiter=';'))
def norm(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]', '', s)

s = open(os.path.join(here, 'catalogue.js'), encoding='utf-8-sig').read()
cat = json.loads(s[s.index('['):s.rindex(']') + 1])
spot = {norm(r['titre']): r for r in rd('streams-spotify-l2b.csv')}

# Titres réels jouables : clips, visualizers, freestyles (un titre = une entrée, la plus ancienne)
titres, vus = [], set()
for c in sorted(cat, key=lambda x: x['date']):
    if c['type'] not in ('clip', 'visualizer', 'freestyle'): continue
    t = c['son'].strip()
    if t.lower().startswith('l2b présentent') : continue
    k = norm(t)
    if k in vus: continue
    vus.add(k)
    sp = spot.get(k)
    titres.append({
        'id': c['id'], 'titre': t, 'date': c['date'], 'type': c['type'], 'artiste': c['artiste'],
        'feat': c['feat'], 'vues': c['vues'], 'prod': c['prod'], 'real': c['realisation'],
        'label': c['label'], 'spotify': int(sp['streams_total']) if sp else None,
        'miniature': c['miniature']})

# Beatmakers et réalisateurs réels (crédités dans les descriptions YouTube officielles).
# Prix = estimations de marché (pas de tarif public) ; "des" = première année créditée avec L2B.
BEATMAKERS = [
    ['Type beat en location', 2017, 30, 0, 'Prod louée sur Internet (inventé, générique)'],
    ['Kiizblaa Beat', 2018, 150, 4, 'Cartel de Cali (2018)'],
    ['DJ Pain 1', 2018, 200, 5, "Qui nous l'empêche (2018)"],
    ['Icekream', 2018, 200, 5, 'GTA #1 (2018)'],
    ['Wavekid', 2019, 300, 6, 'Vaisseau Mère (2019)'],
    ['KidOcean Beats', 2020, 400, 7, '2020'],
    ['Stunnah Beatz', 2020, 400, 7, '2020'],
    ['Seny', 2020, 600, 8, '2020-2023'],
    ['Seezy', 2021, 800, 8, '2021'],
    ['Dany Synthé', 2020, 2500, 14, '12 prods dont Noir, Amis d\'enfance, Bitume (O-Vnee Music)'],
    ['Max et Seny', 2023, 1200, 10, '5 Étoiles (2023)'],
    ['Ouhboy', 2023, 1200, 10, '2023'],
    ['Koji', 2024, 1500, 11, 'GOAT (2024)'],
    ['Puch\'k', 2024, 2000, 12, 'Movie (2024), Pélican (2025)'],
]
REALS = [
    ['Au téléphone', 2017, 0, 0, 'Tourné par vous-mêmes'],
    ['EagleProd', 2018, 800, 6, "6 clips dont J'fais le mec, Cash, Beaucoup plus"],
    ['MatdsVideo', 2020, 3000, 10, 'Konoha #1, Trahison, Tout pour l\'équipe'],
    ['Colin L Video', 2021, 5000, 12, '2021-2022'],
    ['La Crème', 2023, 12000, 16, 'La Zone, Freestyle Le Cercle, GOAT, Tendance'],
    ['Arthur Keasy', 2024, 35000, 22, 'Movie, Check, Pélican (Bangkok), Jump'],
]

def num(x):
    m = re.match(r'\d+', x.replace(' ', ''))
    return int(m.group()) if m else None
studios = []
for r in rd('studios.csv'):
    studios.append({'palier': int(r['Palier']), 'nom_palier': r['Nom du palier'], 'condition': r['Condition de déblocage'],
                    'nom': r['Studio'], 'adresse': r['Adresse'], 'prix_h': num(r['Prix €/h'] or ''), 'heures_min': num(r['Heures min'] or ''),
                    'note': r['Note'], 'source': r['Source']})
salles = [{'nom': r['salle'], 'jauge': num(r['jauge_max']), 'source': r['source']} for r in rd('salles.csv')]
# Coût de location + technique + sécurité d'une date : pas de tarif public -> estimation, signalée en jeu.
COUT = {400: 4000, 1380: 14000, 1472: 15000, 1694: 17000, 2824: 32000, 6804: 110000, 20300: 450000, 45000: 1100000}
for s_ in salles: s_['cout_estime'] = COUT.get(s_['jauge'])
salles.insert(0, {'nom': 'Salle des fêtes du quartier (Bois-l\'Abbé)', 'jauge': 150, 'source': 'inventé (petite date locale)', 'cout_estime': 600})

DATA = {
  'debut': '2017-10-30',
  'membres': [
    {'id': 'KLN', 'style': 'Mélodie, refrains, R\'n\'B', 'emojis': '🐐✨', 'couleur': '#e11d48', 'naissance': 2004},
    {'id': 'iDS', 'style': 'Rap dur, trap, flow tranchant', 'emojis': '⭕️🧨', 'couleur': '#2563eb', 'naissance': 2004},
    {'id': 'D2', 'style': 'Festif, rythmique', 'emojis': '⏳👀', 'couleur': '#d97706', 'naissance': 2004}],
  'titres': titres,
  'beatmakers': [dict(zip(['nom', 'des', 'prix', 'bonus', 'credit'], b)) for b in BEATMAKERS],
  'reals': [dict(zip(['nom', 'des', 'prix', 'bonus', 'credit'], b)) for b in REALS],
  'studios': studios,
  'salles': salles,
  'certifs': {'single': [['Or', 15e6], ['Platine', 30e6], ['Diamant', 50e6]],
              'album': [['Or', 5e4], ['Platine', 1e5], ['Double platine', 2e5], ['Triple platine', 3e5], ['Diamant', 5e5]],
              'stream_par_vente': 1500, 'source': 'SNEP'},
  # Parts d'écoute par plateforme en France : estimation recoupée (SNEP : Spotify ~42 % ; foyers abonnés : Deezer = Amazon ; Apple et YouTube Music ~5 % des foyers).
  'plateformes': [
    {'id': 'spotify', 'nom': 'Spotify', 'part': .42, 'eur_1000': 3.9, 'source': 'Muzisecur : 2,8 à 5 € (estimation)'},
    {'id': 'deezer', 'nom': 'Deezer', 'part': .20, 'eur_1000': 4.3, 'source': 'Muzisecur : 4 à 4,6 € (estimation)'},
    {'id': 'amazon', 'nom': 'Amazon Music', 'part': .16, 'eur_1000': 5.0, 'source': 'Muzisecur : 4 à 6 € (estimation)'},
    {'id': 'apple', 'nom': 'Apple Music', 'part': .11, 'eur_1000': 9.2, 'source': 'Apple : 0,01 $ par écoute (lettre officielle, avril 2021)'},
    {'id': 'ytmusic', 'nom': 'YouTube Music', 'part': .11, 'eur_1000': 1.4, 'source': 'Muzisecur : ~0,0014 € (estimation)'}],
  'part_gratuit': 31 / 165, 'facteur_gratuit': .25,
  'moyenne_snep_1000': 4.3,
  'youtube_eur_1000_vues': 1.0,  # AdSense rap FR : estimation
  'merch_par_spectateur': 11, 'sacem_commission': .07,
  'concurrents': [{'nom': r['artiste'], 'streams': int(r['streams_top200_france']), 'tube': r['plus_gros_titre']} for r in rd('top-artistes-france-spotify.csv')[:60]],
  'medias': [{'chaine': r['chaine'], 'titre': r['titre'], 'vues': int(r['vues_3dec2026'] or 0), 'type': r['type'], 'id': r['id_youtube']} for r in rd('medias-youtubeurs.csv')],
  'vacances': [[r['debut'], r['fin'], r['vacances']] for r in rd('vacances-scolaires-creteil.csv')],
  # Vrais rendez-vous de carrière : des opportunités qui s'ouvrent à leur période réelle (pas automatiques).
  'opportunites': [
    {'date': '2018-03-01', 'type': 'label', 'nom': 'Kyoh Productions', 'texte': 'Kyoh Productions veut sortir vos prochains clips.', 'source': 'Crédits YouTube 2018'},
    {'date': '2018-11-01', 'type': 'premiere_partie', 'nom': '4Keus', 'salle': 'Zénith Paris – La Villette', 'texte': 'Première partie de 4Keus au Zénith de Paris.', 'source': 'Wikipédia'},
    {'date': '2018-12-01', 'type': 'label', 'nom': '172 Records', 'texte': 'Les oncles de KLN lancent 172 Records et vous proposent de signer.', 'source': 'Crédits YouTube, Booska-P'},
    {'date': '2020-01-01', 'type': 'producteur', 'nom': 'Dany Synthé', 'texte': 'Dany Synthé (O-Vnee Music), cousin éloigné de KLN, veut bosser avec vous.', 'source': 'Booska-P, Citoyens'},
    {'date': '2021-03-01', 'type': 'media', 'nom': "Mouv'", 'texte': "Mouv' propose une interview d'une heure.", 'source': 'Wikipédia'},
    {'date': '2022-04-01', 'type': 'premiere_partie', 'nom': 'SDM', 'salle': 'La Cigale', 'texte': 'Première partie de SDM à La Cigale.', 'source': 'Wikipédia'},
  ],
}
out = os.path.join(here, 'donnees.js')
open(out, 'w', encoding='utf-8').write('(typeof window!=="undefined"?window:globalThis).L2B_DATA=' + json.dumps(DATA, ensure_ascii=False, separators=(',', ':')) + ';\nif(typeof module!=="undefined")module.exports=globalThis.L2B_DATA;')
print('donnees.js :', len(titres), 'titres,', len(studios), 'studios,', len(salles), 'salles,', len(DATA['vacances']), 'périodes de vacances')
