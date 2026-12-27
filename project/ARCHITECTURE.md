# Architecture Flam’Quiz — état des connaissances

## Principe

Distinguer systématiquement :
- **Architecture observée** : prouvée par le code ou la configuration consultés.
- **Architecture prototype** : démontrée uniquement dans les prototypes locaux V0–V6.
- **Architecture cible** : proposition non encore implémentée.
- **Inconnu** : information à vérifier, jamais à présenter comme garantie.

## Composants identifiés dans les prototypes

Les prototypes V0–V6 documentent progressivement :
- Worker et D1 locaux avec fixtures fictives.
- Adaptateurs legacy et tests Chromium locaux.
- Idempotence, quotas et outbox locale.
- IndexedDB, cache hors ligne et projections de compatibilité.
- Profils enfants et sessions locales (V4).
- Comptes adultes et familles locales (V5).
- Travail V6 non commité : authentification/appareil, synchronisation, révisions et conflits, avec Worker, migrations SQL et tests déclarés.

Ces prototypes ne prouvent pas que ces composants sont intégrés dans le fichier principal M136/M138 ni déployés en production.

## Garanties à établir avant ouverture

### Identité et isolation
- Authentification réelle et autorité serveur.
- Association adulte/famille/profil enfant.
- Autorisation vérifiée côté serveur pour chaque lecture et écriture.
- Absence de fuite entre comptes, familles et profils.

### Persistance et synchronisation
- Révisions serveur monotones.
- Contrôle de concurrence (CAS ou mécanisme transactionnel équivalent).
- Idempotence vérifiée côté serveur.
- Outbox locale durable et reprise après interruption.
- Gestion explicite des conflits, sans écrasement silencieux.
- Accusés de réception et erreurs visibles.

### Photos et données
- Contrôle MIME réel, taille, nombre et dimensions.
- Aucun fallback silencieux qui contourne les validations.
- Politique de rétention, transmission et suppression documentée.
- Données minimales et protection adaptée à un public enfant.

### Runtime et infrastructure
- Dépendance `window.claude` et environnement d'exécution à identifier.
- Fournisseur de persistance, quotas et limites à documenter.
- En-têtes HTTP et configuration d'hébergement à vérifier sur l'environnement réellement servi.

## Interdiction de déduire une garantie d'un prototype

Un test local, une simulation, un mock, un README ou une déclaration de test ne prouve pas une intégration réelle. Chaque garantie doit citer le code concerné et un test adapté à son niveau.


## Sortie de Claude — architecture cible indépendante (27/12/2026)

Le plan détaillé est conservé dans [PLAN-SORTIE-CLAUDE.md](PLAN-SORTIE-CLAUDE.md). L'audit Claude source est archivé dans [AUDIT-CLAUDE-SORTIE-ENVIRONNEMENT-20261227.md](../reports/AUDIT-CLAUDE-SORTIE-ENVIRONNEMENT-20261227.md).

L'architecture cible doit isoler l'interface de cinq contrats : Identity, QuizGenerator, Repository, SyncEngine et ReportService. Les SDK et services Claude ne doivent être appelés que derrière des adaptateurs temporaires, puis supprimés après migration et tests. L'API serveur devient l'autorité sur identité, autorisation, quotas, révisions et écritures ; le navigateur ne détient aucun secret privilégié.

Les exigences P0 comprennent CAS/révision serveur, idempotence côté serveur, conservation des conflits, fin de partie atomique, isolation famille/profil et tests multi-comptes. AUD-01/AUD-02 sont des scénarios simulés rapportés par Claude et doivent devenir des tests bloquants, sans être considérés comme validation backend réelle.
