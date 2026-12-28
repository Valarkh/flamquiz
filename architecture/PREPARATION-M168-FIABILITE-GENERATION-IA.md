# Préparation M168 — fiabilité de la génération IA pédagogique

Statut : analyse préparatoire, aucun code modifié, aucun appel fournisseur réel.
Branche : `prep/m168-ai-quality-20261228`
Base d'observation : `fix/m165-1-1-family-revision-20261228`, HEAD `13dd501994291daff6ede24a7d49dfd2f994e7d2`.
Important : revalider tous les constats sur le HEAD final M166 puis après M167 avant d'implémenter.

## 1. Objectif produit

Un parent photographie une leçon et obtient un quiz fiable, clair et adapté au niveau du profil. Le système doit distinguer :
- source illisible / non pédagogique ;
- réponse IA invalide ou incomplète ;
- fournisseur indisponible / timeout / quota ;
- quiz valide et publiable.

L'enfant ne doit jamais recevoir un quiz vide, incomplet, ambigu ou présenté comme prêt alors qu'il est inutilisable.

## 2. État de code observé

Fichiers consultés sur la branche M165.1.1 :
- `backend/src/ai.js`, blob `abd0ea1000c3c1527b0acfa6e34cb172c4b918f2` ;
- `backend/test/ai.test.js`, blob `71cf767e49b91864db3f635a602143d54a3b141d` ;
- `backend/src/app.js`, blob `8980723e5815d0f1f1bb2f0a3cd7c326d4f27070` ;
- `backend/src/http.js`, consulté pour la limite de requête ;
- `backend/src/quizzes.js`, blob courant relu pour vérifier l'autorité du niveau.

### Ce qui existe déjà et doit être conservé

- Adaptateurs fournisseur côté backend pour Anthropic et OpenAI.
- Images JPEG, PNG et WebP, 1 à 3 images ; maximum 4 MiB décodés par image.
- Prompt borné à 12 000 caractères.
- Contrat attendu : titre, matière canonique, huit questions, 3 ou 4 choix, index de réponse, explication et astuce.
- Validation structurelle des questions et refus des choix dupliqués.
- Clés fournisseur utilisées uniquement dans les en-têtes backend.
- Publication d'une version de quiz immuable après génération valide.
- Niveau du quiz déterminé côté serveur à partir de `profiles.level` dans `publishQuizVersion` ; le niveau envoyé par le client n'est pas l'autorité de certification (M165.1).

Ne pas reconstruire un second pipeline ni déplacer les secrets côté navigateur.

## 3. Écarts et points à vérifier

### A. Source inutilisable et réponse API

Dans `validateQuiz`, `questions: []` est actuellement accepté et renvoyé comme tableau vide. La route `POST /profiles/:id/ai/quiz` retourne alors `{ ok: true, quiz: generated }` sans publication.

C'est une distinction utile, mais le contrat de réponse n'exprime pas explicitement un statut tel que `unusable_source`. Vérifier comment le runtime et l'interface traduisent ce cas. L'architecture préparatoire prévoit un statut explicite et un message qui invite à reprendre la photo.

Critère : un quiz inutilisable ne doit jamais être sauvegardé, ajouté à « Mes quiz », compté dans la progression ou présenté comme prêt.

### B. Timeout, annulation et erreurs fournisseur

Dans le code consulté, les appels `fetchImpl` Anthropic/OpenAI n'ont pas de signal d'annulation ni de timeout explicite. Les erreurs non-HTTP (y compris une réponse fournisseur impossible à parser en JSON) sont regroupées sous `AI_PROVIDER_UNAVAILABLE`.

À vérifier après M166 :
- timeout borné et libération des ressources ;
- annulation si la requête client est abandonnée, si cela est compatible avec le serveur HTTP utilisé ;
- différenciation stable des erreurs 429, 5xx, timeout, réponse malformée et configuration absente ;
- messages utilisateur simples, sans divulguer détails fournisseur ;
- aucun retry automatique qui double une dépense sans politique d'idempotence et limite explicite.

