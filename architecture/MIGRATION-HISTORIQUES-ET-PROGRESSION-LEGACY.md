# Architecture préparatoire — migration des historiques et progression legacy

> Proposition non normative, destinée à préparer une mission après M163. À confronter au schéma et au HEAD applicatif courant. Aucun import, aucune migration de données et aucune modification runtime ne sont effectués par ce document.

## 1. Objectif

Faire passer les données historiques Flam'Quiz vers le runtime serveur sans :
- perdre les quiz, résultats, badges ou progression visibles par les familles ;
- transformer des données locales non vérifiables en résultats certifiés ;
- attribuer deux fois des étoiles, badges, records ou jours de flamme ;
- réintroduire des données supprimées depuis un appareil offline ou une sauvegarde ;
- bloquer les familles avec une migration trop lourde ou opaque.

Le principe central est de préserver l'historique et sa provenance, puis de faire progresser le système vers une autorité serveur pour les nouveaux événements. Une migration ne doit pas réécrire le passé en inventant des preuves.

## 2. Sources et constats déjà établis

À revalider par Vibe après M163 :
- HTML historique exact M136/M138 : `preserved/M136-M138/core/FlamQuiz-vivante.html`, blob `ee830ab51e730919773ea031a1a0a6c833544dba`, SHA-256 `1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde`.
- Baseline transférée M162 : branche `feature/m161-m136-baseline`, commit `8a41c737446687c663de29beb4acb494b107fd37`.
- Architecture progression existante : `PROGRESSION-PEDAGOGIQUE-SERVEUR-IDENTITE-LECONS.md`.
- Règles historiques détaillées : `REGLES-HISTORIQUES-BADGES-FLAMME-REVISION.md`.
- Contrats d'intégration : `CONTRATS-INTEGRATION-TRANSVERSAUX.md`.
- Modèle export/suppression : `DONNEES-PERSONNELLES-EXPORT-SUPPRESSION.md`.

Constats précédents, non garantis après M163 :
- tentatives, récompenses et une projection de base existent côté backend ;
- le journal peut mélanger événements confirmés, opérations pending et anciens logs legacy ;
- un log legacy sans tentative vérifiable peut être affiché comme historique mais ne doit pas devenir une récompense certifiée ;
- les badges, la flamme, les révisions et certaines progressions étaient partiellement locales ;
- les quiz historiques ne possédant pas d'identité/version serveur ne peuvent pas être complétés comme s'ils avaient été publiés par le backend ;
- le catalogue historique comporte 33 leçons et les clés de progression locales reposent notamment sur les titres, qui ne sont pas des identifiants durables.

## 3. Catégories de données à conserver distinctes

Chaque élément migré doit avoir un statut explicite, non modifiable par l'utilisateur enfant :

| Catégorie | Signification | Peut produire une récompense serveur ? |
|---|---|---|
| `server_confirmed` | Tentative et reçu déjà enregistrés par le backend | Oui, selon projection canonique |
| `legacy_unverified` | Ancien résultat local sans preuve serveur suffisante | Non |
| `pending_local` | Opération durable sur appareil, pas encore confirmée | Non, jusqu'au reçu serveur |
| `imported_content` | Quiz récupéré/importé, sans tentative historique certifiée | Non |
| `mapped_legacy` | Élément legacy relié à un nouvel ID avec correspondance prouvée | Le mapping seul ne certifie pas le résultat |
| `projection_cache` | Agrégat d'affichage recalculable | Jamais directement |

La provenance doit accompagner les données à travers import, synchronisation, sauvegarde, restauration et export.

## 4. Inventaire préalable et rapport dry-run

Avant toute écriture, construire un inventaire en lecture seule par famille et profil :
- nombre de quiz, versions et documents, taille et validité ;
- tentatives historiques, dates présentes, type de quiz, score et nombre de questions ;
- journaux avec/ sans attemptId, operationId ou reçu ;
- étoiles totales déclarées, événements de récompense serveur existants et écarts ;
- 19 badges : IDs présents, seuils et date d'acquisition si connue ;
- progression des 33 leçons, clés/titres, matière, chapitre, classe et score ;
- compteur de révisions et dernier jour connu ;
- état de flamme (série, jours perdus, dernier jour) ;
- avatars/couleurs débloqués et choix actuels ;
- données pending et appareils qui les détiennent ;
- doublons, objets invalides, dépassement de limites et champs inconnus.

Le dry-run ne modifie aucune table, document, révision ou appareil. Il produit un rapport lisible par parent/administrateur autorisé et un rapport technique redacted. Il classe chaque objet : importable tel quel, mappable avec preuve, conservable comme legacy non vérifié, invalide/quarantiné, ou nécessitant un arbitrage.

Aucun payload complet d'enfant ne doit être écrit dans les logs techniques.

## 5. Règles de correspondance

### 5.1 Quiz

