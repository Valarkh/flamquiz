# Flam’Quiz — stockage local V3

V3 est une couche locale isolée au-dessus de V2. La copie HTML V1, son interface, ses animations et les documents de `docs/` ne sont pas modifiés. Les tests utilisent uniquement des fixtures fictives, D1 local et Chromium local.

## Flux

```text
copie FlamQuiz-vivante.html
  → v3/browser-adapters.cjs (IndexedDB + outbox + cache hors ligne)
  → v3/worker.js
  → v3/repository.js
  → D1 local (quiz + état structuré V3)
```

Les routes V2 non concernées sont déléguées sans modification. L’API structurée V3 est `/api/v3/state`.

## Responsabilités et source de vérité

| Données | Stockage canonique V3 | Compatibilité |
|---|---|---|
| Quiz, questions, choix, index de réponses, best score | table `quizzes`, payload JSON et propriétaire | les identifiants et payloads historiques ne sont pas réappliqués à `preparer()` |
| Résultats UI | `v3_results`, position et payload complet | `etoiles.log` est materialisé depuis ces lignes |
| Progression et champs inconnus | `v3_state.progress_payload` | les champs non structurés sont conservés dans `etoiles` |
| Récompenses/badges | `v3_rewards`, position et payload | `etoiles.badges` est materialisé depuis ces lignes |
| Projection legacy `etoiles` | copie materialisée dans `quizzes` | ce n’est pas une seconde source de vérité V3 |
| Outbox et cache navigateur | IndexedDB, stores `outbox` et `documents` | migration des clés V2 sans changer les payloads |
| Opérations serveur | `document_operations` | clés et hash de payload pour l’idempotence |

Les tables V0 `results`, `progress` et `rewards` restent des données legacy. Elles servent uniquement à l’initialisation lazy d’un profil qui n’a pas encore de `etoiles`, et à l’export de compatibilité. Elles ne sont pas dupliquées automatiquement dans l’état V3 et ne pilotent pas les lectures de l’interface V3. Les routes V0 `/api/results` et `/api/progress` sont des vues de lecture sur l’état canonique V3 ; leurs écritures sont refusées avec `legacy_write_disabled` pour éviter une double source. Les nouveaux appels d’écriture V3 doivent utiliser `/api/v3/state` ou le document `etoiles`.

### Initialisation historique contrôlée et réversible

Aucune migration générale n’est exécutée. À la première utilisation V3 d’un profil :

- si `etoiles` existe, son payload est lu et son JSON original est conservé dans `v3_state.legacy_payload` ;
- sinon, les tables legacy présentes sont lues selon une règle documentée ;
- si aucune donnée legacy n’existe, aucun état factice n’est créé.

La projection `etoiles` est régénérée depuis l’état canonique V3. Les champs inconnus et les payloads de résultats/récompenses sont conservés. Une migration future devra être versionnée, validée par le propriétaire, exportée avec sauvegarde et testée avec retour arrière ; `legacy_payload` fournit le point de comparaison, pas une migration automatique.

## IndexedDB navigateur

La base `flamquiz-local-v3` (version 1) contient :

- `outbox` : opérations indexées par profil et clé stable `doc-...` ;
- `documents` : cache local des documents du profil, y compris `etoiles`.

Comportements garantis par les tests :

- le payload complet est persisté avant l’appel réseau ;
- une opération n’est retirée qu’après confirmation serveur ;
- une réponse perdue est rejouée avec la même clé, sans double écriture ;
- la file est reprise à la session, au rechargement, à la reconnexion et à l’événement `online` ;
- en cas d’indisponibilité réseau, les documents en cache et les opérations en attente restent lisibles ;
- les notifications de snapshot devenues obsolètes sont ignorées pour éviter qu’une réponse retardée écrase une sauvegarde plus récente ;
- l’export local et la restauration sont limités au profil courant ;
- une outbox V2 `localStorage` est copiée dans IndexedDB avec les mêmes clés, puis supprimée seulement après vérification de la copie ; un conflit de payload est signalé au lieu d’être effacé.

En l’absence d’IndexedDB, l’adaptateur conserve un fallback `localStorage` pour la compatibilité des tests Node/V2. Sans stockage persistant, le fallback en mémoire n’est pas durable et est explicitement signalé par `storageMode()`/`isPersistent()`.

## Protections réelles et limites

IndexedDB est persistant, mais **il ne chiffre pas les données**. Aucun cookie, PIN ou jeton de session n’est écrit dans les stores V3. Les profils et documents restent lisibles par le navigateur et par toute personne ayant accès à son profil utilisateur. Les protections futures nécessaires sont le chiffrement côté client, la gestion des clés, la purification des exports et une politique de rétention.

Les erreurs d’ouverture, de transaction, de quota et de stockage sont remontées (`storage_unavailable`, `storage_quota_exceeded`, `outbox_corrupt`). `requestPersistence()` et `storageEstimate()` exposent les capacités du navigateur sans prétendre garantir l’espace disponible. La synchronisation multi-appareils, la résolution de conflits entre appareils et le chiffrement ne sont pas implémentés.

## Tests locaux

```bash
cd prototype-local
npm install
npx playwright install chromium
npm run test:v3
npm test
```

Les suites couvrent la lecture/écriture des quiz, les résultats et la progression, les récompenses, le redémarrage complet de Chromium avec IndexedDB, la migration V2, les interruptions et pertes de réponse, la reprise idempotente, l’export/restauration serveur et navigateur, l’initialisation legacy et l’isolation des profils. Les ressources non-loopback sont bloquées dans Playwright.

Limites : aucun test Safari/mobile manuel, aucune donnée réelle, aucune IA réelle, aucune authentification réelle, aucune migration de production et aucun déploiement.