### C. Validation des images

Le code vérifie le data URL, le type déclaré et la taille décodée, mais l'extrait inspecté ne démontre pas :
- vérification des dimensions/pixels ;
- décodage réel du contenu pour confirmer le type déclaré ;
- normalisation/ré-encodage des images avant envoi ;
- détection déterministe d'une image vide, corrompue ou démesurée en dimensions.

Vibe doit vérifier si ces contrôles sont déjà faits dans le client ou un autre module. Ne pas ajouter de dépendance lourde sans besoin démontré.

### D. Qualité pédagogique

La validation est surtout structurelle. Elle ne prouve pas qu'une question est réellement répondable depuis la leçon ni qu'une seule réponse est correcte.

Préparer un corpus d'évaluation synthétique/anonymisé couvrant :
- texte net et leçon simple ;
- plusieurs pages et contenu dense ;
- photo inclinée, ombre, faible contraste ;
- texte partiellement coupé ou flou ;
- schéma/tableau/formule ;
- images non pédagogiques ou sans rapport ;
- notions ambiguës ou niveau inadapté ;
- contenu avec une information absente des images.

Évaluer au minimum : fidélité à la source, exactitude, adéquation au niveau, unicité de la bonne réponse, qualité des distracteurs, explications, astuces, répétitions et temps de réponse.

Une seconde passe IA de vérification ne doit pas être activée par défaut : mesurer d'abord le gain et le coût sur le corpus.

### E. Coûts, quotas et abus

La route autorise actuellement un corps JSON jusqu'à 18 MiB et 1 à 3 images de 4 MiB décodés chacune. L'extrait examiné ne suffit pas à conclure qu'il n'existe aucun quota ailleurs.

Vibe doit cartographier les limites réelles sur le HEAD M166 :
- fréquence et concurrence par famille ;
- limites journalières/hebdomadaires et taille cumulée ;
- gestion des requêtes simultanées ;
- protection contre double clic/retry ;
- estimation et suivi des coûts sans conserver les photos ni les clés ;
- comportement lorsque le fournisseur répond 429 ou que le budget configuré est atteint.

Aucun fournisseur, modèle, plafond de dépense, secret ou appel réel ne doit être choisi/configuré sans décision explicite du propriétaire.

### F. Tests existants

Le fichier `backend/test/ai.test.js` consulté contient quatre tests :
- adaptateur OpenAI simulé ;
- adaptateur Anthropic simulé ;
- fournisseur non configuré ;
- réponse structurellement vide acceptée comme inutilisable.

Ces tests prouvent le contrat local avec fetch simulé, pas la qualité d'un modèle réel ni le parcours complet depuis une photo jusqu'à l'écran enfant. Les tests de fournisseur réel nécessiteront une autorisation, un plafond de dépense et des secrets configurés par le propriétaire.

## 4. Séquence proposée après M166 et M167

1. Revalider les fichiers, appels, auth, limites et comportement IA sur le HEAD final M166 puis M167.
2. Tracer le parcours actuel depuis sélection photo, appel runtime, backend, réponse, publication et UI enfant.
3. Corriger les défauts de fiabilité démontrés : statut unusable explicite, erreurs normalisées, timeout, limites et protection anti-double soumission.
4. Mettre en place des tests déterministes sur les images et sorties malformées, sans appel externe.
5. Constituer un corpus d'évaluation pédagogique non sensible et une grille de notation.
6. Exécuter les tests d'intégration réels seulement lorsque le propriétaire aura validé fournisseur, modèle, plafond de dépense et configuration.
7. Valider le parcours sur mobile et tablette, avec erreurs et reprises compréhensibles.

## 5. Critères d'acceptation proposés

