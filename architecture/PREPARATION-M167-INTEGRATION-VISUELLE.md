# M167 — préparation de la réintégration visuelle Flam’Quiz

Statut : préparation documentaire uniquement — aucun changement applicatif.
Branche : `prep/m167-visual-integration-20261228`
Base : `13dd501994291daff6ede24a7d49dfd2f994e7d2` (M165.1.1 validée).
But : préparer une mission d'intégration visuelle sans toucher à la mission M166 en cours ni réécrire inutilement le jeu historique.

## 1. Constat vérifié dans GitHub

### Source visuelle de référence
- Source préservée : `preserved/M136-M138/core/FlamQuiz-vivante.html`, branche `feature/m161-m136-baseline`.
- Blob source : `ee830ab51e730919773ea031a1a0a6c833544dba`.
- Taille lue : 260 112 caractères.
- Inventaire statique : 58 identifiants HTML, 189 fonctions JavaScript, 23 références explicites à des ressources image.
- Le fichier original doit rester immuable.

### Copie exécutée dans le runtime indépendant
- Fichier : `runtime-app/public/legacy/index.html`, branche M165.1.1.
- Blob : `88189e64d54eddd1024bdd98a97bd1c80f588719`.
- Taille lue : 269 140 caractères.
- Inventaire statique : mêmes 58 identifiants et mêmes 23 références image ; 194 fonctions.
- Les cinq fonctions supplémentaires observées sont `slugifyLessonPart`, `makeLessonId`, `certifiedProgression`, `setCertifiedProgression` et `sessionPost` (raccordements de progression/leçons).
- La copie n'est donc pas identique octet pour octet à la source, mais elle conserve sa structure visuelle et porte des adaptations runtime. Ne pas la remplacer par la source brute.

### Illustrations
- `runtime-app/public/legacy/illustrations/` contient 74 fichiers WebP.
- `runtime-app/public/illustrations/` contient également 74 fichiers.
- Comparaison des noms et des blob SHA : 74/74 identiques entre les deux répertoires.
- Les illustrations historiques existent donc déjà dans le runtime ; aucune régénération ni reconstitution d'assets n'est nécessaire avant l'audit visuel.

### Shell indépendant actuel
- Entrée : `runtime-app/src/main.js` (37 583 caractères au moment de la lecture).
- Styles : `runtime-app/src/styles.css` (4 017 caractères).
- Le shell gère les écrans de connexion, inscription/récupération, famille, création de profil, sélecteur enfant, PIN, barrière parentale et espace enfant.
- L'espace enfant monte déjà le jeu historique dans `iframe.game-frame` via `/legacy/index.html?profileId=...`.
- Le shell affiche aussi une carte séparée de progression certifiée serveur.
- Son design actuel (fond bleu sombre, panneaux translucides, boutons dorés/bleus, logo) est plus générique et différent de la direction visuelle riche du jeu historique.

## 2. Conclusion de périmètre

M167 ne doit PAS être une récupération de fichiers perdus ni une réécriture du jeu. La majorité du jeu visuel M136/M138 et ses 74 illustrations sont déjà présentes et exécutées dans l'application indépendante.

Le vrai chantier est l'harmonisation entre :
1. le shell parent/famille/profils/PIN de `runtime-app` ;
2. le jeu M136/M138 embarqué et ses écrans enfant ;
3. les nouvelles informations certifiées serveur (progression, badges, étoiles, flamme, leçons) ;
4. les contraintes responsive, accessibilité et sécurité du runtime.

Le shell ne doit pas exposer les fonctions de gestion parentale à l'enfant, ni permettre à l'enfant de modifier des données administrées par le parent.

## 3. Inventaire de l'identité visuelle à préserver

À confirmer visuellement sur les écrans rendus, mais les sources contiennent notamment :
- univers bleu nuit / ciel étoilé, reliefs et décor de scène ;
- identité Flam’Quiz, logo et mascotte Flamme ;
- accueil enfant, navigation inférieure à cinq entrées, tuiles d'accès et matières ;
- écran de quiz à carte claire, progression de question, réponses et retours visuels ;
- score, étoiles, badges, historique, leçons, matières et progression ;
- illustrations de matières, navigation, récompenses et états émotionnels de la mascotte ;
- boutons arrondis, cartes, pastilles et hiérarchie typographique Nunito.

Règles de préservation :
- conserver le langage visuel et les proportions de la baseline, pas seulement ses couleurs ;
- ne pas réintroduire d'animation de respiration/flottement de mascotte jugée étrange par l'utilisateur ;
- ne pas ajouter de particules/sparkles qui se réduisent à des points noirs ;
- respecter les préférences de mouvement réduit ;
- ne pas inventer de nouveaux éléments graphiques avant d'avoir comparé les écrans de référence ;
- préserver le parcours enfant autonome et garder les réglages sensibles côté parent.

## 4. Matrice d'intégration proposée

