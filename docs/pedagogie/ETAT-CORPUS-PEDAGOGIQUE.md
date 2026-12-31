# État réel du corpus pédagogique GitHub — audit documentaire

> **Complément d’inventaire :** ce document décrit le dépôt GitHub uniquement. Un audit plus large a ensuite retrouvé les classeurs 6e `FlamQuiz_referentiel_editorial_initial.xlsx` et `FlamQuiz_referentiel_editorial_lot02.xlsx` dans la Library ChatGPT. Le lot 02 contient quatre cours rédigés et 24 questions, non versionnés dans GitHub. Voir le rapport consolidé `AUDIT-COMPLET-CORPUS-6E-5E.md` pour l’inventaire réconcilié, les lacunes du programme et les corrections détectées.

Date de l'audit : 31 décembre 2026  
Branche inspectée : `docs/methode-production-pedagogique`  
HEAD inspecté : `21e5137c5bf10049105559d843074e8d5417a5c6`  
Périmètre : inventaire des fichiers versionnés et distinction entre contenus intégraux, dossiers candidats, tests techniques et simples mentions de suivi.

> Cet audit décrit ce qui est effectivement présent sur cette branche. Il ne prétend pas inventorier les textes restés uniquement dans les échanges ChatGPT, ni valider la pédagogie des contenus.

## 1. Résultat exécutif

Le dépôt contient une documentation de méthode, un registre détaillé de suivi 5e et plusieurs dossiers de revue technique/pédagogique, mais **pas encore un catalogue scolaire complet de leçons intégrales 5e ou 6e**.

Pour les mathématiques 5e, un seul fichier contient actuellement des leçons complètes :
- `docs/pedagogie/MATHEMATIQUES-5E-NOMBRES-RELATIFS-LECONS.md` : trois leçons intégrales — M5-NC-11, M5-NC-16 et M5-NC-17.

Le fichier `MATHEMATIQUES-5E-SUIVI.md` est un registre d'inventaire et de contrôle. Il répertorie de nombreux identifiants, problèmes, révisions et corrections, mais ne contient pas les textes complets de toutes ces leçons et évaluations.

## 2. Fichiers pédagogiques réellement présents

| Fichier | Contenu réel | Ce que ce fichier ne prouve pas |
|---|---|---|
| `docs/METHODE-PRODUCTION-PEDAGOGIQUE.md` | Méthode de production, contrôle, statuts et clôture | Aucun cours particulier n'est livré par ce document |
| `docs/pedagogie/MATHEMATIQUES-5E-SUIVI.md` | Programme de référence, inventaire NC/GEO/GM/DP/PR/PRP/PI, problèmes, révisions, automatismes, corrections et tâches restantes | Les identifiants listés ne sont pas des leçons intégrales versionnées |
| `docs/pedagogie/MATHEMATIQUES-5E-NOMBRES-RELATIFS-LECONS.md` | Trois leçons complètes NC-11, NC-16, NC-17 avec cours, exemples, méthodes, erreurs, questions corrigées et transfert | Ne couvre pas toutes les leçons relatives et ne remplace pas encore les textes historiques non récupérés |

## 3. Mathématiques 5e — couverture déclarée contre fichiers intégraux

Le registre 5e mentionne les ensembles suivants. À la date de l'audit, ils sont des références de production et des résumés, pas autant de fichiers de leçons complets :

| Domaine | Identifiants mentionnés dans le registre | État des textes intégraux dans le dossier pédagogique |
|---|---|---|
| Nombres et calculs | NC-01 à NC-21 ; NC-F01 à F13 ; NC-25 à NC-45 ; A01 à A09 | 3 leçons intégrales versionnées (NC-11, NC-16, NC-17). Les autres leçons ne sont pas présentes en version complète dans ce dossier |
| Géométrie | GEO-01 à GEO-100 ; GEO-A01 à A08 | Aucun corpus GEO complet en fichier dédié |
| Grandeurs et mesures | GM01 à GM07 ; GM-A01 à A10 ; GM-ET01 à ET03 | Aucun corpus GM complet en fichier dédié |
| Statistiques | DP-01 à DP-20 ; DP-A01 à A03 | Aucun corpus DP complet en fichier dédié |
| Probabilités | PR-01 à PR-10 ; PR-A01 à A07 | Aucun corpus PR complet en fichier dédié |
| Proportionnalité et fonctions | PRP-01 à PRP-17 ; PRP-A01 à A06 | Aucun corpus PRP complet en fichier dédié |
| Pensée informatique | PI-01 à PI-08 ; PI-A01 à A05 | Aucun corpus PI complet en fichier dédié |
| Révisions | NC01 à NC05, GE01 à GE03, DP01, PR01, PF01, PI01 | Titres et résumé dans le registre ; fiches complètes non versionnées ici |
| Problèmes | PS-01 à PS-35 ; EM-01 à EM-05 | PS-21 à PS-35 ont des résumés/corrections dans le registre ; PS-01 à PS-20 sont surtout inventoriés. Les énoncés complets et corrigés ne forment pas encore un recueil versionné |
| Évaluations | Évaluation finale 20 exercices/100 points ; EV-A09 à EV-A16 ; évaluation géométrie 15 questions | Le registre décrit les évaluations et corrections, mais les sujets et corrigés complets ne sont pas livrés comme fichiers autonomes |

