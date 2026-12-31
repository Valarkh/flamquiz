# Plan d'intégration progressive du corpus pédagogique 6e/5e

- Date de référence : 31 décembre 2026.
- Périmètre : contenus pédagogiques déjà produits pour les mathématiques de 6e et de 5e.
- Branche documentaire source : docs/methode-production-pedagogique.
- Statut : plan de migration et de contrôle ; aucune publication publique n'est revendiquée.

## 1. Décision

Le catalogue de l'application doit se construire progressivement. Chaque lot est audité et validé en interne, intégré au dépôt applicatif, puis rendu disponible en environnement de test/bêta dès que le contrat technique et le circuit de curation le permettent. La revue professionnelle intervient lot par lot ; elle est obligatoire avant diffusion publique.

## 2. Inventaire de départ vérifié

### Mathématiques 6e

Le dépôt documentaire contient :
- M6-NUM-01.md — lire, écrire et décomposer les grands nombres ;
- M6-DEC-01.md — valeur des chiffres dans un nombre décimal ;
- M6-FRA-01.md — fraction comme nombre et comme mesure ;
- M6-CAL-01.md — calculer avec les nombres décimaux et contrôler un résultat ;
- CARTOGRAPHIE-ET-PARCOURS-LOT02.md ;
- BANQUE-QUESTIONS-LOT02.md — 24 questions candidates.

Ces quatre cours sont des brouillons éditoriaux récupérés du classeur de production. Ils ne constituent pas une couverture complète des mathématiques 6e. Les questions du lot 02 doivent être rapprochées des cours et revues avant toute conversion en quiz officiel.

Le dépôt contient aussi des dossiers M175/M177 autour de Solides et volumes. Ils sont des candidats techniques et pédagogiques distincts, pas une leçon complète validée ni un contenu déjà publié.

### Mathématiques 5e

Le dépôt documentaire contient des lots structurés dans les domaines :
- nombres et calculs : relatifs, opérations, fractions, puissances et calcul littéral ;
- géométrie : leçons reconstituées, consolidations et audits GEO ;
- grandeurs et mesures : cours, exercices, volumes et audit indépendant M169 ;
- statistiques et probabilités ;
- proportionnalité et fonctions ;
- pensée informatique et algorithmes ;
- révisions, problèmes et évaluations.

La présence d'un fichier ou d'un identifiant dans un registre ne prouve pas que toutes les leçons historiques correspondantes ont été récupérées. Les reconstitutions doivent conserver leur provenance et leurs identifiants provisoires jusqu'à harmonisation.

## 3. Contrat de statut commun

Chaque leçon et chaque lot doit distinguer :
1. rédaction ;
2. audit interne ;
3. validation interne ;
4. revue professionnelle en attente ;
5. validation professionnelle ;
6. préparation technique ;
7. intégration au dépôt applicatif ;
8. disponibilité en environnement de test/bêta ;
9. autorisation de publication publique ;
10. publication publique effective.

La revue interne ne doit jamais être appelée validation enseignante. Un contenu intégré dans GitHub n'est pas automatiquement visible dans l'application.

## 4. Pipeline de migration

### Étape A — Préserver et synchroniser les sources

- Copier dans la branche applicative les sources 6e/5e déjà produites, sans modifier main ni preserved/.
- Garder les documents d'audit et de provenance.
- Ne pas remplacer un contenu historique par une reconstitution sans l'indiquer.

### Étape B — Référentiel canonique

- Construire un manifeste par matière/niveau/chapitre/leçon/question.
- Relier chaque attendu officiel à ses contenus.
- Résoudre les collisions d'identifiants, les doublons et les reclassements 5e/4e.
- Ajouter les identifiants canoniques 5e au catalogue de leçons sans déplacer les références historiques existantes.
- Distinguer cours, quiz d'entraînement, révision, problème et évaluation.

### Étape C — Validation interne

Pour chaque lot :
- vérifier le programme applicable et les limites de niveau ;
- recalculer les exemples, exercices, QCM et corrigés ;
- vérifier l'unicité de la bonne réponse et la qualité des distracteurs ;
- contrôler la progressivité, la langue et les explications ;
- rechercher les doublons ;
- documenter les sources et les droits ;
- conserver le rapport de contrôle et les anomalies résiduelles.

Un lot ne passe à validé en interne que lorsque les anomalies bloquantes sont corrigées ou explicitement exclues de la version.

### Étape D — Préparation et intégration applicatives

- Transformer les questions en payload conforme au contrat M174/M177/M178.
- Renseigner les sources, la provenance, la classification SIMPLE/VISUEL/INTERACTIF et la justification.
- Obtenir l'attestation de droits du propriétaire ; ne pas la fabriquer.
- Soumettre chaque lot au circuit curateur ; les contributions commencent en attente et ne sont pas officielles par leur seule soumission.
- Tester la navigation, le démarrage du quiz, les corrections, la progression, les révocations et l'isolation famille/profil.
- Ne déclarer la bêta disponible qu'après preuve de bout en bout dans l'environnement visé.

### Étape E — Revue professionnelle et ouverture publique

- Préparer un dossier de revue par lot (objectifs, programme, cours, questions, corrections, rapport interne).
- Enregistrer l'identité/qualité du relecteur, la date, le périmètre et les observations.
- Corriger les remarques, puis revalider la version.
- Publier au public uniquement après validation professionnelle, vérification des droits et autorisation explicite du propriétaire.

## 5. Ordre de migration proposé

1. 6e — lot 02 : quatre cours et banque de 24 questions, car les sources sont déjà regroupées et les identifiants de leçons existent dans le catalogue canonique.
2. 5e — nombres et calculs : terminer l'audit canonique en cours, fusionner les doublons, résoudre les IDs et vérifier les limites 5e/4e.
3. 5e — grandeurs et mesures : contre-vérifier les corrections M169 et les figures.
4. 5e — géométrie : intégrer les lots reconstitués après contrôle des figures, des preuves et des frontières de programme.
5. 5e — statistiques/probabilités, proportionnalité/fonctions, pensée informatique : harmoniser les IDs, les exercices et les évaluations.
6. 5e — problèmes, révisions et évaluations transversales : relier aux leçons canoniques et vérifier la couverture.

Cet ordre est progressif : un lot peut être soumis en revue professionnelle dès qu'il est prêt, sans attendre les autres.

## 6. État de publication à ne pas surinterpréter

À la date de ce plan :
- les contenus existent dans la branche documentaire ;
- les quatre cours 6e du lot 02 sont récupérés et versionnés ;
- les contenus 5e sont répartis dans de nombreux fichiers et certains sont des reconstitutions ;
- le catalogue applicatif dispose du moteur de curation, mais la migration des documents vers des contributions officielles reste à réaliser ;
- aucun contenu 6e/5e n'est déclaré public par ce plan.

La prochaine livraison doit être un lot réel migré dans la branche applicative, puis testé en environnement contrôlé, et non une simple mise à jour de statut.