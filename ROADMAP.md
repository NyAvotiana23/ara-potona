# **Ara-Potona — Plan de réalisation du projet**

Je recommande de découper la réalisation d'Ara-Potona en **6 grandes phases**, elles-mêmes divisées en étapes techniques et fonctionnelles.

L'objectif est de construire une application cohérente, avec une architecture solide dès le départ, sans développer toutes les fonctionnalités simultanément.

Ce découpage ne réduit pas le périmètre : toutes les fonctionnalités du PRD sont conservées.

# **Roadmap globale**

6 PHASES DE RÉALISATION

Produit complet

## **01**

**Fondations techniques**

Architecture, environnement et SQLite

## **02**

**Cœur de l'application**

Souvenirs, catégories, photos et timeline

## **03**

**Mémoire géographique**

Lieux, GPS et carte interactive

## **04**

**Expérience quotidienne**

Accueil, calendrier, citations et rétrospectives

## **05**

**Organisation et sécurité**

Kanban, rappels, PIN et biométrie

## **06**

**Sauvegarde et livraison**

Import/export, tests et publication Android

# **Phase 1 — Fondations techniques et architecture**

Infrastructure

**Objectif :** mettre en place une base technique propre, évolutive, sécurisée et entièrement locale.

### **Étape 1.1 — Initialisation du projet**

- Initialiser Ionic React avec TypeScript.
- Configurer Capacitor pour Android.
- Configurer React Router.
- Installer et configurer Zustand.
- Configurer React Hook Form et Zod.
- Configurer les conventions ESLint et Prettier.
- Mettre en place les environnements de développement et de production.

### **Étape 1.2 — Architecture logicielle**

- Créer une architecture modulaire.
- Séparer les composants UI, les services et les repositories.
- Définir les conventions de nommage.
- Définir les modèles TypeScript.
- Mettre en place la gestion centralisée des erreurs.
- Préparer les migrations de base de données.

### **Étape 1.3 — Base de données SQLite**

- Installer et configurer SQLite.
- Créer le système de migrations.
- Créer les tables principales.
- Définir les relations et contraintes.
- Configurer les index.
- Mettre en place les transactions.
- Tester la persistance après fermeture et redémarrage.

### **Étape 1.4 — Design System**

- Définir les couleurs Ara-Potona.
- Configurer la typographie.
- Créer les composants de base.
- Définir les boutons, cartes, champs et modales.
- Configurer les thèmes clair et sombre.
- Créer les composants de navigation.

### **Étape 1.5 — Infrastructure native**

- Configurer Camera.
- Configurer Filesystem.
- Configurer Geolocation.
- Configurer Local Notifications.
- Préparer le système biométrique.
- Préparer le stockage sécurisé.

**Livrable de la phase 1**

Une application Android initialisée, navigable, avec architecture modulaire, design system et base SQLite opérationnelle.

# **Phase 2 — Cœur de l'application : souvenirs**

Fonctionnalités métier principales

**Objectif :** permettre à l'utilisateur de conserver, consulter et retrouver les moments de sa vie.

### **Étape 2.1 — Gestion des catégories**

- Créer les catégories système.
- Empêcher leur suppression.
- Permettre la création de catégories personnalisées.
- Permettre leur modification et suppression.
- Associer des couleurs et des icônes.

### **Étape 2.2 — Gestion des souvenirs**

- Créer un souvenir.
- Modifier un souvenir.
- Supprimer un souvenir.
- Ajouter une description.
- Choisir une catégorie.
- Enregistrer la date et l'heure.
- Gérer les favoris.
- Ajouter des tags.
- Gérer l'importance d'un souvenir.

### **Étape 2.3 — Gestion des médias**

- Prendre une photo.
- Importer depuis la galerie.
- Ajouter plusieurs photos.
- Générer des miniatures.
- Consulter les photos.
- Supprimer des médias.
- Gérer les fichiers locaux.

### **Étape 2.4 — Consultation des souvenirs**

- Créer la timeline chronologique.
- Afficher les souvenirs par journée.
- Créer les fiches détaillées.
- Créer la galerie des souvenirs.
- Créer la liste des favoris.

### **Étape 2.5 — Recherche et filtres**

- Recherche par texte.
- Filtrage par catégorie.
- Filtrage par date.
- Filtrage par tags.
- Filtrage par favoris.

**Livrable de la phase 2**

Un journal personnel fonctionnel permettant de créer, modifier, photographier, organiser et consulter ses souvenirs entièrement hors ligne.

# **Phase 3 — Mémoire géographique et cartographie**

Fonctionnalité différenciante

