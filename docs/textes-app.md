# Lutèce : tous les textes de l'app

Relevés dans le code le 24 décembre 2026, mot pour mot. Les anecdotes, les quiz et les noms des 339 lieux n'y sont pas.

Ce qui change selon le joueur est entre crochets : [nom du lieu], [points]. Pour corriger un texte, donnez-moi son numéro et la nouvelle phrase.

**Partie A**, les textes à lire : confidentialité, crédits, données, autorisations (1 à 6).
**Partie B**, les écrans du jeu (7 à 18).
**Partie C**, ce que les joueurs ne voient pas ou presque (19 à 21).

---

# Partie A. Les textes à lire

## 1. Confidentialité

*Profil → Confidentialité*

Lutèce se joue sans compte, sans publicité et sans suivi. Votre position n’est lue que lorsque l’app est ouverte.

**Les classements**
Lutèce envoie votre pseudo, votre photo de profil, vos quiz, vos signalements, le tirage de votre lieu du jour et, pour chaque capture, le lieu, l’heure, votre position et ce qui sert à la vérifier. Les autres joueurs ne voient que votre pseudo, votre photo de profil et vos points. Quitter les classements efface tout.

> Lien : **Classements**

**Vos photos, si vous les contribuez**
Elles partent avec l’heure, votre position et votre cap, pour améliorer la reconnaissance. Seul le développeur les voit.

> Lien : **Contribuer mes photos**

**Où vont ces données**
Chez Supabase, à Paris, sous un identifiant anonyme. Elles y restent jusqu’à ce que vous les effaciez. Apple (la carte) et Wikimedia (des photos) reçoivent aussi les demandes de votre téléphone.

**Vos droits**
Responsable : Nathan Tessot. Écrivez-lui pour consulter, corriger ou effacer vos données. Vous pouvez aussi saisir la CNIL.

> Lien : **tessotnathan75@gmail.com**

## 2. Crédits

*Profil → Crédits et licences*

- **Monuments** (Licence Ouverte 2.0) : Base Mérimée, ministère de la Culture
- **Bâtiments** (ODbL) : © les contributeurs d’OpenStreetMap
- **Textes** (CC BY-SA 4.0) : D’après Wikipédia
- **Photos** : Wikimedia Commons, auteurs et licences lieu par lieu
- **Dessins** : Créés avec une IA d’après ces photos (CC BY-SA si la photo l’est)
- **Logiciels et polices** : Leurs licences

*La page « Licences » contient les textes officiels, en anglais, de tout ce qui est dans l'app : 11 textes, écrits par `scripts/build-licences.js`. Elle finit par un lien : « Composants d’ONNX Runtime ».*

## 3. Auteurs des photos

*Crédits → Photos, ou Dessins*

Touchez une photo pour voir sa page et sa licence.

Puis la liste : [nom du lieu], [auteur], [licence]. À côté de la photo qui a servi au dessin : « · photo du dessin ». Quand l'information manque : « Auteur inconnu », « Licence sur Commons ».

## 4. Contribuer mes photos

*Profil → Contribuer mes photos. Titre de la page : « Contribuer ».*

Vos photos aident Lutèce à mieux reconnaître les monuments.

Les photos de vos captures partent, même celles déjà faites, avec l’heure, votre position et votre cap. Seul le développeur les voit.

Évitez les visages de près. Avant de supprimer l’app, effacez vos photos ici : après, vous ne pourrez plus.

Interrupteur : « Contribuer mes photos »

État, sous l'interrupteur :
- « [12] photos envoyées · [3] en attente »
- « [12] photos envoyées »
- « Envoi en cours… »
- « Suppression en cours… »

En cas d'échec : « Le dernier envoi a échoué (pas de réseau ?). Lutèce réessaiera à votre retour dans l’app. » Bouton « Réessayer ».

Bouton « Supprimer mes contributions », qui ouvre une carte :
- **Supprimer vos contributions ?** Vos [12] photos seront effacées du serveur avec leurs informations, et la contribution s’arrêtera. Votre collection reste sur le téléphone. (Avec une seule photo : « Votre photo sera effacée du serveur avec ses informations ».) Boutons « Annuler » et « Supprimer ».
- En cas d'échec : **Suppression impossible.** Le serveur n’a pas répondu. Vérifiez votre connexion et réessayez. Bouton « Fermer ».

## 5. Rejoindre les classements

*Seulement pour un joueur qui n'a pas encore de pseudo, ou qui a quitté les classements. Titre de la page : « Classement ».*

Comparez vos points avec ceux des autres joueurs.

