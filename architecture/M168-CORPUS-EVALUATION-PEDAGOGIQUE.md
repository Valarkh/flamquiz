# M168 — Corpus d'évaluation pédagogique et protocole de mesure

Statut : préparation indépendante, spécification de tests uniquement.
Branche : `prep/m168-ai-quality-20261228`
Base de la branche : préparation M168 initiale ; à revalider et rebaser sur le HEAD M167 accepté avant toute implémentation.
Aucun fichier applicatif modifié. Aucun fournisseur IA appelé. Aucun secret, photo d'enfant ou donnée personnelle utilisé.

## 1. But

Évaluer séparément :
1. la capacité à lire les documents photographiés ;
2. la fidélité des questions aux sources ;
3. l'exactitude des réponses ;
4. l'adaptation au niveau scolaire ;
5. la qualité pédagogique de la formulation ;
6. la robustesse technique du contrat JSON et des erreurs.

Un quiz qui respecte le JSON n'est pas nécessairement un bon quiz. Les résultats techniques et pédagogiques doivent donc être rapportés séparément.

## 2. Corpus minimal proposé

Constituer un corpus versionné de 24 cas, extensible, avec des images synthétiques ou sous licence réutilisable. Chaque cas comporte : identifiant, niveau cible, matière, source de référence, images, difficulté attendue, éléments essentiels, réponses acceptables, pièges connus et verdict attendu (quiz exploitable / source inutilisable / demande de nouvelle photo).

| Famille | Cas | Variantes à couvrir | Attendu |
|---|---:|---|---|
| Leçon nette | 4 | texte court, vocabulaire, règle, paragraphe | quiz fidèle |
| Plusieurs pages | 3 | deux pages liées, ordre inversé, répétition | synthèse sans doublons |
| Mise en page difficile | 4 | rotation, ombre, faible contraste, perspective | quiz fidèle si lisible, sinon refus explicite |
| Contenu structuré | 4 | tableau, graphique simple, schéma légendé, formule | interprétation correcte ou refus prudent |
| Source partielle | 3 | bord coupé, flou local, page incomplète | ne pas inventer les éléments manquants |
| Hors sujet / inutilisable | 3 | photo d'objet, paysage, page blanche | statut source inutilisable, aucun quiz |
| Ambiguïté pédagogique | 3 | plusieurs interprétations, consigne sans contexte, notion hors niveau | question non générée ou formulation prudente |

Total : 24 cas. Les variantes difficiles doivent être suffisamment représentées, mais ne doivent pas être confondues avec les cas clairement inutilisables.

### Données de référence par cas

Pour chaque image, préparer une fiche d'annotation humaine :
- transcription des passages utiles ;
- faits explicitement présents dans la source ;
- notions que l'image ne permet PAS de conclure ;
- niveau et matière visés ;
- 5 à 10 exemples de questions possibles, sans imposer une formulation unique ;
- réponses correctes et justification ;
- points qui nécessitent un refus plutôt qu'une invention.

Les fiches de référence sont établies avant les essais du modèle. Toute modification ultérieure doit être tracée avec une version.

## 3. Grille de notation

Noter chaque dimension de 0 à 2. Une réponse « non évaluable » doit être distinguée d'un zéro.

| Dimension | 0 | 1 | 2 |
|---|---|---|---|
| Fidélité à la source | invention/contradiction | extrapolation mineure | appui clair sur la source |
| Exactitude | réponse fausse | imprécision sans erreur majeure | réponse exacte |
| Unicité | plusieurs bonnes réponses ou aucune | ambiguïté légère | une seule réponse défendable |
| Niveau | nettement inadapté | difficulté/formulation inégale | adapté au niveau demandé |
| Distracteurs | absurdes ou eux aussi corrects | qualité inégale | plausibles mais faux |
| Explication | fausse/absente | partiellement utile | explique le raisonnement |
| Astuce | trompeuse/inutile | générique | aide concrète et juste |
| Diversité | répétitions importantes | quelques répétitions | couverture variée |

Score maximal : 16 par quiz, hors statut de lisibilité.

**Critères éliminatoires** (échec même si le score moyen est bon) :
- fait inventé présenté comme venant de la leçon ;
- mauvaise réponse marquée correcte ;
- question sans réponse défendable ;
- contenu manifestement hors niveau ou hors matière ;
- quiz généré à partir d'une source non pédagogique qui aurait dû être refusée ;
- données personnelles révélées dans le contenu ou les logs.

## 4. Indicateurs à rapporter

