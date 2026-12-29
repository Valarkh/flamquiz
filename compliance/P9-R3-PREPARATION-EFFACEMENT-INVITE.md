# P9-R3 — Préparation de la vérification d'effacement d'un espace invité

**Statut :** préparation technique indépendante, non normative. Aucun parcours d'effacement de production n'est autorisé par ce document.
**Base documentaire :** P9-R1 `aa6b62e7e40bf7b90ed32637f6b47b55ae84c336` et spécification P9 préparatoire.
**Branche de préparation :** `prep/p9-r3-guest-erasure-20261229`.
**Base de branche :** `6e6f814573476731966eeed24500d8bd0725fbce`.
**Mission proposée à Vibe :** vérifier les mécanismes d'effacement existants sur Supabase local jetable, avec données entièrement synthétiques, sans implémenter de suppression accessible aux utilisateurs.

## 1. Pourquoi ce lot vient après P9-R2

P9-R2 a supprimé le chemin de repli qui pouvait transmettre une photo originale avec ses métadonnées. Le risque P9 suivant documenté par R1 est l'absence de parcours d'effacement bout en bout.

Les migrations M159/M168/M170-B1/B2 contiennent des relations en cascade, mais elles ne prouvent pas à elles seules :
- que toutes les données d'un espace invité disparaissent ;
- qu'aucune donnée orpheline ne subsiste ;
- que les données d'une autre famille restent intactes ;
- que les caches, sessions, outbox et autres stockages navigateur sont nettoyés ;
- que les journaux, sauvegardes et systèmes de prestataires sont couverts.

La matrice de conservation et les bases légales restent à valider. Il est donc prématuré de coder un endpoint d'effacement réel ou de fixer quelles traces doivent survivre.

## 2. Objectif strict

Produire une preuve technique reproductible, dans une stack Supabase locale et jetable, sur le périmètre **espace invité uniquement** :

1. créer deux espaces invités synthétiques indépendants ;
2. alimenter le premier avec les données liées réellement disponibles : identité Auth, famille, profil, appareil, quiz/version, tentative, récompense, documents/progression, session, génération IA et allocation de quota, selon les parcours et fixtures existants ;
3. relever avant suppression les identifiants et volumes attendus ;
4. examiner le mécanisme de suppression déjà disponible dans le schéma (FK, cascades, triggers, fonctions), sans présumer qu'une suppression Auth est suffisante ;
5. dans cette base locale jetable uniquement, supprimer l'identité du premier invité par la méthode la plus directe nécessaire au test ;
6. vérifier les lignes restantes dans toutes les tables concernées et identifier chaque orphelin éventuel ;
7. vérifier que le second espace invité et ses données demeurent strictement inchangés ;
8. rejouer le contrôle après suppression pour confirmer l'état final stable ;
9. inspecter séparément les stockages navigateur et dresser la liste des clés, bases IndexedDB, stores, caches, sessions, outbox et états qui nécessiteraient un effacement explicite.

Si le parcours existant ne permet pas de produire une catégorie de données, le rapport doit l'indiquer comme non testée, sans fabriquer une preuve.

## 3. Périmètre autorisé

- Lecture des migrations et du code M159/M168/M170-B1/B2.
- Tests automatisés et scripts temporaires sur une stack Supabase locale jetable.
- Données synthétiques uniquement, créées pendant le test.
- Tests de cascades, orphelins et isolation inter-familles.
- Inventaire des stockages locaux du navigateur, sans effacement de données réelles.
- Ajout de tests non destructifs ou de fixtures de test sur une branche dédiée.
- Rapport détaillé avec les tables/colonnes examinées, les lignes avant/après, les requêtes de vérification et les limites.

## 4. Interdictions

- Aucun projet Supabase distant, aucun secret de production, aucun fournisseur IA réel, aucune dépense.
- Aucune donnée réelle d'enfant ou d'utilisateur.
- Aucun endpoint, bouton ou parcours utilisateur de suppression ajouté à l'application.
- Aucune migration de production, modification du schéma normatif, politique de conservation ou durée inventée.
- Ne pas décider quelles traces anti-abus, preuves ou données techniques doivent survivre : cela dépend de la validation des finalités et bases légales.
- Ne pas supprimer un compte adulte ni un profil familial non invité dans ce lot.
- Aucun merge, PR, déploiement, publication ou modification de `main`, `preserved/` ou de la branche préparatoire.

## 5. Tests et preuves attendus

### L1 — inventaire / tests locaux
- Inventaire exhaustif des tables et relations atteignables depuis l'identité invitée.
- Vérification des FK, actions ON DELETE, triggers et fonctions pertinentes.
- Tests de suppression sur base jetable et détection explicite des lignes restantes.
- Vérification de l'isolation : l'espace invité témoin reste identique.
- Test de répétition : le contrôle après suppression ne révèle ni recréation ni résurrection de données.

### L2 — navigateur
- Inventaire des clés localStorage/sessionStorage, bases IndexedDB et stores utilisés par le runtime.
- Inventaire des sessions quiz, états PIN applicables, caches, outbox, opérations en attente et références appareil.
- Déterminer ce qui est supprimable localement et ce qui exige une révocation serveur.
- Aucun effacement de profil réel ou de données de la session de travail.

### L3 — Supabase/PostgreSQL réel local
- Exécuter le scénario sur une stack locale jetable avec Auth et PostgreSQL réels.
- Prouver l'absence des lignes ciblées et l'intégrité de l'espace témoin.
- Fournir les résultats des requêtes de contrôle, pas seulement un résumé de tests.
- Nettoyer la stack jetable dans un bloc garanti même en cas d'échec.

### L4
Non requis dans cette mission. Aucune conclusion sur les sauvegardes distantes, les journaux d'hébergeur, les prestataires ou les appareils physiques.

## 6. Format du rapport final

Le rapport doit séparer :
- **Vérifié** : faits démontrés par les migrations, le code ou les tests exécutés ;
- **Non démontré** : éléments non présents ou non testés ;
- **Risque** : orphelins, cascades trop larges, stockage local résiduel, résurrection possible ;
- **Dépendance juridique** : catégories de données dont la conservation/suppression ne peut pas être décidée techniquement ;
- **Recommandation** : ordre et périmètre du futur orchestrateur, sans l'implémenter.

Le rapport doit donner le HEAD exact, le parent, les fichiers modifiés, les commandes, les résultats L1/L2/L3 et les limites. Aucun résultat ne doit être qualifié de conformité RGPD.

## 7. Critère d'arrêt

Arrêter le lot après la preuve technique d'effacement synthétique de l'espace invité et l'inventaire des résidus potentiels. Si le test révèle une cascade trop large, des données orphelines ou un risque de résurrection, documenter précisément et ne pas tenter un correctif applicatif hors périmètre.

## 8. Dépendances non résolues qui restent bloquantes

Avant un véritable parcours d'effacement, le responsable de traitement et son conseil doivent valider :
- les bases légales par finalité ;
- le périmètre des données à supprimer et les exceptions ;
- les durées des traces de sécurité/anti-abus et des preuves ;
- les règles de sauvegarde et le délai de purge ;
- les obligations et délais des fournisseurs et sous-traitants ;
- les informations à communiquer à l'enfant et au parent.

Cette mission ne lève aucune de ces dépendances.
