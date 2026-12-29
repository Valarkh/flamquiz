# Validation des reprises dans l'iframe historique — 29 décembre 2026

## Périmètre

Branche : `prep/legacy-iframe-session-validation-20261229`

Base : `prep/session-timestamp-validation-20261229`, commit de préparation `a69c89cc434b5edf1bf7275a9e1e70079beb9789`.

## Défaut constaté

Le module parent `runtime/src/session-protocol.js` validait strictement l'horodatage, les index, le score et les réponses d'une session. L'iframe autonome `runtime-app/public/legacy/index.html` n'effectuait qu'un contrôle partiel avant `play(state.quiz, state)`. Une reprise directement adressée à l'iframe pouvait donc contourner les validations du module parent si le parent était absent, remplacé ou si un chemin d'intégration futur relayait un état invalide.

## Correction

L'iframe vérifie désormais avant de relancer le quiz :
- un horodatage ISO avec fuseau, parseable et avec une date calendaire réelle ;
- un quiz valide ;
- un index de question entier et dans les bornes ;
- un score entier, positif et inférieur ou égal au nombre de réponses renseignées ;
- un tableau de réponses de longueur exacte, chaque réponse pointant vers un choix existant ;
- aucune réponse renseignée après la question courante ;
- un score strictement égal au nombre de réponses correctes calculé depuis les réponses et le corrigé du quiz.

Le comportement est fail-closed : un état invalide est ignoré, sans lancer le quiz. Aucun stockage, contrat de message, version de protocole ou format d'état valide n'est modifié.

## Tests ajoutés

Un scénario Chromium L2 injecte seize variantes d'états invalides depuis le parent réel vers l'iframe : dates et heures impossibles, fuseaux invalides, horodatage absent, index hors bornes ou fractionnaire, réponses incomplètes, choix hors bornes ou mal typés, réponses futures et score négatif, fractionnaire, supérieur au nombre de réponses ou incohérent avec le corrigé. Il vérifie que la carte de quiz ne s'ouvre jamais.

Workflow dédié : `.github/workflows/legacy-iframe-session-validation.yml`, ciblé sur cette branche.

## Validation

- Build Vite : réussi (70 modules transformés). Chromium L2 : 7/7 tests réussis, 0 échec, 0 ignoré ; le nouveau scénario couvre seize états invalides. CI finale sur le HEAD `d1ceab459ec5235ebb4b1fbcdf4439995adb3a6e` : run `52571012584`, succès. La correction applicative est au commit `1a50fe133a23beb1fa504b2a5cd8ae5e77e2ecbe` ; les cas limites additionnels au commit `d1ceab459ec5235ebb4b1fbcdf4439995adb3a6e`.
- Aucun résultat L3 revendiqué : le scénario utilise le backend mocké déjà présent dans le harnais M164.
- Aucun test appareil L4 exécuté.

## Sécurité du périmètre

Aucune route backend, authentification, conversion adulte, famille/profil, génération IA, effacement ou migration SQL modifiée. Aucune modification de `main` ou `preserved/`. Aucun PR, merge ou déploiement.