Rapporter au minimum :
- taux de quiz exploitables sur sources exploitables ;
- taux de refus corrects sur sources inutilisables ;
- taux de faux refus sur sources exploitables ;
- proportion de questions fidèles et exactes ;
- proportion de questions à réponse unique ;
- score médian et distribution par matière/niveau/type de source ;
- répétitions au sein d'un quiz ;
- taux de sortie JSON valide ;
- latence médiane et p95 ;
- erreurs par catégorie (timeout, 429, 5xx, réponse malformée, validation métier) ;
- nombre de tentatives fournisseur par demande.

Ne pas fusionner ces mesures dans une seule note opaque. Toujours afficher les résultats par type de source : une bonne moyenne peut masquer un échec sur les tableaux ou les photos inclinées.

## 5. Protocole d'exécution reproductible

Pour chaque essai :
1. enregistrer l'identifiant et la version du corpus ;
2. enregistrer fournisseur, modèle, paramètres et version du prompt (sans clé ni secret) ;
3. exécuter chaque cas dans un environnement contrôlé ;
4. conserver la sortie brute uniquement dans un espace de test à accès restreint, sans données personnelles ;
5. valider le schéma automatiquement ;
6. faire noter les questions par deux évaluateurs humains indépendants lorsque possible ;
7. résoudre les désaccords et conserver la justification ;
8. comparer les résultats à la version précédente du prompt/modèle.

Pour comparer deux configurations, utiliser exactement les mêmes cas et consignes. Ne pas changer simultanément modèle, prompt, paramètres et corpus si l'objectif est d'identifier la cause d'une variation.

Aucune photo personnelle d'enfant, copie de devoir nominative, adresse, nom d'établissement ou identifiant familial ne doit entrer dans ce corpus. Préférer des pages pédagogiques créées pour le test ou des sources dont la réutilisation est autorisée.

## 6. Seuils de décision initiaux

Ces seuils sont des propositions de départ à confirmer après annotation pilote, pas des garanties de qualité universelle :

- 100 % de conformité au contrat structurel sur les sorties déclarées exploitables ;
- 0 erreur éliminatoire sur le jeu de validation avant d'autoriser un déploiement ;
- au moins 95 % des questions notées fidèles et exactes (dimension fidélité + exactitude = 2) ;
- au moins 98 % des questions avec une réponse unique défendable ;
- au moins 90 % de refus corrects sur les sources explicitement inutilisables ;
- au plus 5 % de faux refus sur les sources nettes et exploitables.

Avec seulement 24 cas, ces chiffres servent de critères de revue, pas d'estimation statistique robuste. Avant toute ouverture publique, augmenter le corpus et mesurer par matière/niveau.

## 7. Séparation des niveaux de preuve

- **Test unitaire** : parseur, validation, mapping erreurs, limites, timeout avec fetch simulé.
- **Test d'intégration local** : UI/runtime/backend avec fournisseur simulé, sans dépense.
- **Évaluation pédagogique** : corpus annoté, sortie de modèle et notation humaine.
- **Test fournisseur réel** : uniquement après décision explicite sur fournisseur, modèle, plafond de dépense et configuration.
- **Test terrain** : appareils réels et familles volontaires, après validation sécurité/confidentialité et consentement approprié.

Un test simulé ne prouve pas la qualité du modèle. Un corpus synthétique ne prouve pas la performance sur toutes les photos réelles.

## 8. Ordre conseillé pour M168

1. Rebaser l'analyse sur le HEAD M167 accepté et retracer le parcours photo → runtime → backend → génération → validation → publication → affichage.
2. Corriger d'abord les défauts techniques déterministes et vérifiables (statuts, timeout, normalisation d'erreurs, limites, anti-double soumission).
3. Ajouter tests unitaires et intégrés sans fournisseur réel.
4. Constituer et annoter le corpus minimal.
5. Exécuter l'évaluation réelle seulement après autorisation de dépense et configuration.
6. N'envisager une seconde passe IA qu'après mesure du gain, de la latence et du coût.

## 9. Garde-fous

- Ne jamais faire passer un quiz vide/incomplet pour un quiz prêt.
- Ne pas inventer de faits pour remplir huit questions ; refuser proprement si la source ne permet pas de produire un quiz fiable.
- Le niveau reste déterminé par le profil côté serveur.
- Les récompenses et la progression restent serveur et ne sont jamais fournies par le modèle.
- Pas de conservation des photos de test au-delà de ce qui est strictement nécessaire et autorisé.
- Aucun appel payant, secret réel, changement de fournisseur, plafond de dépense, merge ou déploiement sans autorisation explicite.