| Zone | État observé | Travail M167 |
|---|---|---|
| Connexion / inscription / récupération | Shell indépendant, style générique | Reprendre couleurs, typographie, boutons, fonds et logo sans sacrifier lisibilité ni sécurité |
| Espace familial parent | Shell indépendant, gestion des profils et niveau | Créer une vraie continuité graphique ; conserver toutes les commandes parentales et leurs gardes |
| Sélecteur de profil | Shell indépendant, boutons de profils | En faire un écran d'entrée cohérent avec l'univers Flam’Quiz, profils clairement distingués |
| PIN / barrière parentale | Flux fonctionnel dédié | Harmoniser visuellement sans affaiblir masquage, erreurs, délais ni contrôle parental |
| Accueil enfant | Jeu historique déjà intégré | Préserver le design historique et vérifier l'affichage dans le shell/iframe |
| Quiz / feedback / fin de partie | Jeu historique déjà intégré | Préserver mise en page et feedback ; vérifier clavier, petits écrans et safe areas |
| Mes quiz / matières / leçons / badges / historique | Écrans historiques et projection M165 | Raccorder les données certifiées sans dupliquer ni afficher des valeurs locales non fiables |
| Progression certifiée | Carte séparée dans le shell | Intégrer au bon endroit dans l'expérience enfant, sans créer un panneau technique discordant |
| Navigation et retour profil | Barre historique + barre shell | Éviter les navigations concurrentes ou doubles ; définir une hiérarchie claire |
| Mascotte et illustrations | 74 WebP déjà présentes | Réutiliser les assets exacts ; aucune substitution sans validation |

## 5. Ordre d'exécution recommandé

1. **Audit visuel ciblé, sans modification** : capturer/inspecter les écrans source et ceux du runtime sur mobile 360×640 et 412×800, puis tablette/desktop ; inventorier les écarts réels.
2. **Design tokens partagés** : variables de couleur, surfaces, typographie, rayons, ombres, espacements, états et focus ; éviter deux systèmes CSS concurrents.
3. **Shell parent et authentification** : harmoniser connexion, création famille, gestion profils, sélection profil et PIN en préservant les contrats M160/M165.1.
4. **Pont shell ↔ jeu** : harmoniser toolbar, statut profil, progression certifiée, reprise quiz et changement de profil ; conserver le protocole de session M164.
5. **Écrans enfant** : ne toucher aux écrans historiques que si l'audit révèle un défaut réel ou une incohérence avec les données certifiées ; préserver les composants existants.
6. **Responsive et accessibilité** : téléphone étroit, téléphone large, tablette, clavier/focus, zoom, contraste, safe areas, mouvement réduit.
7. **Non-régression** : rejouer L1/L2/L3 et les parcours intégrés M166 ; ajouter des assertions visuelles ciblées (captures de référence/comparaison) sans rendre les tests fragiles aux différences mineures de rendu.

## 6. Garde-fous

- M166 reste la mission active ; M167 ne démarre qu'après son rapport final et sa revue.
- M167 partira de la branche validée retenue après M166, jamais de `main` legacy par défaut.
- Ne pas modifier `preserved/M136-M138/core/FlamQuiz-vivante.html`.
- Ne pas remplacer `runtime-app/public/legacy/index.html` par la source brute.
- Ne pas supprimer ni renommer les 74 assets.
- Ne pas toucher aux contrats PIN, progression certifiée, snapshots/révisions, session M164 ou sécurité backend sous prétexte de design.
- Tout ajustement du jeu doit être minimal, ciblé, testé et compatible avec la projection serveur.
- Pas de fusion, PR, déploiement ou modification de `main` sans autorisation explicite.

## 7. Critères d'acceptation M167

- Les écrans parent, enfant et jeu donnent l'impression d'une seule application Flam’Quiz.
- Les éléments visuels caractéristiques de la baseline sont conservés, sans régression des corrections mascotte déjà demandées.
- Les 74 illustrations restent correctement chargées, sans requêtes cassées.
- Le shell et l'iframe n'affichent pas deux navigations concurrentes.
- Les informations de progression présentées comme certifiées proviennent exclusivement du serveur (ou de la dernière projection certifiée synchronisée hors ligne).
- Les commandes parentales restent inaccessibles depuis l'espace enfant.
- Les parcours M160/M164/M165/M165.1/M165.1.1 et les tests M166 restent verts.
- Captures de référence fournies pour les écrans majeurs aux tailles mobiles retenues et au moins une taille tablette/desktop.
- Rapport final distinguant changements de design, changements fonctionnels, tests exécutés et limites restantes.

## 8. Références de code

- Source visuelle historique : `preserved/M136-M138/core/FlamQuiz-vivante.html` (branche `feature/m161-m136-baseline`).
- Copie de jeu exécutée : `runtime-app/public/legacy/index.html`.
- Illustrations jeu : `runtime-app/public/legacy/illustrations/` (74).
- Illustrations shell : `runtime-app/public/illustrations/` (74, hashes identiques).
- Shell : `runtime-app/src/main.js`.
- Styles shell : `runtime-app/src/styles.css`.
- Note runtime : `runtime-app/README.md`.
