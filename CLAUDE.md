# Lutèce — conventions pour Claude Code

Référence complète : `SPEC.md` (fait foi en cas de contradiction).

## Méthode
- Travailler phase par phase (SPEC §9) ; une phase ne démarre qu'après validation de la précédente.
- Avant de coder : plan court (fichiers, dépendances, choix techniques), puis attendre la validation de Nathan.
- Un sujet par modification, pas de refactor non demandé.
- Demander avant d'ajouter une dépendance non listée dans SPEC.md.
- Vérifier les versions des librairies à l'installation ; signaler toute information du SPEC fausse ou datée au lieu de la contourner.

## Conventions
- Doc et UI en français ; code, commentaires et commits en anglais.
- App : TypeScript `strict`. `ios/` et `android/` sont générés par prebuild et ignorés par git : la config native passe par `app.json` et les config plugins.
- Pipeline : Python typé, une étape = un module dans `pipeline/src/lutece_pipeline/`, chaque étape rejouable.
- Schéma de base : uniquement via `supabase/migrations/`.
- Jamais dans git : `pipeline/data/` (hors petits échantillons), photos du jeu de test, secrets (`.env*`).

## Commandes
| Dossier | Commande | Rôle |
|---|---|---|
| `apps/mobile` | `npx expo start` | serveur de dev (dev build) |
| `apps/mobile` | `npx expo run:ios --device` | compiler et installer sur l'iPhone |
| `apps/mobile` | `npx tsc --noEmit` · `npm run lint` · `npm test` | types · lint · tests |
| `apps/mobile` | `node scripts/build-licences.js` | réécrire les licences de la page « Licences » (après un changement de librairie ; demande `ios/Pods`) |
| `pipeline` | `uv sync` | installer l'environnement |
| `pipeline` | `uv run ruff check .` · `uv run ruff format .` · `uv run pytest` | lint · format · tests |
| `pipeline` | `uv run python -m lutece_pipeline.load_postgres` | charger les monuments dans la base locale |
| `pipeline` | `uv run python -m lutece_pipeline.selection --offline` | choisir les monuments que l'app montre (sans `--offline` : interroge Wikidata) |
| `pipeline` | `uv run python -m lutece_pipeline.landmark_places --offline` | reconstruire les lieux non protégés gardés dans `review/landmarks.csv` |
| `pipeline` | `uv run python -m lutece_pipeline.evaluate_retrieval` | mesurer la reconnaissance d'image (après `fetch_reference_photos`, `export_model`, `embed_references` et `check_reference_photos`) |
| `pipeline` | `uv run python -m lutece_pipeline.pull_field_samples` | copier les photos du mode collecte depuis l'iPhone (déverrouillé) dans `eval/testset/` |
| `pipeline` | `uv run python -m lutece_pipeline.rarity` | calculer la rareté des lieux de l'app (avant `export_bundle`) |
| `pipeline` | `uv run python -m lutece_pipeline.short_titles` | proposer les noms courts des lieux dans `review/short_titles.csv`, à relire (avant `export_bundle`) |
| `pipeline` | `uv run python -m lutece_pipeline.series` | ranger les lieux de l'app en séries d'après `review/series.csv` (avant `export_bundle`) |
| `pipeline` | `uv run python -m lutece_pipeline.drawing_photos` | choisir dans le navigateur la photo d'après laquelle dessiner chaque lieu (`review/drawing_photos.csv`) ; avec `--export` : les rassembler dans `data/raw/drawings/a-dessiner/` |
| `pipeline` | `uv run python -m lutece_pipeline.drawing_session` | enchaîner les dessins dans Gemini : la photo suivante dans le Finder, le prompt dans le presse-papiers, chaque dessin téléchargé rangé dans `data/raw/drawings/dessins/` sous son numéro |
| `pipeline` | `uv run python -m lutece_pipeline.drawings` | détourer les dessins listés dans `review/drawings.csv` et les écrire dans l'app (`assets/drawings/`) ; ne refait que ceux qui ont changé (`--all` : tous) |
| `pipeline` | `uv run python -m lutece_pipeline.header_art` | détourer les aquarelles du haut des pages et du podium du classement listées dans `review/header_art.csv` (originaux dans `data/raw/drawings/headers/`) et les écrire dans l'app (`assets/headers/`) |
| `pipeline` | `uv run python -m lutece_pipeline.welcome_art` | préparer les aquarelles des pages du premier lancement listées dans `review/welcome_art.csv` (originaux dans `data/raw/drawings/bienvenue/`) et les écrire dans l'app (`assets/welcome/`) |
| `pipeline` | `uv run python -m lutece_pipeline.badge_art` | détourer les dessins des badges listés dans `review/badge_art.csv` (originaux dans `data/raw/drawings/badges/`) et les écrire dans l'app, en couleur et en gris (`assets/badges/`) |
| `pipeline` | `uv run python -m lutece_pipeline.write_anecdotes --plan` | rédiger les anecdotes et le quiz des lieux qui n'en ont pas (`review/anecdotes/`), sur l'abonnement Claude ; sans `--plan` : avec la clé API |
| `pipeline` | `uv run python -m lutece_pipeline.check_anecdotes` | faire relire anecdotes et quiz par un deuxième Claude, sur l'abonnement : corrige les fautes, note les doutes, réécrit ce qui est « À refaire » ; reprend où il s'est arrêté |
| `pipeline` | `uv run python -m lutece_pipeline.settle_anecdotes` | régler les doutes laissés par `check_anecdotes` (corriger le texte, changer la question ou l'anecdote), puis faire relire ce qui a changé ; reprend où il s'est arrêté |
| `pipeline` | `uv run python -m lutece_pipeline.restyle_anecdotes` | réécrire les anecdotes pour qu'elles se lisent bien, sans changer un fait, puis comparer chaque texte à l'ancien ; reprend où il s'est arrêté (`--show` : montrer sans rien écrire) |
| `pipeline` | `uv run python -m lutece_pipeline.review_anecdotes` | jouer les quiz dans le navigateur et garder ou renvoyer chaque lieu |
| `pipeline` | `uv run python -m lutece_pipeline.export_bundle` | régénérer le fichier des monuments embarqué dans l'app |
| `pipeline` | `uv run python -m lutece_pipeline.export_places` | écrire les lieux de l'app pour le serveur (`supabase/seeds/places.sql`, après `export_bundle`) |
| racine | `supabase start` · `supabase stop` | pile locale (runtime de conteneurs requis) |
| racine | `supabase migration up` | appliquer les nouvelles migrations sans vider la base |
| racine | `supabase db reset` | rejouer migrations et seed (vide la base) |
| racine | `supabase migration new <name>` | nouvelle migration |
| racine | `supabase test db` | tests des droits de la base (pgTAP) |
| racine | `supabase db push` | appliquer les migrations au projet hébergé |
| racine | `supabase db push --include-seed` | idem, avec les lieux de `supabase/seeds/` |