- Une photo illisible/non pédagogique produit un état explicite et une aide de reprise ; aucun quiz vide n'est publié.
- Un quiz valide respecte exactement le schéma métier et le niveau serveur.
- Les erreurs fournisseur sont distinguées sans exposer de secrets ni de détails internes.
- Les requêtes longues sont bornées ; les abandons et retries n'entraînent pas de dépense incontrôlée.
- Les limites d'images et de fréquence sont documentées et testées.
- La clé IA n'apparaît jamais dans le navigateur, les logs, les réponses ou les captures.
- Les tests simulés et les tests réels sont clairement séparés dans les rapports.
- La qualité pédagogique est évaluée sur un corpus représentatif ; aucune prétention de qualité générale ne repose sur un seul exemple.
- Les fonctions de progression/récompense restent exclusivement serveur et ne sont déclenchées qu'après publication/complétion valide.

## 6. Questions réservées au propriétaire

Ne pas demander maintenant, pendant M166. Les points suivants ne deviennent nécessaires que pour des tests fournisseur réels :
- fournisseur principal et modèle ;
- plafond maximal de dépense pour les essais ;
- quotas souhaités par famille ;
- conservation éventuelle des photos et durée ;
- autorisation éventuelle d'une seconde passe IA.

Le travail déterministe, les tests simulés et la préparation du corpus peuvent être réalisés sans ces décisions.

## 7. Garde-fous de gouvernance

- M166 a été validée et clôturée ; sa branche reste une référence non fusionnée.
- M167 harmonisation visuelle est actuellement la mission active chez Vibe.
- M168 reste une préparation documentaire indépendante ; aucune mission Vibe M168 n'est lancée.
- Revalider les contrats et constats M168 sur le HEAD M167 accepté avant de préparer son lancement.
- Une seule mission Vibe active ; branche dédiée depuis le HEAD réellement validé.
- Aucun appel IA payant, secret réel, dépense, merge ou déploiement sans autorisation explicite.
- Distinguer strictement PREPARED, REVIEWED, IMPLEMENTED, TESTED et ACCEPTED.
## 10. Documents préparatoires complémentaires

- `architecture/M168-CORPUS-EVALUATION-PEDAGOGIQUE.md` : corpus minimal de 24 cas, fiches de référence, grille de notation, indicateurs, protocole reproductible et seuils initiaux. Ce document est une spécification de préparation ; il ne constitue ni une évaluation exécutée ni une validation de la qualité d'un modèle.

- `architecture/M168-CONTRAT-ERREURS-TIMEOUT-IDEMPOTENCE.md` : traçage photo→API→fournisseur→publication, limites d'annulation, risque de résultat publié mais perdu, contrat d'idempotence et matrice de tests déterministes. Constats basés sur M166, à revalider après M167.
- `architecture/M168-MATRICE-INTEGRATION-ERREURS-IA.md` : correspondance des codes backend/runtime avec les messages enfant, responsabilité par couche et matrice E2E fournisseur simulé. Le mapping actuel laisse les codes IA backend en majuscules dans le fallback générique de l'interface historique ; constat à revalider après M167.

- `architecture/M168-QUOTAS-ET-MAITRISE-COUTS-IA.md` : séparation quota pédagogique, anti-abus et plafond financier ; contrat de réservation/idempotence, modèle de données proposé, cas de tests et mesures nécessaires avant de fixer les nombres. Les trois générations invitées et le quota par profil reprennent les décisions existantes ; les quotas Premium et plafonds monétaires restent à mesurer et décider.

- `architecture/M168-PROTOCOLE-MESURE-COUTS-IA.md` : protocole de mesure reproductible des tokens, coûts exacts/estimés, qualité et latence, scénarios d'usage et dimensionnement des quotas. Il interdit tout essai fournisseur réel sans fournisseur/modèle, plafond de dépense et nombre d'appels explicitement autorisés ; aucune mesure réelle ni aucun quota Premium n'est prétendu.

- `architecture/M168-CONFIDENTIALITE-PHOTOS-IA.md` : cycle de vie des photos, éléments confirmés/non établis dans le code M166, exigences de minimisation, logs, fournisseur, suppression et tests de confidentialité. Ne prétend pas garantir l'effacement mémoire, la rétention fournisseur ou la conformité juridique ; inventaire à compléter après M167.

