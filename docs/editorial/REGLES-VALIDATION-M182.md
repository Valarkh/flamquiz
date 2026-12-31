# Règles de validation éditoriale M182

## 1. Trois contrôles distincts

1. **Compilateur M182** : schéma, unicité, références, versions, classification et mapping technique. Un lot valide n’est pas pédagogiquement validé.
2. **Candidat soumissible** : statut éditorial autorisé, attestation de droits déclarée, bindings publiés disponibles et enveloppe d’au plus 65 536 octets.
3. **Autorisation M174/M180** : reviews indépendantes, action explicite de publication, puis revérification serveur de la source et de la ressource à chaque résolution.

Les métadonnées `qualified`, `rights.confirmed`, les sources et les bindings sont des déclarations conservées pour la revue. Ils ne prouvent ni exactitude pédagogique, ni corroboration documentaire, ni droits juridiques, ni autorisation serveur.

## 2. Refus de lot

Le lot entier est refusé notamment pour :

- contrat inconnu, champ inconnu ou structure JSON invalide ;
- identifiant dupliqué ou question exacte dupliquée ;
- notion, compétence, attendu officiel, source ou question référencée absente ;
- lien notion/compétence non réciproque ou incohérent ;
- ressource corrective absente, mauvaise version ou question de ressource absente ;
- `answerType` autre que `single-choice`, nombre de choix hors 2–4, bonne réponse absente, multiple ou inconnue ;
- choix équivalents selon le moteur existant ;
- question absente de la structure ou audience `official`/`advanced` incohérente ;
- source d’attendu officiel qui n’est pas `official-program`, URL non HTTPS ou date future ;
- classification M178 incohérente avec média ou interaction ;
- champ privé ou d’autorisation dans le lot : `familyId`, `profileId`, `contentScope`, `generationId`, `registrarId`, `contributionId`, `contributorAccountId`, `sourceQuizId`, `sourceQuizVersion` ;
- leçon absente du catalogue canonique ou métadonnées canoniques contradictoires ;
- version précédente absente, identité stable modifiée, même version avec contenu différent, ou question modifiée sans nouvelle `questionVersion` ;
- binding conflictuel, cible inconnue ou `quizId` officiel ne commençant pas par `catalogue-`.

Chaque refus porte `contentId` et `field`. Les structures imbriquées mal formées sont refusées sans exception non contrôlée.

La détection de doublons exacts normalise Unicode NFC et les espaces, puis compare énoncé, choix, index correct et explication. Elle ne détecte pas les paraphrases sémantiques : une revue humaine reste nécessaire.

## 3. Blocages de candidat sans invalidation du lot

- `RESOURCE_BINDING_REQUIRED` : identité M174 publiée de la ressource absente ;
- `RIGHTS_NOT_CONFIRMED` : attestation de droits non confirmée ;
- `EDITORIAL_STATUS_NOT_SUBMITTABLE` : statut déjà soumis, autorisé, publié, suspendu ou révoqué ;
- `SUBMISSION_TOO_LARGE` : enveloppe de plus de 65 536 octets.

`submissionForCandidate()` refuse tout candidat bloqué et la CLI sérialise `submission: null`. Le compilateur ne change jamais un statut éditorial.

## 4. Défaut SIMPLE et enrichissements

Sans classification explicite, une question strictement textuelle reçoit SIMPLE avec `defaultSimpleJustification` ; chaque application est journalisée. Un média ou une interaction interdit ce défaut implicite.

VISUEL et INTERACTIF réutilisent les contrats M177/M178 : justification, média requis et vérifié pour VISUEL, manipulation physique justifiée pour INTERACTIF. M182 ne génère aucun média et ne promeut aucun contenu pour des raisons techniques. Une correction de classification passe par une nouvelle version éditoriale et la revue M174.

## 5. Conservation additive dans M174

Les anciens payloads sans `editorialImportContractVersion` ni `editorialContent` restent acceptés. Dès qu’une addition M182 est présente, le serveur vérifie :

- la version du contrat et l’enveloppe `editorialContent` ;
- la concordance de l’identité canonique et de l’`editorialKey` ;
- les champs additive de chaque question et leurs références notion/compétence/source ;
- l’absence de champs privés, y compris imbriqués ;
- la conservation des champs dans le payload normalisé.

Le contenu éditorial participe au hash de la version source et à la version publiée. Les reviews M174 restent techniques `q1`…`qn`, distinctes des `questionId` éditoriaux. Le détail curateur conserve le cours, les questions et les liens M180 pour revue.

## 6. Liens M180 et autorisation hors ligne

Le binding résolu produit exactement `sourceQuestionId`, `sourceQuestionVersion`, `notionId`, `competencyId`, `explanation` et `resource`. La ressource contient exactement `scope`, `quizId`, `quizVersion`, `questionIds`.

M180 relit les versions immuables et les autorisations, vérifie les questions et matérialise une révision privée. M181 vérifie la signature Ed25519 avec `revisionKeyringContractVersion: 1`. Aucune ressource absente ne déclenche de génération de remplacement.

La révocation en ligne bloque les nouvelles résolutions sans effacer les tentatives. Les grants déjà délivrés suivent leurs règles M180/M181 existantes d’expiration et de clé ; M182 n’ajoute pas de politique hors ligne.

## 7. Preuves minimales automatisées

Les tests M182 couvrent :

- lot valide, lot mal formé, identifiants dupliqués et doublons exacts ;
- références et ressources manquantes, versions incohérentes et sources absentes ;
- réponse correcte absente ou multiple ;
- conservation des anciennes versions et des tentatives SQL ;
- refus des portées privées et isolation entre familles/profils ;
- absence de publication automatique et séparation contributeur/validateur ;
- compatibilité M180/M181, signature et révocation ;
- absence d’appel IA et de quota pendant import, publication technique de fixture et résolution ;
- conservation des anciens payloads M174 et des suites M177/M178/M180/M181.

Ces preuves techniques ne valident aucun contenu réel et ne remplacent ni la revue pédagogique qualifiée ni la confirmation juridique des droits.
