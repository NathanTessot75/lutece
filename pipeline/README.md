# Pipeline de données Lutèce

Pipeline Python hors ligne qui construit la base patrimoniale (SPEC §5).
Une étape = un module dans `src/lutece_pipeline/`, rejouable indépendamment.

## Commandes

À lancer depuis `pipeline/` :

```bash
uv sync                 # installer l'environnement (Python 3.13)
uv run pytest           # tests
uv run ruff check .     # lint (annotations de type obligatoires)
uv run ruff format .    # formatage
```

## Étapes

| Étape | Commande | Entrée | Sortie |
|---|---|---|---|
| 1. `ingest_merimee` | `uv run python -m lutece_pipeline.ingest_merimee` | CSV national Mérimée (data.gouv.fr) | `data/interim/merimee.parquet` |
| 2. `ingest_wikidata` | `uv run python -m lutece_pipeline.ingest_wikidata` | `merimee.parquet`, service de requêtes Wikidata | `data/interim/wikidata_items.parquet`, `data/interim/wikidata_merimee_links.parquet` |
| 3. `ingest_osm` | `uv run python -m lutece_pipeline.ingest_osm` | `merimee.parquet`, `wikidata_merimee_links.parquet`, API Overpass | `data/interim/osm_objects.parquet`, `data/interim/osm_merimee_links.parquet` |
| 4. `resolve_entities` | `uv run python -m lutece_pipeline.resolve_entities` | les sorties des étapes 1 à 3, `review/entity_decisions.csv` | `data/interim/entities.parquet`, `data/interim/entity_links.parquet`, `data/interim/entities_to_review.csv` |
| 5a. `nearby_buildings` | `uv run python -m lutece_pipeline.nearby_buildings` | les sorties des étapes 1 à 4, API Overpass | `data/interim/nearby_buildings.parquet`, `data/interim/nearby_buildings_evaluation.csv` |
| 5b. `geometry` | `uv run python -m lutece_pipeline.geometry` | les sorties des étapes 1 à 5a, `review/geometry_overrides.csv` | `data/interim/geometries.parquet`, `data/interim/geometries_to_review.csv` |
| 6. `visibility` | `uv run python -m lutece_pipeline.visibility` | `merimee.parquet`, `review/visibility_overrides.csv`, `review/visibility_labels.csv` | `data/interim/visibility.parquet`, `data/interim/visibility_to_review.csv`, `data/interim/visibility_evaluation.csv` |
| 7. `ingest_commons` | `uv run python -m lutece_pipeline.ingest_commons` | `merimee.parquet`, `entities.parquet`, `wikidata_items.parquet`, API Commons, `review/commons_labels.csv`, `review/commons_overrides.csv` | `data/interim/commons_files.parquet`, `data/interim/commons_categories.parquet`, `data/interim/commons_evaluation.csv` |
| — `selection` | `uv run python -m lutece_pipeline.selection` | `merimee.parquet`, `entities.parquet`, `wikidata_items.parquet`, `visibility.parquet`, Wikidata, statistiques de Wikipédia, `review/selection_overrides.csv` | `data/interim/selection.parquet`, `data/interim/selection_ranking.csv` |
| — `landmarks` | `uv run python -m lutece_pipeline.landmarks` | `selection.parquet`, `geometries.parquet`, Wikidata, statistiques de Wikipédia | `data/interim/landmark_candidates.parquet`, `data/interim/landmark_candidates.csv` |
| — `landmark_places` | `uv run python -m lutece_pipeline.landmark_places` | `review/landmarks.csv`, les réponses de `landmarks`, OpenStreetMap, Commons | `data/interim/landmarks.parquet`, `data/interim/landmark_files.parquet` |
| 9. `rarity` | `uv run python -m lutece_pipeline.rarity` | `selection.parquet`, `merimee.parquet`, `landmarks.parquet` | `data/interim/rarity.parquet`, `data/interim/rarity_ranking.csv` |
| 10. `short_titles` | `uv run python -m lutece_pipeline.short_titles` | `selection.parquet`, `merimee.parquet`, `entities.parquet`, `wikidata_items.parquet`, `landmarks.parquet`, `review/short_titles.csv` | `review/short_titles.csv` |
| — `series` | `uv run python -m lutece_pipeline.series` | `selection.parquet`, `merimee.parquet`, `landmarks.parquet`, `review/series.csv`, `review/series_overrides.csv` | `data/interim/series.parquet`, `data/interim/series_members.parquet`, `data/interim/series_review.csv` |
| 11. `load_postgres` | `uv run python -m lutece_pipeline.load_postgres` | les sorties des étapes 1 à 7, une base Postgres | tables `monuments` et `reference_images` |
| 11. `export_bundle` | `uv run python -m lutece_pipeline.export_bundle` | les sorties des étapes 1 à 7, `selection.parquet`, `landmarks.parquet`, `landmark_files.parquet`, `reference_photo_checks.parquet`, `rarity.parquet`, `series.parquet`, `series_members.parquet`, les vecteurs `int8-crop`, le modèle `int8`, `review/capture_reach.csv`, `review/short_titles.csv` | `apps/mobile/assets/data/lutece.db`, `apps/mobile/assets/data/bundle.json`, `apps/mobile/assets/models/dinov2-small-int8.onnx` |
| 11. `export_places` | `uv run python -m lutece_pipeline.export_places` | `apps/mobile/assets/data/lutece.db`, `bundle.json` | `supabase/seeds/places.sql` |
| 12. `quality_report` | `uv run python -m lutece_pipeline.quality_report` | les sorties des étapes 1 à 7 | `data/processed/monuments_quality.parquet`, `data/processed/quality_problems.csv`, `docs/rapport/qualite-donnees.md` |
| — `fetch_reference_photos` | `uv run python -m lutece_pipeline.fetch_reference_photos` | `commons_files.parquet`, `landmark_files.parquet`, `selection.parquet`, Wikimedia Commons | `data/raw/commons/photos/`, `data/interim/reference_photos.parquet` |
| — `export_model` | `uv run python -m lutece_pipeline.export_model` | les poids de DINOv2 ViT-S/14 (Hugging Face) | `data/processed/models/` : trois fichiers ONNX et `models.json` |
| — `embed_references` | `uv run python -m lutece_pipeline.embed_references` | `reference_photos.parquet`, les photos, un modèle exporté | `data/interim/embeddings/<modèle>-<cadrage>.parquet` |
| — `check_reference_photos` | `uv run python -m lutece_pipeline.check_reference_photos` | `reference_photos.parquet`, les vecteurs `float32-crop`, `commons_files.parquet`, `landmark_files.parquet`, `review/landmarks.csv`, `review/reference_photo_labels.csv`, `review/reference_photos_set_aside.csv` | `data/interim/reference_photo_checks.parquet`, `data/interim/reference_photo_checks_evaluation.csv` |
| — `evaluate_retrieval` | `uv run python -m lutece_pipeline.evaluate_retrieval` | `reference_photos.parquet`, les vecteurs, `geometries.parquet`, `landmarks.parquet`, `reference_photo_checks.parquet` | `data/processed/retrieval_evaluation.json` |
| — `pull_field_samples` | `uv run python -m lutece_pipeline.pull_field_samples` | la base du joueur et les photos du mode collecte, sur l'iPhone | `eval/testset/samples.csv`, `eval/testset/candidates.csv`, `eval/testset/photos/`, `data/interim/field_vectors.parquet` |

Options :

- `ingest_merimee --refresh` retélécharge le CSV même s'il est à jour ;
  `--offline` réutilise la copie locale sans accès réseau.
- `ingest_wikidata --offline` rejoue l'étape à partir des dernières réponses
  enregistrées dans `data/raw/wikidata/snapshot.json`.
- `ingest_osm --offline` fait de même à partir de `data/raw/osm/snapshot.json`.
- `nearby_buildings --offline` fait de même à partir de
  `data/raw/osm/nearby_buildings.json`. En ligne, chaque lot obtenu est
  sauvegardé : après un échec du serveur, relancer la commande reprend là où
  elle s'était arrêtée.
- `ingest_commons` ne redemande à Commons que ce qui manque dans
  `data/raw/commons/`. `--offline` n'utilise que ces réponses enregistrées ;
  `--refresh` les oublie et redemande tout.
- `load_postgres` charge la base locale de Supabase, sauf si la variable
  d'environnement `LUTECE_DATABASE_URL` désigne une autre base.
  `--data-version N` fixe le numéro de version enregistré avec chaque monument.
- `fetch_reference_photos` ne télécharge que les photos absentes de
  `data/raw/commons/photos/` : après une interruption, relancer la commande
  reprend là où elle s'était arrêtée. `--offline` liste les photos présentes
  sans rien télécharger.
- `embed_references --model float32|fp16|int8` choisit le poids du modèle et
  `--framing crop|squash` le cadrage ; chaque couple écrit son propre fichier.
- `pull_field_samples` lit l'iPhone appairé, déverrouillé et à portée ;
  `--device` en désigne un autre, `--simulator <identifiant>` lit un
  simulateur, `--offline` reconstruit le jeu de test depuis la dernière copie.

Les fichiers Parquet se lisent avec `pd.read_parquet(chemin)`. Ajouter
`dtype_backend="pyarrow"` conserve les entiers avec valeurs manquantes au lieu
de les convertir en réels. `osm_objects.parquet` contient des géométries : le
lire avec `geopandas.read_parquet(chemin)`.

## Données

`data/raw`, `data/interim` et `data/processed` sont ignorés par git.

