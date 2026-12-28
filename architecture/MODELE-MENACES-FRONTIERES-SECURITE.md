# Architecture préparatoire — modèle de menaces et frontières de sécurité Flam'Quiz

> Document de préparation technique, non normatif et non exhaustif. À confronter au code réel après M163. Il ne constitue pas un audit de sécurité ni une certification. Les contrôles doivent être vérifiés par tests et revue indépendante avant ouverture publique.

## 1. Objectif

Définir les actifs à protéger, les frontières de confiance, les menaces prioritaires et les contrôles attendus afin que les missions futures ne traitent pas chaque risque isolément.

Flam'Quiz manipule des comptes parentaux, des profils enfants, du contenu pédagogique, des photos envoyées pour générer des quiz, des PIN, des récompenses, des sessions multi-appareils et des données offline. La sécurité doit donc être conçue autour de l'isolation familiale, de l'autorité serveur et de la protection des données.

## 2. Actifs et niveaux de sensibilité

| Actif | Risque principal | Protection attendue |
|---|---|---|
| Identité parentale / email | prise de compte, récupération abusive | fournisseur Auth, MFA si disponible, réauth actions sensibles |
| Profils enfants | exposition/croisement inter-familles | scope serveur, RLS, autorisation par requête |
| Quiz, photos et réponses | fuite de contenu ou de données personnelles | minimisation, stockage privé, accès profil |
| PIN et matériel local | accès enfant non autorisé, brute force | hash serveur, pepper secret, verrou persistant, crypto locale |
| Sessions et appareils | appareil volé/révoqué, session rejouée | rotation, révocation, expiry et contrôle serveur |
| Tentatives/récompenses | falsification, doublons, perte | calcul serveur, immutabilité, transactions et idempotence |
| Outbox offline | replay, perte, réattribution | stockage durable, operationId, reçu serveur, CAS |
| Backups/exports | fuite massive ou résurrection de données | chiffrement, contrôle d'accès, rétention, tombstones |
| Secrets fournisseur | compromission API/infra | serveur uniquement, gestion de secrets, rotation |
| Journaux/diagnostics | fuite indirecte | redaction, minimisation, accès limité |

## 3. Frontières de confiance

1. **Navigateur enfant** : non fiable. Toute valeur de score, badge, date, rôle, profil actif ou récompense reçue du client est une donnée à valider, jamais une autorité.
2. **Navigateur parent** : interface d'un utilisateur authentifié, mais reste un client contrôlable ; les droits doivent être vérifiés côté serveur.
3. **Runtime parent/iframe legacy** : frontière interne à documenter ; ne pas supposer que l'iframe ou le bridge `window.claude` est une frontière de sécurité.
4. **API backend** : point d'application des droits, validation des données, règles métier et transactions.
5. **Base de données** : défense en profondeur via contraintes, clés étrangères, transactions et RLS quand applicable ; ne pas supposer RLS suffisante si service_role contourne les policies.
6. **Fournisseurs externes** : Auth, IA, stockage et monitoring ne reçoivent que le minimum nécessaire ; leurs erreurs et payloads ne sont pas propagés bruts à l'UI.
7. **Appareil offline** : contexte à risque, susceptible d'être modifié ou restauré. Les droits et preuves locales ont une portée explicitement limitée jusqu'à la prochaine connexion.
8. **CI et dépôts** : données synthétiques uniquement, permissions minimales, aucun secret réel dans artifacts ou logs.

## 4. Menaces prioritaires et mesures

### T1 — Accès à une autre famille
- Menace : ID famille/profil deviné ou requête modifiée.
- Contrôles : dériver famille depuis identité authentifiée ; vérifier ownership et statut profil sur chaque route ; RLS/contraintes ; tests inter-familles L3 ; aucun endpoint admin exposé au client.

### T2 — Escalade parent/enfant
- Menace : enfant appelle directement une route parentale ou modifie le rôle côté client.
- Contrôles : rôles/permissions établis par session et serveur ; opérations sensibles exigent preuve de réauth parent ; bridge legacy ne fournit pas de privilège ; tests d'accès direct aux routes.

### T3 — Vol/rejeu de session ou appareil révoqué
- Menace : token volé, session rejouée, ancien appareil tente de synchroniser.
- Contrôles : Auth vérifié serveur ; device registry ; révocation ; rotation/expiration ; idempotence ; contrôle sur chaque mutation. Définir la fenêtre d'accès offline après révocation et ne pas promettre révocation instantanée sur appareil déconnecté.

### T4 — Brute force PIN
- Menace : essais répétés, reset du stockage local, rollback d'un backup.
- Contrôles : compteur/verrou serveur durable ; miroir local non autoritaire ; révision monotone ; limites de fréquence ; pepper serveur ; matériel local protégé ; tests de concurrence et de restauration.

### T5 — Falsification progression/récompenses
- Menace : client envoie score, étoiles, badge, date ou meilleur record falsifié.
- Contrôles : version quiz immuable ; calcul score/récompenses serveur ; validation des réponses par identifiants de choix ; événements idempotents ; projection reconstruisible ; client ne peut pas modifier les champs autoritaires.

### T6 — Replay et double complétion offline
- Menace : retry après timeout ou restauration de l'outbox crée plusieurs récompenses.
- Contrôles : operationId/attemptId uniques, reçus durables, contraintes uniques, transaction atomique et CAS ; tests retry après commit avant réponse et deux onglets concurrents.

