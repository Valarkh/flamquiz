# M109 — Rapport de clôture

- **État :** terminé selon le rapport d'exécution transmis par le propriétaire.
- **Périmètre :** corrections locales et simulations uniquement.
- **Date de publication :** 2026-12-27.
- **Source :** compte rendu M109 communiqué dans la conversation. Les preuves locales détaillées n'ont pas été accessibles dans le dépôt au moment de cette publication ; les résultats ci-dessous sont donc rapportés, pas vérifiés indépendamment par ChatGPT.

## Synthèse

Les cinq missions M109 sont déclarées validées en simulation locale. Aucun gate réel n'a été ouvert.

| Mission | Résultat rapporté |
|---|---|
| M109-01 — supervision des processus | Superviseur Linux avec sous-réaper, pipes bornés, TERM→KILL et réaper ciblé ; 12 tests ciblés initiaux réussis. |
| M109-02 — autorisations cryptographiques | Ed25519 v2, clés publiques explicitement épinglées, clés privées éphémères en mémoire ; 24 tests réussis. |
| M109-03 — stockage et reprise | Verrous réentrants, leases, manifests fail-closed et reprise durable ; cumul M109-02/03 : 50 tests. |
| M109-04 — ordonnanceur et rapports | Compteurs réels, annulation coopérative, cap_reason, synthèses versionnées et code CLI 2 en présence de blocages ; 66 tests cumulés. |
| M109-05 — boîte aux lettres | Mailbox, ACK SHA-256, déduplication, historique et réponses JSON/texte ; 4 tests avec adaptateur GitHub fictif. |

## Vérifications rapportées

- Régression finale : **149/149 tests réussis**, 70,170 secondes, code retour 0, timeout externe 300 secondes.
- Échecs intermédiaires corrigés : canonicalisation cryptographique, préfixe de fixture et assertion `root.exists`. Aucun échec final déclaré.
- Reprise inter-processus : 5 appels au total, sans sixième appel dupliqué.
- Deux managers : absence de double exécution dans le scénario simulé.
- Mailbox : lots de 5 et 10 missions, respectivement 5 et 9 appels fictifs.
- Processus : scénarios de sortie normale/non nulle, timeout, TERM ignoré, enfant direct terminé, pipe hérité et interruption nettoyés sans nouveau zombie déclaré.
- Autorisation : falsification, signature invalide, nonce réutilisé, révocation et expiration pendant runner refusés ; absence de clé épinglée = refus.
- Stockage : manifeste corrompu et tâche étrangère refusés ; JSONL préservé ; résultat cross-process attaché sans être inventé.
- Ordonnanceur : deadline/ressource pendant runner, compteurs de tours, plafond dépassé, état BLOCKED et fraîcheur de synthèse testés.

## Fichiers concernés

**Modifiés :**
- `src/transport.py`
- `src/processes.py`
- `src/batch_manifest.py`
- `src/batch_manager.py`
- `src/batch_store.py`
- `src/batch_reports.py`
- `src/batch_cli.py`
- `tests/test_batch_plan.py`
- `tests/test_batch_store.py`
- `tests/test_batch_manager.py`
- `tests/test_batch_reports.py`
- `README.md`

**Créés :**
- `src/batch_mailbox.py`
- `src/batch_github.py`
- `tests/test_process_supervision.py`
- `tests/test_batch_mailbox.py`
- preuves locales sous `reports/m109/`

## Limites et décisions encore ouvertes

- Ed25519 v2 reste à ratifier par le propriétaire ; les manifests v1 sont préservés sans migration. La CLI refuse par défaut tant qu'aucune clé publique n'est épinglée.
- La racine de confiance, le stockage des clés, leur rotation/révocation et la politique UUID restent à décider.
- Les plafonds pendant `run()` reposent sur une annulation coopérative ; un executor réel ou non coopératif n'est pas démontré.
- Le superviseur dépend de Linux et de `/proc` ; la réutilisation adverse des PGID n'a pas été testée dynamiquement.
- La mailbox ne dispose pas encore de poller, de publication réelle ni de connexion automatique à ChatGPT.
- Les anomalies M92 hors périmètre restent ouvertes.
- Tini/namespace, clés de production, Vibe/API/Studio/Nuage, réseau/GitHub réel, annulation non coopérative réelle et rollback n'ont pas été exécutés.

## Ressources et sécurité

- Ressources initiales : 35/2357 PID ; mémoire 318906368/4236247040 octets.
- Dernier relevé rapporté à 01:34:52Z : 35/2357 PID (1,48 %) ; mémoire 323117056/4236247040 octets (7,63 %).
- Zombies toujours présents : PID 76, 25626, 25776, 28915 et 28920. Aucun créé, tué ou signalé pendant M109.
- Aucun descendant de test actif au relevé final.
- Gates : `real_gate_open=False`, `real_calls_enabled=False`, `connected_to_runner=False`, `real_communication_attempted=False`.
- Coût déclaré : 0 €. Aucun réseau/API/installation/secret lu.
- `authorization.py`, `security.py`, `permissions.py` et `root.py` inchangés.
- Aucune modification de `circuit-runtime/` ou `batch-runtime/`, aucun `__pycache__`/`.pyc`.
- Les deux copies de `FlamQuiz-vivante.html` ont conservé leurs empreintes initiales ; modifications préexistantes du worktree de restauration préservées.
- Rollback préparé mais non exécuté ; 13 originaux sous `reports/m109/rollback/original/`, 13/13 empreintes validées.
- Aucun commit, push, merge ou publication de code ; PR #62 déclarée intacte.

## Décisions propriétaire requises avant toute ouverture réelle

1. Ratifier ou modifier le modèle Ed25519 et la racine de confiance.
2. Définir stockage, rotation et révocation des clés.
3. Définir la politique UUID et les limites applicables aux runners non coopératifs.
4. Exiger une preuve distincte du coût nul, du canal d'exécution et de la reprise/annulation avant tout essai réel.

## Suite recommandée

Effectuer une revue propriétaire des preuves et du modèle de confiance. Les travaux suivants doivent prioritairement faire progresser Flam'Quiz sur plusieurs axes indépendants (application, réduction des dépendances Claude, fiabilité/sécurité et coordination). L'orchestrateur reste un moyen, pas l'objectif produit.