Les 13 notices de `tests/fixtures/merimee_sample.csv` sont extraites telles
quelles de la base Mérimée (ministère de la Culture, Licence Ouverte 2.0,
version du 1er octobre 2026), limitées aux colonnes lues par l'étape.
`tests/fixtures/wikidata_snapshot.json` contient les réponses réelles de
Wikidata (CC0) pour ces mêmes notices, enregistrées le 7 octobre 2026.
`tests/fixtures/osm_snapshot.json` contient les 12 objets OpenStreetMap liés à
ces notices (© les contributeurs d'OpenStreetMap, licence ODbL), enregistrés le
même jour. `tests/fixtures/osm_nearby_snapshot.json` contient, sous la même
licence, les 37 bâtiments OpenStreetMap situés à moins de 30 m de cinq de ces
notices. `tests/fixtures/commons_snapshot.json` contient un extrait des
réponses de Wikimedia Commons pour ces notices, enregistrées le 8 octobre
2026 : 6 fichiers au plus par catégorie, décrits par leur auteur et leur
licence ; aucune image n'y figure.

## Source Mérimée

- **Jeu de données** : « Immeubles protégés au titre des Monuments
  Historiques », ministère de la Culture, Licence Ouverte 2.0, mis à jour chaque
  semaine.
  <https://www.data.gouv.fr/datasets/immeubles-proteges-au-titre-des-monuments-historiques-2>
- **Format** : un CSV national (environ 100 Mo, 46 760 notices, 78 colonnes),
  séparateur `|`, UTF-8. Les cellules multivaluées sont séparées par `;`.
- **Téléchargement** : lien stable data.gouv.fr, copie locale dans
  `data/raw/merimee/`. L'ETag du dernier téléchargement est conservé dans
  `merimee.meta.json` ; le fichier n'est retransféré que s'il a changé.
- **Filtre** : `Departement_format_numerique == "75"`, soit 1 893 notices.

### Colonnes de `merimee.parquet`

| Colonne | Type | Colonne source | Règle |
|---|---|---|---|
| `merimee_id` | texte | `Reference` | identifiant `PA…`, unique |
| `name` | texte | `Titre_editorial_de_la_notice` | |
| `notice_type` | texte | `Typologie_du_dossier` | `protection` ou `renvoi` |
| `denominations` | liste | `Denomination_de_l_edifice` | découpée sur `;` |
| `domain` | texte | `Domaine` | |
| `address` | texte | `Adresse_forme_editoriale` | à défaut `Adresse_forme_index` |
| `arrondissement` | entier | `COG_Insee_lors_de_la_protection` | `75104` → 4 |
| `lat`, `lon` | réels | `coordonnees_au_format_WGS84` | vides si absentes ou hors de Paris |
| `protection` | texte | `Typologie_de_la_protection` | niveau le plus fort : `classé` l'emporte sur `inscrit` |
| `protection_raw` | texte | `Typologie_de_la_protection` | valeur d'origine, dont « partiellement » |
| `protection_desc` | texte | `Precision_de_la_protection` | |
| `protection_dates_raw` | texte | `Date_et_typologie_de_la_protection` | |
| `protection_lifted` | booléen | `Observations`, `Precision_de_la_protection` | vrai pour un dossier de protection sans niveau de protection dont les textes mentionnent une radiation, une annulation ou une abrogation |
| `observations` | texte | `Observations` | |
| `construction_century` | entier | `Format_abrege_du_siecle_de_construction` | siècle le plus ancien ; à défaut lu dans `Siecle_de_la_campagne_principale_de_construction` |
| `earliest_dated_year` | entier | `Datation_de_l_edifice` | année la plus ancienne citée ; elle peut dater une campagne de travaux postérieure à la construction |
| `period_raw` | texte | `Siecle_de_la_campagne_principale_de_construction` | |
| `authors` | liste | `Auteur_de_l_edifice` | découpée sur `;`, rôle conservé |
| `architects` | liste | `Auteur_de_l_edifice` | auteurs dont le rôle contient « architecte » ou « maître de l'œuvre », sans le rôle ; noms non reformatés |
| `history_raw` | texte | `Historique` | |
| `description_raw` | texte | `Description_de_l_edifice` | |
| `owner_status` | texte | `Statut_juridique_de_l_edifice` | |
| `source_updated_at` | date | `Date_de_la_derniere_mise_a_jour` | |

### Constats sur les notices parisiennes (version du 1er octobre 2026)

- 1 893 notices : 1 414 inscrites, 464 classées, 15 sans protection renseignée.
  Ces 15 ne sont pas des monuments à capturer : 10 ont vu leur protection
  radiée, abrogée ou annulée (`protection_lifted`, le détail est dans
  `observations` ou `protection_desc`) et 5 sont des notices de renvoi vers une
  autre notice. Le jeu porte donc sur 1 878 notices au plus.
- 221 notices encore protégées mentionnent aussi une abrogation dans leurs
  observations : il s'agit d'une ancienne protection remplacée par l'actuelle.
  Elles ne sont pas marquées `protection_lifted`.
- Coordonnées : 3 notices sans coordonnées, et 1 point aberrant écarté
  (`PA75110005`, « 48.00000000000001,2 »).
- 53 notices sans adresse, 255 sans siècle ni année, 1 149 sans texte
  historique, 1 199 sans architecte identifié.
- 682 notices portent un nom générique (« Immeuble », « Immeubles », « Maison »,
  « Hôtel », « Boutique »).
- Pour 15 notices, `earliest_dated_year` est postérieure d'au moins deux siècles
  à `construction_century` (palais du Louvre : 12e siècle, année 1808).

## Source Wikidata

- **Service** : <https://query.wikidata.org/sparql>, données sous licence CC0.
  Le client s'identifie par un en-tête `User-Agent` avec contact, comme le
  demande Wikimedia.
- **Jointure** : exacte, sur la propriété P380 (identifiant Mérimée), à partir
  des identifiants de `merimee.parquet`, par lots de 300.
- **Détails** : une seconde requête lit les propriétés des éléments trouvés,
  par lots de 250. Les propriétés à plusieurs valeurs sont concaténées par le
  service puis départagées ici, toujours de la même façon (première valeur dans
  l'ordre alphabétique, ou premier point situé dans Paris).
- **Robustesse** : le service renvoie parfois des erreurs 429 ou 5xx pendant
  quelques secondes ; chaque requête est retentée jusqu'à cinq fois.

### Colonnes de `wikidata_merimee_links.parquet`

Une ligne par paire `merimee_id` / `qid`. La relation est
plusieurs-à-plusieurs.

### Colonnes de `wikidata_items.parquet`

| Colonne | Type | Propriété | Règle |
|---|---|---|---|
| `qid` | texte | | identifiant de l'élément, unique |
| `label_fr` | texte | libellé | en français |
| `lat`, `lon` | réels | P625 | premier point situé dans Paris, vides sinon |
| `commons_category` | texte | P373 | |
| `frwiki_title`, `frwiki_url` | texte | lien de site | article de Wikipédia en français |
| `image_file` | texte | P18 | nom du fichier sur Commons |
| `inception_year` | entier | P571 | année la plus ancienne |
| `architects` | liste | P84 | libellés en français |
| `instance_of` | liste | P31 | libellés en français (« hôtel particulier », « église »…) |
| `sitelinks` | entier | | nombre de liens vers les projets Wikimedia |

### Constats (réponses du 7 octobre 2026)

- 1 885 notices sur 1 893 ont au moins un élément Wikidata ; 8 n'en ont pas
  (`PA00085987`, `PA00088785`, `PA75080012`, `PA75090010`, `PA75140018`,
  `PA75170008`, `PA75180003`, `PA75180005`).
- 2 004 liens vers 1 990 éléments. 59 notices ont plusieurs éléments, jusqu'à
  19 pour le cimetière du Père-Lachaise (le cimetière et ses tombes) ; 13
  éléments sont rattachés à plusieurs notices.
- Par élément : 3 sans coordonnées dans Paris, 75 sans catégorie Commons, 59
  sans image, 1 081 sans article Wikipédia en français, 1 498 sans architecte,
  1 483 sans date de création.
- Les points Wikidata et Mérimée d'une même paire sont distants de 10 m en
  médiane et de 66 m au 9e décile ; 61 paires sur 1 997 dépassent 200 m.
- Certains liens sont faux côté Wikidata : `PA00086620` (immeuble du 21 rue
  Boissonnade, 14e) y est porté par l'hôtel du 28 rue Geoffroy-l'Asnier (4e).
  L'étape `resolve_entities` devra contrôler la distance entre les sources.

## Source OpenStreetMap

- **Service** : API Overpass, <https://overpass-api.de/api/interpreter>.
  Données © les contributeurs d'OpenStreetMap, licence ODbL : attribution
  obligatoire, et partage à l'identique de la base dérivée.
- **Deux clés de rapprochement** : l'étiquette `ref:mhs` (identifiant Mérimée)
  et l'étiquette `wikidata`, quand elle désigne l'un des éléments trouvés par
  `ingest_wikidata`.
- **Requêtes** : les objets portant `ref:mhs` à Paris, avec leur géométrie ;
  puis la liste des objets portant `wikidata` à Paris, sans géométrie (environ
  17 000) ; enfin la géométrie des seuls objets retenus, par lots de 400
  identifiants.
- **Robustesse** : mêmes reprises que pour Wikidata. Overpass signale aussi
  certains échecs dans une réponse 200, par un champ `remark` : l'étape les
  traite comme des erreurs.

### Géométries

| Objet OSM | Géométrie produite |
|---|---|
| nœud | point |
| chemin fermé | polygone, sauf route ou clôture non marquée `area=yes` |
| chemin ouvert | ligne |
| relation `multipolygon` | anneaux recousus quel que soit l'ordre des chemins, trous retirés |
| autre relation (`site`, `associatedStreet`, `public_transport`…) | union des chemins fermés, chacun comptant pour une surface ; à défaut les lignes, puis les nœuds |

Les géométries invalides sont réparées. Une relation `associatedStreet`
regroupe une rue et ses immeubles : elle décrit le voisinage d'un monument
plutôt que le monument. La colonne `relation_type` permet de l'écarter.

### Colonnes de `osm_objects.parquet`

GeoParquet en WGS84 (EPSG:4326), une ligne par objet lié à au moins une notice.

| Colonne | Type | Contenu |
|---|---|---|
| `osm_type` | texte | `node`, `way` ou `relation` |
| `osm_id` | entier | unique pour un type donné |
| `relation_type` | texte | étiquette `type` des relations, vide sinon |
| `name`, `ref_mhs`, `wikidata`, `building` | texte | étiquettes du même nom |
| `tags` | texte | toutes les étiquettes, en JSON |
| `geometry` | géométrie | voir ci-dessus |

### Colonnes de `osm_merimee_links.parquet`

Une ligne par paire notice / objet : `merimee_id`, `osm_type`, `osm_id`, puis
`via_ref_mhs` et `via_wikidata`, qui indiquent quelle étiquette désigne la
notice. La relation est plusieurs-à-plusieurs.

### Constats (réponses du 7 octobre 2026)

- 2 154 objets retenus : 494 nœuds, 1 256 chemins, 404 relations (335
  `multipolygon`, 44 `associatedStreet`, 10 `site`, 10 `public_transport`,
  4 `street`, 1 `waterway`).
- 1 705 notices sur 1 893 ont au moins un objet ; 188 n'en ont aucun. 799 sont
  atteintes par `ref:mhs`, 1 667 par `wikidata`, 761 par les deux.
- 1 376 notices ont une emprise : un chemin ou une relation `multipolygon` ou
  `site` de surface non nulle. Surface médiane 428 m², de 110 m² (1er décile) à
  2 707 m² (9e décile).
- 261 notices ont plusieurs objets, jusqu'à 17 ; 15 objets désignent plusieurs
  notices.
- Le point Mérimée est à 0 m de la géométrie OSM en médiane (il tombe dedans)
  et à 48 m au 9e décile ; 99 paires sur 2 168 dépassent 100 m, 19 dépassent
  500 m.

## Rapprochement des entités

En version 1, un monument est exactement une notice Mérimée. L'étape
`resolve_entities` ne fait aucun appel réseau : elle contrôle les liens trouvés
par les étapes 2 et 3, puis retient pour chaque notice un élément Wikidata
principal et une emprise OSM principale.

### Règles

Chaque paire notice / objet est mesurée :

- `distance_m` : distance en mètres (projection Lambert-93) entre le point
  Mérimée et le point Wikidata ou la géométrie OSM ; 0 si le point est dedans.
- `name_similarity` : score de 0 à 100 calculé par `rapidfuzz`
  (`token_sort_ratio`) sur les noms sans accents, ponctuation ni petits mots.
  Un nom simplement contenu dans l'autre ne score pas haut : « Place Vendôme »
  ne doit pas ressembler à chacun des hôtels de la place.
- `address_match` : vrai si le nom de l'objet reprend une adresse de la notice
  avec son numéro, comme « immeuble, 5 rue de Condé ».

Une paire est `confirmed` si l'une de ces conditions est remplie, `doubtful`
sinon :

| Condition | Seuil |
|---|---|
| objet proche | 100 m pour Wikidata, 50 m pour OSM |
| même nom | score d'au moins 90 |
| nom reprenant l'adresse | `address_match` |

L'objet principal d'une notice est le meilleur candidat non rejeté :

- **Wikidata** : confirmé avant douteux, puis nom le plus proche, distance la
  plus courte, plus grand nombre de liens de site.
- **OSM** : seules les emprises sont candidates (chemin, ou relation
  `multipolygon` ou `site`, de surface non nulle). Confirmée avant douteuse,
  puis étiquette `ref:mhs`, distance la plus courte, plus grande surface.

### Revue manuelle

`data/interim/entities_to_review.csv` liste ce qui mérite un regard humain : les
notices dont l'objet principal est douteux, et celles sans élément Wikidata.
Chaque ligne donne les noms, la distance et les liens vers la notice (POP),
Wikidata ou OpenStreetMap.

Les décisions sont consignées dans `review/entity_decisions.csv`, versionné,
et s'appliquent à l'exécution suivante. Colonnes : `merimee_id`, `source`
(`wikidata` ou `osm`), `entity_id` (`Q…` ou `way/123`), `decision`, `note`.

| Décision | Effet |
|---|---|
| `accept` | la paire est confirmée malgré les règles |
| `reject` | la paire est écartée |
| `primary` | la paire est confirmée et devient l'objet principal |

Une décision qui ne correspond plus à aucune paire est signalée dans le journal.

### Sorties

- `entity_links.parquet` : une ligne par paire, avec `merimee_id`, `source`,
  `entity_id`, `entity_name`, les trois mesures, `via_ref_mhs`,
  `via_wikidata`, `is_footprint` et `area_m2` (OSM seulement), `status`
  (`confirmed`, `doubtful` ou `rejected`), `reviewed` et `is_primary`.
- `entities.parquet` : une ligne par notice, avec `wikidata_qid`,
  `wikidata_status`, `wikidata_count`, `osm_footprint`, `osm_status`,
  `osm_footprint_count` et `osm_object_count`. Les compteurs excluent les
  paires rejetées.

### Constats (7 octobre 2026)

- 4 174 paires : 2 004 avec Wikidata, 2 170 avec OSM.
- Avant revue : élément principal confirmé pour 1 849 notices, douteux pour 36,
  absent pour 8 ; emprise principale confirmée pour 1 354 notices, douteuse
  pour 22, absente pour 517.
- Revue : 68 décisions (55 `accept`, 5 `reject`, 8 `primary`). Les écarts de
  position viennent surtout de sites étendus (Louvre, Luxembourg), d'entourages
  de métro et de points mal placés dans l'une des sources.
- Après revue : 1 882 notices ont un élément Wikidata confirmé et 11 n'en ont
  pas ; 1 374 ont une emprise confirmée, 1 une emprise douteuse et 518 aucune.
- 217 paires secondaires restent douteuses ; elles ne sont pas utilisées.
- Deux monuments ont été déplacés : l'usine élévatrice des eaux (`PA00086588`),
  aujourd'hui au parc de la Villette, et l'entourage Guimard de l'ancienne
  station Barbès-Rochechouart (`PA00086750`), aujourd'hui avenue Secrétan. Pour
  le premier, le point Mérimée indique encore l'ancienne adresse.

## Bâtiments autour

Beaucoup d'immeubles protégés ne portent aucune étiquette OSM qui les relie à
leur notice. L'étape `nearby_buildings` leur cherche une emprise : le bâtiment
OSM dans lequel tombe leur point de référence.

### Règle

- **Notices visées** : les monuments protégés dont la dénomination principale
  désigne un bâtiment et qui n'ont ni emprise ni ligne OSM. Une liste de 37
  dénominations (`NOT_A_BUILDING` : station de métro, fontaine, tombeau, pont,
  passage couvert, jardin, cimetière, grand ensemble…) écarte les petits
  objets, les ouvrages linéaires, les espaces ouverts et les ensembles.
- **Recherche** : les bâtiments OSM (`building=*`) à moins de 30 m du point,
  demandés à Overpass par lots de 30 points.
- **Choix** : le bâtiment qui contient le point, le plus petit s'il y en a
  plusieurs. Si le point est dehors, le bâtiment le plus proche à moins de 15 m
  est noté (`match = nearest`) mais n'est pas retenu comme emprise.

### Évaluation

La règle est appliquée à 300 notices tirées au hasard (graine fixe) parmi les
1 283 monuments de type bâtiment dont l'emprise OSM est déjà connue, en partant
du point Mérimée. Le choix est correct si au moins la moitié du bâtiment choisi
est dans l'emprise connue.

| Cas | Notices | Bon bâtiment |
|---|---|---|
| le point est dans un bâtiment | 274 | 262, soit 96 % |
| le point est dehors, bâtiment le plus proche | 19 | 13, soit 68 % |
| aucun bâtiment à portée | 7 | |
| ensemble | 300 | 275, soit 92 % (± 3 points à 95 %) |

D'où la décision de ne retenir que le premier cas. Limite : les notices
évaluées sont celles qu'OSM relie déjà à leur notice ; rien ne garantit que les
autres, souvent des immeubles anonymes, se comportent de même. Le détail par
notice est dans `nearby_buildings_evaluation.csv`.

### Résultat (réponses du 7 octobre 2026)

- 356 notices visées : le point de 338 d'entre elles tombe dans un bâtiment,
  17 sont à côté d'un bâtiment et 1 n'en a aucun à portée.
- 24 bâtiments sont retenus pour plusieurs notices (53 notices), le plus
  souvent plusieurs boutiques protégées d'un même immeuble.
- Le serveur Overpass a renvoyé 32 erreurs pour 22 lots : il a fallu quatre
  exécutions, chacune reprenant la précédente.

### Colonnes de `nearby_buildings.parquet`

GeoParquet en WGS84, une ligne par notice visée ayant un bâtiment à portée :
`merimee_id`, `entity_id` (`way/123`), `match` (`contains` ou `nearest`),
`distance_m`, `building` (l'étiquette OSM) et `geometry`.

## Géométries des monuments

L'étape `geometry` donne à chaque notice un point de référence et une emprise.
Elle ne fait aucun appel réseau.

### Emprise

Par ordre de préférence :

| `footprint_source` | Origine | Notices |
|---|---|---|
| `osm_footprint` | fusion des emprises OSM confirmées par `resolve_entities`, y compris l'objet choisi par un relecteur | 1 374 |
| `osm_line` | lignes OSM confirmées (passages couverts, enceinte, canal), élargies de 3 m de chaque côté ; les relations de type rue ou pôle de transport sont exclues | 41 |
| `osm_nearby` | bâtiment OSM contenant le point de référence, trouvé par `nearby_buildings` | 338 |
| `buffer` | cercle de 10 m de rayon autour du point de référence | 140 |

Parmi les 1 878 monuments protégés, 1 749 (93 %) ont ainsi une emprise réelle
et 129 un cercle : surtout des entourages de métro, des fontaines et des
vestiges d'enceinte.

Les emprises issues d'OSM sont simplifiées avec une tolérance de 1 m, calculée
en Lambert-93. La précision d'un GPS de téléphone est de 5 m au mieux.

### Point de référence

| `point_source` | Règle | Notices |
|---|---|---|
| `osm_footprint` | point à l'intérieur de l'emprise principale | 1 374 |
| `osm_line` | point de la ligne le plus proche du point Mérimée | 41 |
| `osm_node` | nœud OSM portant `ref:mhs`, le plus proche du point Mérimée | 119 |
| `merimee` | point de la notice | 353 |
| `wikidata` | point de l'élément Wikidata principal | 6 |
| `manual` | coordonnées saisies par un relecteur | 0 |

Sans géométrie OSM pour arbitrer, deux points Mérimée et Wikidata distants de
plus de 100 m signalent une erreur dans l'une des sources : la notice est
marquée `point_doubtful`.

### Revue manuelle

`data/interim/geometries_to_review.csv` liste les monuments dont le point est
douteux, avec un lien vers la carte pour chacun des deux points. Les notices
sans protection en sont exclues.

Les choix sont consignés dans `review/geometry_overrides.csv`, versionné.
Colonnes : `merimee_id`, `use`, `lat`, `lon`, `note`.

| `use` | Effet |
|---|---|
| `merimee` | le point Mérimée est retenu |
| `wikidata` | le point de l'élément Wikidata principal est retenu |
| `manual` | les coordonnées `lat` et `lon` de la ligne sont retenues |

Un choix remplace le point de référence et lève le doute. Si l'emprise est un
cercle, il est tracé autour du point choisi.

### Colonnes de `geometries.parquet`

GeoParquet en WGS84 (EPSG:4326), une ligne par notice : `merimee_id`,
`ref_lat`, `ref_lon`, `point_source`, `footprint_source`, `footprint_objects`
(identifiants OSM utilisés, séparés par `;`), `footprint_area_m2`,
`point_gap_m` (écart entre les points Mérimée et Wikidata), `point_doubtful`,
`point_reviewed` et `geometry` (l'emprise).

### Constats (7 octobre 2026)

- 32 emprises sont en plusieurs morceaux. Le schéma du SPEC §5.3 prévoit un
  `polygon` : la table `monuments` utilise un `multipolygon`.
- La simplification ramène les emprises OSM liées de 51 222 à 21 101 sommets
  pour 1 % d'écart de surface ; l'ensemble des emprises pèse 35 566 sommets.
  Une emprise trouvée par `nearby_buildings` garde son tracé complet quand la
  simplification ferait sortir le point de référence.
- 17 notices avaient des points en désaccord. 12 ont été tranchées en
  géocodant l'adresse avec la Base Adresse Nationale : le point Mérimée était
  le bon 9 fois, le point Wikidata 3 fois. 4 ne sont pas des monuments. Il en
  reste une sans adresse pour trancher, le parc Montsouris (`PA00086633`).
- L'usine élévatrice des eaux (`PA00086588`) a été déplacée au parc de la
  Villette : son point Mérimée indique encore l'ancienne adresse.

## Visibilité depuis l'espace public

Un monument dont seul l'intérieur ou une façade sur cour est protégé ne peut pas
être photographié depuis la rue. L'étape `visibility` classe chaque monument
protégé en `visible`, `non_visible` ou `inconnu` à partir du texte qui décrit
la protection (`protection_desc`). Elle ne fait aucun appel réseau.

### Lecture du texte

Le texte est découpé en éléments protégés, aux points-virgules, aux points et
aux tirets qui séparent deux arrêtés. Les références cadastrales entre
parenthèses et la mention de l'arrêté sont retirées. Dans chaque élément,
l'étape repère :

- les **parties extérieures** : façade, toiture, élévation, couverture,
  devanture, enseigne, portail, entourage, balcon, clôture, porche, marquise,
  porte cochère, monumentale ou d'entrée, « porte sur… » ;
- les **parties intérieures** : escalier, rampe, cage, salon, salle, plafond,
  cheminée, boiserie, lambris, vestibule, cave, sous-sol, chambre, appartement,
  pièce, cabinet, décor, hall, foyer, bibliothèque, crypte, peinture, vitraux,
  mobilier, orgue, fresque…

Chaque partie extérieure reçoit le côté indiqué après elle :

| Indice (`evidence`) | Formulation | Exemple |
|---|---|---|
| `street` | sur rue, place, quai, boulevard, avenue, passage ; côté rue ; extérieure, principale, antérieure | « Façade sur rue » |
| `courtyard` | sur cour, jardin ou parc ; côté cour ; postérieure, au fond, entourant la cour | « Façades sur cour et sur jardin » |
| `open` | aucun côté indiqué | « Les façades » |
| `roof` | toiture sans côté indiqué : elle couvre aussi les ailes sur cour, elle ne dit rien | « Toitures » |
| `inside` | partie intérieure | « Escalier avec sa rampe » |
| `whole` | l'élément ne cite aucune partie, il nomme le monument | « Eglise », « La fontaine » |
| `unplaced` | vestige, reste, mascaron, bas-relief ou fragment dont le texte ne dit pas où il est | « Vestiges de l'enceinte » |

Précisions :

- Une façade « sur rue et sur cour » compte pour la rue : 115 monuments ne
  sont visibles que par cette règle.
- Deux parties reliées par « et » partagent le même côté (« façades et toitures
  sur cour »), et une « toiture correspondante » prend celui de la partie qui
  précède.
- Devantures, enseignes, portails, entourages de métro et portes cochères
  donnent sur la rue par nature, sauf mention contraire.
- Un nom suivi de deux-points n'est qu'un titre (« Les parties suivantes de
  l'hôtel … : les trois salons »). Un monument suivi d'ajouts compte en entier
  (« La cathédrale, y compris la crypte »).
- Un monument entier situé dans une cour (« Fontaine sise dans la cour ») ou le
  sol d'une cour ou d'un jardin vaut `courtyard`.

### Classes

La première condition remplie l'emporte. Les effectifs sont ceux des règles,
avant correction manuelle.

| Condition | `visibility` | `reason` | Notices |
|---|---|---|---|
| dénomination « carrière » | `non_visible` | `underground` | 2 |
| dénomination cimetière, jardin, parc, place ou square : un espace ouvert au public | `visible` | `public_grounds` | 21 |
| au moins une partie extérieure côté rue | `visible` | `outside_part_on_street` | 990 |
| au moins une partie extérieure sans côté indiqué | `visible` | `outside_part` | 326 |
| le monument est nommé en entier | `visible` | `whole_monument` | 356 |
| seulement des parties intérieures | `non_visible` | `inside_only` | 108 |
| seulement des éléments sur cour ou sur jardin | `non_visible` | `courtyard_only` | 28 |
| des parties intérieures et des éléments sur cour | `non_visible` | `inside_and_courtyard` | 21 |
| seulement un vestige non situé | `inconnu` | `unplaced_item` | 26 |
| seulement des toitures, ou pas de texte | `inconnu` | `roofs_only`, `no_text` | 0 |

Soit 1 693 `visible`, 159 `non_visible` et 26 `inconnu` pour les 1 878
monuments protégés. Les 15 notices sans protection ne sont pas classées.

### Évaluation

Deux échantillons de monuments, tirés au hasard avec une graine fixe, ont été
étiquetés à la main à partir du texte, du nom et de la dénomination, sans voir
la classe calculée. Ils sont dans `review/visibility_labels.csv`, versionné :
`merimee_id`, `sample`, `label`, `note`.

| `sample` | Notices | Rôle | Accord avec les règles |
|---|---|---|---|
| `dev` | 150 | a servi à ajuster les règles | 143, soit 95 %, à la première mesure ; 149 après ajustement |
| `test` | 100 | étiqueté une fois les règles figées ; ne doit jamais servir à les modifier | 98, soit 98 % (entre 93 % et 99 % à 95 %, intervalle de Wilson) |

La première mesure sur `dev` a conduit à trois ajustements : une toiture sans
côté ne compte plus, un vestige non situé donne `inconnu`, et des ailes
« entourant la cour » comptent pour la cour. Le chiffre de 149 est donc
optimiste ; seul celui de `test` mesure les règles.

Détail de l'échantillon `test` :

| Étiquette | Classé `visible` | Classé `non_visible` | Classé `inconnu` |
|---|---|---|---|
| `visible` (86) | 85 | 1 | 0 |
| `non_visible` (11) | 1 | 10 | 0 |
| `inconnu` (3) | 0 | 0 | 3 |

Les deux désaccords : l'hôpital Cochin (`PA00086616`), dont la dénomination
« carrière » masque une porte sur le boulevard, et des « pavillons intérieurs »
(`PA00088655`) lus comme de simples façades.

L'accord est mesuré sur la sortie des règles, avant toute correction manuelle.
Le détail par notice est dans `visibility_evaluation.csv`.

Limites :

- Les étiquettes jugent le texte, pas le lieu. Un hôtel protégé en entier est
  étiqueté et classé `visible` même s'il se trouve derrière un porche fermé.
  L'accord dit que les règles lisent le texte comme un lecteur attentif, pas
  que le monument se voit réellement depuis la rue.
- Les étiquettes ont été posées par Claude, qui a aussi écrit les règles.
  L'accord est sans doute un peu optimiste tant qu'une seconde personne ne les
  a pas relues.
- L'échantillon `test` ne contient que 11 `non_visible` et 3 `inconnu` : les
  taux par classe sont imprécis.

### Relecture de la classe non visible

Classer à tort un monument `non_visible` le retire du jeu. Les 159 notices que
les règles classent ainsi ont donc toutes été relues : 9 étaient visibles, soit
6 %. Presque toujours, un mot de la liste des parties intérieures désignait
autre chose : la bibliothèque Sainte-Geneviève (l'édifice), les ateliers de
décors de l'Opéra (leur nom), la cheminée d'une usine, des réclames pour une
peinture. L'Opéra Garnier était lu comme un décor intérieur à cause d'une
parenthèse jamais refermée dans la notice.

La classe `visible` est trop grande pour être relue en entier. Deux recherches
ciblées (les textes qui citent à la fois une rue et une cour ; les éléments
rares comptés comme un monument entier) y ont trouvé 3 notices en réalité
masquées et 2 indécidables. D'après l'échantillon `test`, 1 des 86 notices
classées `visible` l'était à tort.

Enfin, 2 des 26 `inconnu` se tranchaient à la lecture.

### Revue manuelle

`data/interim/visibility_to_review.csv` liste les monuments classés `inconnu`,
avec leur texte et le lien vers la notice. Il en reste 27, dont 20 tronçons de
l'enceinte de Philippe-Auguste : le texte ne dit pas s'ils sont dans une cour,
une cave ou sur la rue.

Les corrections sont consignées dans `review/visibility_overrides.csv`,
versionné. Colonnes : `merimee_id`, `visibility`, `note`. La classe indiquée
remplace celle des règles, `reason` vaut alors `reviewed`. Une correction qui
ne correspond à aucun monument protégé est signalée dans le journal.

Le fichier compte 18 corrections : 9 viennent de la relecture de la classe non
visible, 5 des recherches ciblées, 2 des désaccords relevés à l'étiquetage et 2
des `inconnu` tranchés. Elles font passer 11 monuments en `visible`, 4 en
`non_visible` et 3 en `inconnu`.

### Colonnes de `visibility.parquet`

Une ligne par monument protégé : `merimee_id`, `visibility`, `reason`,
`evidence` (les indices lus, dans l'ordre du texte : `facade: street;
escalier: inside`) et `reviewed`. `evidence` reste celui des règles même quand
la classe a été corrigée.

### Constats (8 octobre 2026)

- Après correction : 1 697 monuments `visible` (90 %), 154 `non_visible` (8 %)
  et 27 `inconnu` (1 %).
- Les 154 `non_visible` sont surtout des intérieurs : escaliers, décors de
  cafés et de boulangeries, salles de spectacle, caves.
- La protection d'un hôtel particulier « en totalité » ne dit rien de sa
  visibilité. C'est la principale source d'erreur restante, et le texte ne
  permet pas de la lever.

## Photos de référence (Wikimedia Commons)

L'étape `ingest_commons` liste les photos que Wikimedia Commons possède pour
chaque monument, lit leur auteur, leur licence, leur date et leurs dimensions,
puis retient celles qui peuvent servir de photo de référence : une photographie
récente de l'extérieur, assez grande, sous licence libre. Elle ne télécharge
aucune image : elle ne lit que des descriptions.

### Sources

- **Service** : API de Commons, <https://commons.wikimedia.org/w/api.php>.
  Chaque fichier a sa propre licence, conservée avec le nom de l'auteur.
- **Point de départ** : la catégorie Commons (P373) et l'image principale (P18)
  de l'élément Wikidata principal de chaque monument protégé.
- **Catégories données à la main** : `review/commons_overrides.csv`
  (`merimee_id`, `name`, `category`, `note`) remplace la catégorie de
  l'élément quand il n'en a pas ou qu'elle montre autre chose. Certaines
  notices ont un élément Wikidata à elles, celui du bâtiment, sans catégorie :
  l'Institut catholique, l'Institut Pasteur, le lycée Louis-le-Grand. Le lycée
  Henri-IV a l'élément de l'ancienne abbaye Sainte-Geneviève, dont la
  catégorie ne garde que des gravures. Ces 4 lieux n'avaient aucune photo de
  référence avant le 19 décembre 2026 : l'app ne pouvait les capturer qu'à
  30 m, après confirmation.
- **Fichiers lus**, dans cet ordre de préférence quand un fichier se trouve à
  plusieurs endroits :

| `source` | Origine |
|---|---|
| `main_image` | l'image principale de l'élément Wikidata |
| `category` | les fichiers rangés directement dans la catégorie du monument |
| `exterior_subcategory` | les fichiers des sous-catégories de vues extérieures (« Exterior of… », « Facade of… », « Entrances to… ») |
| `subcategory` | pour un monument qui garderait moins de 5 photos sans elles : les sous-catégories d'images distinguées (« Quality images of… ») et celles des adresses qui composent le monument (« 12 place Dauphine, Paris ») |

- **Sous-catégories** : un seul niveau. Celles dont le nom annonce un autre
  sujet (« Interior of… », « Historical images of… », « Events at… ») ne sont
  jamais lues, ni celles qui sont la catégorie d'un autre monument. Les autres
  ne sont pas lues non plus : on y trouve des répliques, des événements, les
  occupants de l'immeuble.
- **Limite** : les 500 premiers fichiers d'une catégorie.

### Requêtes

- Le client s'identifie par un en-tête `User-Agent` avec contact et envoie
  `maxlag=5` : un serveur occupé répond alors par une erreur « maxlag » et la
  requête est renvoyée après l'attente indiquée.
- Les requêtes se suivent une à une. Commons décrit 50 fichiers par réponse :
  les suivants arrivent dans les réponses d'après.
- Chaque réponse est ajoutée aussitôt à un fichier de `data/raw/commons/`, une
  ligne JSON par catégorie ou par fichier. Une exécution interrompue reprend
  donc où elle s'était arrêtée, et les suivantes ne redemandent que ce qui
  manque.

Options : `--offline` rejoue l'étape avec les seules réponses enregistrées ;
`--refresh` les oublie et redemande tout.

### Tri des fichiers

Un fichier est écarté pour la première raison rencontrée dans cet ordre :

| `reject_reason` | Règle |
|---|---|
| `format` | ce n'est pas un JPEG (PNG de plans et de logos, TIFF d'archives, vidéos, PDF) |
| `licence` | la licence n'est ni le domaine public, ni CC0, ni CC BY, ni CC BY-SA, ni une licence équivalente |
| `old` | l'image date d'avant 1950 : autre état du monument, gravure, photographie ancienne |
| `inside` | un mot annonce un intérieur : « intérieur », « escalier », « nef », « salle »… |
| `detail` | un mot annonce un détail : « détail », « plaque », « fenêtre », « balcon »… |
| `sculpture` | un mot annonce un élément sculpté : « statue », « mascaron », « bas-relief »… |
| `document` | un mot annonce un document : « plan », « gravure », « Musée Carnavalet », « Gallica »… |
| `other` | un mot annonce un autre sujet : « events », « travaux », « aerial »… |
| `small` | le petit côté de l'image fait moins de 640 px |

Sur 40 295 fichiers trouvés (39 530 distincts, 640 servant à plusieurs
monuments), 27 169 sont gardés. Les autres sont écartés pour : `old` 5 023,
`inside` 2 602, `document` 1 523, `detail` 1 509, `other` 1 124, `small` 584,
`format` 426, `sculpture` 305, `licence` 30.

Les mots sont cherchés dans le nom du fichier et, pour la plupart, dans ses
catégories, sans tenir compte des accents ni de la casse. Trois précautions :

- **Le nom dit le sujet, la catégorie non.** Les mots de détail et de sculpture
  ne comptent que dans le nom du fichier. En catégorie, ils décrivent souvent un
  élément que la photo contient seulement : « Windows in Paris » se trouve sur
  des photos de façades entières.
- **Un mot du nom du monument ne compte pas contre lui** : « salle » ne dit rien
  des photos de la salle Pleyel.
- **Le sujet même du monument non plus** : les mots d'intérieur ne s'appliquent
  pas à un passage couvert, ni les mots de sculpture à une fontaine, un
  monument ou un tombeau.

Les **stations de métro** suivent une règle à part. Leur catégorie Commons
couvre toute la station (quais, couloirs, guichets) alors que seuls les
entourages et édicules d'entrée sont protégés : une photo n'est gardée que si
son nom ou ses catégories citent une entrée (« accès », « entrance »,
« édicule », « Guimard »…).

### Sélection

Les photos gardées d'un monument sont classées (`rank`), et les 15 premières
sont sélectionnées (`selected`) :

1. l'image principale de l'élément Wikidata ;
2. les photos distinguées par Commons (image de qualité, image remarquable) ;
3. les autres, en alternant les séances — un auteur, une année — de la plus
   récente à la plus ancienne : deux photos d'une même séance montrent plus
   souvent le même angle sous la même lumière.

Le classement sélectionne 11 983 photos : 8 860 viennent de la catégorie,
1 686 sont des images principales, 1 180 viennent d'une sous-catégorie de vues
extérieures et 257 d'une sous-catégorie de secours.

### Évaluation

Le tri ne lit que des mots : pour savoir ce qu'il vaut, il faut regarder les
images. 445 vignettes ont été regardées par planches de 20, sans connaître la
décision du tri, et étiquetées `ok` (vue de l'extérieur du monument, à l'échelle
du bâtiment), `inside`, `detail`, `document` ou `other`. Quand l'image seule ne
suffisait pas (cette fontaine est-elle le monument ?), le nom du fichier et la
notice ont été consultés. Les étiquettes sont dans `review/commons_labels.csv`,
versionné : `merimee_id`, `title`, `sample`, `label`, `note`. Toutes les
photos viennent de monuments classés `visible`.

| `sample` | Photos | Rôle | Résultat |
|---|---|---|---|
| `dev` | 285 | deux lots qui ont servi à ajuster les règles : 100 photos sélectionnées et 60 écartées, puis 25 photos sélectionnées par source | 182 bonnes vues sur les 220 photos encore gardées, soit 83 % : chiffre optimiste |
| `test` | 160 | tiré une fois les règles figées, parmi les photos jamais regardées : 100 sélectionnées et 60 écartées pour leur sujet | **75 photos sélectionnées sur 100 sont de bonnes vues** (entre 66 % et 83 % à 95 %) ; 55 des 60 mises à l'écart sont justifiées (entre 82 % et 96 %) |

Les deux lots `dev` ont conduit à trois ajustements : les mots de détail et de
sculpture ne comptent plus que dans le nom du fichier (ils écartaient à tort 11
bonnes photos sur 26), la règle des stations de métro, et la restriction des
sous-catégories de secours.

La mesure a été faite avec un seuil de taille à 1 000 px, abaissé ensuite à
640 px (voir les constats). La décision ne change pour aucune des 160 photos
de `test` ; les photos de 640 à 999 px n'en faisaient pas partie. Dans `dev`,
5 des 6 photos de cette taille sont de bonnes vues.

Détail de l'échantillon `test` :

- Les 25 photos sélectionnées à tort montrent un détail (11), un intérieur (6),
  un autre sujet (6) ou un document (2). Aucun mot de leur nom ni de leurs
  catégories ne le dit.
- Par source : les 15 images principales sont toutes bonnes, contre 53 des 75
  photos de catégorie et 6 des 8 photos de sous-catégories extérieures. Sur
  l'ensemble des photos étiquetées, 56 images principales sur 57 sont bonnes.
- Par rang : 16 bonnes vues sur 17 au rang 1, 29 sur 35 aux rangs 2 à 5, 28 sur
  46 aux rangs 6 à 15. Les premières photos sont les plus sûres.

Limites :

- Un quart des photos sélectionnées ne conviennent pas, et les mots ne
  permettent pas de faire mieux. Le tri fin demande de regarder l'image : il
  pourra se faire à l'étape des embeddings, quand les images seront
  téléchargées et qu'un modèle de vision sera disponible.
- `ok` dit que la photo montre l'extérieur d'un bâtiment, pas que c'est le bon :
  une catégorie peut contenir la photo d'un immeuble voisin.
- Les étiquettes ont été posées par Claude, qui a aussi écrit les règles, sur
  des vignettes de 500 px. Les cas limites sont notés (une porte cochère cadrée
  serré compte pour une bonne vue).
- Les intervalles sont larges : 100 photos sélectionnées, 60 écartées.

Le détail par photo est dans `data/interim/commons_evaluation.csv`. Les 23
planches regardées et leur index (`index.csv`, avec le lien de chaque photo)
sont conservés hors git dans `data/raw/commons/evaluation/`.

### Colonnes de `commons_files.parquet`

Une ligne par monument et par fichier trouvé pour lui, gardé ou non :

| Colonne | Type | Contenu |
|---|---|---|
| `merimee_id` | texte | notice du monument |
| `title` | texte | titre du fichier sur Commons (`File:…`) |
| `source` | texte | où le fichier a été trouvé, voir plus haut |
| `category` | texte | la catégorie ou sous-catégorie qui le contient, vide pour une image principale |
| `page_url` | texte | page du fichier, à citer comme source |
| `thumb_url` | texte | vignette de 960 px de large |
| `width`, `height` | entiers | dimensions de l'original |
| `mime` | texte | type du fichier |
| `author` | texte | auteur à créditer : le nom déclaré, en texte brut, lu dans la notice quand le champ en contient une |
| `uploader` | texte | compte qui a versé le fichier |
| `licence`, `licence_url` | texte | nom court de la licence et lien vers son texte |
| `year` | entier | année de la prise de vue, lue dans la date déclarée |
| `camera_lat`, `camera_lon` | réels | position de l'appareil, quand elle est déclarée |
| `reject_reason` | texte | raison de l'écarter, vide si le fichier est gardé |
| `rank` | entier | rang parmi les fichiers gardés du monument |
| `selected` | booléen | vrai pour les 15 premiers rangs |

`commons_categories.parquet` donne, pour chaque catégorie de monument, le
nombre de fichiers (`files`) et de sous-catégories (`subcats`) qu'elle
contient. Il servira au score de rareté.

### Constats (réponses du 8 octobre 2026)

- **Couverture** : 1 796 monuments sur 1 878 ont au moins une photo
  sélectionnée. Parmi les 1 697 monuments visibles depuis la rue :

| Photos sélectionnées | Monuments visibles |
|---|---|
| 0 | 55 (3 %) |
| 1 à 4 | 804 (47 %) |
| 5 à 14 | 428 (25 %) |
| 15 | 410 (24 %) |

- **L'objectif du SPEC n'est pas atteignable** : moins d'un monument visible
  sur deux (49 %) a 5 photos, la médiane est de 4. Commons a beaucoup de photos
  des monuments connus et une ou deux de la plupart des immeubles protégés.
- **Métro** : 44 des 68 stations protégées ont des photos de leurs entrées, 35
  en ont au moins 5 ; 24 n'en ont aucune.
- **Licences de la sélection** : CC BY-SA 78 %, CC BY 17 %, domaine public ou
  CC0 5 %. Presque toutes demandent de citer l'auteur : la sélection en compte
  1 459.
- **Nom à créditer** : quelques photographes remplissent le champ « auteur »
  avec toute une notice (« Thank you to indicate this credit line next to the
  image in case of reuse: Credit: Polymagou - CC BY-SA… », jusqu'à 1 041
  caractères). Trois familles de notices sont reconnues — la ligne de crédit
  demandée, « This photograph was taken by… », « No machine-readable author
  provided. … assumed » — ainsi que les fichiers venus d'une Wikipédia (« The
  original uploader was… ») ; le nom en est extrait. 345 fichiers sont
  concernés, dont 141 de la sélection, pour 39 notices différentes, toutes
  relues. Le classement des photos continue de se faire sur le champ tel qu'il
  est déclaré : la sélection ne change pas. Les autres auteurs sont gardés
  tels quels, même longs (« Jules, Louis et Henri Séeberger © Reproduction
  Philippe Berthé / CMN »).
- **Taille** : le seuil était d'abord de 1 000 px. Il écartait 1 492 fichiers,
  souvent de bonnes photos (6 sur 7 dans le premier lot regardé). À 640 px,
  assez pour un modèle qui lit des images de 224 px, 908 fichiers de plus sont
  gardés et 10 monuments visibles gagnent leur première photo (décision du
  8 octobre 2026).
- **Position de l'appareil** : déclarée pour la moitié des photos
  sélectionnées, mais sans usage pour le tri. Comparée à l'emprise du monument,
  elle ne distingue pas les bonnes vues : beaucoup de contributeurs indiquent
  la position du bâtiment, pas la leur.
- **Piège de l'API** : pour un fichier téléversé plusieurs fois, Commons
  propose de « continuer » vers ses anciennes versions (`iistart`). Suivre
  cette piste remplace la description courante par celle d'une version
  archivée, ou tourne en rond. L'étape ne suit que la continuation des
  fichiers (`iicontinue`).

## Sélection des monuments montrés

La base recense tous les immeubles protégés : 1 878 à Paris, dont une
majorité d'immeubles d'habitation sans nom (« Immeuble, 45 rue Saint-Merri »)
devant lesquels un promeneur ne s'arrête pas. L'étape `selection` choisit ceux
que l'app montre, en se demandant : en passant devant, aurait-on envie d'en
savoir plus ? (décisions du 11 octobre 2026)

### 1. Les candidats : un article dans Wikipédia

Un monument est candidat quand quelqu'un a jugé qu'il méritait un article dans
Wikipédia en français :

1. l'objet Wikidata de sa notice a un article ;
2. ou il a un nom propre et l'article porte sur ce qui l'occupe ou le
   contient. L'article d'un lycée ou d'un musée est rattaché à
   l'établissement, pas au bâtiment que la notice protège : Wikidata dit que le
   bâtiment est « occupé par » lui (P466) ou en « fait partie » (P361), ou que
   l'établissement y a son « siège » (P159), son « lieu » (P276), ou le
   « comprend » (P527). Quand plusieurs articles se présentent, celui dont le
   sujet a le plus de liens entre sites est retenu. C'est ainsi que sont
   retrouvés le lycée Louis-le-Grand, le musée d'Orsay, l'Institut Pasteur,
   l'hôtel Carnavalet ou l'église Saint-Germain-des-Prés.

Le nom propre est exigé dans le second cas parce qu'un immeuble anonyme ne
devient pas intéressant du fait de son locataire (« Zara », « Marriott »).

Les **stations de métro** sont écartées quel que soit leur article
(`EXCLUDED_KINDS`) : les 68 notices protègent leurs entrées, toutes semblables.

Il reste 833 candidats : 766 par leur article, 67 par celui d'un voisin.

### 2. Le classement : lectures et langues

Les candidats sont classés par deux mesures de la curiosité qu'ils suscitent :

- **les lectures de l'article sur un an**, d'octobre 2025 à septembre 2026,
  par des personnes et non des robots (API des statistiques de Wikimedia) :
  de 497 390 pour la tour Eiffel à moins de 100, médiane 3 418 ;
- **le nombre de sites qui ont un article sur le sujet** (`wikibase:sitelinks`),
  proche du nombre de langues : 191 pour la tour Eiffel, 1 ou 2 pour un
  article qui n'existe qu'en français.

Le score est la moyenne des deux places du monument parmi les candidats,
chacune de 0 (le dernier) à 1 (le premier). Les ex æquo sont départagés par
l'identifiant, pour que l'ordre ne change pas d'une exécution à l'autre.

Le nombre de photos sur Commons a été écarté comme mesure : un lieu connu peut
n'avoir aucune photo dans sa catégorie.

### 3. La coupe

L'app montre les candidats jusqu'à la 350e place (`LAST_RANK_SHOWN`), à deux
conditions :

- **on peut se tenir devant** (voir « Niveaux de préparation ») : les vestiges
  que rien ne situe et la carrière souterraine n'ont pas leur place sur une
  carte faite pour se promener ;
- **aucune décision à la main ne les cache.**
  `review/selection_overrides.csv` (`merimee_id`, `name`, `decision`, `note`)
  montre (`show`) ou cache (`hide`) un monument quelle que soit sa place.

La coupe a été choisie sur pièces : à la 200e place, on perdait l'église
Saint-Louis-en-l'Île, l'hôtel de Cluny, la Cigale ; à la 500e, il restait 100
hôtels particuliers, pour beaucoup inconnus. La 350e place correspond à
environ 2 000 lectures par an.

### Résultat

| | Monuments |
|---|---|
| **montrés** | **323** |
| trop peu connus (au-delà de la 350e place) | 479 |
| sans article | 977 |
| d'un genre écarté (stations de métro) | 68 |
| on ne peut pas se tenir devant | 24 |
| cachés à la main | 7 |
| total | 1 878 |

Parmi les 323 : 53 églises, 42 hôtels particuliers, 30 théâtres, 10
immeubles, pour 77 genres différents. Tous sont capturables.

### Limites

- **Un monument hérite de la notoriété de son occupant.** C'est juste pour un
  lycée ou un musée, faux pour un bâtiment parmi d'autres d'une grande
  institution : le presbytère de Notre-Dame se classait 3e grâce à l'article
  de la cathédrale, deux bâtiments 5e et 6e grâce à celui de Sciences Po. Les
  sept cas repérés dans les 350 premiers sont cachés à la main.
- **Des monuments connus restent sans article** quand Wikidata ne fait aucun
  lien : l'ancienne École polytechnique, les hôtels de Rohan et Soubise
  (Archives nationales), le pavillon de la Reine, l'Institut national des
  jeunes aveugles. Ils se rattrapent par une décision `show`.
- **Les lectures suivent l'actualité** : le Bataclan est 19e.
- **Rien n'est supprimé** : `selection.parquet` garde une ligne par monument
  (`shown`, `reason`, `left_out`, `article`, `views`, `languages`, `score`,
  `rank`) ; les autres tables et la base Postgres conservent les 1 878
  monuments. Seul le fichier de l'app est filtré.

`data/interim/selection_ranking.csv` donne le classement des 833 candidats
avec leur nom, pour le relire. Les réponses des services sont conservées dans
`data/raw/wikidata/neighbours.json` et `data/raw/wikipedia/pageviews.json` ;
`--offline` les rejoue.

## Lieux non protégés

La base Mérimée ne contient que ce que l'État protège. La tour Montparnasse,
le Centre Pompidou ou le Moulin Rouge n'y sont pas, alors qu'on se pose des
questions en passant devant. Le SPEC laissait la question ouverte (§11) ; il a
été décidé le 12 octobre 2026 de les ajouter. Deux étapes s'en chargent.

### `landmarks` : les candidats

L'étape demande à Wikidata les lieux de Paris (propriété P131, à travers les
arrondissements et les quartiers) qui ont des coordonnées, un article dans
Wikipédia en français, au moins 4 liens entre sites, et pas de notice de
monument protégé : 1 950 lieux.

> La propriété P380 porte aussi les identifiants du label « Architecture
> contemporaine remarquable », qui commencent par `ACR` et ne protègent rien.
> Écarter tout ce qui a une valeur P380 faisait disparaître l'Opéra Bastille,
> la Cité des sciences ou le musée du quai Branly : seuls les identifiants en
> `PA` sont écartés.

Chaque lieu est mesuré comme un monument (lectures de l'article sur un an,
nombre de sites) et placé sur l'échelle des monuments : il est assez connu
s'il fait au moins le score du 350e, le dernier montré. L'étape propose
ensuite de le garder ou non, avec la première raison de l'écarter :

| Raison | Lieux |
|---|---|
| pas un lieu devant lequel se tenir (arrondissement, rue, station, événement, organisation, école) | 939 |
| trop peu connu | 349 |
| déjà sur la carte : dans un monument montré, ou à moins de 20 m | 157 |
| espace vert (parc, bois, cimetière), où viser n'a guère de sens | 107 |
| disparu (date de fin P576) | 58 |
| **proposé** | **340** |

Ces règles dégrossissent, elles ne décident pas : parmi les 340, il reste des
gares de RER, des bâtiments disparus sans date de fin, des ministères, une
vingtaine de ponts. `data/interim/landmark_candidates.csv` donne la liste, le
plus connu d'abord, pour la relire.

### La relecture : `review/landmarks.csv`

Un lieu n'entre dans l'app que si ce fichier le garde. Colonnes : `qid`,
`name`, `title` (le nom affiché), `kind` (son genre), `group`, `decision`
(`keep` ou `drop`), `reach_m` (la distance de capture, 0 pour celle du GPS),
`osm` (les objets d'OpenStreetMap qui dessinent le lieu, écrits
`way/123 relation/45`, quand la carte ne le relie pas à Wikidata), `photos`
(les fichiers de Commons à montrer en premier, écrits
`Premier.jpg | Deuxième.jpg`) et `note`.

71 lieux sont gardés, relus un par un : 16 tours et bâtiments modernes, 10
stades et grandes salles, 7 musées, 17 cabarets, cafés et magasins célèbres,
9 places, 12 curiosités et repères. Ont été laissés de côté ce qui est déjà
sur la carte sous un autre nom (musée du Louvre, Catacombes, place de la
Bastille), ce qui a disparu, les ponts non protégés, les palaces, les gares
de RER, les hôpitaux et les ministères.

### `landmark_places` : contour, faits et photos

Pour chaque lieu gardé :

- **le contour** vient des objets d'OpenStreetMap étiquetés `wikidata=Q…` et
  de ceux que la relecture nomme : leurs surfaces réunies ; à défaut leurs
  lignes, élargies de 3 m ; à défaut un cercle de 10 m autour du point ;
- **l'arrondissement** est celui dont la limite, dans OpenStreetMap, contient
  le centre du contour ;
- **le siècle et les architectes** viennent de Wikidata (P571, P84) ;
- **les photos** sont cherchées et filtrées par les fonctions de l'étape 7,
  dans la catégorie Commons du lieu, puis rangées autrement (voir plus bas).

Sur les 71 lieux, 64 ont une surface, 3 une ligne (deux places et la fontaine
Stravinsky) et 4 un cercle : le point zéro, le zouave du pont de l'Alma, le mur
des je t'aime et le bouquet de tulipes, qui sont des points.

> OpenStreetMap ne connaît un café ou un cabaret que comme un point, et relie
> la BnF, la maison de l'UNESCO et les tours Duo à un autre élément de
> Wikidata, ou à aucun. Sans la colonne `osm`, 20 lieux n'avaient qu'un cercle,
> dont la BnF. Pour 16 d'entre eux la relecture nomme le bâtiment : celui qui
> contient le point du café, ou l'emprise du site. Un objet nommé que la carte
> n'a plus arrête l'étape.

> Wikidata ne situe la Philharmonie et le stade Jean-Bouin que « à Paris » :
> l'arrondissement lu dans P131 manquait. Les limites des arrondissements le
> donnent pour tous, y compris une place à cheval sur plusieurs, rangée dans
> celui où tombe son centre.

#### L'ordre des photos

La catégorie Commons d'un monument contient des photos d'un bâtiment. Celle
d'un stade, d'une salle de concert ou d'une tour contient aussi des matchs, des
invités et des vues prises d'en haut : avec l'ordre de l'étape 7, la première
photo de la tour Montparnasse était celle de sa terrasse, et celle du Centre
Pompidou une file d'attente. L'étape range donc les photos gardées ainsi :

1. celles que la relecture nomme, dans son ordre ;
2. l'image que Wikidata donne au lieu ;
3. les fichiers dont le nom contient un nom du lieu (son titre, son nom dans
   Wikidata, le titre de son article, sa catégorie Commons), sans tenir compte
   des accents ni des mots courants ;
4. les autres.

Dans chaque groupe, l'ordre de l'étape 7 est conservé. Une photo nommée par la
relecture a été regardée : ce que l'étape 7 lui reprochait pour son sujet (une
vue de loin, un détail) ne compte plus. Son format et sa licence comptent
toujours, et une photo nommée qui n'est pas trouvée arrête l'étape.

13 lieux ont des photos nommées, choisies en les regardant : la tour
Montparnasse, le Centre Pompidou, la Fondation Louis-Vuitton, l'Opéra Bastille,
la Philharmonie, le Zénith, la Géode, la Cinémathèque, le Palais des congrès,
le Parc des Princes, l'Arena Porte de la Chapelle, le Crazy Horse et l'Hôtel
Drouot.

> Limite : les photos n'ont été regardées que là où l'ordre commençait mal.
> Ailleurs la première est l'image de Wikidata, non vérifiée, et les deuxième
> et troisième restent inégales pour une dizaine de salles, de stades et de
> musées dont la catégorie Commons contient surtout des événements (Géode,
> Roland-Garros, musée Bourdelle, Parc des expositions).

`landmarks.parquet` a une ligne par lieu avec son contour ;
`landmark_files.parquet` a les colonnes de `commons_files.parquet`, la colonne
`merimee_id` portant ici l'identifiant Wikidata. `--offline` rejoue les
réponses conservées dans `data/raw/`.

Ces lieux ne sont pas chargés dans Postgres pour l'instant : la table
`monuments` exige un numéro de notice.

## Rareté

L'étape `rarity` (SPEC §5.5) mesure à quel point chaque lieu de l'app est
connu, et retourne la mesure : un lieu que peu de gens connaissent rapporte
plus de points qu'un lieu célèbre, ce qui pousse à sortir des sentiers battus
(décisions du 18 octobre 2026).

### Mesure

La notoriété est celle qui a servi à choisir les monuments montrés (voir
« Sélection des monuments montrés ») : les lectures de l'article de Wikipédia
en français sur un an et le nombre de langues qui en ont un, chacune changée
en place parmi les lieux, de 0 à 1, puis la moyenne des deux. Elle est
recalculée parmi les 339 lieux de l'app, monuments et lieux non protégés
ensemble, pour que les paliers se partagent ces lieux-là. `rarity_score` vaut
1 moins la notoriété. Les ex æquo sont départagés par la clé (la référence
Mérimée, ou l'élément Wikidata), pour que les paliers ne changent pas d'une
exécution à l'autre.

Le nombre de photos sur Commons reste écarté, comme pour la sélection ; la
présence dans des guides, facultative dans le SPEC, n'est pas mesurée.

### Paliers et points

| Palier | Part | Lieux | Lectures de l'article sur un an | Points |
|---|---|---|---|---|
| `commun` | 40 % | 158 | 12 127 à 497 390 | 10 |
| `peu_commun` | 30 % | 118 | 3 072 à 115 849 | 25 |
| `rare` | 20 % | 79 | 2 062 à 16 855 | 50 |
| `légendaire` | 10 % | 39 | 2 116 à 7 989 | 100 |

Les lectures se chevauchent d'un palier à l'autre parce que les langues
comptent autant : Le Palace, lu 33 801 fois mais dans 5 langues, est peu
commun. Les points sont fixés dans l'app
(`apps/mobile/src/features/game/rarity.ts`) et enregistrés avec chaque
capture : un nouveau calcul de la rareté ne change pas ce qu'un joueur a déjà
gagné.

### Vérification à la main

`data/interim/rarity_ranking.csv` donne tous les lieux, du plus connu au moins
connu. Relu le 18 octobre 2026 :

- en tête viennent la tour Eiffel, Notre-Dame, l'Arc de Triomphe et le
  Père-Lachaise ;
- les 39 légendaires sont surtout des hôtels particuliers (hôtel d'Aumont,
  hôtel Lamoignon), des églises de quartier (Sainte-Marguerite,
  Saint-Christophe-de-Javel) et des ministères installés dans d'anciens
  hôtels : ce que le jeu veut faire découvrir ;
- quelques lieux sont plus fréquentés que leur article ne le dit : la vigne de
  Montmartre, légendaire, est sur un parcours touristique. À surveiller ; une
  décision à la main viendra si les essais le demandent.

### Colonnes de `rarity.parquet`

| Colonne | Type | Contenu |
|---|---|---|
| `key` | texte | référence Mérimée, ou élément Wikidata d'un lieu sans notice |
| `name` | texte | nom de la notice, ou titre du lieu |
| `views`, `languages` | entiers | lectures de l'article sur un an, nombre de langues |
| `notoriety` | réel | de 0 à 1, 1 pour le plus connu |
| `rarity_score` | réel | 1 moins la notoriété |
| `rank` | entier | 1 pour le plus connu |
| `rarity_tier` | texte | `commun`, `peu_commun`, `rare` ou `légendaire` |

## Séries

Le SPEC (§2) donne aux joueurs des séries thématiques à compléter, en plus des
arrondissements : les ponts, les passages couverts… (décisions du 18 octobre
2026).

### Règle

Une série réunit les lieux de l'app dont le genre est parmi ceux qu'elle
liste, et, si elle en nomme, dans ses arrondissements. Le genre est celui que
l'app affiche : la première dénomination de la notice, ou le genre d'un lieu
non protégé. Un lieu peut être dans plusieurs séries (un hôtel du Marais est
aussi un hôtel particulier), ou dans aucune.

- `review/series.csv` décrit les séries, dans l'ordre où l'app les montre :
  `slug` (l'identifiant), `name`, `description` (une phrase, affichée en tête
  de la série), `categories` (les genres, séparés par `;`) et
  `arrondissements` (vide pour tout Paris).
- `review/series_overrides.csv` (`slug`, `key`, `name`, `decision`, `note`)
  ajoute (`add`) ou retire (`remove`) un lieu que son genre range mal. `key`
  est la référence Mérimée, ou l'élément Wikidata d'un lieu sans notice. Les
  temples de l'Oratoire et des Billettes, que leur notice range parmi les
  couvents, passent ainsi avec les synagogues, temples et mosquée.

`data/interim/series_review.csv` donne chaque lieu avec ses séries, ceux qui
n'en ont aucune en premier, pour relire la règle.

### Résultat (18 octobre 2026)

21 séries, de 4 lieux (Cimetières) à 64 (Églises), 335 appartenances. 320 des
394 lieux sont dans au moins une série ; les 74 autres sont surtout des
immeubles (10), des maisons (7), des palais (5), des hôtels de voyageurs (4),
des marchés et des prisons (3 chacun).

### Dans l'app

La progression par arrondissement vient de la colonne `arrondissement` de
`monuments`, celle par série des tables `series` et `monument_series`. Seuls
comptent les lieux qui peuvent être capturés (`readiness` autre que
`not_ready`).

## Noms courts

Les notices nomment les lieux longuement : « Ancienne église Sainte-Geneviève,
devenue Le Panthéon ». L'app montre le nom qu'emploierait un passant
(décision du 17 novembre 2026). L'étape `short_titles` en propose un par lieu :

- **`wikipedia`** : le titre de l'article qui parle du lieu, sans les mots
  entre parenthèses (« Musée Picasso (Paris) ») ni « de Paris » à la fin,
  sauf s'il ne resterait qu'un mot (« Théâtre de Paris » garde son nom) ;
- **`wikidata`** : le libellé de l'élément Wikidata, avec une majuscule, quand
  plusieurs lieux partagent un article ;
- **`notice`** : sinon, le nom de la notice coupé avant ce que le lieu a été,
  est devenu ou s'appelle aussi (« actuellement », « anciennement »,
  « devenu », « dit », « ou ») ;
- **`landmark`** : un lieu non protégé garde le titre de sa revue
  (`review/landmarks.csv`).

`review/short_titles.csv` (`key`, `name`, `article`, `proposal`, `rule`,
`short_title`) se relit à la main : on corrige `short_title`. `key` est la
référence Mérimée, ou l'élément Wikidata d'un lieu sans notice. Relancer
l'étape ne change jamais un `short_title` déjà présent : elle ajoute les lieux
nouvellement montrés, retire ceux qui ne le sont plus et rafraîchit les autres
colonnes. `export_bundle` lit ce fichier.

### Premières propositions (17 novembre 2026)

394 noms : 316 tirés de Wikipédia, 7 de Wikidata, 71 titres de lieux non
protégés ; 84 titres de plus de 40 caractères avant, aucun au-delà de 46
après. Quatre noms corrigés d'emblée (« Hôtel du Petit-Sully », « Abbaye de
Saint-Germain-des-Prés », « Musée Guimet », « Théâtre de la Ville ») ; les
deux pavillons de la barrière du Trône partagent encore leur nom, comme dans
leurs notices. Le reste attend une relecture.

## Chargement dans Postgres

L'étape `load_postgres` remplit les tables `monuments` et `reference_images`,
créées par les migrations de `supabase/migrations/`. C'est la moitié « base de
données » de l'étape 11 du SPEC ; le bundle SQLite de l'app viendra avec elle.

### Mode d'emploi

```bash
supabase start                 # depuis la racine du dépôt : démarre la base locale
supabase migration up          # applique les migrations qui manquent
cd pipeline
uv run python -m lutece_pipeline.load_postgres
```

Pour charger une autre base, donner son adresse dans la variable
d'environnement `LUTECE_DATABASE_URL`. Elle contient un mot de passe : ne pas
l'écrire dans un fichier versionné. Le journal l'affiche sans le mot de passe.

### Ce que fait un chargement

- **Une transaction** : tout est écrit, ou rien.
- **Rejouable** : l'identifiant d'un monument est calculé à partir de sa
  référence Mérimée, celui d'une photo à partir du monument et du nom du
  fichier. Un second chargement met donc à jour les mêmes lignes, et les
  captures des joueurs pourront pointer vers un monument sans risque.
- **Ce qui est conservé** : les colonnes que les étapes suivantes rempliront
  (rareté, fiches, empreinte d'image) et les photos apportées par les joueurs.
- **Ce qui est retiré** : les photos que le pipeline ne sélectionne plus.
- **Un monument sorti du pipeline** est compté dans le journal mais pas
  supprimé.

### Contenu des tables

| Colonne de `monuments` | Origine |
|---|---|
| `id` | calculé à partir de `merimee_id` |
| `merimee_id`, `name`, `address`, `arrondissement`, `protection`, `protection_desc` | notice Mérimée |
| `category` | première dénomination de la notice |
| `period_start` | siècle de construction : 17 pour le XVIIe siècle |
| `architects` | ceux de la notice, à défaut ceux de Wikidata |
| `wikidata_qid` | élément principal retenu par `resolve_entities` |
| `osm_id` | premier objet OpenStreetMap de l'emprise (`way/123`) |
| `location`, `footprint`, `footprint_source` | `geometries.parquet` ; un cercle de 10 m quand `footprint_source` vaut `buffer` |
| `visibility` | `visibility.parquet` |
| `sources` | les bases d'où vient le monument, avec lien et licence |
| `data_version` | numéro du chargement |
| `rarity_score`, `rarity_tier` | vides : la rareté n'est encore que dans le fichier embarqué |
| `summary_fr`, `story_fr` | vides : étapes à venir |

`reference_images` contient les photos sélectionnées par `ingest_commons` :
`source_url` (la page du fichier, à créditer), `thumb_url`, `author`,
`licence`, `licence_url`, `rank`. `embedding` reste vide jusqu'à l'étape des
embeddings.

Les deux tables sont en lecture publique et protégées en écriture par la
sécurité au niveau des lignes : seul le pipeline, connecté comme
administrateur, les modifie.

### Résultat (base locale, 8 octobre 2026)

- 1 878 monuments et 11 983 photos chargés en 3 secondes ; un second
  chargement ne change rien.
- Tous les monuments ont un point et une emprise valide ; 1 829 ont une
  adresse, 813 un architecte.
- Autour d'un point du parvis de Notre-Dame, la recherche à 150 m que fera
  l'app renvoie la cathédrale (19 m), l'Hôtel-Dieu (35 m), le presbytère
  (59 m) et un ancien débit de boisson (134 m), en passant par l'index
  spatial.

### Tests

Un test charge deux monuments fictifs dans la base locale, à l'intérieur d'une
transaction qu'il annule : la base n'est pas modifiée. Il est ignoré quand la
base locale ne tourne pas.

## Fichier embarqué dans l'app

L'app fonctionne hors ligne : tout ce qu'elle affiche des monuments vient d'un
fichier SQLite que l'étape `export_bundle` écrit dans ses ressources,
`apps/mobile/assets/data/lutece.db`. C'est la moitié « app » de l'étape 11 du
SPEC. Le fichier pèse 3,3 Mo et il est versionné : l'app se compile sans
relancer le pipeline.

L'étape copie aussi dans les ressources de l'app le modèle d'image qui a
calculé les vecteurs des photos de référence,
`apps/mobile/assets/models/dinov2-small-int8.onnx` (22,5 Mo, versionné lui
aussi) : l'app et ses vecteurs viennent du même modèle. `bundle.json` donne la
version du contenu, les effectifs et les 12 premiers caractères de l'empreinte
SHA-256 du modèle.

### Contenu

| Table | Lignes | Contenu |
|---|---|---|
| `monuments` | 339 | une ligne par monument que la sélection garde (293) et par lieu non protégé (46) |
| `photos` | 988 | les 3 premières photos sélectionnées de chacun, hors photos écartées (voir « Photos écartées »), avec auteur et licence |
| `reference_vectors` | 3 881 | le vecteur de chaque photo de référence gardée, sur 8 bits (voir ci-dessous) |
| `series` | 21 | les séries, dans l'ordre où l'app les montre (voir « Séries ») |
| `monument_series` | 335 | les lieux de chaque série |
| `meta` | 5 | version du contenu et effectifs |

Colonnes de `monuments` : `id` (le même identifiant que dans Postgres),
`merimee_id`, `title`, `official_title`, `name`, `address`, `arrondissement`, `lat`, `lon`,
`min_lat`, `max_lat`, `min_lon`, `max_lon` (le cadre de l'emprise),
`footprint` (multipolygone GeoJSON en WGS84, 6 décimales), `footprint_source`,
`category`, `century`, `architects` (tableau JSON), `wikidata_qid`,
`wikipedia` (le titre de l'article), `protection`, `visibility`, `readiness`,
`capture_reach_m`, `photo_count`, `rarity_score` et `rarity_tier` (voir
« Rareté »).

Un lieu non protégé a une ligne comme un monument, sans `merimee_id`, sans
`protection` et sans `address`. Son identifiant est tiré de son identifiant
Wikidata, comme celui d'un monument l'est de sa notice.

- **`title`** est ce que l'app affiche : le nom court relu dans
  `review/short_titles.csv` (voir « Noms courts »). Un lieu absent de ce
  fichier garde le titre de sa notice.
- **`official_title`** est le titre de la notice : son nom, ou son genre suivi
  de sa première adresse quand il n'a pas de nom propre (« Immeuble, 12 rue
  Volta »). Les monuments qui portent le même titre reçoivent aussi leur
  adresse : trente immeubles s'appellent « Immeuble en bordure du
  Palais-Royal ». Vide pour un lieu non protégé. La même règle de l'adresse
  sépare deux lieux qui partagent un nom court.
- **`readiness`** reprend les niveaux du rapport de qualité : `ready`,
  `approximate`, `not_ready`.
- **`capture_reach_m`** est la distance, en mètres, jusqu'à laquelle on peut
  capturer le monument quelle que soit la précision du GPS (voir ci-dessous).

Colonnes de `reference_vectors` : `monument_id`, `rank` (le rang de la photo
parmi celles gardées : les trois premiers sont ceux de `photos`), `vector`
(384 octets signés) et `scale`, qui multiplié par les octets donne un vecteur
de longueur 1. Les vecteurs viennent du modèle `int8`, avec le cadrage
`crop` : ceux que le téléphone calculera. Les écrire sur 8 bits plutôt que
sur 32 ne change pas la mesure (89,7 % de bon lieu en premier dans les deux
cas) et divise leur poids par quatre, 1,6 Mo au lieu de 6,6. 387 lieux ont
des vecteurs ; les 7 autres n'ont pas de photo de référence.

### Distance de capture

Le SPEC (§6.1) retient les monuments dont l'emprise est à moins de
`clamp(2 × précision GPS, 100 m, 150 m)`. Avec un bon GPS, cela fait 100 m : trop
peu pour un monument qu'on photographie de loin, et impossible pour l'Arc de
Triomphe, dont le trottoir le plus proche est à plus de 100 m. L'app prend
donc la plus grande de deux distances : celle du SPEC, qu'elle calcule
elle-même, et `capture_reach_m`, qui vaut 0 sauf pour les monuments de
`review/capture_reach.csv` (`merimee_id`, `name`, `reach_m`, `note`) et pour
les lieux non protégés auxquels `review/landmarks.csv` en donne une : 1 500 m
pour la tour Montparnasse, 500 m pour les tours Duo et le Tribunal de Paris,
300 m pour la BnF, 150 à 200 m pour les stades, salles et musées isolés.

Ce fichier, tenu à la main, liste 27 monuments qu'on voit de loin, par-dessus
les toits ou au bout d'un espace dégagé : tour Eiffel 800 m, Hôtel des
Invalides 500 m, Notre-Dame, Panthéon et palais de Chaillot 400 m, Arc de
Triomphe, Sacré-Cœur, Opéra Garnier, Madeleine et École militaire 300 m,
palais du Luxembourg 250 m, puis des colonnes, tours, portes, églises et
palais devant une place ou un fleuve (150 à 200 m).

**La taille de l'emprise n'entre plus dans le calcul.** Du 10 au 12 octobre
2026, la distance valait au moins deux fois la longueur de l'emprise, jusqu'à
300 m. L'essai dans la rue l'a invalidée : depuis la rue Soufflot, le lycée
Saint-Louis, long de 128 m, se capturait à 254 m, derrière plusieurs pâtés de
maisons. Un bâtiment long n'est pas plus visible de loin qu'une maison ; 135
monuments sur 323 avaient ainsi une portée de plus de 150 m.

**Le minimum est passé de 50 à 100 m le 29 décembre 2026**, après un essai dans
la rue. Sur le parvis, à plus de 50 m de l'Hôtel-Dieu, l'app ne proposait que
Notre-Dame, qui se capture à 400 m ; le Tribunal de commerce ne se capturait pas
depuis l'autre rive (il a reçu 150 m dans la liste). Entre l'ancienne distance et
la nouvelle, l'app exige de la photo autant que de loin (voir « La capture de
loin »). La direction se prend aussi vers la partie du bâtiment la mieux visée,
et non plus vers son point le plus proche, qui peut être loin sur le côté d'une
longue façade. D'après une simulation autour des vraies emprises (GPS à 8 m,
visée à 8° près), le bon nom s'affiche alors pour 99 % des lieux ordinaires à
moins de 45 m (90 % avant), 91 % de 50 à 95 m (0 % avant), et 92 % des monuments
vus de loin (95 % avant) : près d'eux, un voisin passe parfois devant, et c'est la
photo qui tranche.

La géométrie seule ne sait pas ce qui s'interpose entre le joueur et le
monument : à 50 m, on capture encore à travers un immeuble. C'est la
comparaison d'images (phase 3) qui dira si le monument est dans le cadre, et
qui permettra d'allonger les distances sans risque. La validation côté serveur
devra appliquer la même règle : la colonne sera à charger dans Postgres à ce
moment-là.

### Version

`bundle.json` donne à l'app la version du fichier avant qu'elle l'ouvre. Cette
version est une empreinte du contenu : elle change dès qu'une valeur change,
sans numéro à incrémenter. L'app nomme sa copie d'après elle
(`monuments-<version>.db`), si bien qu'un nouveau fichier remplace l'ancien à
la mise à jour. La collection du joueur vivra dans une autre base, qu'aucune
mise à jour ne remplace.

Deux exécutions sur les mêmes données donnent le même fichier, octet pour
octet.

## Rapport de qualité

L'étape `quality_report` croise les tables des autres étapes : une ligne par
monument protégé, avec ce que la base sait de lui et ce qui lui manque. Elle
écrit aussi un rapport en français. Elle ne fait aucun appel réseau. Son numéro
est celui du SPEC : les étapes 8 à 11 (fiches, rareté, embeddings, export)
viendront dans les phases suivantes.

### Sorties

- `data/processed/monuments_quality.parquet` : la table par monument.
- `data/processed/quality_problems.csv` : une ligne par monument et par
  problème, avec le lien vers la notice.
- `docs/rapport/qualite-donnees.md` : le rapport, versionné pour être lisible
  hors de la machine qui l'a produit. Il est réécrit à chaque exécution : ne pas
  le modifier à la main.

### Niveaux de préparation

| `readiness` | Condition | Monuments |
|---|---|---|
| `ready` | on peut se tenir devant, et son contour est réel | 1 741 (93 %) |
| `approximate` | on peut se tenir devant, mais il est repéré par un cercle de 10 m | 109 (6 %) |
| `not_ready` | souterrain, ou vestige que rien ne situe | 28 (1 %) |

Jusqu'au 11 octobre 2026, un monument n'était prêt que s'il était `visible`
au sens de l'étape 6, c'est-à-dire si **ce que la notice protège** se voyait de
la rue. Le lycée Louis-le-Grand, dont seules les « façades sur cour » sont
protégées, n'était donc pas capturable, alors qu'on passe devant rue
Saint-Jacques. La question posée est désormais celle du lieu : peut-on se
tenir devant ? Seuls restent à l'écart la carrière souterraine (1) et les
monuments à la visibilité `inconnu` (27), pour l'essentiel des vestiges de
l'enceinte de Philippe-Auguste dont le texte ne dit pas où ils sont. La
visibilité de l'étape 6 est conservée telle quelle : elle dit toujours si
l'élément protégé se voit, ce que l'app signale sur la fiche.

### Colonnes de `monuments_quality.parquet`

| Colonne | Type | Contenu |
|---|---|---|
| `merimee_id`, `name`, `arrondissement`, `protection` | | repris de la notice |
| `category` | texte | première dénomination de la notice |
| `has_own_name` | booléen | faux si le nom ne dit que le genre du bâtiment |
| `has_wikidata`, `has_frwiki` | booléens | fiche Wikidata, article Wikipédia en français |
| `has_century`, `has_history` | booléens | siècle de construction et historique dans la notice |
| `has_architect` | booléen | architecte cité par la notice ou par Wikidata |
| `footprint_source`, `point_doubtful` | | repris de `geometries.parquet` |
| `visibility` | texte | repris de `visibility.parquet` |
| `photos` | entier | nombre de photos sélectionnées par `ingest_commons` |
| `readiness` | texte | voir ci-dessus |

Un nom est générique quand il se réduit à une dénomination (« Immeuble »,
« Hôtel (ancien) ») ou à un seul mot (« Boulangerie »), sauf nom propre à trait
d'union (« Pont-Neuf »). C'est le cas de 775 monuments, que l'app devra nommer
par leur adresse.

### Problèmes relevés

| `problem` | Sens | Monuments |
|---|---|---|
| `no_wikidata_item` | pas de fiche Wikidata, donc ni article ni photos | 10 |
| `no_footprint` | repéré par un cercle, faute de contour | 129 |
| `doubtful_point` | points Mérimée et Wikidata en désaccord, non tranché | 1 |
| `visibility_unknown` | visibilité à trancher | 27 |
| `no_photo` | visible depuis la rue mais sans photo | 55 |

### Constats (8 octobre 2026)

- **La géographie est prête, les fiches non.** 1 697 monuments peuvent être
  proposés à la capture, dont 1 642 avec au moins une photo. Mais 741 seulement
  ont un article Wikipédia en français, et 39 % des notices ont un historique :
  la rédaction des fiches sera le point faible.
- **Les monuments sont très inégalement répartis** : 248 dans le 1er et 255
  dans le 4e, contre 19 dans le 20e. Les arrondissements périphériques en ont
  peu, mais mieux documentés (95 % d'articles Wikipédia dans le 20e, 31 % dans
  le 1er).
- **Deux types sont mal lotis** : 40 des 68 stations de métro n'ont qu'un
  cercle, leur entrée étant un simple point dans OpenStreetMap ; 20 des 21
  tronçons d'enceinte attendent qu'on tranche leur visibilité.
- **Les immeubles anonymes dominent** : 710 monuments sont des « immeubles »,
  prêts à 92 % mais avec 2 photos en médiane et 10 % d'articles Wikipédia.

## Reconnaissance d'image

C'est la phase 3 du SPEC (§6) : la photo d'une capture est comparée aux photos
de référence des candidats que la géométrie a retenus. Les quatre étapes de
cette section préparent ce qu'il faut pour cela et mesurent, avant de toucher
à l'app, ce qu'on peut en attendre.

### `fetch_reference_photos` : les photos sur le disque

L'étape 7 et l'étape `landmark_places` choisissent les photos de référence
mais n'en gardent que l'adresse. Le modèle a besoin des images : l'étape
télécharge les photos sélectionnées des lieux que l'app montre.

| | |
|---|---|
| Références (un lieu, une photo) | 5 059 |
| Fichiers distincts | 5 012 |
| Lieux servis | 389 sur 394 (5 n'ont aucune photo) |
| Poids | 423 Mo |

- **Largeur de 500 px.** Le modèle lit un carré de 224 px : 500 px laissent
  de quoi recadrer, pour un tiers du poids des 960 px que l'app affiche.
  Commons ne sert que quelques largeurs fixes. Les 71 fichiers plus étroits
  que 960 px n'ont pas de vignette : l'original est pris tel quel.
- **Rangement.** Un titre de fichier contient des espaces, des virgules, des
  barres obliques : la photo est rangée sous l'empreinte SHA-1 de son titre,
  `data/raw/commons/photos/ab/ab12….jpg`. Rien de ce dossier ne va dans git.
- **`reference_photos.parquet`** a une ligne par lieu et par photo présente :
  `merimee_id` (ou l'identifiant Wikidata d'un lieu sans notice), `title`,
  `rank`, `author` (à défaut, le compte qui a versé le fichier), `year`,
  `path` et `bytes`.
- **Égards pour le service.** Une requête à la fois, 0,1 s de pause entre
  deux, l'en-tête d'identification des autres étapes. Le téléchargement
  complet prend environ une heure. Un fichier disparu de Commons depuis
  l'étape 7 est signalé et sauté ; une réponse qui n'est pas une image arrête
  l'étape.

### `export_model` : le modèle en ONNX

Le modèle est **DINOv2 ViT-S/14** (Meta, licence Apache 2.0, 22 millions de
paramètres), recommandé par le SPEC (§6.2). Il transforme une photo en un
vecteur de 384 nombres ; deux photos du même bâtiment donnent des vecteurs
proches. Les poids viennent de `facebook/dinov2-small` sur Hugging Face, à
une révision fixée dans le code.

Le modèle exporté prend les pixels d'une ou plusieurs photos et rend, pour
chacune, le vecteur de la photo entière, ramené à la longueur 1 : la
ressemblance de deux photos est alors le produit scalaire de leurs vecteurs,
ce que l'app calcule sans autre bibliothèque.

| Forme | Fichier | Poids | Accord avec le modèle entraîné (sur du bruit) |
|---|---|---|---|
| `float32`, tel qu'entraîné | `dinov2-small.onnx` | 86,7 Mo | 1,0000 |
| `fp16`, nombres sur 16 bits | `dinov2-small-fp16.onnx` | 43,5 Mo | 1,0000 |
| `int8`, poids des couches sur 8 bits | `dinov2-small-int8.onnx` | 22,5 Mo | 0,9733 |

`models.json` décrit les trois fichiers, avec leur empreinte SHA-256. L'étape
s'arrête si le modèle exporté ne dit plus la même chose que le modèle
entraîné (cosinus sous 0,9999).

> Le modèle entraîné recalcule pour chaque photo la position de ses carreaux,
> en redimensionnant une grille. Converti en 16 bits, ce redimensionnement ne
> s'exécutait plus. Comme toutes les photos ont la même taille, l'export le
> fait une fois pour toutes et l'inscrit dans le modèle : le graphe n'en
> contient plus, ce qui convient aussi mieux à un téléphone. Le résultat est
> le même (cosinus de 0,9999999).

> L'export par défaut de PyTorch 2.14 demande la bibliothèque `onnxscript`,
> que le SPEC ne prévoit pas. L'export classique (`dynamo=False`) suffit.

### `vision` : préparer une photo

Ce module n'est pas une étape : il contient ce qui transforme une photo en ce
que le modèle lit, et que l'app devra reproduire à l'identique (SPEC §6.3).

1. La photo est lue dans le bon sens (note d'orientation du téléphone) et en
   couleurs.
2. Elle est ramenée à un carré de 224 px, par interpolation bicubique : soit
   en gardant son centre (`crop`), soit en gardant tout et en la déformant
   (`squash`).
3. Ses couleurs sont mises entre 0 et 1, puis centrées et réduites avec les
   moyennes et écarts-types d'ImageNet, comme à l'entraînement du modèle.

### `embed_references` : les vecteurs

L'étape passe chaque photo dans une forme du modèle, avec un cadrage, et écrit
`data/interim/embeddings/<modèle>-<cadrage>.parquet` : `title` et `vector`
(384 réels). Sur le processeur du Mac, les 5 012 photos prennent 5 à 6
minutes avec `float32` ou `fp16` (63 à 74 ms par photo) et moins de 3 minutes
avec `int8` (32 ms).

Les photos passent **une à une**, comme sur le téléphone. La forme `int8`
règle l'échelle de ses nombres sur tout le lot de photos qu'on lui donne :
calculé dans un lot de 32, le vecteur d'une photo dépend des 31 autres, et ne
ressemble plus qu'à 0,989 (cosinus moyen) à celui de la même photo seule.
Les formes `float32` et `fp16` ne dépendent pas du lot.

### `evaluate_retrieval` : une première mesure

Chaque photo de référence joue à son tour la photo d'un joueur. Elle est
comparée aux autres photos de son lieu et à celles des lieux dont le contour
est à moins de 150 m du sien (la plus grande distance du SPEC §6.1), comme
l'app comparera une capture aux photos de ses candidats. La ressemblance
d'une photo avec un lieu est le meilleur cosinus entre son vecteur et ceux
des photos du lieu.

Les photos du même lieu prises par le même auteur la même année sont écartées
de la comparaison : ce sont souvent la même vue à quelques secondes d'écart,
ce que la photo d'un joueur ne sera jamais. 16 photos, seules de leur lieu ou
de leur série, ne peuvent pas être jouées.

| Modèle | Cadrage | Bon lieu en premier | Séparation des voisins | Séparation d'ailleurs | Accord avec `float32` (moyen, pire) |
|---|---|---|---|---|---|
| `float32` | `crop` | 83,6 % | 0,838 | 0,907 | |
| `float32` | `squash` | 83,7 % | 0,838 | 0,907 | |
| `fp16` | `crop` | 83,6 % | 0,838 | 0,907 | 1,0000 · 0,9997 |
| `int8` | `crop` | 83,3 % | 0,839 | 0,908 | 0,9797 · 0,8521 |

Sur 5 043 photos jouées dans 378 lieux, 3 913 ont au moins un autre lieu
autour, 3,5 candidats en moyenne : au hasard, le bon lieu viendrait en premier
33,6 % des fois. La « séparation » est la probabilité que le bon lieu
ressemble plus à la photo qu'un mauvais (aire sous la courbe ROC), le mauvais
étant un lieu voisin ou un lieu tiré au hasard ailleurs dans Paris.

Ce que la mesure dit :

- **Le modèle classe bien.** Le bon lieu passe de 34 % à 84 % en tête. Avec
  2 candidats il est premier 90 fois sur 100, avec plus de 5 candidats 74
  fois sur 100.
- **Le poids du modèle ne coûte rien.** La forme de 22,5 Mo classe aussi bien
  que celle de 86,7 Mo (83,3 % contre 83,6 %), et elle est deux fois plus
  rapide sur le Mac. Reste à vérifier qu'un téléphone l'exécute.
- **Le cadrage ne change rien** sur ces photos, pour la plupart en largeur.
  `crop`, le cadrage des auteurs du modèle, est gardé ; la question se
  reposera avec des photos de téléphone, en hauteur.
- **Le nombre de photos compte.** Un lieu qui a 12 à 15 photos est premier
  84 fois sur 100, un lieu qui en a 7 ou moins 62 fois sur 100.
- **Le modèle refuse mal.** Un seuil qui ne laisse passer que 5 % des mauvais
  lieux voisins (ressemblance de 0,70) refuserait 44 % des bonnes photos. À
  l'inverse, un seuil qui ne refuse que 5 % des bonnes photos (0,16) n'écarte
  que 22 % des voisins et 37 % des lieux d'ailleurs.

Pourquoi il refuse mal : une photo de référence sur dix ne ressemble à
aucune autre photo de son lieu (ressemblance sous 0,25). Les plus basses sont
un four gallo-romain fouillé à l'Institut national des Jeunes Sourds, des
portraits pris au Palace, des porcelaines du musée d'Ennery : des photos qui
ne montrent pas le bâtiment. Jouées comme captures, elles ressemblent aussi
peu à leur lieu qu'à un autre. L'étape suivante les écarte (voir
« Photos écartées »).

Certaines confusions tiennent aux données et non au modèle : deux notices
pour le même ensemble (les deux pavillons de la barrière du Trône, l'hôtel de
Sully et le petit Sully) ont des photos qui montrent la même chose.

> Limites. Les photos de Commons sont plus propres que celles d'un téléphone
> dans la rue, de biais, de nuit ou derrière un passant (SPEC §6.3) : ces
> chiffres disent si le modèle distingue les lieux, pas ce que l'app
> obtiendra. Dans l'app, la direction visée réduit encore les candidats, ce
> que cette mesure ignore. Le jeu de test terrain de la phase 4 tranchera.

### `check_reference_photos` : les photos écartées

La mesure précédente le montre : une photo de référence sur dix ne ressemble
à aucune autre photo de son lieu. L'étape 7 l'avait mesuré à sa façon : un
quart des photos qu'elle sélectionne ne montrent pas le bâtiment, et aucun mot
de leur nom ne le dit. Le modèle d'image, lui, peut le voir : une vue du
bâtiment ressemble aux vues que d'autres en ont prises.

La **ressemblance d'une photo avec son lieu** est son meilleur cosinus avec
les photos du lieu prises par un autre auteur, ou une autre année. Une série
de vues d'un intérieur prises le même jour ne se porte donc pas garante
d'elle-même. Sous **0,35**, la photo est écartée : elle n'est plus montrée
sur la fiche et ne servira pas à reconnaître le lieu.

#### Le seuil

Pour le choisir, 140 photos ont été tirées au hasard dans six tranches de
ressemblance, mélangées, regardées sur des planches numérotées sans connaître
leur tranche, et étiquetées comme à l'étape 7 : `ok` (vue de l'extérieur, à
l'échelle du bâtiment), `inside`, `detail`, `document` ou `other`. Les
étiquettes sont dans `review/reference_photo_labels.csv` (`merimee_id`,
`title`, `label`, `note`) ; l'étape refait le décompte à chaque passage et
l'écrit dans `reference_photo_checks_evaluation.csv`.

| Ressemblance | Photos | Regardées | Bonnes vues |
|---|---|---|---|
| sous 0,15 | 223 | 24 | 1 (4 %) |
| 0,15 à 0,25 | 252 | 24 | 3 (12 %) |
| 0,25 à 0,35 | 281 | 24 | 8 (33 %) |
| 0,35 à 0,45 | 301 | 24 | 14 (58 %) |
| 0,45 à 0,55 | 376 | 24 | 14 (58 %) |
| 0,55 et plus | 3 610 | 20 | 18 (90 %) |

Sous 0,35, deux photos sur trois au moins ne montrent pas le bâtiment, et 12
sur 72 seulement en sont de bonnes vues : c'est là qu'est le seuil. Les
mauvaises photos qui restent au-dessus sont des détails ou des vues trop
lointaines, que la ressemblance ne distingue plus. D'après ces proportions,
le seuil écarte la moitié environ des mauvaises photos et perd un peu plus
d'une centaine de bonnes vues sur près de 3 800.

#### Les exceptions

Deux sortes de photos ne sont jamais écartées :

- l'image que Wikidata donne au lieu : 56 des 57 regardées à l'étape 7 sont
  de bonnes vues (20 photos épargnées) ;
- les photos que nomme `review/landmarks.csv`, qui ont été regardées
  (12 photos épargnées) : pour une salle ou un stade, les autres photos du
  lieu montrent surtout des événements, et une bonne vue ne leur ressemble
  pas.

Une photo dont personne d'autre n'a photographié le lieu n'a pas de
ressemblance : elle est gardée (16 photos).

À l'inverse, des photos d'un même sujet hors du bâtiment se ressemblent entre
elles et passent le seuil ensemble : les invités des visites officielles de
l'Institut Pasteur, deux photos du même panneau « Histoire de Paris » devant le
lycée Henri-IV, ses diplômes et bulletins scolaires. Une relecture les écarte
dans `review/reference_photos_set_aside.csv` (`merimee_id`, `name`, `title`,
`note`), même quand c'est l'image de Wikidata (`why` = `set_aside_by_review`).
Le 19 décembre 2026, en donnant enfin des photos à l'Institut catholique, à
l'Institut Pasteur et aux lycées Henri-IV et Louis-le-Grand, la relecture en a
écarté 12 : sur 60 photos sélectionnées pour ces 4 lieux, 37 restent.

#### Ce que l'étape écarte

| | |
|---|---|
| Photos vérifiées | 5 059 |
| Photos écartées | 724 |
| Lieux restés sans photo | 2 |
| Lieux restés avec 1 ou 2 photos | 25 |

Les deux lieux restés sans photo n'en avaient que deux, hors sujet : des
meubles de Le Corbusier et une terrasse pour la villa La Roche, une plaque et
un boulier romain pour le lycée Henri-IV. Ils seront reconnus à la seule
géométrie, comme le prévoit le SPEC (§6.3) pour un monument sans photo.

Dans le fichier embarqué, 188 des 1 143 photos montrées changent, sur 117
fiches : la photo écartée laisse sa place à la suivante. Le four gallo-romain
de l'Institut national des Jeunes Sourds et les portraits pris au Palace ne
sont plus montrés. Le seuil se trompe aussi dans l'autre sens : la vue de
l'Institut depuis la rue Saint-Jacques est écartée, parce que les autres
photos du lieu sont surtout celles du four.

#### La mesure, sans les photos écartées

`evaluate_retrieval` refait la mesure sans les photos écartées, ni comme
captures ni comme références (lignes `kept` du rapport) :

| Photos | Captures jouées | Bon lieu en premier | Séparation des voisins | Séparation d'ailleurs |
|---|---|---|---|---|
| toutes | 5 043 | 83,6 % | 0,838 | 0,907 |
| sans les écartées | 4 311 | 89,8 % | 0,922 | 0,979 |

Le refus devient utilisable : un seuil qui ne refuse que 5 % des bonnes
photos (ressemblance de 0,42) écarte 66 % des lieux voisins et 87 % des lieux
d'ailleurs, contre 22 % et 37 % avant. La forme `int8` du modèle fait de même
(89,7 %).

Refaite le 24 décembre 2026 sur les 339 lieux que l'app garde : 92,0 % (91,9 %
en `int8`, 34,6 % au hasard) sur 3 869 captures, et le seuil de 0,42 refuse
4,0 % des bonnes photos.

> Ces chiffres flattent le modèle : les photos écartées le sont d'après la
> ressemblance même que la mesure compare. Les étiquettes disent ce qui est
> retiré (aux deux tiers au moins des photos qui ne montrent pas le
> bâtiment), pas ce que vaudra le seuil sur des photos de téléphone. La
> phase 4 le dira.

### Sur le téléphone

L'app reprend ce que fait le pipeline (`apps/mobile/src/features/recognition/`) :

1. la photo est recadrée sur son carré central et réduite à 224 px par
   `expo-image-manipulator`, puis enregistrée en PNG, sans perte ;
2. `fast-png` en lit les pixels, dont les couleurs sont mises à l'échelle avec
   les moyennes et écarts-types d'ImageNet, comme dans `vision` ;
3. `onnxruntime-react-native` passe ces pixels dans le modèle `int8`, embarqué
   dans l'app ;
4. le vecteur obtenu est comparé, par produit scalaire, aux vecteurs des
   photos de référence que lit SQLite.

> `fast-png` crée un décodeur de texte Latin-1 dès son chargement. Le moteur
> JavaScript de l'app, Hermes, ne décode que l'UTF-8 : l'import échouait.
> `src/lib/latin1.ts` ajoute ce décodage, qui tient en quelques lignes (un
> octet donne le caractère de même code), et doit être importé avant.

#### Le test d'égalité (SPEC §6.3)

Un écran réservé à la version de développement, `lutece://dev/recognition`,
télécharge la première photo de 20 lieux à la largeur que le pipeline a lue
(500 px), la prépare et la passe dans le modèle du téléphone, puis compare le
vecteur obtenu à celui du fichier embarqué. Avec `?run=1`, il se lance seul et
écrit son résultat dans le journal du serveur de développement.

| Appareil | Cosinus moyen | Pire cosinus | Préparation | Calcul |
|---|---|---|---|---|
| simulateur (processeur du Mac) | 0,991 | 0,986 | 95 ms | 32 ms |
| iPhone 14 Pro, version de développement | 0,991 | 0,984 | 110 ms | 39 ms |

Le modèle se charge en 0,2 à 0,3 seconde, une fois par lancement.

Le cosinus n'atteint pas tout à fait 1 parce que le téléphone ne réduit pas
l'image comme Pillow, et que la forme `int8` amplifie ces petites
différences : sur le Mac, deux méthodes de réduction (bicubique et bilinéaire)
donnent 0,997 avec `float32` et 0,989 avec `int8`. L'écart reste plus petit
que celui qui sépare `int8` de `float32` sur les mêmes pixels (0,982), qui ne
change pas la mesure (89,7 % contre 89,8 %).

### La capture avec l'image

Dans l'app (`apps/mobile/src/features/capture/decision.ts`), la géométrie
choisit les candidats et l'image les départage :

1. **Avant la photo**, la géométrie seule dit s'il y a quelque chose à
   capturer dans l'axe du téléphone, comme en phase 2 (rien à portée, rien en
   face, boussole perdue, déjà capturé).
2. **Après la photo**, chaque candidat dans l'axe reçoit sa ressemblance avec
   la photo : le meilleur cosinus avec ses photos de référence.
3. **Aucun candidat ne ressemble à la photo** (sous 0,42) : rien n'est
   capturé, « Lutèce ne reconnaît pas de monument sur ta photo ».
4. **Le premier devance le deuxième de 0,10 ou plus** : il est capturé sans
   rien demander. Sinon le joueur choisit entre les 2 ou 3 candidats proches,
   avec leur photo.
5. **La photo montre surtout un lieu déjà capturé** : rien n'est capturé,
   « Tu as déjà capturé ce monument », même si un autre candidat est dans
   l'axe.
6. **Ce que la photo ne peut pas vérifier** (un lieu sans photo de référence,
   ou une capture sans photo, caméra refusée) se capture à 30 m au plus, après
   confirmation du joueur (SPEC §6.3).
7. **Un lieu visé de loin** (voir « La capture de loin »),
   n'est reconnu que s'il compte aussi parmi les 5 lieux de toute l'app
   auxquels la photo ressemble le plus.

`evaluate_retrieval` lit ces règles sur les photos de référence jouées comme
captures (lignes `leads` et `refusals` du rapport). Avec le modèle `int8`,
sans les photos écartées :

| Écart exigé | Captures sans demander | Bon lieu parmi elles |
|---|---|---|
| 0,05 | 89 % | 95,3 % |
| 0,10 | 80,5 % | 97,4 % |
| 0,15 | 72,8 % | 98,4 % |

| Seuil de reconnaissance | Photos refusées alors qu'elles montrent leur lieu |
|---|---|
| 0,35 | 0,8 % |
| 0,42 | 4,1 % |
| 0,50 | 10,3 % |

Les seuils retenus, 0,42 et 0,10, sont provisoires : ils viennent de photos de
Commons, plus nettes que celles d'un téléphone dans la rue. La capture
enregistre sa ressemblance (`image_score`) à côté de son score géométrique ;
son score final est la ressemblance, ou le score géométrique quand la photo
n'a rien pu dire. La phase 4 apprendra comment combiner les deux.

### La capture de loin

28 lieux se capturent de plus loin que les 150 m que permet le GPS
(`review/capture_reach.csv` et la colonne `reach_m` de
`review/landmarks.csv`) : la tour Eiffel à 800 m, la tour Montparnasse à
1,5 km. De si loin, le cône de la boussole (30° plus son erreur, de chaque
côté) couvre des rues entières d'autres bâtiments. Le 19 décembre 2026, au
coin des rues d'Assas et de Vaugirard, la photo de l'immeuble d'en face a
capturé la tour Montparnasse, à 809 m et invisible : seul candidat dans
l'axe, elle lui ressemblait à 0,51. La photo ressemblait pourtant davantage à
24 autres lieux de l'app.

Au-delà de 150 m, l'app exige donc aussi que le lieu compte parmi les 5 lieux de
toute l'app auxquels la photo ressemble le plus ; en deçà, rien ne change. Depuis
le 29 décembre 2026, c'est aussi le cas d'un lieu ordinaire à plus de 50 m, quand
le GPS est bon.
L'écran de capture compare pour cela chaque photo aux photos de référence de
tous les lieux (`lookAtAll` dans `src/features/recognition/likeness.ts`).

`evaluate_retrieval` joue cette règle (lignes `far_captures` du rapport) :
chaque photo d'un de ces lieux est une bonne capture ; chaque photo d'un autre
lieu joue la photo d'un bâtiment que l'app ne connaît pas, avec le lieu de
loin dans l'axe, et son propre lieu est retiré du classement. Avec le modèle
`int8`, sans les photos écartées :

| Rang exigé | Captures à tort | Bonnes captures |
|---|---|---|
| aucun (ressemblance ≥ 0,42 seule) | 9,3 % | 93,7 % |
| 1er | 0,2 % | 67,7 % |
| 3 premiers | 0,7 % | 81,0 % |
| **5 premiers** | **1,1 %** | **84,0 %** |
| 10 premiers | 2,2 % | 86,7 % |

Une bonne photo refusée laisse le joueur se rapprocher ou viser mieux ; une
capture à tort donne un monument qu'il n'a pas vu. Ces chiffres viennent aussi
de photos de Commons : à revoir avec le jeu de test terrain.

## Jeu de test terrain

C'est la phase 4 du SPEC (§8) : des photos prises dans la rue avec le
téléphone, chacune avec tout ce que l'app savait et l'étiquette vérifiée du
monument. Les photos de Commons ont servi jusqu'ici ; celles-ci disent ce que
vaut vraiment la reconnaissance, et serviront à régler ses seuils.

### Le mode collecte, dans l'app

Le lien `lutece://collect` (depuis Safari ou une note) ouvre l'écran « Mode
collecte ». Rien dans l'app n'y mène, et la version publiée ne l'a pas : Apple
refuse les fonctions cachées. Il existe dans la version de développement, et
dans une version pour son propre téléphone compilée avec `EXPO_PUBLIC_COLLECT=1`.
Une fois le mode allumé, l'écran de
capture affiche un bandeau, et chaque appui :

1. prend la photo, **même quand la géométrie ne voit rien** dans l'axe : ces
   cas comptent aussi ;
2. calcule ce que ferait une capture (candidats, ressemblances, décision),
   sans rien ajouter à la collection ;
3. demande « Qu'as-tu photographié ? » : les candidats d'abord, puis les lieux
   à moins de 300 m du plus proche au plus loin, et « Aucun monument de
   Lutèce » pour les photos pièges qui mesurent les fausses captures ; deux
   cases facultatives, « De biais » et « En partie caché ».

Chaque photo est gardée sur le téléphone, réduite à 1 600 px de côté, dans une
table `samples` de la base du joueur : heure, position et précision, cap et
niveau de la boussole, chaque candidat à portée (distance, angle, dans l'axe
ou non, score géométrique, ressemblance), le vecteur de la photo, la décision
qu'aurait prise l'app, l'étiquette, et les versions du fichier embarqué, du
modèle et de l'app. Rien ne quitte le téléphone.

### `pull_field_samples` : le jeu de test sur le Mac

L'étape copie la base du joueur et les photos depuis l'iPhone, par les outils
de développement de Xcode (`devicectl`), sans écran d'export dans l'app. Les
photos ne sont copiées que s'il en manque. Elle écrit :

| Fichier | Contenu | Dans git |
|---|---|---|
| `eval/testset/samples.csv` | une ligne par photo : heure, position, cap, étiquette et son titre, cases, décision de l'app, versions | oui |
| `eval/testset/candidates.csv` | une ligne par photo et par candidat à portée : distance, angle, dans l'axe, score géométrique, ressemblance | oui |
| `eval/testset/photos/` | les photos | non |
| `data/interim/field_vectors.parquet` | le vecteur que le téléphone a calculé pour chaque photo | non |

Les métadonnées sont versionnées comme le prévoit le SPEC : elles donnent la
position et l'heure de chaque photo, c'est-à-dire le tracé des balades de
Nathan, qui l'a accepté (décision du 18 octobre 2026).

> Limites. Les étiquettes sont celles d'un seul photographe, qui connaît
> l'app. La contribution des autres joueurs, avec leur accord, viendra avec un
> serveur hébergé.

## Écarts constatés avec le SPEC

- §5.1 : le portail `data.culture.gouv.fr` redirige vers
  `culture.data.gouv.fr` et son ancienne API ne répond plus. La base est
  désormais diffusée sur data.gouv.fr, sous forme d'un fichier national à
  filtrer localement.
- §5.1 : le SPEC annonçait des coordonnées « parfois » présentes ; 1 890
  notices parisiennes sur 1 893 en ont.
- §5.2, étape 2 : la requête géographique proposée (`wdt:P131* wd:Q90`) met
  une vingtaine de secondes et ramène 2 019 identifiants, dont une partie hors
  de notre liste. Elle est remplacée par une jointure exacte sur nos
  identifiants.
- §4 : `SPARQLWrapper` n'est pas utilisé, `httpx` suffit pour interroger le
  service.
- §5.2, étape 3 : `ref:mhs` seul n'atteint que 799 notices (42 %). L'étiquette
  `wikidata` est ajoutée comme seconde clé, ce qui porte la couverture à 1 705
  notices (90 %).
- §5.2, étape 3 : les « emprises des bâtiments autour » ne sont pas chargées
  en bloc. L'étape `nearby_buildings` les demande seulement pour les monuments
  restés sans emprise après le rapprochement (décision du 7 octobre 2026).
- §5.2, étape 4 : l'appariement par distance et similarité de nom sert à
  contrôler les liens exacts plutôt qu'à en créer. La recherche d'un bâtiment
  par proximité, pour les notices sans objet OSM, relève de l'étape
  `nearby_buildings`.
- §2 et §5.2, étape 6 : le texte de protection permet de reconnaître une
  protection d'intérieur ou de façade sur cour, pas une « cour privée fermée ».
  Un hôtel protégé en entier est classé `visible` même s'il se trouve derrière
  un porche. L'étape juge le texte ; la visibilité réelle reste à confirmer par
  les photos ou sur place.
- §5.2, étape 7 : l'objectif de « 5 à 15 photos par monument » n'est atteint
  que pour 49 % des monuments visibles ; 55 n'en ont aucune.
- §5.2, étape 7 : le filtre « extérieur, pas de gros plan de détail » ne peut
  pas être tenu avec les seules descriptions des fichiers. Mesuré sur 100
  photos, il laisse passer un quart de photos qui ne conviennent pas. Un tri
  sur l'image elle-même est à prévoir avec les embeddings.
- §5.3 : la table `monuments` s'écarte du schéma sur trois points, décidés
  le 8 octobre 2026 : `footprint` est un `multipolygon` (32 monuments en
  plusieurs morceaux) ; une colonne `address` permet de nommer les 775
  monuments sans nom propre ; une colonne `footprint_source` distingue un
  contour réel d'un cercle. `reference_images` reçoit `thumb_url`,
  `licence_url` et `rank`.
- §5.3 : seules `monuments` et `reference_images` sont créées. Les tables des
  joueurs (profils, captures, séries) viendront avec l'app.
- §5.2, étape 7 : les « fichiers portant le modèle Mérimée » ne sont pas
  cherchés. Sur 60 monuments, cette recherche n'apportait 5 photos qu'à 2 des
  29 monuments qui en manquaient.
- §6.1 : la distance de capture `clamp(2 × précision GPS, 100 m, 150 m)` est
  trop courte pour les monuments qu'on voit de loin. Elle est complétée par une
  distance fixée à la main pour 24 d'entre eux (décisions des 10 et 12 octobre
  2026, voir « Distance de capture »).
- §4 et §6.1 : `expo-location` ne donne pas la précision du cap en degrés sur
  iOS, mais un niveau de 0 à 3 (3 : moins de 20°, 2 : moins de 35°, 1 : moins
  de 50°). Le cône « cap ± (30° + précision du cap) » utilise la borne du
  niveau, et la visée est refusée au niveau 0 (décision du 10 octobre 2026).
- §5.3 : en attendant les comptes, les captures sont enregistrées sur le
  téléphone, dans une table `captures` qui reprend celle du SPEC sans
  `user_id`. `heading_accuracy_deg` y devient `heading_level` (le niveau de la
  boussole), et deux colonnes s'ajoutent : `chosen_by_player`, vrai quand le
  joueur a désigné le monument parmi plusieurs candidats, et `photo_file`
  (décision du 11 octobre 2026).
- §5.2 : une étape `selection`, absente du SPEC, choisit les monuments que
  l'app montre : les 350 plus connus de ceux qui ont un article dans Wikipédia
  en français, hors stations de métro, soit 323 monuments sur 1 878 (décision
  du 11 octobre 2026, voir « Sélection des monuments montrés »). Les lectures
  des articles, que le §5.5 destinait au score de rareté, servent ici à
  choisir ce qu'on montre.
- §5.2, étape 6 : la visibilité ne décide plus de ce qui se capture. Un
  monument est capturable dès qu'on peut se tenir devant, même si seul son
  intérieur ou sa cour est protégé (décision du 11 octobre 2026, voir
  « Niveaux de préparation »).
- §11 : la question « inclure du patrimoine non protégé ? » est tranchée.
  71 lieux connus qui ne sont pas des monuments historiques sont ajoutés à
  l'app, à partir de Wikidata et après relecture (décision du 12 octobre 2026,
  voir « Lieux non protégés »).
- §9 : la phase 3 commence avant la fin de la phase 2 (comptes, connexion
  Apple, TestFlight), qui demande un compte Apple Developer payant et sera
  faite en dernier (décision du 12 octobre 2026).
- §6.1 : le SPEC n'emploie l'image que pour départager des candidats. Un essai
  dans la rue a montré qu'elle doit aussi pouvoir refuser, quand ce qu'on vise
  n'est pas dans la photo (décision du 14 octobre 2026). La première mesure
  montre que ce refus n'est pas fiable avec les photos de référence telles
  qu'elles sont (voir « Reconnaissance d'image »).
- §4 : `pillow`, que le SPEC ne liste pas, lit les photos de référence
  (décision du 14 octobre 2026).
- §4 : `fast-png`, que le SPEC ne liste pas, lit les pixels de la photo
  préparée sur le téléphone, qu'`expo-image-manipulator` ne donne pas
  (décision du 14 octobre 2026). `expo-asset`, déjà présent avec Expo, devient
  une dépendance directe pour charger le modèle.
- §4 : `onnxruntime-react-native` 1.24.3 laisse CocoaPods choisir la version du
  moteur natif `onnxruntime-c` : 1.30.0 au 14 octobre 2026.
- §6.1 : au lieu d'une somme pondérée de la géométrie et de l'image, la
  géométrie choisit les candidats et l'image les classe, avec deux seuils
  provisoires (décision du 18 octobre 2026, voir « La capture avec
  l'image »). Faute de données terrain, les poids d'une somme ne pouvaient
  pas être fixés ; la régression logistique de la phase 4 les apprendra.
- §5.5 : la rareté se calcule parmi les 339 lieux de l'app et non parmi tous
  les monuments, sans le nombre de photos sur Commons ni les guides, et les
  points de chaque palier sont fixés dans l'app plutôt que dans la base
  (décision du 18 octobre 2026, voir « Rareté »).
- §5.3 : la table `series` prend son `slug` pour identifiant, et `series`
  comme `monument_series` ne sont pour l'instant que dans le fichier embarqué.
  Les séries se forment par genre de lieu, revu à la main ; l'exemple du SPEC
  des entrées de métro Guimard n'en est pas une, les stations de métro n'étant
  pas montrées (décision du 18 octobre 2026, voir « Séries »).
- §5.3 : les badges (`achievements`, `user_achievements`) ne sont pas des
  tables. L'app les définit (`apps/mobile/src/features/game/badges.ts`) et les
  déduit des captures : chacun est daté par la capture qui l'a gagné. Les
  « 10 km marchés » du SPEC, faute de suivre la position en continu, sont la
  somme des trajets à vol d'oiseau entre les captures d'une même journée. Les
  icônes sont des emojis provisoires (décision du 19 octobre 2026).
