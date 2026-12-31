# M182 — Audit initial de l’intégration du catalogue préproduit

- Date : 2026-12-31.
- Base vérifiée locale et distante : `f2650a75f591c446c41d2e911cbef7efe4e1fea7` (M181).
- Branche : `integration/progression-hardening-m171-20261229`.
- Working tree initial : propre. Aucune CI active au démarrage.
- Méthode : lecture des normaliseurs, routes, migrations, fixtures et tests M174/M177/M178/M180/M181. Aucun runtime modifié pendant cet audit.

## 1. Formats et chemins existants

### M174 — soumission, curation et versions

- `POST /curator/contributions` attend `lessonId`, `editorialKey`, `pedagogicalNote`, une attestation `rights` et un `payload` de quiz.
- Le payload est un quiz de type `training` rattaché à une leçon canonique. Il contient notamment titre, matière, niveau, chapitre, `lessonId` et 1 à 50 questions.
- Une question utilise `q`, `choices`, `answer`, `why`, avec en option `tip`, `choiceIds`, `questionId`, `questionVersion`, médias M177, `feedbackByChoice`, transfert, `sourceRefs`, `provenance`, classification et interaction M178.
- Les reviews techniques M174 sont `q1` à `qn`, distinctes des `questionId` éditoriaux conservés dans le payload.
- `normalizeCatalogueSubmissionSource()` crée une version source immuable ; la publication dérive un `quizId` depuis `lessonId` + `editorialKey` et un `quizVersion` depuis le contenu et les questions approuvées.
- La revue est question par question, avec séparation contributeur/validateur. La publication exige une action explicite `PUBLIER` et la permission `administer`.
- Les soumissions, reviews et autorisations sont immuables hors transitions prévues. Une révocation de question invalide toute la variante selon la règle M173 existante.
- La route de contribution lit au maximum 64 Kio JSON. Un import ne doit donc ni tronquer ni agrandir silencieusement cette limite.

### M177/M178 — questions enrichies et production

- `pedagogicalContractVersion: 1` conserve identifiants et versions de question, sources HTTPS, provenance, médias vérifiés, feedback ciblé et transfert.
- `contentProductionVersion: 1` exige une classification et sa justification pour chaque question. SIMPLE ne doit avoir ni média ni interaction ; VISUEL exige un média requis ; INTERACTIF exige une manipulation physique justifiée.
- Le moteur accepte 2 à 4 choix textuels et un index `answer` unique. Les choix équivalents sont refusés.
- Aucun outil d’import de lot n’existe actuellement. Les fixtures M177/M178/M180 construisent manuellement des payloads déjà normalisés.

### M180 — révisions correctives

- `revisionResourceContractVersion: 1` attend pour chaque lien : `sourceQuestionId`, `sourceQuestionVersion`, `notionId`, `competencyId`, `explanation` et `resource`.
- `resource` attend exactement `scope`, `quizId`, `quizVersion`, `questionIds`.
- Une source officielle ne peut référencer qu’une ressource officielle dont l’identifiant commence par `catalogue-`.
- Le serveur relit l’autorisation et la révocation de la source et de la ressource au moment de la résolution, vérifie les questions et leurs versions, matérialise un quiz privé au profil et signe l’autorisation hors ligne.
- Les `quizId`/`quizVersion` M174 d’une nouvelle ressource ne sont donc pas connus avant sa publication. Un import qui écrirait des identifiants fictifs serait incohérent.
- Aucune ressource absente ne doit provoquer de génération IA. Le service M180 retourne `unavailable` ou refuse selon le cas.

### M181 — autorisations hors ligne

- `revisionKeyringContractVersion: 1` vérifie les grants Ed25519 avec trousseau versionné, états de clés et expiration.
- M182 doit produire des payloads et liens compatibles avec cette vérification, sans modifier la rotation, les caches ou les règles de révocation.

## 2. Schéma de persistance et historique

- `quiz_versions` conserve les versions techniques immuables par famille/profil ; les autorisations officielles ont leur propre registre global immuable.
- `profile_documents` conserve les documents privés par famille/profil avec hash et révision CAS.
- `attempts` référence `(family_id, profile_id, quiz_id, quiz_version)`. Une nouvelle version ne doit jamais réécrire les tentatives de l’ancienne.
- `catalogue_submissions` et `catalogue_submission_reviews` conservent le payload source, son hash et les décisions append-only.

## 3. Manques à traiter par M182

1. Aucun format ne représente le pays, le programme et sa version, le domaine, les objectifs, attendus officiels, prérequis, notions, compétences et le cours progressif complet.
2. Les champs éditoriaux de question — notion, compétence, type de réponse, difficulté, prérequis, statut et références éditoriales — ne sont pas tous conservés par `normalizeDisplayPayload()`.
3. Il n’existe pas de contrôle de lot pour les identifiants dupliqués, références absentes, doublons exacts, dépendances de versions, sources ou liens notion/compétence/ressource.
4. Les identités M174 des ressources doivent être injectées après publication, sans transformer cette injection en publication automatique.
5. Les statuts éditoriaux doivent rester distincts des statuts M174 et ne jamais être déduits d’une génération IA.
6. Le catalogue canonique `LESSON_CATALOGUE` contient 33 leçons de 6e et 23 de Seconde, mais aucune leçon de 5e. Les niveaux de profil sont également limités à `6e` et `Seconde`. M182 ne doit pas inventer une entrée de 5e.

## 4. Décision d’architecture

- Ajouter un compilateur pur et une CLI de contrôle qui produisent des candidats M174, sans appel réseau, sans appel IA et sans publication.
- Conserver le cours éditorial dans des champs additifs `editorialImportContractVersion` et `editorialContent`, et les nouveaux champs de question dans le payload M174 existant. Les anciens payloads restent valides.
- Valider les références éditoriales par `contentId`/`contentVersion`, puis injecter les identités M174 réelles dans un second temps via `bindEditorialResources()`.
- Refuser tout lot incohérent avec `contentId` et `field` dans chaque erreur. Ne jamais corriger, tronquer ou compléter silencieusement une donnée.
- Découper un lot par leçon/ressource et refuser toute soumission dépassant 64 Kio.
- Utiliser uniquement des fixtures `TEST SYNTHÉTIQUE M182 — NE PAS PUBLIER` sur une leçon canonique existante pour les tests intégrés. Un vrai lot de 5e restera bloqué avec `CANONICAL_LESSON_NOT_FOUND` jusqu’à un apport canonique séparé.

## 5. Conséquences pour les tests

Le test intégré devra démontrer le chemin complet suivant, manuellement orchestré par le test et jamais par l’outil : compiler le lot, soumettre/revoir/publier la ressource synthétique via M174, injecter sa version publiée, soumettre/revoir/publier la source, résoudre M180 sans IA, créer une nouvelle version et vérifier que les anciennes tentatives et versions sont inchangées.