Lutèce envoie vos captures, avec l’heure et votre position pour les vérifier, et vos quiz. Les autres ne voient que votre pseudo, votre photo de profil et vos points.

Vous pouvez quitter et tout effacer quand vous voulez.

Champ : « Votre pseudo ». Bouton : « Rejoindre les classements », puis « Inscription… ».

En cas d'échec : « Impossible de rejoindre les classements pour l’instant (pas de réseau ?). »

## 6. Autorisations demandées par l'iPhone

La question elle-même est écrite par Apple ; dessous, l'iPhone affiche notre phrase.

- **Position** : Pour afficher les monuments autour de vous et vérifier que vous êtes devant au moment de la capture.
- **Appareil photo** : Pour photographier les monuments que vous capturez.
- **Mouvements** (demande jamais affichée, Apple exige seulement que la phrase existe) : Lutèce ne lit pas les mouvements de votre iPhone.

---

# Partie B. Les écrans du jeu

## 7. Premier lancement

*Revient aussi par Profil → Revoir l’introduction.*

| Page | Titre | Texte | Bouton |
|---|---|---|---|
| 1 | Lutèce | Explorez Paris, capturez ses monuments et relevez des défis. | Commencer |
| 2 | Découvrez Paris autrement | Parcourez la ville et capturez ses monuments pour enrichir votre collection. | Suivant |
| 3 | Visez, capturez | Quand vous êtes devant un monument, prenez-le en photo pour en apprendre plus sur lui. | Suivant |
| 4 | Collectionnez et progressez | Gagnez des points, débloquez des badges et grimpez dans le classement. | Suivant |
| 5 | Activez la géolocalisation | Elle montre les monuments proches et vérifie que vous êtes bien devant. | Continuer |
| 6 | Choisissez votre pseudo | Les autres joueurs le verront dans le classement, avec vos points. | Continuer |
| 7 | Bienvenue à Lutèce ! | Le premier monument est peut-être au coin de la rue ! | C’est parti ! |

Page 5, sous le dessin : « Lutèce ne lit votre position que lorsque l’app est ouverte. »

Page 6 :
- champ : « Votre pseudo », rempli d'avance avec un pseudo au hasard : Flâneur, Arpenteur, Lutécien, Bouquiniste ou Vadrouilleur, suivi d'un nombre ;
- pseudo trop court ou trop long : « Votre pseudo doit compter de 3 à 20 caractères. »
- insulte : « Ce pseudo n’est pas accepté. Choisissez-en un autre. »
- sans réseau : « Impossible de le changer pour l’instant (pas de réseau ?). »

## 8. Onglets et carte

Onglets : « Carte », « Collection », « Défis », « Profil », écrits sous leur icône. Celui du milieu n'a que son icône ; VoiceOver le lit « Photo ».

