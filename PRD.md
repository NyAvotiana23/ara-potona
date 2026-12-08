# **PRD — Ara-Potona**

[relive Mobile App Design Concept by Luca Canu on Dribbble](https://images.openai.com/static-rsc-4/S949J6nkbkSMBpQ5Qn8ocLDJKGsxwtjFJNqSCoVGqZXLPD9-rJJ0XuqZ6cPit0NJ5vEeU6OnuGZcLW7-D-t7mFfCk0ghLfRk0bguhkGCXoKJ4s2fnuClSVdpHWSF0IWH-I8qkFPTR_Act-uWxokm15lLIBFfnknx6WjIbAFlumI?purpose=inline)

[dribbble.com](https://dribbble.com/shots/24595032-relive-Mobile-App-Design-Concept?utm_source=chatgpt.com)

# **Ara-Potona**

## Être à l'heure dans sa vie. Ne rien rater. Vivre le présent, se souvenir du passé.

Offline-first

Android

Gratuit

Version complète

PRODUCT REQUIREMENTS DOCUMENT · VERSION 1.0 · 17 NOVEMBRE 2026

## **1. Présentation du produit**

### **1.1. Vision**

Ara-Potona est une application mobile personnelle qui permet à chacun de conserver les moments importants de sa vie, de prendre conscience de ses journées, de retrouver ses souvenirs et de mieux organiser son quotidien.

L'application repose sur une philosophie simple :

**Vivre pleinement le présent, apprécier les petits moments, conserver les souvenirs du passé et préparer sereinement les jours à venir.**

Ara-Potona ne doit pas être simplement un journal intime numérique. Elle doit devenir un compagnon personnel qui accompagne l'utilisateur dans sa vie quotidienne.

Elle combine :

- Un journal de souvenirs et d'émotions.
- Un outil de gratitude et de bien-être.
- Une mémoire photographique et géographique.
- Un espace de réflexion personnelle.
- Un outil d'organisation quotidienne.
- Un système de rappels et de motivation.

### **1.2. Signification du nom**

Ara-Potona représente l'idée d'être à l'heure dans sa vie, de ne rien rater et de vivre pleinement le présent tout en conservant la mémoire du passé.

Cette philosophie doit influencer toute l'expérience utilisateur, les textes, les illustrations, les notifications et les interactions.

### **1.3. Proposition de valeur**

Ara-Potona aide l'utilisateur à :

1. Se rappeler les bons moments de sa vie.
2. Identifier et apprécier les petits bonheurs quotidiens.
3. Conserver ses expériences, même les plus simples.
4. Visualiser sa vie à travers une chronologie et une carte.
5. Retrouver facilement les moments qui lui sont chers.
6. Se motiver et organiser ses journées.
7. Garder le contrôle total de ses souvenirs et de ses données.

### **1.4. Public cible**

L'application s'adresse à tous les publics, sans distinction d'âge, de profession ou de situation personnelle.

Elle doit être accessible aussi bien à une personne souhaitant simplement enregistrer quelques photos et souvenirs qu'à une personne souhaitant documenter quotidiennement sa vie.

## **2. Objectifs du produit**

| Objectif            | Résultat attendu                                     |
| ------------------- | ---------------------------------------------------- |
| Mémoire personnelle | Centraliser les souvenirs dans un espace unique      |
| Bien-être           | Encourager la reconnaissance des moments positifs    |
| Motivation          | Donner envie de profiter de chaque journée           |
| Organisation        | Centraliser tâches et rappels                        |
| Accessibilité       | Consulter ses données sans Internet                  |
| Confidentialité     | Conserver les données sur l'appareil                 |
| Pérennité           | Permettre le transfert des souvenirs entre appareils |

### **2.1. Principes fondamentaux**

- **Local-first :** les données appartiennent à l'utilisateur et sont conservées sur son appareil.
- **Offline-first :** aucune connexion Internet n'est nécessaire pour les fonctionnalités principales.
- **Privacy-first :** aucune transmission automatique des souvenirs vers un serveur.
- **User-controlled :** l'utilisateur choisit ce qu'il souhaite enregistrer.
- **Non culpabilisant :** aucune obligation de remplir son journal quotidiennement.
- **Positive experience :** l'interface doit donner envie de revenir et de conserver ses souvenirs.

## **3. Identité visuelle et expérience utilisateur**

### **3.1. Direction artistique**

Ara-Potona doit avoir une identité visuelle chaleureuse, colorée, positive et accueillante.

L'application ne doit pas ressembler à un outil professionnel de gestion de tâches. Elle doit évoquer un carnet de vie personnel, un espace de souvenirs et un compagnon quotidien.

**Principes graphiques :**

- Couleurs douces, chaleureuses et lumineuses.
- Illustrations expressives et discrètes.
- Icônes facilement compréhensibles.
- Cartes arrondies et espaces généreux.
- Animations fluides et naturelles.
- Typographie moderne et très lisible.
- Utilisation d'émojis pour exprimer les émotions lorsque cela améliore la compréhension.

Palette indicative :

Soleil

Corail

Rose

Nature

Ciel

Lavande

Ces couleurs constituent une direction artistique initiale, pas une charte graphique définitive.

### **3.2. Navigation principale**

Proposition de navigation inférieure à cinq entrées :

| Onglet    | Responsabilité                    |
| --------- | --------------------------------- |
| Accueil   | Vue d'ensemble et rétrospective   |
| Souvenirs | Journal, timeline, calendrier     |
| Carte     | Visualisation géographique        |
| Tâches    | Kanban et organisation            |
| Profil    | Paramètres, sécurité, sauvegardes |

L'ajout d'un souvenir doit être accessible rapidement depuis l'accueil et les autres sections, au moyen d'une action clairement identifiable.

### **3.3. Principes UX**

- Enregistrer un souvenir doit être rapide.
- Les champs facultatifs ne doivent jamais bloquer la création.
- La date et l'heure doivent être préremplies.
- Les photos doivent pouvoir être ajoutées directement depuis l'appareil.
- L'utilisateur doit pouvoir modifier ses souvenirs ultérieurement.
- Les formulaires doivent conserver leurs données en cas d'interruption lorsque cela est techniquement possible.
- Les états vides doivent encourager sans culpabiliser.

## **4. Spécifications fonctionnelles**

### **4.1. Module Souvenirs**

Fonctionnalité centrale

L'utilisateur doit pouvoir enregistrer les événements, expériences, émotions, réflexions et moments marquants de sa vie.

#### **4.1.1. Création d'un souvenir**

Chaque souvenir doit comporter les informations suivantes :

| Champ           | Type                       | Obligatoire |
| --------------- | -------------------------- | ----------- |
| Titre           | Texte                      | Non         |
| Description     | Texte multiligne           | Non         |
| Catégorie       | Catégorie                  | Oui         |
| Date            | Date                       | Oui         |
| Heure           | Heure                      | Oui         |
| Photos          | Plusieurs fichiers         | Non         |
| Enregistrements audio | Plusieurs fichiers   | Non         |
| Lieu            | Lieu enregistré ou nouveau | Non         |
| Coordonnées GPS | Latitude / longitude       | Non         |
| Favori          | Booléen                    | Non         |
| Importance      | Note personnalisable       | Non         |
| Rappels         | Rappel(s)                  | Non         |
| Tags            | Liste de mots-clés         | Non         |

Un souvenir peut contenir une ou plusieurs photos.

La création doit rester possible même si l'utilisateur ne renseigne qu'une catégorie et une date.

#### **4.1.2. Catégories de souvenirs**

L'application doit proposer des catégories prédéfinies correspondant aux différentes expériences humaines.

Exemples initiaux :

| Catégorie     | Émotion / intention       |
| ------------- | ------------------------- |
| Joyeux        | Bonheur et joie           |
| Reconnaissant | Gratitude                 |
| Inspirant     | Inspiration et découverte |
| Amour         | Affection et relations    |
| Fierté        | Réussite personnelle      |
| Triste        | Tristesse                 |
| Difficile     | Épreuve ou difficulté     |
| Réflexion     | Pensée personnelle        |
| Idée          | Nouvelle idée             |
| Autre         | Expérience diverse        |

L'utilisateur doit pouvoir :

- Créer ses propres catégories.
- Personnaliser leur nom.
- Choisir une couleur.
- Choisir une icône.
- Consulter les souvenirs d'une catégorie.
- Associer une catégorie à plusieurs souvenirs.

**Règle métier :** les catégories système sont protégées contre la suppression. Les catégories personnalisées peuvent être modifiées ou supprimées, avec traitement des souvenirs associés pour éviter toute perte accidentelle.

Les catégories système peuvent évoluer avec les versions de l'application, sans écraser les personnalisations de l'utilisateur.

#### **4.1.3. Liste de souvenirs**

La consultation doit proposer plusieurs modes :

- Timeline chronologique.
- Vue par journée.
- Vue par semaine.
- Vue mensuelle.
- Vue calendrier.
- Vue par catégorie.
- Vue par lieu.
- Vue des favoris.
- Recherche textuelle.

Chaque élément doit présenter les informations essentielles : date, titre, catégorie, aperçu du contenu, photo éventuelle et lieu.

#### **4.1.4. Recherche et filtres**

La recherche doit permettre de retrouver un souvenir selon :

- Son titre.
- Sa description.
- Sa catégorie.
- Son lieu.
- Sa date ou une période.
- Ses tags.
- Son statut favori.

Les filtres doivent pouvoir être combinés.

#### **4.1.5. Favoris**

L'utilisateur peut marquer un souvenir comme favori.

Une section dédiée doit afficher les souvenirs favoris, avec possibilité de les trier par date, catégorie ou lieu.

Les favoris doivent être accessibles rapidement depuis l'accueil.

#### **4.1.6. Gestion des photos**

L'utilisateur peut :

- Prendre une photo avec l'appareil photo.
- Importer une photo depuis la galerie.
- Ajouter plusieurs photos à un souvenir.
- Supprimer une photo sans supprimer le souvenir.
- Consulter les photos en plein écran.
- Parcourir une galerie associée à ses souvenirs.

Les photos doivent être conservées localement dans un espace privé de l'application, avec gestion des miniatures pour améliorer les performances.

Les métadonnées EXIF ne doivent pas être considérées comme la source de vérité de la date ou de la localisation du souvenir. Ces informations doivent être enregistrées explicitement dans la base de données.

#### **4.1.7. Enregistrements audio et transcription**

L'utilisateur peut enregistrer un message vocal pour capturer un souvenir ou une pensée sans écrire.

L'utilisateur peut :

- Enregistrer un son directement depuis un souvenir (micro de l'appareil).
- Mettre en pause, reprendre, arrêter et supprimer un enregistrement.
- Ajouter plusieurs enregistrements à un souvenir.
- Écouter immédiatement un enregistrement (lecture, pause, barre de progression).
- Consulter la transcription texte d'un enregistrement.
- Basculer librement entre l'écoute et la lecture de la transcription.

**Transcription par IA :**

- La transcription automatique par IA est une fonctionnalité **implémentée en toute dernière phase**.
- Les phases précédentes livrent uniquement l'enregistrement audio et sa lecture.
- Le modèle de données et l'interface doivent prévoir dès le départ l'emplacement de la transcription (champ vide tant que l'IA n'est pas livrée), afin d'éviter toute refonte.
- Le choix de la solution (locale sur l'appareil ou distante) reste à trancher. Une solution locale est à privilégier pour respecter les principes offline-first et privacy-first. Toute solution distante nécessiterait un consentement explicite et ne doit jamais être activée par défaut.
- La transcription ne remplace jamais l'audio original : les deux sont conservés.
- L'utilisateur peut corriger manuellement la transcription.

Les fichiers audio sont conservés localement dans l'espace privé de l'application, comme les photos. Le micro n'est demandé qu'au moment de l'enregistrement. Aucun enregistrement en arrière-plan n'est autorisé.

### **4.2. Module Lieux et carte géographique**

Fonctionnalité différenciante

Ce module constitue une représentation géographique de la vie de l'utilisateur.

Il ne s'agit pas simplement d'afficher les coordonnées GPS des souvenirs, mais de créer une véritable carte personnelle des endroits qui ont marqué son existence.

#### **4.2.1. Gestionnaire de lieux**

Un lieu est une entité indépendante pouvant être associée à plusieurs souvenirs.

Informations d'un lieu :

| Champ               | Description                  |
| ------------------- | ---------------------------- |
| Nom                 | Nom personnalisé du lieu     |
| Adresse             | Adresse ou description       |
| Latitude            | Coordonnée géographique      |
| Longitude           | Coordonnée géographique      |
| Photo de couverture | Photo facultative            |
| Description         | Informations complémentaires |
| Importance          | Niveau d'importance du lieu  |
| Date de création    | Date d'enregistrement        |

Exemples :

- Maison.
- Bureau.
- Université.
- Restaurant préféré.
- Parc.
- Destination de voyage.
- Lieu de rencontre.

#### **4.2.2. Réutilisation des lieux**

Lors de la création d'un souvenir, l'utilisateur peut sélectionner un lieu déjà enregistré dans une liste déroulante.

Il peut également créer un nouveau lieu directement depuis le formulaire.

La sélection d'un lieu existant doit éviter de créer plusieurs entrées pour un même endroit.

Les coordonnées GPS doivent être conservées afin de pouvoir représenter le lieu sur la carte.

#### **4.2.3. Carte interactive personnelle**

[iBucket: Bucket List App • Dream it. Plan it. Do it.](https://images.openai.com/static-rsc-4/Q4gZLUyClzLk37vjEkkmiDIFf9Toeo6K5dxvazTKHZZZicBrB9KQmPoYp_4pgR9SSwIOW-3Qu-Cplo8Y8LkXkm_VAdpnr8c0e59GllD9uXrOCstupbUNqFm8nyjUlmdpBIl1U1Qnj531lpjHufn8yAWO1QYil2IZFk9pufKZtII?purpose=inline)

[ibucket.app](https://ibucket.app/?utm_source=chatgpt.com)

L'application doit intégrer une carte interactive présentant l'ensemble des lieux enregistrés.

Chaque lieu est représenté par un marqueur visuel.

L'utilisateur peut :

- Zoomer et dézoomer.
- Déplacer la carte.
- Cliquer sur un marqueur.
- Consulter les informations du lieu.
- Afficher tous les souvenirs associés.
- Filtrer les souvenirs par catégorie et par période.
- Ajouter un nouveau lieu.
- Accéder à la fiche détaillée d'un lieu.

#### **4.2.4. Taille dynamique des lieux**

Exigence spécifique

C'est une fonctionnalité importante d'Ara-Potona.

L'utilisateur doit pouvoir donner plus ou moins d'importance visuelle à un lieu selon la valeur qu'il représente dans sa vie.

Par exemple :

- Un endroit où il a vécu un moment exceptionnel peut être affiché avec un marqueur beaucoup plus grand.
- Un lieu ordinaire peut conserver une taille normale.
- Un lieu associé à des expériences peu importantes peut être représenté avec un marqueur plus discret.

Le fonctionnement proposé :

1. Chaque lieu possède un niveau d'importance personnalisable.
2. L'utilisateur peut modifier ce niveau depuis la fiche du lieu.
3. La taille du marqueur sur la carte reflète ce niveau.
4. L'importance est indépendante du nombre de souvenirs associés.
5. Le niveau peut être modifié à tout moment.

Le niveau d'importance peut être représenté par une échelle de 1 à 5.

**Illustration du principe de visualisation**

Discret

Normal

Important

Mémorable

Représentation conceptuelle : les marqueurs peuvent également contenir une photo ou une illustration.

Lorsque plusieurs marqueurs se chevauchent, la carte doit utiliser un système de regroupement visuel (clustering). Le regroupement ne doit pas supprimer la distinction des niveaux d'importance.

#### **4.2.5. Fiche détaillée d'un lieu**

Lorsqu'un utilisateur sélectionne un lieu, l'application doit afficher :

- Son nom et sa localisation.
- Sa photo de couverture éventuelle.
- Son niveau d'importance.
- Le nombre de souvenirs associés.
- Une timeline des événements associés.
- Les photos prises à cet endroit.
- La possibilité d'ajouter un nouveau souvenir.
- La possibilité de modifier son importance.

**Exemple :** l'utilisateur sélectionne « Restaurant préféré » et retrouve toutes les soirées, rencontres, célébrations et expériences enregistrées à cet endroit.

### **4.3. Module Rétrospective quotidienne**

Fonctionnalité centrale

L'objectif est de permettre à l'utilisateur de prendre du recul sur sa journée et de conserver une trace de ce qu'il a vécu.

#### **4.3.1. Génération automatique**

Chaque jour à 19 h, une notification locale invite l'utilisateur à consulter sa rétrospective.

Le résumé est généré automatiquement à partir des informations disponibles :

- Souvenirs enregistrés pendant la journée.
- Catégories de moments.
- Tâches terminées.
- Moments favoris.
- Photos associées.
- Lieux visités lorsqu'ils sont connus.

Le traitement doit fonctionner sans Internet.

La génération ne doit pas dépendre d'une intelligence artificielle distante. Une logique locale et des modèles de présentation déterministes sont privilégiés afin de garantir la confidentialité et le fonctionnement hors ligne.

#### **4.3.2. Contenu du récapitulatif**

Exemple :

Rétrospective

19:00

# **Ta journée en quelques souvenirs ✨**

Une journée pleine de petits moments à conserver.

# **3**

Bons moments

# **2**

Photos

# **4**

Tâches terminées

**Ton moment marquant**

« J'ai passé un très bon moment avec mes amis aujourd'hui. »

**Tes souvenirs**

- 😊 Déjeuner avec des amis.
- 💡 Une nouvelle idée de projet.
- 🥰 Un moment en famille.

  Exemple illustratif, les données sont fictives.

Le récapitulatif doit également pouvoir être consulté depuis l'historique des journées.

#### **4.3.3. Règles métier**

- Une rétrospective est associée à une date.
- Elle est générée à partir des données de cette date.
- Une journée sans souvenir doit produire un état vide bienveillant, pas un message culpabilisant.
- L'utilisateur peut consulter les journées précédentes.
- La génération doit être idempotente : relancer le processus ne doit pas créer plusieurs rétrospectives identiques.
- L'utilisateur peut modifier ou enrichir son récapitulatif.
- Les souvenirs originaux restent indépendants de la rétrospective.

La notification de 19 h doit être configurable et désactivable.

Il faut également tenir compte des limitations d'exécution en arrière-plan d'Android : le traitement doit être planifié avec les mécanismes natifs adaptés, et l'application doit pouvoir générer la rétrospective au prochain démarrage si le système n'a pas exécuté la tâche à l'heure prévue.

### **4.4. Module Citations quotidiennes**

L'application dispose d'une bibliothèque de citations intégrée.

#### **4.4.1. Citation du jour**

Chaque jour, une citation est sélectionnée aléatoirement dans la bibliothèque locale.

Il ne faut pas afficher de catégories de citations ni demander à l'utilisateur de choisir un thème.

La sélection doit être stable pendant la journée : ouvrir plusieurs fois l'application ne doit pas changer la citation du jour.

Le changement intervient au nouveau jour local.

#### **4.4.2. Fonctionnalités**

- Afficher la citation du jour sur l'accueil.
- Afficher son auteur lorsqu'il est connu.
- Enregistrer une citation en favoris.
- Consulter les citations favorites.
- Parcourir la bibliothèque complète.
- Partager une citation.
- Télécharger des packs supplémentaires si disponibles.

La bibliothèque initiale doit être incluse dans l'application pour fonctionner hors ligne.

Les citations et leurs auteurs doivent être accompagnés de métadonnées fiables. Les contenus doivent respecter les droits d'auteur et les conditions de réutilisation.

### **4.5. Module Tâches et Kanban**

Fonctionnalité centrale

Ara-Potona intègre un gestionnaire de tâches simple, visuel et intuitif.

Le Kanban doit permettre de suivre les activités de l'utilisateur sans transformer l'application en outil de gestion de projet complexe.

#### **4.5.1. Colonnes Kanban**

Les colonnes par défaut sont :

1. À faire.
2. En cours.
3. Terminée.

L'utilisateur doit pouvoir déplacer les cartes d'une colonne à l'autre grâce au glisser-déposer.

Le changement de colonne doit être enregistré immédiatement dans SQLite.

#### **4.5.2. Informations d'une tâche**

| Champ               | Type                    |
| ------------------- | ----------------------- |
| Titre               | Texte                   |
| Description         | Texte                   |
| Statut              | Enumération             |
| Priorité            | Basse / moyenne / haute |
| Date de création    | Date                    |
| Date d'échéance     | Facultative             |
| Rappel              | Facultatif              |
| Sous-tâches         | Liste                   |
| Tags                | Liste                   |
| Date de terminaison | Facultative             |
| Souvenir associé    | Facultatif              |

#### **4.5.3. Fonctionnalités**

- Créer une tâche.
- Modifier une tâche.
- Supprimer une tâche.
- Déplacer une tâche par glisser-déposer.
- Créer des sous-tâches.
- Définir une échéance.
- Ajouter un rappel.
- Définir une priorité.
- Consulter les tâches terminées.
- Rechercher et filtrer les tâches.
- Consulter les tâches en retard.

#### **4.5.4. Lien entre tâches et souvenirs**

Une tâche terminée peut être transformée en souvenir ou associée à un souvenir existant.

Exemple :

Une tâche « Faire une randonnée » est terminée.

L'utilisateur peut créer un souvenir associé à cette activité, ajouter des photos, décrire son expérience et enregistrer le lieu.

Il ne faut cependant pas créer automatiquement un souvenir sans consentement de l'utilisateur.

### **4.6. Module Rappels et notifications**

L'application doit intégrer un système de notifications locales.

Types de notifications :

| Notification   | Exemple                                               |
| -------------- | ----------------------------------------------------- |
| Rétrospective  | « Ta journée mérite un petit souvenir. »              |
| Citation       | « Ta nouvelle pensée du jour est disponible. »        |
| Tâche          | « N'oublie pas ton activité prévue. »                 |
| Souvenir       | « Tu voulais te rappeler cet événement aujourd'hui. » |
| Souvenir passé | « Il y a un an, tu vivais ce moment ! »               |

L'utilisateur doit pouvoir :

- Activer ou désactiver chaque type de notification.
- Modifier l'heure de la rétrospective.
- Modifier l'heure de la citation.
- Créer des rappels personnalisés.
- Modifier ou supprimer un rappel.
- Définir une répétition.
- Choisir les jours concernés.

Les notifications doivent être planifiées localement, sans dépendance à un serveur.

L'application doit gérer les permissions Android, les changements de fuseau horaire, les redémarrages du téléphone et les modifications d'horloge.

### **4.7. Module Calendrier**

Un calendrier mensuel doit permettre de naviguer dans les journées enregistrées.

Fonctionnalités :

- Afficher les jours contenant des souvenirs.
- Afficher les indicateurs des différentes catégories.
- Consulter les événements d'une journée.
- Accéder à la rétrospective quotidienne.
- Naviguer entre les mois.
- Filtrer par catégorie.
- Retrouver les jours favoris.

Une journée peut contenir plusieurs types de souvenirs.

Le calendrier doit utiliser la date locale du souvenir, sans modifier les données historiques lors d'un changement de fuseau horaire.

### **4.8. Module Sécurité**

La confidentialité constitue un principe fondamental du produit.

#### **4.8.1. Verrouillage par PIN**

L'utilisateur peut activer un code PIN pour protéger l'accès à l'application.

Exigences :

- Configuration d'un PIN.
- Confirmation lors de sa création.
- Vérification à l'ouverture.
- Possibilité de modifier le PIN.
- Gestion sécurisée des tentatives incorrectes.
- Possibilité de configurer un verrouillage automatique.

Le PIN ne doit jamais être conservé en clair.

#### **4.8.2. Authentification biométrique**

L'utilisateur peut activer :

- Empreinte digitale.
- Face ID lorsque le matériel et le système Android proposent une authentification faciale compatible.

La biométrie doit passer par les mécanismes natifs Android. L'application ne doit jamais manipuler directement les données biométriques.

#### **4.8.3. Récupération**

Le processus de récupération du PIN doit être défini avant publication.

Comme l'application ne possède pas de compte utilisateur ni de serveur central, elle ne peut pas proposer une récupération classique par e-mail.

Une stratégie possible est de proposer une clé de récupération générée lors de l'activation de la sécurité et conservée par l'utilisateur.

L'absence de cette clé ne doit pas permettre de contourner le verrouillage ou de récupérer secrètement les données.

### **4.9. Module Sauvegarde, exportation et importation**

Fonctionnalité essentielle

Toutes les données doivent être portables.

L'utilisateur doit pouvoir transférer l'intégralité de son journal vers un autre appareil Android.

#### **4.9.1. Exportation**

Format proposé : archive ZIP.

Structure indicative :

```
ara-potona-backup.zip
│
├── manifest.json
├── database.sqlite
│
├── media/
│   ├── photos/
│   ├── audio/
│   ├── thumbnails/
│   └── covers/
│
├── metadata/
│   └── export-info.json
│
└── checksum.json
```

Le manifeste doit inclure :

- Version du format de sauvegarde.
- Version de l'application.
- Date d'exportation.
- Identifiant de sauvegarde.
- Nombre de souvenirs.
- Nombre de lieux.
- Nombre de tâches.
- Nombre de médias.

Les fichiers doivent être vérifiés par checksum afin de détecter les corruptions.

#### **4.9.2. Importation**

L'utilisateur peut :

- Sélectionner une archive Ara-Potona.
- Vérifier son intégrité.
- Prévisualiser les données.
- Consulter le nombre d'éléments à importer.
- Choisir le mode d'importation.

Deux modes sont à prévoir :

**Fusion :** ajouter les données de la sauvegarde aux données existantes, sans créer de doublons.

**Restauration :** remplacer les données actuelles par celles de la sauvegarde après confirmation explicite.

Une importation échouée ne doit jamais laisser la base de données dans un état partiellement corrompu.

#### **4.9.3. Portabilité**

Le format doit être versionné et documenté.

Une ancienne sauvegarde doit pouvoir être migrée vers le nouveau schéma lorsque cela est possible.

Les photos et les fichiers associés doivent être inclus dans l'archive.

#### **4.9.4. Exportation PDF**

Prévoir également un export PDF permettant de créer un document lisible contenant :

- Les souvenirs.
- Les dates.
- Les descriptions.
- Les photos.
- Les lieux.
- Les rétrospectives.

L'utilisateur doit pouvoir exporter une période précise ou l'ensemble de ses souvenirs.

## **5. Architecture technique**

### **5.1. Stack technologique**

La stack retenue est Ionic React avec TypeScript.

| Domaine             | Technologie                                         |
| ------------------- | --------------------------------------------------- |
| Framework           | Ionic React                                         |
| Langage             | TypeScript                                          |
| Compilation mobile  | Capacitor                                           |
| Plateforme initiale | Android                                             |
| Navigation          | React Router                                        |
| Base de données     | SQLite                                              |
| Gestion de données  | Repository pattern                                  |
| État global         | Zustand                                             |
| Formulaires         | React Hook Form                                     |
| Validation          | Zod                                                 |
| Kanban              | dnd-kit                                             |
| Cartographie        | Leaflet ou solution native compatible Capacitor     |
| Géolocalisation     | Capacitor Geolocation                               |
| Photos              | Capacitor Camera                                    |
| Audio               | Plugin Capacitor d'enregistrement audio (à valider) |
| Fichiers            | Capacitor Filesystem                                |
| Notifications       | Capacitor Local Notifications                       |
| Biométrie           | Plugin Capacitor compatible Android BiometricPrompt |
| Stockage sécurisé   | Android Keystore via plugin natif                   |
| Tests               | Vitest et tests E2E adaptés à Capacitor             |

Les bibliothèques exactes devront être vérifiées pour leur compatibilité avec les versions retenues d'Ionic, React, Capacitor et Android.

### **5.2. Architecture générale**

Ara-Potona doit utiliser une architecture modulaire et découplée.

**Présentation — Ionic React**

Pages · Components · Forms · Navigation

**Application Layer**

Use Cases · Services · Business Rules

**Domain Layer**

Entities · Types · Interfaces · Validation

**Infrastructure Layer**

SQLite · Filesystem · Notifications · GPS · Security

Les composants de présentation ne doivent pas exécuter directement les requêtes SQL.

Les opérations de données doivent passer par des repositories et des services dédiés.

### **5.3. Organisation des modules**

Structure indicative :

```
src/
├── app/
│   ├── navigation/
│   ├── providers/
│   └── configuration/
│
├── modules/
│   ├── memories/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── repositories/
│   │   └── schemas/
│   │
│   ├── categories/
│   ├── places/
│   ├── map/
│   ├── daily-review/
│   ├── quotes/
│   ├── tasks/
│   ├── calendar/
│   ├── reminders/
│   ├── security/
│   ├── backup/
│   └── settings/
│
├── shared/
│   ├── components/
│   ├── hooks/
│   ├── utilities/
│   ├── types/
│   └── constants/
│
├── infrastructure/
│   ├── database/
│   ├── filesystem/
│   ├── notifications/
│   ├── geolocation/
│   └── security/
│
└── theme/
    ├── variables.css
    └── global.css
```

Cette structure est indicative. Elle doit être adaptée aux conventions retenues, sans multiplier inutilement les fichiers ou les couches abstraites.

## **6. Modèle de données**

La base de données SQLite constitue la source de vérité de l'application.

Les données doivent être normalisées, avec des relations cohérentes et des contraintes d'intégrité.

### **6.1. Entités principales**

**Modèle conceptuel**

**Memory**

Souvenir principal

id · title · description · date · category_id · place_id · is_favorite · importance

**Category**

Catégories

**Place**

Lieux GPS

**Media**

Photos et médias

**Reminder**

Rappels

**Task**

Tâches et sous-tâches

status · priority · due_date · parent_task_id

**DailyReview**

Rétrospectives quotidiennes

**Quote / FavoriteQuote**

Citations et favoris

### **6.2. Tables proposées**

| Table                    | Responsabilité                       |
| ------------------------ | ------------------------------------ |
| memories                 | Souvenirs                            |
| categories               | Catégories système et personnalisées |
| places                   | Lieux enregistrés                    |
| media                    | Photos, audios et médias associés (type, durée, transcription facultative) |
| memory_tags              | Tags associés aux souvenirs          |
| tags                     | Référentiel des tags                 |
| tasks                    | Tâches et sous-tâches                |
| daily_reviews            | Rétrospectives                       |
| quotes                   | Bibliothèque de citations            |
| favorite_quotes          | Citations favorites                  |
| reminders                | Rappels                              |
| settings                 | Préférences de l'application         |
| notification_preferences | Préférences de notification          |
| schema_migrations        | Historique des migrations            |

### **6.3. Relations importantes**

- Une catégorie possède plusieurs souvenirs.
- Un lieu peut être associé à plusieurs souvenirs.
- Un souvenir peut contenir plusieurs médias.
- Un souvenir peut posséder plusieurs tags.
- Une tâche peut avoir plusieurs sous-tâches.
- Une tâche peut être associée à un souvenir.
- Une rétrospective appartient à une date.
- Une citation peut être ajoutée aux favoris.
- Un rappel peut être associé à un souvenir ou une tâche.

Les clés étrangères doivent être activées dans SQLite.

Les suppressions doivent respecter les relations métier. Par exemple, supprimer un lieu ne doit pas supprimer les souvenirs qui lui sont associés : ceux-ci doivent simplement perdre leur association au lieu, après confirmation.

### **6.4. Identifiants et dates**

- Utiliser des UUID pour les entités principales.
- Stocker les dates techniques dans un format normalisé.
- Conserver le fuseau horaire d'origine lorsque cela est nécessaire.
- Utiliser des dates locales explicites pour les événements de vie.
- Ajouter `created_at` et `updated_at` aux entités modifiables.
- Prévoir des identifiants stables pour les imports et les exports.

### **6.5. Gestion des migrations**

Les migrations SQLite doivent être versionnées.

Chaque nouvelle version de l'application doit pouvoir mettre à jour la base sans perdre les données existantes.

Une migration ne doit jamais être exécutée sans stratégie de protection en cas d'échec.

## **7. Exigences Offline-First**

L'absence de connexion Internet ne doit pas dégrader les fonctionnalités principales.

| Fonctionnalité             | Hors ligne                                     |
| -------------------------- | ---------------------------------------------- |
| Créer un souvenir          | Oui                                            |
| Modifier un souvenir       | Oui                                            |
| Consulter l'historique     | Oui                                            |
| Consulter les photos       | Oui                                            |
| Ajouter un lieu            | Oui                                            |
| Voir les lieux enregistrés | Oui                                            |
| Carte géographique         | Selon disponibilité des tuiles cartographiques |
| Créer une tâche            | Oui                                            |
| Kanban                     | Oui                                            |
| Notifications              | Oui                                            |
| Citation quotidienne       | Oui                                            |
| Rétrospective              | Oui                                            |
| Exportation                | Oui                                            |
| Importation                | Oui                                            |

### **7.1. Particularité de la cartographie**

Il faut distinguer deux éléments :

- Les coordonnées GPS des lieux, conservées localement.
- Le fond cartographique, qui peut dépendre d'un fournisseur externe.

L'application doit pouvoir afficher les lieux enregistrés même sans connexion, notamment sous forme de liste et de coordonnées.

Pour obtenir une carte visuelle hors ligne, il faudra prévoir une solution de tuiles cartographiques mises en cache ou téléchargées.

Le fournisseur de cartes devra être choisi en tenant compte des licences, des conditions d'utilisation, de la couverture géographique et des coûts éventuels.

Aucune clé API ne doit être exposée dans le code source.

### **7.2. Aucune dépendance à un backend obligatoire**

La V1 Android ne nécessite aucun backend distant.

Les fonctionnalités doivent être réalisées localement.

L'application ne doit pas exiger :

- La création d'un compte.
- Une connexion Internet pour démarrer.
- Une authentification distante.
- Une synchronisation cloud.
- Un serveur pour les rappels.
- Un service d'IA distant pour les rétrospectives.
- Un service d'IA distant pour la transcription audio, sauf consentement explicite de l'utilisateur.

## **8. Sécurité et confidentialité**

### **8.1. Protection des données**

Les données personnelles doivent rester sur l'appareil.

Les mesures recommandées :

- Base SQLite protégée.
- Chiffrement de la base de données avec une solution adaptée.
- Clé de chiffrement protégée par Android Keystore.
- Stockage privé des photos.
- PIN protégé par une fonction de dérivation de clé adaptée.
- Biométrie via les API natives.
- Pas de secrets en dur dans le code.
- Pas de journalisation des descriptions ou des souvenirs dans les logs techniques.

### **8.2. Permissions Android**

Les permissions doivent être demandées uniquement au moment où l'utilisateur utilise la fonctionnalité concernée.

| Permission         | Utilisation                 |
| ------------------ | --------------------------- |
| Caméra             | Prendre une photo           |
| Galerie / fichiers | Importer des photos         |
| Microphone         | Enregistrer un son          |
| Localisation       | Enregistrer un lieu         |
| Notifications      | Envoyer les rappels         |
| Biométrie          | Déverrouiller l'application |

Aucune collecte permanente de localisation en arrière-plan ne doit être effectuée.

### **8.3. Confidentialité**

Ara-Potona ne doit pas transmettre les souvenirs à des tiers.

Les publicités, trackers publicitaires et systèmes d'analyse comportementale intrusifs sont exclus de la conception initiale.

L'utilisateur doit pouvoir consulter les informations relatives aux permissions et à la gestion de ses données.

## **9. Paramètres de l'application**

Une section Paramètres doit permettre de gérer :

| Paramètre     | Description                     |
| ------------- | ------------------------------- |
| Thème         | Clair / sombre / système        |
| Notifications | Activation par catégorie        |
| Rétrospective | Heure et activation             |
| Citations     | Affichage et favoris            |
| Sécurité      | PIN et biométrie                |
| Stockage      | Espace occupé                   |
| Sauvegardes   | Exportation et importation      |
| Langue        | Langue de l'application         |
| À propos      | Version et informations produit |

L'architecture doit permettre d'ajouter ultérieurement de nouvelles langues.

L'interface initiale doit être disponible en français. L'internationalisation doit être prévue dès le début.

## **10. Exigences non fonctionnelles**

### **10.1. Performance**

- Lancement rapide de l'application.
- Chargement progressif des listes volumineuses.
- Miniatures pour les photos.
- Index SQLite sur les colonnes fréquemment recherchées.
- Pagination ou chargement incrémental pour les grandes collections.
- Opérations lourdes exécutées sans bloquer l'interface.
- Carte fluide malgré un nombre important de lieux.

### **10.2. Fiabilité**

- Aucune perte de données lors d'une fermeture inattendue.
- Transactions SQLite pour les opérations critiques.
- Sauvegarde avant les migrations sensibles.
- Vérification des archives avant importation.
- Gestion des erreurs de stockage.
- Prévention des doublons.
- Protection contre les imports incomplets.

### **10.3. Accessibilité**

- Contrastes suffisants.
- Taille de texte adaptable.
- Zones tactiles adaptées.
- Libellés compréhensibles.
- Icônes accompagnées de textes lorsque leur signification n'est pas évidente.
- Support des lecteurs d'écran.
- Ne pas utiliser uniquement la couleur pour distinguer les émotions ou les statuts.

### **10.4. Compatibilité**

La première version cible Android.

L'architecture doit néanmoins éviter les dépendances inutilement spécifiques à Android afin de faciliter une future adaptation iOS.

## **11. Parcours utilisateurs principaux**

### **11.1. Première ouverture**

1. L'utilisateur ouvre Ara-Potona.
2. Il découvre une présentation de la philosophie de l'application.
3. Il découvre les fonctionnalités principales.
4. Il accepte les conditions et informations de confidentialité.
5. Il arrive sur l'accueil.
6. Il peut configurer son PIN et la biométrie.
7. Il peut activer les notifications.
8. Il peut immédiatement enregistrer son premier souvenir.

La création d'un compte ne doit pas être demandée.

### **11.2. Enregistrement d'un souvenir**

1. L'utilisateur sélectionne « Ajouter un souvenir ».
2. Il choisit une catégorie.
3. Il ajoute une description.
4. Il peut ajouter plusieurs photos.
5. Il sélectionne un lieu existant ou en crée un nouveau.
6. Il peut modifier la date et l'heure.
7. Il peut ajouter le souvenir aux favoris.
8. Il enregistre.

Le souvenir apparaît immédiatement dans la timeline, le calendrier et les vues correspondantes.

### **11.3. Consultation d'un ancien souvenir**

1. L'utilisateur ouvre la section Souvenirs.
2. Il sélectionne une date ou utilise la recherche.
3. Il ouvre un souvenir.
4. Il consulte les détails, les photos et le lieu.
5. Il peut le modifier, le partager ou le mettre en favori.

### **11.4. Consultation de la carte**

1. L'utilisateur ouvre la carte.
2. Il visualise ses lieux enregistrés.
3. Il remarque que certains lieux sont représentés avec des marqueurs plus importants.
4. Il sélectionne un lieu.
5. Une fiche s'ouvre avec les souvenirs associés.
6. Il peut consulter chaque souvenir et modifier l'importance du lieu.

### **11.5. Rétrospective quotidienne**

1. À 19 h, une notification apparaît.
2. L'utilisateur ouvre Ara-Potona.
3. Il consulte le récapitulatif généré.
4. Il retrouve les souvenirs et les tâches de la journée.
5. Il peut compléter ou modifier sa rétrospective.

### **11.6. Transfert vers un nouveau téléphone**

1. L'utilisateur exporte ses données.
2. Il obtient une archive ZIP.
3. Il transfère cette archive sur son nouveau téléphone.
4. Il installe Ara-Potona.
5. Il sélectionne Importer une sauvegarde.
6. L'application vérifie l'archive.
7. Il choisit la restauration.
8. Ses souvenirs, lieux, photos, tâches, citations favorites et paramètres compatibles sont restaurés.

## **12. Règles métier transversales**

| ID     | Règle                                                                                        |
| ------ | -------------------------------------------------------------------------------------------- |
| BR-001 | Toute création de souvenir est enregistrée localement.                                       |
| BR-002 | Une catégorie système ne peut pas être supprimée par l'utilisateur.                          |
| BR-003 | Les catégories personnalisées peuvent être supprimées avec traitement de leurs associations. |
| BR-004 | Un souvenir peut exister sans photo ni localisation.                                         |
| BR-005 | Un lieu peut être associé à plusieurs souvenirs.                                             |
| BR-006 | L'importance d'un lieu est indépendante du nombre de souvenirs associés.                     |
| BR-007 | La taille du marqueur dépend du niveau d'importance du lieu.                                 |
| BR-008 | Une rétrospective ne doit pas dupliquer les données des souvenirs.                           |
| BR-009 | La citation du jour reste stable pendant une même journée locale.                            |
| BR-010 | Les tâches peuvent être associées aux souvenirs.                                             |
| BR-011 | Une tâche terminée ne crée pas automatiquement un souvenir.                                  |
| BR-012 | Les rappels sont locaux et configurables.                                                    |
| BR-013 | Une sauvegarde doit inclure les médias associés.                                             |
| BR-014 | Un import doit vérifier l'intégrité des données.                                             |
| BR-015 | L'application doit rester utilisable sans connexion Internet.                                |
| BR-016 | L'utilisateur conserve le contrôle de ses données.                                           |

## **13. Critères d'acceptation**

Les fonctionnalités ne sont considérées comme terminées que lorsque les comportements suivants sont vérifiés.

### **Souvenirs**

- Création, consultation, modification et suppression fonctionnelles.
- Plusieurs photos par souvenir.
- Enregistrement, lecture et suppression d'un audio dans un souvenir.
- Emplacement de transcription prévu (transcription IA livrée en dernière phase).
- Catégories système protégées.
- Création de catégories personnalisées.
- Recherche et filtres combinables.
- Gestion des favoris.
- Persistance après redémarrage du téléphone.

### **Lieux et cartographie**

- Création et réutilisation de lieux.
- Association de plusieurs souvenirs à un lieu.
- Affichage des lieux sur une carte.
- Affichage de tous les souvenirs d'un lieu.
- Modification de l'importance.
- Taille des marqueurs liée à l'importance.
- Gestion du chevauchement des marqueurs.
- Fonctionnement dégradé sans Internet.

### **Rétrospective**

- Génération quotidienne à partir des données locales.
- Notification configurable à 19 h par défaut.
- Consultation de l'historique.
- Absence de doublons.
- Gestion des journées sans souvenir.

### **Citations**

- Bibliothèque locale.
- Citation aléatoire du jour.
- Citation stable pendant la journée.
- Gestion des favoris.
- Consultation hors ligne.

### **Kanban**

- Création et modification des tâches.
- Déplacement entre colonnes.
- Persistance du statut après déplacement.
- Sous-tâches.
- Priorités et échéances.
- Rappels.
- Association avec les souvenirs.

### **Sécurité**

- Configuration du PIN.
- Déverrouillage biométrique.
- Protection des données.
- Gestion des tentatives incorrectes.
- Procédure de récupération documentée.

### **Sauvegardes**

- Exportation ZIP complète.
- Inclusion des photos.
- Vérification des checksums.
- Importation avec fusion.
- Importation avec restauration.
- Détection des doublons.
- Gestion des archives invalides.
- Compatibilité des anciennes sauvegardes.

## **14. Roadmap de développement**

Il n'y a pas de MVP fonctionnel réduit : l'objectif est de livrer toutes les fonctionnalités décrites dans ce PRD.

Le découpage ci-dessous représente des phases techniques de réalisation, et non des versions limitées du produit.

| Phase | Périmètre                                           |
| ----- | --------------------------------------------------- |
| 1     | Fondations Ionic, architecture, SQLite, migrations  |
| 2     | Souvenirs, catégories, photos, timeline             |
| 3     | Lieux, GPS, carte et importance visuelle            |
| 4     | Calendrier, favoris et recherche                    |
| 5     | Citations et rétrospectives                         |
| 6     | Tâches et Kanban                                    |
| 7     | Rappels et notifications                            |
| 8     | PIN, biométrie et chiffrement                       |
| 9     | Importation, exportation et PDF                     |
| 10    | Tests complets, optimisation et publication Android |
| 11    | Transcription IA des enregistrements audio (dernière phase) |

L'enregistrement et la lecture audio sont livrés avec la phase 2 (souvenirs et médias). Seule la transcription IA est reportée à la phase 11.

Chaque phase doit être intégrée et testée avant de passer à la suivante.

## **15. Stratégie de tests**

Les tests doivent couvrir les différentes couches de l'application.

**Tests unitaires**

- Services métier.
- Calcul des rétrospectives.
- Sélection des citations.
- Calcul de l'importance des lieux.
- Validation des formulaires.
- Gestion des dates.

**Tests d'intégration**

- Repositories SQLite.
- Relations entre souvenirs et lieux.
- Relations entre tâches et souvenirs.
- Migrations.
- Importation et exportation.
- Gestion des fichiers.

**Tests fonctionnels**

- Parcours de création d'un souvenir.
- Navigation entre les vues.
- Glisser-déposer Kanban.
- Consultation d'un lieu.
- Configuration des notifications.
- Verrouillage et déverrouillage.

**Tests de robustesse**

- Stockage saturé.
- Application fermée brutalement.
- Permissions refusées.
- GPS indisponible.
- Archive corrompue.
- Importation interrompue.
- Changement de date et de fuseau horaire.
- Redémarrage Android.
- Base de données volumineuse.

## **16. Indicateurs de réussite**

Même si Ara-Potona est entièrement gratuite et sans serveur, des indicateurs peuvent être utilisés lors des tests et éventuellement consultés localement par l'utilisateur.

| Indicateur                      | Objectif                          |
| ------------------------------- | --------------------------------- |
| Temps de création d'un souvenir | Réduire les frictions             |
| Nombre de souvenirs enregistrés | Mesurer l'utilisation             |
| Utilisation des favoris         | Mesurer la valeur de mémorisation |
| Utilisation de la carte         | Mesurer l'intérêt géographique    |
| Consultation des rétrospectives | Mesurer l'engagement              |
| Utilisation des citations       | Mesurer l'intérêt motivationnel   |
| Utilisation du Kanban           | Mesurer l'intérêt organisationnel |
| Réussite des restaurations      | Garantir la portabilité           |

Aucune télémétrie distante ne doit être activée par défaut pour mesurer ces indicateurs.

## **17. Évolutions futures envisageables**

Ces possibilités ne sont pas nécessaires à la première livraison, mais l'architecture doit éviter de les rendre impossibles.

- Version iOS.
- Synchronisation entre plusieurs appareils.
- Sauvegarde cloud facultative et chiffrée.
- Widgets Android pour la citation du jour.
- Widget d'ajout rapide d'un souvenir.
- Album annuel de souvenirs.
- Récapitulatif mensuel et annuel.
- Exportation sous forme de livre numérique.
- Partage sélectif de souvenirs.
- Importation de photos et souvenirs depuis d'autres applications.
- Statistiques personnelles et visualisations de vie.
- Mode voyage pour regrouper les souvenirs d'un séjour.

## **18. Points à trancher avant la spécification technique définitive**

Le PRD couvre maintenant le périmètre fonctionnel complet. Quelques décisions d'implémentation restent à valider pour éviter de figer des choix techniques qui pourraient poser problème.

**Décisions complémentaires**

5 questions

**1. Quelle est la signification de l'importance d'un lieu ?**

Tu as indiqué que l'utilisateur doit pouvoir agrandir ou réduire un lieu sur la carte.

Entièrement manuelle : l'utilisateur choisit 1 à 5.

Automatique selon le nombre de souvenirs ou leurs catégories.

Automatique par défaut, mais modifiable manuellement.

**2. Quelle stratégie pour les cartes hors ligne ?**

Les coordonnées resteront toujours locales, mais le fond de carte nécessite une stratégie spécifique.

Carte affichée avec Internet uniquement, liste des lieux disponible hors ligne.

Téléchargement de zones cartographiques pour utilisation hors ligne.

Carte en ligne et possibilité de télécharger des zones.

**3. Comment récupérer l'accès après un oubli du PIN ?**

Sans compte ni serveur, il faut prévoir une méthode de récupération.

Clé de récupération personnelle à conserver.

Récupération uniquement à partir d'une sauvegarde.

Réinitialisation complète avec suppression des données locales.

**4. Comment gérer les souvenirs tristes ?**

Certains souvenirs peuvent être particulièrement personnels.

Même visibilité que tous les autres souvenirs.

Possibilité de masquer certains souvenirs.

Possibilité de protéger certains souvenirs par une sécurité supplémentaire.

**5. Quelle politique pour les vidéos ?**

Les vidéos peuvent occuper beaucoup d'espace local.

Photos uniquement pour la première version.

Photos et vidéos dès la première version.

Photos et vidéos avec limites de taille configurables.

**Autres remarques (facultatif)**

Valider mes décisions

## **19. Définition finale du produit**

# **Ara-Potona ✨**

*Être à l'heure dans sa vie. Ne rien rater. Vivre le présent, se souvenir du passé.*

Ara-Potona est un compagnon personnel de vie qui aide chacun à conserver les moments qui comptent, à apprécier les petites choses du quotidien, à retrouver les souvenirs importants et à mieux organiser son avenir.

Une application entièrement gratuite, conçue pour fonctionner hors ligne, dans laquelle les souvenirs appartiennent exclusivement à leur utilisateur.

**Chaque journée mérite d'être vécue. Chaque moment important mérite d'être conservé.**