- `architecture/M168-RESILIENCE-DEGRADATION-IA.md` : disponibilité du service IA, maintien des quiz existants et des parcours offline, retries bornés, coupe-circuit, limites de concurrence, observabilité et tests de panne. Cible préparatoire uniquement ; aucun mécanisme n'est déclaré implémenté.

- `architecture/M168-CONTRATS-TRANSVERSAUX-ET-ARBITRAGES.md` : revue croisée des sept documents M168, machine à états canonique, séparation quota/coût, règles de reprise, codes d'erreur, confidentialité et points à vérifier après M167. Document d'harmonisation préparatoire, non normatif vis-à-vis des décisions produit déjà validées.

- `architecture/M168-STRATEGIE-TESTS-ET-CRITERES-ACCEPTATION.md` : pyramide L0-L4, réutilisation M166, tests L1/L2/L3 ciblés, parcours IA intégrés avec fournisseur simulé, corpus pédagogique séparé, critères d'acceptation et rapport final attendu. Plan uniquement ; aucun test M168 exécuté.


## Addendum de revalidation après M167 — 2026-12-28

La base de travail M168 est désormais le HEAD final M167 :
- branche applicative : `feature/m167-visual-integration-20261228` ;
- HEAD : `4bf42f48173725ec19259583e4eeb07b5c51435b` ;
- parent M166 : `608a273d394f72923bbf3b2a1b57ad05e5881a63` ;
- CI finale : run `52384277734`, succès sur le HEAD final ; L1 runtime 58/58, backend 33/33, L2 Chromium 24/24, L3 7/7 et parcours intégré M166 6/6.

Le compare M166→M167 confirme que les seuls fichiers modifiés/ajoutés sont le CSS du shell, les tests M164/M167, le workflow et le rapport/captures. Aucun fichier backend IA, runtime IA, client API ou jeu historique n'a changé. Les constats de code M168 issus de M166 restent donc à revalider directement sur ce HEAD, mais M167 ne les a pas modifiés.

### Conséquences de M167 pour M168
- Le parcours enfant visuel et le shell ont été harmonisés, mais aucun changement fonctionnel de DOM/JS ni de contrat de création IA n'a été livré.
- Les captures M167 couvrent login, famille, sélecteur, accueil enfant, question et résultat ; elles ne démontrent pas le parcours photo complet ni les erreurs IA.
- Le jeu historique et son flux photo restent dans `runtime-app/public/legacy/index.html` inchangé. Toute adaptation UX des états IA doit donc être strictement ciblée et testée dans l'iframe ; ne pas étendre M168 à une refonte esthétique générale.
- M167 n'a pas résolu les points de génération IA : source inutilisable, timeout fournisseur, résultat incertain après perte de réponse, idempotence génération, quotas/anti-abus, confidentialité des images et qualité pédagogique.

### Règles de lancement
- Branche de préparation post-M167 : `prep/m168-after-m167-20261228`, créée depuis le HEAD exact M167 `4bf42f48173725ec19259583e4eeb07b5c51435b`.
- Les documents M168 préparatoires y sont recopiés pour que Vibe travaille depuis la baseline M167 ; ils restent des propositions, pas des contrats normatifs adoptés.
- La mission de développement doit commencer par un audit ciblé du flux IA et du parcours invité sur le HEAD M167, puis implémenter uniquement les défauts confirmés et couverts par tests déterministes.
- Ne pas choisir fournisseur/modèle, configurer de secret, déclencher un appel payant, fixer un budget monétaire ou tester un fournisseur réel sans arbitrage explicite.
- Aucune migration destructive, fusion, PR, déploiement ou modification de `main`.

État de cet addendum : **REVALIDATION DOCUMENTAIRE EFFECTUÉE**. Les fonctionnalités M168 restent non implémentées et non testées.
