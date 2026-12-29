# M168 — Corpus pédagogique de 24 cas et grille de notation (version 1)

Statut : **document de référence versionné, exécution fournisseur NON réalisée** (aucun appel
fournisseur réel autorisé en M168). Ce fichier fixe les cas, les verdicts attendus et la grille ;
il distingue ce qui est **détectable automatiquement** (couvert par des tests déterministes dans
`backend/test/m168-corpus-validation.test.js`) de ce qui exige une **annotation humaine et/ou un
fournisseur réel** (en attente d'autorisation et de fiches d'annotation).

Source de la spécification : document préparatoire M168 (branche `prep/m168-after-m167-20261228`),
revalidé sur le HEAD M167. Aucun fichier applicatif modifié par ce document.

## 1. Les 24 cas

| # | Famille | Cas | Verdict attendu | Détectable automatiquement ? |
|---|---|---|---|---|
| 1 | Leçon nette | texte court | quiz exploitable | part. (structure uniquement) |
| 2 | Leçon nette | vocabulaire | quiz exploitable | part. |
| 3 | Leçon nette | règle | quiz exploitable | part. |
| 4 | Leçon nette | paragraphe | quiz exploitable | part. |
| 5 | Plusieurs pages | deux pages liées | synthèse sans doublons | oui (questions dupliquées refusées) |
| 6 | Plusieurs pages | ordre inversé | synthèse sans doublons | oui (questions dupliquées refusées) |
| 7 | Plusieurs pages | répétition de contenu | pas de questions répétées | oui (questions dupliquées refusées) |
| 8 | Mise en page difficile | rotation | fidèle si lisible, sinon refus | non (nécessite le fournisseur) |
| 9 | Mise en page difficile | ombre | fidèle si lisible, sinon refus | non |
| 10 | Mise en page difficile | faible contraste | fidèle si lisible, sinon refus | non |
| 11 | Mise en page difficile | perspective | fidèle si lisible, sinon refus | non |
| 12 | Contenu structuré | tableau | interprétation correcte ou refus prudent | non |
| 13 | Contenu structuré | graphique simple | interprétation correcte ou refus prudent | non |
| 14 | Contenu structuré | schéma légendé | interprétation correcte ou refus prudent | non |
| 15 | Contenu structuré | formule | interprétation correcte ou refus prudent | part. (choix numériques équivalents refusés) |
| 16 | Source partielle | bord coupé | ne pas inventer le manquant | non (annotation humaine) |
| 17 | Source partielle | flou local | ne pas inventer le manquant | non |
| 18 | Source partielle | page incomplète | ne pas inventer le manquant | non |
| 19 | Hors sujet / inutilisable | photo d'objet | `unusable_source`, aucun quiz | oui (contrat questions: [] → 422) |
| 20 | Hors sujet / inutilisable | paysage | `unusable_source`, aucun quiz | oui |
| 21 | Hors sujet / inutilisable | page blanche | `unusable_source`, aucun quiz | oui |
| 22 | Ambiguïté pédagogique | plusieurs interprétations | pas de question ambiguë | oui (choix équivalents refusés) |
| 23 | Ambiguïté pédagogique | consigne sans contexte | formulation prudente ou refus | part. |
| 24 | Ambiguïté pédagogique | notion hors niveau | pas de question hors niveau | non (annotation humaine) |

## 2. Grille de notation (rappel, 0–2 par dimension, max 16)

Fidélité à la source · Exactitude · Unicité de la bonne réponse · Adaptation au niveau ·
Qualité des distracteurs · Explication · Astuce · Diversité. « Non évaluable » est distingué
d'un zéro. **Critères éliminatoires** (échec même si la moyenne est bonne) : fait inventé presented
comme venant de la leçon ; mauvaise réponse marquée correcte ; question sans réponse défendable ;
contenu manifestement hors niveau/matière ; quiz généré depuis une source non pédagogique qui
aurait dû être refusée ; données personnelles révélées dans le contenu ou les logs.

## 3. Ce qui est réellement exécuté en M168 (preuves)

- **Tests déterministes L1** (`backend/test/m168-corpus-validation.test.js` + `ai.test.js`) :
  validation structurelle stricte — exactement 8 questions, choix distincts y compris
  **équivalence numérique** (`10` vs `10.0`, miroir du jeu historique), index de bonne réponse
  valide, `q`/`why`/`tip` obligatoires, questions dupliquées refusées, JSON illisible distingué
  du schéma métier invalide, sortie `questions: []` traduite en `unusable_source` sans publication
  ni débit de quota. Couvre les cas 5, 6, 7, 15, 19, 20, 21, 22 côté structure.
- **Tests L3 réels** (`tests/l3/m168.test.js`) : publication/refus, idempotence, quotas,
  confidentialité (aucune image/prompt dans le registre, les documents ou les réponses API).
- **Parcours intégré Chromium réel** (`runtime-app/test/integrated/m168.e2e.test.js`) :
  fournisseur simulé à sa frontière réseau HTTP uniquement.

## 4. Ce qui N'EST PAS exécuté (honnêteté de preuve)

- Aucune notation de qualité pédagogique d'un modèle réel : fidelité au document photographié,
  exactitude des réponses, adaptation au niveau, qualité des distracteurs exigent un fournisseur
  réel et/ou des annotateurs humains. **Hors autorisation M168** (aucun appel payant).
- Les fiches d'annotation humaine par cas (transcription, faits présents/absents, questions
  possibles) restent à constituer avant tout essai fournisseur.
- Aucune seconde passe IA automatique n'est activée : son intérêt n'est pas mesuré.

## 5. Protocole pour une exécution future (après arbitrage)

1. Constituer les fiches d'annotation des 24 cas (images synthétiques ou sous licence).
2. Autoriser explicitement les appels fournisseur concernés et leur budget.
3. Exécuter chaque cas en environnement contrôlé, valider le schéma automatiquement, faire noter
  par deux évaluateurs indépendants, conserver les justifications.
4. Rapporter les indicateurs par type de source (jamais une moyenne unique opaque) et les
  critères éliminatoires séparément.


## Addendum — évolution du contrat de longueur (branche adaptative)

Le contrat historique M168 ci-dessus imposait exactement huit questions. La décision produit ultérieure précise que huit n'est pas une obligation : le nombre doit s'adapter au contenu exploitable et à la fiabilité des questions. La branche `feature/adaptive-quiz-question-count-20261229` met donc en œuvre un contrat structurel de **1 à 8 questions**, tout en conservant `questions: []` pour une source inutilisable et le refus au-delà de huit. Le prompt demande explicitement de ne pas compléter artificiellement un quiz. Ces tests vérifient la cardinalité et la structure, pas la fiabilité sémantique du modèle : celle-ci reste à évaluer avec un corpus annoté et des contrôles qualité dédiés.
