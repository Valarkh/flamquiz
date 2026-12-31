# M177 — Contrat de feedback pédagogique et de transfert, version 1

Références : `runtime/src/pedagogical-feedback.js`, `runtime/src/pedagogical-media.js`, `runtime/src/session-protocol.js`, `runtime-app/src/main.js`, `runtime-app/public/legacy/index.html`.

## 1. Principes

1. La première réponse à une question notée est définitive pour cette tentative.
2. Une erreur révèle immédiatement la bonne réponse et une explication ; elle ne permet pas de réessayer la même question pour réécrire le score.
3. Une bonne réponse confirme le choix et affiche l’explication générale.
4. `feedbackByChoice` cible une erreur précise sans remplacer la correction générale si aucun feedback n’existe pour ce choix.
5. Une question de transfert est distincte de la question initiale et de sa correction.
6. Le transfert n’ajoute ni point, ni nouvelle réponse à la tentative notée, ni progression artificielle.
7. La correction du transfert n’est pas envoyée à l’iframe avant son évaluation.

## 2. Explication générale et feedback ciblé

Chaque question conserve les champs legacy :

- `q` : énoncé ;
- `choices` : choix dans leur ordre immutable ;
- `answer` : index de la bonne réponse ;
- `why` : explication générale ;
- `choiceIds` : identifiants stables ;
- `tip` facultatif.

Le contrat ajoute facultativement :

```json
{
  "feedbackByChoice": {
    "0": "Explication courte pour ce choix incorrect",
    "2": "Autre explication courte pour un autre choix incorrect"
  }
}
```

Règles :

- objet non vide, sans tableau ;
- clés = index de choix en base zéro ;
- seule une réponse **incorrecte** peut avoir une entrée ;
- texte non vide de 240 caractères maximum ;
- pas de feedback ciblé obligatoire pour les contenus legacy.

`resolveAnswerFeedback()` retourne notamment `correct`, `selectedChoice`, `correctAnswer`, `explanation`, `revealedImmediately`, `retrySameQuestion:false` et `initialAnswerRemainsIncorrect`. Cette fonction est pure : elle ne modifie ni tentative ni progression.

### Rendu dans le moteur

- Avant réponse : énoncé, média éventuel et choix.
- Après erreur : le choix initial reste enregistré ; le canvas annonce « Pas tout à fait », la bonne réponse et le feedback propre au choix, ou `why` à défaut. Le bouton permet seulement de continuer.
- Après succès : confirmation et explication générale.
- Le score est toujours recalculé à partir du tableau initial `answers`, pas à partir des feedbacks ou du transfert.

## 3. Structure du transfert

```json
{
  "transferCheck": {
    "id": "identifiant-stable",
    "q": "Nouvelle situation",
    "choices": ["A", "B", "C"],
    "answer": 1,
    "why": "Correction réservée à l’évaluation",
    "feedbackByChoice": {
      "0": "Feedback après ce choix incorrect"
    }
  }
}
```

`getNearTransferCheck()` refuse un transfert absent/invalide, identique à la question par identifiant ou par énoncé, ou ayant exactement les mêmes choix dans le même ordre. Il sépare :

- `prompt` : `id`, `q`, `choices`, affichables ;
- `evaluation` : `answer`, `why`, `feedbackByChoice`, réservés au correcteur.

Dans la candidate réelle, seul Q06 possède actuellement un transfert. Son caractère pédagogique et sa difficulté restent `pending_human_review`.

## 4. Protocole et non-fuite de la correction

### Quiz autoritaire et quiz enfant

Le parent conserve le quiz autoritaire nécessaire à l’évaluation et à la sauvegarde. `createChildQuiz()` clone le quiz puis, pour chaque transfert :

- ajoute `transferCheckId` et `hasTransferCheck:true` ;
- supprime entièrement `transferCheck`.

Ainsi l’iframe connaît l’existence et l’identifiant du transfert, mais pas son énoncé, ses choix, sa réponse ou son explication avant la demande. START et RESUME passent tous deux par cette assainissement. Les marqueurs enfant seuls sont interdits dans une contribution auteur.

### Messages versionnés

- Quiz legacy : START/RESUME version 1.
- Quiz `pedagogicalContractVersion:1` : START/RESUME version 2.
- `flamquiz:session:transfer-request` : iframe → parent, avec `startId`, `questionIndex`, `questionId`, `transferId`.
- Le parent vérifie le quiz actif, la version, la question, l’identifiant, l’index courant et l’existence d’une première réponse.
- Le parent affiche alors le prompt dans une superposition `role=dialog` ; aucune correction n’y figure initialement.
- Après un choix, le parent évalue avec le quiz autoritaire et affiche confirmation ou bonne réponse + explication.
- `flamquiz:session:transfer-complete` : parent → iframe, avec les mêmes identifiants ; seul ce message autorise la continuation.
- Pause, reprise, fin, abandon ou destruction de session effacent la superposition et la continuation.

Les messages restent same-origin et contrôlés par `event.source`, origine, profil et identifiants de session. Le parent est la frontière de correction de confiance ; l’iframe ne reçoit jamais `transferCheck`. Une évolution ouvrant ce canal à des parents non fiables devrait reconsidérer cette architecture.

## 5. Effet sur la tentative et la progression

Le transfert est une activité de feedback, pas une question supplémentaire du quiz noté :

- `answers` et `score` ne contiennent que les questions initiales ;
- `maxScore` reste le nombre de questions initiales ;
- une erreur initiale reste incorrecte même si le transfert est réussi ;
- une réussite au transfert ne transforme pas une erreur initiale en succès ;
- le transfert ne crée pas de tentative supplémentaire ;
- la première tentative terminée reste conservée lors des répétitions ultérieures selon les règles existantes ;
- aucune étoile, badge, combo ou seuil M176 n’est modifié.

Preuves intégrées : première tentative synthétique `1 / 2` après une erreur initiale puis un transfert, seconde tentative `2 / 2`, `maxScore=2` dans les deux cas, historique initial inchangé et aucune mutation de l’autre famille.

## 6. Interruption et reprise

L’état persisté peut contenir le quiz autoritaire côté parent pour permettre une reprise correcte. À chaque RESUME, l’iframe reçoit de nouveau une copie sans `transferCheck`. La première réponse et le score sont restaurés depuis `answers` ; le feedback ciblé est recalculé sans changer ces valeurs. Un transfert interrompu doit être relancé par un nouveau `transfer-request` après reprise ; aucun corrigé n’est restauré dans l’iframe.

## 7. Compatibilité et limites

- Les quiz legacy sans transfert ni feedback ciblé conservent leur comportement et leur version de protocole.
- Le feedback ciblé ne dispense pas d’une relecture humaine des explications et distracteurs.
- Le moteur ne planifie pas encore de révision différée : `getDelayedCheck()` existe comme fonction pure, mais aucun calendrier pédagogique nouveau n’est activé par M177.
- Le contrat ne change ni les règles hors ligne officielles, ni la certification serveur, ni les règles de révocation.