**Objectif :** transformer les lieux de vie de l'utilisateur en une véritable carte de ses souvenirs.

### **Étape 3.1 — Gestionnaire de lieux**

- Créer un lieu.
- Modifier un lieu.
- Supprimer un lieu.
- Enregistrer son nom et son adresse.
- Enregistrer ses coordonnées GPS.
- Ajouter une photo de couverture.
- Ajouter une description.
- Définir son importance de 1 à 5.

### **Étape 3.2 — Association des lieux aux souvenirs**

- Sélectionner un lieu existant.
- Créer un lieu depuis le formulaire de souvenir.
- Réutiliser les lieux enregistrés.
- Afficher tous les souvenirs d'un lieu.
- Éviter les doublons de lieux.
- Gérer les lieux sans coordonnées GPS.

### **Étape 3.3 — Carte interactive**

- Intégrer une solution cartographique.
- Afficher les lieux enregistrés.
- Afficher les marqueurs géographiques.
- Ajouter le zoom et le déplacement.
- Gérer le clustering.
- Permettre de sélectionner un lieu.
- Ouvrir la fiche détaillée d'un lieu.

### **Étape 3.4 — Importance visuelle des lieux**

- Définir une échelle d'importance.
- Modifier l'importance manuellement.
- Adapter la taille des marqueurs.
- Afficher les lieux importants de manière plus visible.
- Conserver l'importance indépendamment du nombre de souvenirs.

### **Étape 3.5 — Consultation géographique**

- Afficher les souvenirs d'un lieu.
- Filtrer les souvenirs par catégorie.
- Filtrer par période.
- Consulter les photos associées.
- Accéder directement aux fiches souvenirs.

### **Étape 3.6 — Cartographie hors ligne**

- Prévoir le cache cartographique.
- Permettre le téléchargement de zones.
- Afficher les lieux enregistrés sans connexion.
- Gérer les fonds de carte indisponibles.

**Livrable de la phase 3**

Une carte personnelle interactive permettant de visualiser les lieux importants de la vie de l'utilisateur et de retrouver tous les souvenirs associés.

# **Phase 4 — Expérience quotidienne et motivation**

**Objectif :** donner à Ara-Potona son identité de compagnon quotidien.

### **Étape 4.1 — Accueil**

- Créer le tableau de bord.
- Afficher la citation du jour.
- Afficher les derniers souvenirs.
- Afficher les favoris.
- Afficher les tâches importantes.
- Afficher un aperçu de la journée.
- Ajouter des raccourcis de création.

### **Étape 4.2 — Calendrier**

- Calendrier mensuel.
- Indicateurs des journées avec souvenirs.
- Navigation entre les mois.
- Consultation d'une journée.
- Filtres par catégorie.
- Accès aux rétrospectives.

### **Étape 4.3 — Bibliothèque de citations**

- Intégrer les citations prédéfinies.
- Sélection aléatoire quotidienne.
- Citation stable pendant la journée.
- Gestion des favoris.
- Partage des citations.
- Téléchargement de packs facultatifs.

### **Étape 4.4 — Rétrospective quotidienne**

- Définir la logique de génération locale.
- Agréger les souvenirs d'une journée.
- Agréger les tâches terminées.
- Générer les statistiques quotidiennes.
- Afficher le moment marquant.
- Enregistrer les rétrospectives.
- Permettre leur consultation historique.
- Permettre leur modification.

### **Étape 4.5 — Notifications quotidiennes**

- Programmer la notification de 19 h.
- Gérer les permissions Android.
- Configurer les horaires.
- Permettre la désactivation.
- Gérer les changements de fuseau horaire.
- Prévoir une génération au prochain démarrage si nécessaire.

**Livrable de la phase 4**

Une expérience quotidienne complète avec accueil personnalisé, calendrier, citations et rétrospectives automatiques.

# **Phase 5 — Organisation personnelle et sécurité**

**Objectif :** intégrer les outils d'organisation et protéger les données personnelles.

### **Étape 5.1 — Gestion des tâches**

- Créer les tâches.
- Modifier et supprimer les tâches.
- Définir les priorités.
- Ajouter les échéances.
- Gérer les sous-tâches.
- Ajouter des tags.
- Consulter les tâches terminées.

### **Étape 5.2 — Kanban**

- Créer les colonnes.
- Afficher les cartes.
- Implémenter le glisser-déposer.
- Persister les déplacements.
- Filtrer les tâches.
- Gérer les tâches en retard.

### **Étape 5.3 — Association tâches et souvenirs**

- Associer une tâche à un souvenir.
- Transformer une tâche terminée en proposition de souvenir.
- Conserver les relations entre les entités.