- Préserver les IDs et versions serveur existants quand ils sont valides.
- Pour un quiz historique sans ID/version serveur, importer son contenu comme nouveau quiz publié, avec provenance `imported_content` et version immuable nouvellement créée.
- Ne pas créer de tentative confirmée pour les anciens résultats simplement parce que le quiz a été importé.
- Garder le résultat historique lié à son identifiant legacy et à sa provenance.
- Les doublons potentiels sont signalés dans le dry-run ; pas de fusion automatique sur le seul titre ou texte de questions.

### 5.2 Leçons

- Définir un catalogue canonique versionné et des `lessonId` stables.
- Créer une table de correspondance explicite entre ancienne clé/titre et `lessonId`, avec règle et niveau de confiance.
- Une correspondance automatique n'est permise que si matière, classe, programme et identité de contenu établissent une correspondance non ambiguë.
- Les titres identiques dans des matières/classes différentes restent distincts.
- Les éléments ambigus restent `unmapped_legacy`; ne pas deviner.
- Conserver les anciens scores et leur statut legacy, sans les utiliser comme preuve de maîtrise certifiée tant qu'une politique d'import n'a pas été approuvée.

### 5.3 Badges et personnalisation

- Conserver les 19 IDs historiques et les badges déjà débloqués dans l'interface, sous une provenance explicite.
- Distinguer `legacy_awarded` (ancien badge affiché, non certifié par événements serveur) et `server_awarded` (seuil recalculé depuis événements confirmés).
- Ne jamais retirer silencieusement un badge historique.
- Ne pas afficher un ancien badge comme nouvel événement serveur ni attribuer rétroactivement des récompenses.
- Les avatars/couleurs déjà choisis peuvent être conservés comme préférences ; le droit de les choisir à l'avenir doit être calculé selon la politique de migration approuvée.
- Si l'ancien compteur local de révision n'est pas prouvable, le préserver comme valeur historique indicative, sans le mélanger au compteur serveur certifié.

## 6. Migration progressive recommandée

### Phase A — Lecture seule et compatibilité
1. Vibe inspecte le HEAD réel et toutes les tables/migrations concernées.
2. Construire un export/inventaire interne borné au scope famille/profil.
3. Produire le rapport dry-run avec hashes, compteurs, anomalies et correspondances proposées.
4. Afficher les données legacy sans modifier leur provenance.
5. Ajouter des tests de caractérisation comparant les règles M136/M138 et les projections serveur.

### Phase B — Préparation des nouvelles données
1. Introduire les identifiants stables de leçons dans le catalogue.
2. Publier les nouveaux quiz avec métadonnées pédagogiques canoniques.
3. S'assurer que toute nouvelle tentative est calculée côté serveur depuis une version immuable.
4. Étendre la projection serveur sur les seules tentatives vérifiées.
5. Ajouter une lecture UI combinant projection confirmée et historique legacy clairement distingué.

### Phase C — Migration contrôlée et idempotente
1. Parent authentifié et réauthentifié si la portée/risque l'exige.
2. Aperçu des changements, éléments non migrés et conséquences.
3. Consentement explicite pour l'opération de migration, sans imposer des choix techniques complexes.
4. Créer un `migrationId` stable et un manifeste de migration versionné.
5. Appliquer par lots transactionnels avec journal de progression et reprise après crash.
6. Chaque objet conserve son identifiant source, hash, destination, provenance et statut.
7. Répéter la commande avec le même `migrationId` retourne le reçu existant, sans doublons.
8. Vérifier les invariants et le rapport final avant de marquer la migration complète.

### Phase D — Bascule progressive
1. Les nouvelles données lisent/écrivent via le backend.
2. L'UI continue d'afficher l'historique legacy sans le certifier.
3. Comparer les compteurs legacy et serveur sans écraser l'un par l'autre.
4. Basculer les badges/progression vers la projection serveur seulement lorsque la couverture est suffisante et les écarts expliqués.
5. Garder un rollback applicatif qui ne réécrit pas les données canoniques et ne révoque pas les reçus.
6. Supprimer le calcul local autoritaire uniquement après acceptation explicite et tests multi-profils/appareils.

## 7. Manifeste et modèle de suivi conceptuels

Noms indicatifs, à adapter au schéma existant :
- `migration_runs`: migrationId, familyId, profileId, schemaVersion, sourceSnapshotHash, state, createdAtServer, completedAtServer ;
- `migration_items`: migrationId, sourceKind, sourceId, sourceHash, targetKind, targetId, provenance, status, reason ;
- `migration_receipts`: migrationId, counts, resultHash, serverRevision, completedAtServer.

États possibles :
`planned` → `previewed` → `approved` → `applying` → `verifying` → `completed`, avec `partial`, `blocked` ou `failed_retryable`.