### T7 — Fuite via IA et photos
- Menace : clé fournisseur dans navigateur, photos conservées/loggées, prompt ou réponse brute divulgués.
- Contrôles : appel IA serveur ; clés exclusivement serveur ; taille/type/format validés ; politique de rétention photo explicite ; ne pas journaliser images/prompts/réponses ; timeouts et limites ; aucune clé dans config publique.

### T8 — Injection XSS ou contenu généré hostile
- Menace : quiz, titres ou données importées contiennent HTML/JS ou URLs dangereuses.
- Contrôles : rendu texte par défaut ; sanitization uniquement si HTML réellement nécessaire ; CSP adaptée ; validation URLs ; iframe sandbox selon besoins ; tests de payload malveillant dans titres/questions/imports.

### T9 — Résurrection après suppression
- Menace : appareil offline ou backup ancien recrée profil/famille.
- Contrôles : tombstones serveur versionnés, propagation aux snapshots et restaurations, refus des écritures, quarantaine des opérations pending ; tests de restauration d'un backup antérieur à la suppression.

### T10 — Compromission CI/dépôt
- Menace : permissions excessives, fuite secrets dans logs/artifacts, workflow modifié.
- Contrôles : permissions GitHub minimales, secrets d'environnement isolés, actions épinglées quand pertinent, aucun PR non fiable avec secret, artifacts synthétiques, pas d'auto-push non nécessaire, revue workflow.

### T11 — Déni de service / coût IA
- Menace : génération répétée, uploads énormes, retry en boucle, coûts incontrôlés.
- Contrôles : authentification, quotas et limites par compte/appareil, taille/nombre photos, timeout, rate limit, budget fournisseur, déduplication et anti-abus. Les quotas et coûts doivent être arbitrés avant ouverture publique.

### T12 — Logs ou exports trop bavards
- Menace : traces contiennent tokens, email, contenu quiz ou identifiants enfant.
- Contrôles : redaction centralisée, allowlist de champs, tests de fuite, rétention et accès limités, export versionné et secrets exclus.

## 5. Contrats techniques transversaux

- Toutes les routes sensibles valident session, appareil, compte, famille et profil côté serveur.
- Les IDs fournis par client sont des références, jamais une preuve d'autorisation.
- Les erreurs externes sont normalisées ; stack traces et messages fournisseurs restent côté serveur redacted.
- Les mutations sensibles sont idempotentes ou explicitement non rejouables.
- Les opérations concurrentes utilisent transaction/CAS ; aucune écriture last-write-wins sur progression critique.
- La date de crédit est serveur tant qu'une preuve offline robuste n'existe pas.
- Les champs sensibles sont chiffrés ou protégés selon leur besoin réel ; le chiffrement ne remplace pas l'autorisation.
- Les secrets sont injectés au runtime serveur via mécanisme dédié, jamais committed ni exposés au navigateur.
- Les migrations et sauvegardes préservent les contraintes d'isolation et les tombstones.
- Les interfaces parentales ne peuvent pas accéder aux données d'une famille étrangère même si l'ID est connu.

## 6. Plan de vérification

### L1
- validation d'entrée, erreurs normalisées, redaction ;
- permissions par rôle et transition d'état ;
- idempotence et CAS ;
- tests XSS sur contenu importé ;
- refus de config contenant secrets interdits.

### L2
- navigation directe vers routes parentales depuis contexte enfant ;
- modification des paramètres API dans navigateur ;
- tentative de changer profileId/familyId ;
- reload et stockage local altéré ;
- contenu HTML/URL hostile dans quiz ;
- interception des réponses et erreurs UI sans divulgation de secrets.

### L3
- accès croisé entre deux familles ;
- service_role n'est jamais utilisé comme justification pour omettre les contrôles applicatifs ;
- requêtes concurrentes et rollback ;
- révocation d'appareil et session ;
- PIN lock ;
- quiz/reward forgés ou rejoués ;
- tombstone et restauration ;
- logs vérifiés pour absence de secrets et données enfant.

### L4 / préproduction
- test sur appareils physiques autorisés ;
- vol simulé/révocation puis reconnexion ;
- réseau interrompu ;
- audit de configuration, headers, CSP, CORS, TLS et secrets ;
- revue indépendante des parcours parent/enfant ;
- test de sauvegarde/restauration et procédure incident.

## 7. Critères bloquants avant bêta

Aucune bêta famille ne doit commencer si l'un des points suivants reste possible :
- accès inter-familles ;
- enfant pouvant effectuer une mutation parentale ;
- récompense falsifiable ou duplicable ;
- appareil révoqué pouvant écrire après reconnexion ;
- PIN contournable en effaçant seulement le stockage local ;
- données supprimées ressuscitées par sync/restore ;
- secret serveur exposé au navigateur/dépôt/artifact ;
- export/diagnostic révélant des données d'une autre famille ;
- corruption de sauvegarde présentée comme succès.

Les autres risques doivent être documentés, priorisés et acceptés explicitement avant bêta.

## 8. Gouvernance et limites

- Ne pas déclarer « sécurisé », « conforme RGPD » ou « audité » sur la base de cette architecture.
- Ne pas choisir un fournisseur de sécurité/monitoring ou engager des coûts sans autorisation.
- Ne pas utiliser de vrais comptes ou données enfant dans les tests.
- Ne pas ajouter des protections théoriques sans test vérifiable ; privilégier des contrôles simples, explicites et démontrés.
- Vibe doit revalider les menaces selon le code livré par M163 et adapter la liste, sans élargir inutilement le scope.