### **Étape 5.4 — Système de rappels**

- Créer des rappels personnalisés.
- Programmer les notifications.
- Gérer les répétitions.
- Modifier et supprimer les rappels.
- Associer les rappels aux tâches et souvenirs.

### **Étape 5.5 — Sécurité**

- Créer le système de PIN.
- Protéger le PIN.
- Configurer le verrouillage automatique.
- Intégrer Android BiometricPrompt.
- Intégrer Android Keystore.
- Chiffrer les données sensibles.
- Prévoir la récupération du PIN.

### **Étape 5.6 — Protection des souvenirs privés**

- Possibilité de masquer des souvenirs.
- Protection supplémentaire des souvenirs sensibles.
- Gestion des permissions et des accès.

**Livrable de la phase 5**

Un gestionnaire personnel complet avec Kanban, rappels, sécurité par PIN et déverrouillage biométrique.

# **Phase 6 — Portabilité, tests et publication**

**Objectif :** garantir que les souvenirs de l'utilisateur ne soient jamais enfermés dans un seul appareil et préparer la livraison de l'application.

### **Étape 6.1 — Exportation**

- Créer le format de sauvegarde ZIP.
- Exporter la base SQLite.
- Exporter les photos.
- Exporter les métadonnées.
- Ajouter les checksums.
- Générer le manifeste.
- Gérer les exports partiels.

### **Étape 6.2 — Importation**

- Sélectionner une sauvegarde.
- Vérifier son intégrité.
- Prévisualiser son contenu.
- Détecter les doublons.
- Fusionner les données.
- Restaurer une sauvegarde complète.
- Gérer les erreurs et les interruptions.
- Gérer les versions de sauvegarde.

### **Étape 6.3 — Exportation PDF**

- Générer des albums de souvenirs.
- Exporter par période.
- Inclure les photos.
- Inclure les lieux et dates.
- Générer un document lisible.

### **Étape 6.4 — Tests complets**

- Tests unitaires.
- Tests d'intégration.
- Tests fonctionnels.
- Tests sur appareils Android.
- Tests hors ligne.
- Tests de sécurité.
- Tests de sauvegarde et restauration.
- Tests de performance.
- Tests de permissions.

### **Étape 6.5 — Optimisation**

- Optimiser les requêtes SQLite.
- Optimiser les images.
- Optimiser la mémoire.
- Optimiser les performances de la carte.
- Vérifier les notifications.
- Vérifier la consommation de batterie.
- Corriger les problèmes UX.

### **Étape 6.6 — Publication Android**

- Configurer l'icône de l'application.
- Configurer le splash screen.
- Configurer le nom et le package Android.
- Préparer les builds de production.
- Signer l'application.
- Générer l'APK de test.
- Générer l'AAB de production.
- Préparer la fiche Google Play.
- Vérifier les exigences de publication et de confidentialité.

**Livrable de la phase 6**

Une application Ara-Potona complète, testée, sécurisée, portable et prête à être distribuée sur Android.

# **Synthèse des phases et livrables**

| Phase | Nom          | Résultat principal          |
| ----- | ------------ | --------------------------- |
| 1     | Fondations   | Architecture et SQLite      |
| 2     | Souvenirs    | Journal personnel           |
| 3     | Géographie   | Carte des souvenirs         |
| 4     | Motivation   | Citations et rétrospectives |
| 5     | Organisation | Kanban et sécurité          |
| 6     | Livraison    | Sauvegardes et publication  |

## **Ordre recommandé de développement**

## **Dépendances entre les phases**

1. **Phase 1 — Fondations**

   Indispensable avant les modules métier.
2. **Phase 2 — Souvenirs**

   Fournit les données centrales à l'application.
3. **Phase 3 — Géographie**

   S'appuie sur les souvenirs et leurs lieux.
4. **Phase 4 — Motivation**

   S'appuie sur les données quotidiennes.
5. **Phase 5 — Organisation**

   Ajoute tâches, rappels et sécurité.
6. **Phase 6 — Livraison**

   Finalisation et validation du produit complet.

**Ma recommandation pour le développement avec un agent IA :** traite chaque phase comme un lot de développement indépendant, avec son propre périmètre, ses critères d'acceptation et ses tests. Ne lui demande pas de réaliser les six phases en une seule instruction. Il doit d'abord analyser le code existant, respecter l'architecture et terminer une phase proprement avant de passer à la suivante.

Je peux également transformer ces six phases en **prompts de développement détaillés, prêts à donner à Codex**, avec les tâches et sous-tâches précises de chaque phase.