### Lacunes prioritaires identifiées pour la 5e

1. Récupérer ou reconstituer les textes intégraux des leçons historiques, puis les confronter aux identifiants du registre.
2. Versionner le reste du bloc nombres et calculs, en commençant par NC-12 à NC-15 puis NC-18 à NC-21, et poursuivre dans l'ordre de progression.
3. Construire les fichiers intégraux par domaine pour fractions, puissances/calcul littéral, géométrie, grandeurs/mesures, statistiques, probabilités, proportionnalité/fonctions et pensée informatique.
4. Appliquer les fusions et reclassements déjà identifiés dans le registre ; ne pas recopier les doublons comme de nouvelles leçons.
5. Versionner les fiches de révision, les automatismes, les problèmes avec corrigés complets, les exercices de maîtrise et les évaluations avec barèmes.
6. Produire une matrice de couverture reliant chaque attendu du BO 2026 à un contenu intégral existant et relu.
7. Ne déclarer le socle 5e terminé qu'après la revue intégrale et la vérification des corrigés.

## 4. Mathématiques 6e — contenu existant identifié

Le dépôt contient des éléments concernant la leçon « Solides et volumes » :
- `reports/m175/DOSSIER-PEDAGOGIQUE.md` et ses candidates structurées ;
- `reports/m177/DOSSIER-PEDAGOGIQUE.md`, `MAPPING-PROGRAMME.md`, `RAPPORT-M177.md`, contrats média/feedback, JSON candidat et schémas.

M177 documente une candidate de sept questions proposées, avec Q07 exclue du payload ; elle est explicitement `pending_human_review`, non soumise au curateur, non validée pédagogiquement et avec droits non confirmés. M175/M177 sont des dossiers de revue d'une leçon 6e, **pas un cours complet ni un corpus complet de mathématiques 6e**.

Le fichier `backend/test/fixtures/M168-CORPUS-PEDAGOGIQUE.md` est une grille de 24 cas de test de génération de quiz. Il sert à tester la fiabilité technique et ne constitue pas un programme scolaire ni un ensemble de leçons validées.

Aucun dossier complet de toutes les matières/leçons 6e n'a été identifié dans le dossier pédagogique de cette branche lors de cet audit.

## 5. Éléments techniques à ne pas confondre avec un catalogue éditorial

Le dépôt comprend des banques et fixtures liées au moteur historique, des tests de contenu pédagogique, des schémas et des candidates JSON. Ces éléments peuvent fournir des sources de récupération ou de vérification, mais leur présence ne signifie pas automatiquement :
- que le contenu suit le programme courant du niveau visé ;
- que le texte pédagogique complet est disponible ;
- que les réponses et distracteurs ont été validés ;
- que les droits sont confirmés ;
- que le contenu a été publié dans le catalogue officiel.

En particulier, les fichiers de runtime et le HTML historique ne doivent pas être considérés comme le référentiel canonique de production 5e/6e.

## 6. Ordre de travail recommandé à partir de cet audit

1. Stabiliser un format canonique de leçon complète et de question (déjà défini dans la méthode et illustré par les trois leçons NC).
2. Constituer un véritable corpus de leçons 5e par domaines, en reprenant les textes antérieurs quand ils sont disponibles et en les réécrivant uniquement quand nécessaire.
3. Maintenir le registre comme index de suivi, mais créer les fichiers de contenu séparés par domaine ; chaque leçon doit être intégrale et identifiable.
4. Construire un recueil versionné de problèmes/révisions/évaluations avec corrigés et barèmes complets.
5. Effectuer l'audit croisé 6e/5e après clôture du socle 5e, puis ajouter les métadonnées de recherche convenues.

## 7. Périmètre Git

Cet audit est un document de la branche documentaire `docs/methode-production-pedagogique`. Il ne modifie ni `main`, ni `preserved/`, ne crée aucune PR et ne déploie rien.