Sur la carte, toucher un lieu montre une fiche : [nom du lieu], puis une ligne comme « Hôtel · XVIIe siècle ». Pour un lieu impossible à capturer, elle finit par « consultation seule » (aucun aujourd'hui).

## 9. Photo (capture)

Sans la position : « Pour capturer un monument, Lutèce a besoin de votre position. » Bouton « Activer ma position ».

Sans la caméra :
- « Sans la caméra, la capture se fera sans photo. » Bouton « Autoriser la caméra ».
- « Caméra indisponible : la capture se fera sans photo. »

Au-dessus du bouton, le lieu visé : [nom du lieu], sa distance (« 42 m », ou « ici »), puis « +[50] », « Défi du jour · +[150] » ou « Capturé ».

Pendant l'attente : « Position… », « Analyse… », puis « On compare votre photo… ».

Quand la capture ne se fait pas :
- « Aucun monument à portée »
- « Visez le monument »
- « Boussole perdue : faites des 8 »
- « Déjà capturé »
- « Non reconnu : rapprochez-vous »
- « Sans photo : approchez-vous à 30 m »

## 10. Quand l'app hésite

**C’est lequel ?** (plusieurs lieux possibles) ou **C’est bien lui ?** (un seul)

La phrase dessous, selon le cas :
- Votre photo ressemble à plusieurs monuments. Lequel venez-vous de photographier ?
- Lutèce ne peut pas le vérifier sur votre photo : choisissez celui que vous avez devant vous.
- Lutèce ne peut pas le vérifier sur votre photo : confirmez que vous êtes bien devant.
- Sans photo, Lutèce ne peut pas le vérifier : choisissez celui que vous avez devant vous.
- Sans photo, Lutèce ne peut pas le vérifier : confirmez que vous êtes bien devant.

Sous chaque lieu : « À [42 m] » ou « Vous y êtes ».

Boutons : « Oui, c’est lui » et « Non, ce n’est pas lui », ou « Aucun de ceux-là ».

## 11. Victoire, quiz et bilan

**Capturé !** [nom du lieu], [4e arrondissement]
« Défi du jour : points × 3 » (si c'est lui), la rareté, « +[50] points ».
Boutons « Jouer le quiz » et « Plus tard », ou « Continuer » s'il n'y a pas de quiz.

**Quiz**
- Bonne réponse : « Bien vu ! +5 points »
- Mauvaise réponse : « Raté ! Voici l’histoire »
- Boutons « Question suivante », puis « Voir le bilan »

**Bilan**
- Titre : « Sans faute ! », « [2] sur [3] », ou le nom du lieu si le quiz est laissé pour plus tard
- Lignes : « Capture » ou « Défi du jour », « Quiz » (« à faire, sur la fiche » s'il n'est pas joué), « Total »
- « Série terminée ! », « Arrondissement terminé ! »
- « Badge gagné ! » ou « Badges gagnés ! »
- Boutons « Continuer » et « Voir la fiche »

## 12. Fiche d'un lieu

État : « Capturé », « À capturer », et pour un lieu impossible à capturer (aucun aujourd'hui) « Consultation seule : sous terre » ou « Consultation seule : emplacement à préciser ».

À droite de la rareté, un bouton : « Voir sur la carte ».

Si l'essentiel ne se voit pas de la rue : « Ce qui est protégé ici est à l’intérieur ou sur cour : de la rue, on voit le bâtiment qui l’abrite. »

**Anecdotes**
- « [2] anecdotes à débloquer » ou « Une anecdote à débloquer »
- avant la capture : « Capturez ce lieu, puis jouez le quiz »
- après la capture : « Jouez le quiz : jusqu’à +[20] points »
- s'il n'y en a pas : « Les anecdotes de ce lieu ne sont pas encore écrites. »

**En bref**
« Nom officiel », « Genre », « Époque » ([XVIIe siècle]), « Architecte » ou « Architectes », « Protection » : « [Classé] au titre des monuments historiques », ou « Aucune : ce lieu n’est pas un monument historique ».

**Progression** : les séries et l'arrondissement du lieu, avec « [3]/[12] ».

**Sources** : les liens, dont « Wikipédia », « Notice Mérimée (ministère de la Culture) » et « Wikidata ». Puis :
- Anecdotes rédigées avec l’aide d’une IA à partir de ces sources, et diffusées sous licence CC BY-SA 4.0.
- ou, sans article Wikipédia : Anecdotes rédigées avec l’aide d’une IA à partir de ces sources.

Fiche qui n'existe pas : « Ce monument est introuvable. »

**Raretés** : « Commun » (10 points), « Peu commun » (25), « Rare » (50), « Légendaire » (100).

## 13. Collection

- Compteur : « [12] / 339 lieux capturés » (ou « lieu capturé ») et « [450] points »
- Titre de la bande : « Séries »
- Filtres : « Tous », « Capturés », « À capturer »
- Recherche : « Nom ou numéro »
- Chapitres : « [4e] arrondissement », ou « Hors des arrondissements »
- Chaque carte : « N° [042] » et le nom du lieu
- Rien de capturé : « Votre collection est vide. Approchez-vous d’un monument et capturez-le depuis l’onglet Photo. »
- Recherche sans résultat : « Aucun lieu ne correspond. »
- Page d'un arrondissement : « [3] sur [18] capturés »

**Les 21 séries** : Ponts, Fontaines, Passages couverts, Gares, Places et jardins, Églises, « Synagogues, temples et mosquée », Couvents et abbayes, Hôtels particuliers, Hôtels particuliers du Marais, Théâtres et opéras, « Cabarets, cinémas et salles », « Cafés, brasseries et restaurants », Grands magasins, Musées, Monuments et statues, Portes et barrières, Écoles et universités, Hôpitaux, Stades, Cimetières.

## 14. Défis

**Défi du jour**
- « DÉFI DU JOUR · ENCORE [7 H 42] », puis [nom du lieu], « 3 × [50] points », la rareté et la distance
- réussi : « DÉFI DU JOUR · RÉUSSI » et « Revenez demain »
- plus rien à capturer : « DÉFI DU JOUR », « Vous avez tout capturé. »

**Classement**
- « CETTE SEMAINE · ENCORE [5 J 23 H] »
- « Vous êtes [3e] avec [450 points]. »
- « Capturez un lieu pour commencer. »
- « Personne n’a encore de points cette semaine : à vous de prendre la tête. »
- « Classement indisponible pour l’instant (pas de réseau ?). »
- « Tout le classement »
- pour un joueur sans pseudo : « Rejoindre le classement »

**À portée** : les badges les plus proches, avec leur condition.

**Près de vous** : [nom du lieu], « [Rare] · [270 m] », « et [4] autres lieux à moins de [500 m] » (ou « autre lieu »).

## 15. Classement

- « Semaine » et « Général », puis « Paris », « 1er », « 2e »… jusqu'à « 20e »
- « Vous », à côté de votre pseudo
- « Chargement… »
- « Classement indisponible pour l’instant (pas de réseau ?). » Bouton « Réessayer »
- « Personne n’a encore de capture comptée ici cette semaine. »
- « Personne n’a encore de capture comptée ici. »
- « Capturez un lieu pour commencer. »
- « Un pseudo déplacé ? Touchez le joueur pour le signaler. »
- « Une capture en attente compte dès que le développeur de Lutèce la valide. »
- « Le dernier envoi a échoué (pas de réseau ?). Lutèce réessaiera à votre retour dans l’app. » Bouton « Réessayer »
- Bouton « Quitter les classements », puis « Départ… »

Les cartes :
- **Signaler ce joueur ?** Si le pseudo « [pseudo] » est déplacé, dites-le au développeur de Lutèce. Vous ne le verrez plus. Boutons « Annuler » et « Signaler ». Ensuite, son pseudo devient « Joueur masqué ».
- **Signalement impossible.** Le serveur n’a pas répondu. Vérifiez votre connexion et réessayez.
- **Quitter les classements ?** Votre pseudo, vos captures et vos quiz seront effacés du serveur. Votre collection reste sur le téléphone. Boutons « Annuler » et « Quitter ».
- **Impossible de quitter.** Le serveur n’a pas répondu. Réessayez plus tard.

## 16. Profil

- Sans pseudo : « Joueur anonyme »
- Chiffres : « Points », « Lieux capturés » ou « Lieu capturé »
- Lien « Changer de pseudo », ou « Choisir un pseudo »
- « Badges · [5]/41 » et « Tout voir »
- **Vos données** : « Contribuer mes photos » (« Activé » ou « Désactivé »), « Confidentialité »
- **À propos** : « Revoir l’introduction », « Crédits et licences »
- En bas : « Lutèce 1.0.0 »

**Changer de pseudo** (carte) : « Il apparaît dans les classements. » Boutons « Annuler » et « Enregistrer ». Mêmes messages d'erreur qu'au premier lancement (7).

**Photo de profil** (page)
- « Prenez le dessin d’un lieu que vous avez capturé. Chaque capture en ajoute un. »
- rien de capturé : « Capturez un lieu pour prendre son dessin comme photo de profil. »

## 17. Badges

État : « Gagné », « À gagner », ou où vous en êtes : « 2/10 », « 3/7 jours », « 1/4 saisons », « 6/10 km ». Bouton « Fermer ».

**Collection**
- **Première capture** : Capturez votre premier monument.
- **Flâneur** : Capturez 10 monuments.
- **Promeneur** : Capturez 25 monuments.
- **Explorateur** : Capturez 50 monuments.
- **Érudit** : Capturez 100 monuments.
- **Encyclopédiste** : Capturez 200 monuments.

**Rareté**
- **Incontournable** : Capturez un lieu rare ou légendaire.
- **Légende** : Capturez un lieu légendaire.
- **Chasseur de légendes** : Capturez 10 lieux légendaires.

**Paris**
- **Les deux rives** : Capturez un lieu sur la rive gauche et un sur la rive droite le même jour.
- **20 sur 20** : Capturez un lieu dans chacun des 20 arrondissements.
- **Terrain connu** : Capturez tous les lieux d’un arrondissement.

**Séries**
- **Collectionneur** : Terminez une série.
- Un badge par série, à son nom : Capturez tous les lieux de la série « [Ponts] ».

**Moments**
- **Lève-tôt** : Capturez un lieu dans l’heure qui suit le lever du soleil.
- **Noctambule** : Capturez un lieu la nuit, entre le coucher et le lever du soleil.
- **Journée chargée** : Capturez 10 lieux le même jour.
- **Une semaine à Paris** : Capturez au moins un lieu 7 jours de suite.
- **Quatre saisons** : Capturez un lieu à chaque saison.

**Marche**
- **Ça use les souliers** : Parcourez 10 km d’une capture à l’autre : les trajets entre les captures d’une même journée s’additionnent, à vol d’oiseau.
- **Marathonien** : Parcourez 42 km d’une capture à l’autre : les trajets entre les captures d’une même journée s’additionnent, à vol d’oiseau.

## 18. Version sans serveur

*Seulement si l'app est compilée sans l'adresse du serveur. Les joueurs ne le verront pas.*

- « Cette version de Lutèce n’a pas de classement : elle ne connaît aucun serveur. »
- « Cette version de Lutèce n’envoie rien : elle ne connaît aucun serveur. »

---

# Partie C. Ce que les joueurs ne voient pas, ou presque

## 19. Lus à voix haute pour les joueurs malvoyants (VoiceOver)

- Partout : « Retour », « Fermer »
- Premier lancement : « Étape [2] sur 5 »
- Carte : « Ma position », « Activer ma position »
- Photo : « Capturer », « On compare votre photo », « Cap [135] degrés », « Boussole indisponible »
- Quiz : « Question [1] sur [3] », « Plus tard », « [réponse], bonne réponse », « [réponse], raté »
- Fiche : « Votre photo », « Dessin du lieu », « Image [1] sur [2] »
- Collection : « Chercher un lieu », « Fermer la recherche », « [N° 042], [nom du lieu], capturé » (ou « à capturer »), « [série], [3] sur [12] »
- Défis : « Défi du jour : [nom du lieu], [150] points, encore [7 h 42] », « Défi du jour réussi : [nom du lieu] », « Classement de la semaine, encore [5 j 23 h]. [1er] [pseudo], [450 points] »
- Profil : « Changer de photo de profil », « Lieux capturés : [12] sur [339] », « Tous les badges, [5] gagnés sur [41] », « [badge], à gagner, [2/10] », « Votre pseudo »
- Classements : « Votre pseudo »

## 20. Mode collecte

*Votre outil pour les photos de test. Aucun bouton de l'app n'y mène.*

**Mode collecte**
Chaque photo prise depuis l’écran de capture devient un exemple du jeu de test : Lutèce garde la photo, votre position, votre cap, ce qu’elle aurait décidé et le monument que vous lui indiquez. Rien n’est ajouté à votre collection, et rien ne quitte le téléphone, sauf si vous contribuez vos photos.

« [12] photos · [2] sans monument », « Aucun monument ». Sur l'écran photo : « Collecte · [12] ».

**Qu’avez-vous photographié ?**
Mode collecte : choisissez le monument que montre votre photo. Elle rejoint le jeu de test, pas votre collection.
- « De biais », « En partie caché »
- « [42 m] · dans le viseur », « [42 m] · à portée »
- « Aucun monument à moins de 300 m. »
- « Aucun monument de Lutèce » : Une rue, un immeuble, un lieu qui n’est pas dans l’app
- « Ne pas garder cette photo »
- « Photo n° [13] gardée »

**Vérification du modèle** (écran de développement, lui aussi sans bouton) : « Lancer la vérification », « En cours », et des mesures en millisecondes.

## 21. Textes écrits mais jamais affichés

**Phrases de rareté**
- Rare : Un lieu que beaucoup connaissent.
- Légendaire : L’un des lieux les plus célèbres de Lutèce.

**Descriptions des séries**
- Ponts : Les ponts, passerelles et viaducs.
- Fontaines : De la fontaine des Innocents à la fontaine Saint-Michel.
- Passages couverts : Les galeries marchandes couvertes du XIXe siècle.
- Gares : Les grandes gares parisiennes, d'hier et d'aujourd'hui.
- Places et jardins : Les places, squares et jardins où Paris respire.
- Églises : Églises, chapelles, basiliques et cathédrales.
- Synagogues, temples et mosquée : Les synagogues, les temples protestants et la Grande Mosquée.
- Couvents et abbayes : Couvents et abbayes, souvent devenus autre chose.
- Hôtels particuliers : Les demeures des grandes familles, du XVIe au XIXe siècle.
- Hôtels particuliers du Marais : Les hôtels particuliers du Marais, dans le 3e et le 4e.
- Théâtres et opéras : Les théâtres et les opéras.
- Cabarets, cinémas et salles : Cabarets, cinémas, salles de spectacle et de concert.
- Cafés, brasseries et restaurants : Cafés, brasseries et restaurants entrés dans l'histoire.
- Grands magasins : Les grands magasins et les commerces célèbres.
- Musées : Les musées.
- Monuments et statues : Colonnes, arcs, statues et mémoriaux.
- Portes et barrières : Les portes de l'ancienne enceinte et les barrières de l'octroi.
- Écoles et universités : Lycées, écoles et universités.
- Hôpitaux : Hôpitaux et hospices.
- Stades : Stades, salles de sport et piscine.
- Cimetières : Les cimetières.
