# Lutèce : fiche App Store

À recopier dans [App Store Connect](https://appstoreconnect.apple.com). Écrite le 27 décembre 2026. Les limites sont celles de la documentation d'Apple à cette date.

## 1. Informations sur l'app

| Champ | À mettre |
|---|---|
| Nom (30 caractères) | Lutèce – Monuments de Paris |
| Sous-titre (30 caractères) | Visez, capturez, collectionnez |
| Catégorie principale | Voyages |
| Catégorie secondaire | Jeux, sous-catégories Culture générale et Aventure |
| Droits relatifs au contenu | Oui, l'app contient du contenu de tiers, et vous avez le droit de l'utiliser (licences ouvertes, créditées dans l'app) |
| Adresse de la politique de confidentialité | https://nathantessot75.github.io/lutece/confidentialite.html |

## 2. Version 1.0.0

| Champ | À mettre |
|---|---|
| Adresse d'assistance (obligatoire) | https://nathantessot75.github.io/lutece/ |
| Adresse marketing | vide |
| Version | 1.0.0, comme dans l'app (Apple propose 1.0) |
| En-tête et résultats de recherche | rien |
| Copyright | 2026 Nathan Tessot |
| Publication | Manuelle, pour choisir le jour |

**Texte promotionnel** (170 caractères, modifiable à tout moment)

> Transformez vos balades dans Paris en jeu : photographiez un monument, répondez à son quiz et découvrez les anecdotes qu'il cache.

**Mots-clés** (100 octets, un accent compte double)

```
patrimoine,histoire,quiz,visite,balade,tourisme,musée,culture,photo,anecdote,carte,jeu,eiffel
```

« Monuments » et « Paris » n'y sont pas : Apple cherche déjà dans le nom.

**Description** (4 000 caractères)

```
À Paris, on passe tous les jours devant des monuments dont on ne connaît pas l’histoire. Lutèce en fait un jeu : trouvez-les, photographiez-les et découvrez ce qu’ils ont à raconter.

COMMENT JOUER
• Ouvrez la carte pour voir les monuments autour de vous.
• Placez-vous devant l’un d’eux et prenez-le en photo : Lutèce le reconnaît.
• Répondez au quiz et débloquez ses anecdotes.

COLLECTIONNEZ
• 339 lieux dans les 20 arrondissements, des plus célèbres aux plus discrets
• Un dessin à l’aquarelle pour chacun
• Quatre niveaux de rareté, de commun à légendaire
• 21 séries à terminer : ponts, fontaines, passages couverts, théâtres, gares…
• 41 badges à gagner

RELEVEZ DES DÉFIS
• Un défi du jour, qui rapporte trois fois plus de points
• Un classement chaque semaine, dans tout Paris et par arrondissement

SANS COMPTE, SANS PUBLICITÉ
Votre position n’est lue que lorsque l’app est ouverte. Vos photos restent sur votre téléphone, sauf si vous choisissez de les partager pour améliorer la reconnaissance.

Il faut être à Paris pour capturer un monument. De partout ailleurs, vous pouvez parcourir la carte, la collection et les fiches.

Sources : base Mérimée du ministère de la Culture, OpenStreetMap, Wikipédia et Wikimedia Commons. Les dessins et les anecdotes ont été créés avec l’aide d’une IA.
Photo de la tour Eiffel dans les captures d’écran : Julie Anne Workman, Wikimedia Commons, CC BY-SA 3.0, recadrée.
```

## 3. Notes pour la personne qui relit l'app

En anglais, car l'équipe d'Apple n'est pas forcément francophone. Joindre la vidéo d'une vraie capture. Apple demande aussi votre nom, votre e-mail et votre téléphone, que les joueurs ne voient pas.

```
Lutèce is a game about the monuments of Paris. No account and no sign-in are needed.

IMPORTANT: capturing a monument only works in Paris. The app checks that the player stands near the monument (GPS), points the phone at it (compass) and that the photo matches (on-device recognition). The attached video shows a complete capture, filmed in Paris, with the quiz that follows.

What you can test from anywhere:
- Map, Collection, Défis (challenges) and Profil tabs
- The page of any monument: tap it on the map or in the collection
- The leaderboards: Défis > Tout le classement

Permissions: the location (while using the app) shows the monuments nearby and checks a capture. The camera takes the photo of the monument. Photos stay on the phone unless the player turns on Profil > Contribuer mes photos.

Usernames are the only text players can share. They are filtered, and any player can be reported and hidden from the leaderboard (tap the player). Reports are handled by the developer.

To delete all data on the server: Défis > Tout le classement > Quitter les classements.

Drawings and anecdotes were made with the help of AI from open sources, credited in Profil > Crédits et licences.
```

## 4. Confidentialité de l'app

À la question « Collectez-vous des données ? » : **Oui**. Cocher ces quatre types, et rien d'autre :

| Type de donnée | Pour quoi | Liée à l'identité | Sert au suivi |
|---|---|---|---|
| Position exacte | Fonctionnement de l'app | Oui | Non |
| Identifiant d'utilisateur (le pseudo et l'identifiant anonyme) | Fonctionnement de l'app | Oui | Non |
| Contenu de jeu (captures, quiz, points) | Fonctionnement de l'app | Oui | Non |
| Photos ou vidéos (seulement si le joueur les contribue) | Analyses | Oui | Non |

Ce sont les mêmes réponses que dans `apps/mobile/app.json`. Si l'un change, changer l'autre.

## 5. Classification par âge

| Question | Réponse | Pourquoi |
|---|---|---|
| Contrôle parental, vérification de l'âge | Non | |
| Accès web sans restriction | Non | Les liens s'ouvrent vers des pages précises |
| Contenu créé par les utilisateurs | Oui | Les pseudos, visibles dans les classements |
| Réseau social, messagerie, publicité | Non | |
| Partage de position | Non | Les autres joueurs ne voient jamais la position |
| Concours | Fréquents | Quiz et classement chaque semaine |
| Alcool, tabac, drogues | Peu fréquents | Simples mentions dans les anecdotes d'une vingtaine de lieux |
| Thèmes matures ou suggestifs | Peu fréquents | Assassinats, guillotine, guerres, maîtresses de rois, racontés sans détail |
| Armes à feu ou autres armes | Peu fréquentes | Canons, fusils et épées cités dans les anecdotes |
| Tout le reste (vulgarité, horreur, violence montrée, nudité, médical, jeux de hasard…) | Non | |

Résultat attendu : **13+**, à cause des concours fréquents.

## 6. À régler avant l'envoi

- La vidéo d'une vraie capture, à joindre aux informations de vérification.
- Le build final (3), à choisir dans la version. Le build 2 ne convient pas : il contient le mode collecte, et Apple refuse les fonctions cachées (règle 2.3.1).

Déjà réglé le 27 décembre 2026 : non-commerçant, app gratuite, pays choisis.