Ne pas créer ces tables si une structure de job/reçu existante couvre déjà le besoin. La migration ne doit pas introduire un deuxième système de versions ou contourner DEC-035 (CAS, révision serveur monotone, hash canonique).

## 8. Invariants de sécurité et d'intégrité

- Scope toujours dérivé côté serveur depuis compte/famille/profil autorisés.
- Aucun client ne peut envoyer un badge, total d'étoiles, série, date de crédit ou score comme autorité.
- Les objets supprimés/tombstonés ne sont jamais recréés depuis les données legacy.
- Un import ne peut pas écraser une version quiz immuable ni un snapshot serveur plus récent.
- Les reçus d'opération et hashes empêchent la double application.
- Les données d'une famille ne sont jamais utilisées dans le rapport d'une autre.
- Les sauvegardes préservent les statuts de provenance ; une restauration ne transforme pas legacy en confirmé.
- Les opérations pending sont traitées selon leur reçu serveur, jamais converties par simple présence dans un export.
- Une migration partielle reste visible et reprenable ; pas de succès global si certains éléments critiques sont en quarantaine.
- Les secrets, PIN bruts, sessions et jetons ne sont jamais migrés.

## 9. Rapport de migration attendu

Le rapport parent doit être compréhensible et sans détails techniques inutiles :
- quiz récupérés ;
- historique conservé ;
- progression conservée à titre historique ;
- données synchronisées et confirmées ;
- éléments qui nécessitent une vérification ;
- état global et possibilité de reprise.

Le rapport technique doit inclure :
- migrationId, scope pseudonymisé, versions schéma/projection ;
- compteurs par catégorie et statut ;
- hashes sources/destinations ;
- erreurs et codes non sensibles ;
- révision finale et résultat des invariants.

Ne pas afficher « tout est restauré » si des résultats ou progressions restent non vérifiés.

## 10. Tests d'acceptation

### Dry-run et reprise
- dry-run ne change aucune donnée ni révision ;
- reprise après interruption au milieu d'un lot ;
- même migrationId exécuté deux fois : mêmes reçus, aucun doublon ;
- deux appareils déclenchent la même migration : une seule application ;
- échec partiel ne déclare pas migration complète.

### Provenance et récompenses
- legacy_unverified visible mais ne crée ni étoiles ni badge serveur ;
- imported_content crée un quiz jouable, pas une tentative historique ;
- confirmed conserve ses IDs, reçus et récompenses ;
- pending devient confirmed uniquement après reçu serveur ;
- aucun badge historique n'est supprimé silencieusement ;
- recalcul projection reproductible et hash stable.

### Identité et données
- leçon mappée uniquement par correspondance non ambiguë ;
- titre identique entre deux classes/matières ne fusionne pas les progressions ;
- doublons et quiz invalides sont signalés ;
- suppression/tombstone empêche la résurrection par migration ou restauration ;
- isolation de deux familles et deux profils.

### Compatibilité
- UI legacy et nouvelle UI affichent les mêmes données historiques pendant la période de transition ;
- fermeture/rechargement/reconnexion ne perdent pas le statut migration ;
- appareils offline reçoivent le résultat de migration au prochain contact sans écraser une projection plus récente.

## 11. Arbitrages propriétaire — à ne pas trancher par défaut

1. **Badges historiques déjà gagnés :** les afficher comme « acquis avant synchronisation » non certifiés, ou accepter une procédure parentale de validation/import de certains acquis ? Recommandation technique : conserver l'affichage avec provenance, sans créer de récompense serveur rétroactive.
2. **Progression des leçons :** garder les scores legacy comme historique indicatif, ou proposer au parent de relancer certaines leçons pour établir une progression certifiée ? Recommandation : ne pas forcer une remise à zéro ; distinguer historique et nouvelles preuves.
3. **Révisions/flamme passées :** conserver comme archive indicative, sans recréer de jours certifiés ni recalculer une série serveur depuis dates locales falsifiables.
4. **Données ambiguës/corrompues :** conserver en quarantaine et proposer export/diagnostic plutôt que supprimer ou fusionner.
5. **Moment de bascule UI :** ne basculer le calcul serveur qu'après parité vérifiée et rapport lisible, sans bloquer la poursuite du développement des autres modules.

## 12. Consignes à Vibe

Après M163 :
1. revalider le schéma et les flux réels ; ne pas supposer que les chemins/contrats antérieurs existent encore ;
2. identifier ce que M163 a déjà intégré et ne pas réimplémenter ;
3. proposer un dry-run non destructif avant tout changement de données ;
4. garder la mission de migration séparée du packaging M163 ;
5. soumettre les cinq arbitrages ci-dessus uniquement si nécessaires à l'implémentation ;
6. fournir tests L1/L2/L3 selon besoin, sans prétendre qu'un test local remplace un test réel multi-appareils.

Aucune modification de code, donnée familiale, branche runtime, configuration fournisseur ou déploiement n'est autorisée par cette proposition.
