# Rapport de tests M149

## Environnement

- Node : `v22.24.0`
- npm : `10.9.9`
- Système de tests : `node:test` et `node:assert/strict`
- Concurrence : 1
- Dépendances installées : aucune
- Réseau : aucun
- Données : exclusivement fictives (`example.test` et `.invalid`)

Commande :

```bash
cd /workspace/github__Valarkh__flamquiz/prototype-local/m149-identity
npm test
```

Script exécuté :

```bash
node --test --test-concurrency=1 test/*.test.js
```

## Historique des exécutions

| Exécution | Résultat | Durée | Cause et action |
|---|---:|---:|---|
| 1 | 22/44 réussis, 22 échecs | 580,444 ms | Trois appels à `_account()` n’utilisaient pas `await` ; correction des appels dans `identity-service.js` |
| 2 | 42/44 réussis, 2 échecs | 424,846 ms | Le cas « owner » attendait une erreur du service alors que la doublure refusait déjà avec `PROFILE_FORBIDDEN` ; séparation du refus d’autorisation et de la réponse incohérente injectée après la doublure |
| 3 | 45/45 réussis, 0 échec | 405,028 ms | Ajout du cas distinct « incoherent owner returned after the family adapter » |
| 4 | **47/47 réussis, 0 échec** | 431,263 ms | Revue de sécurité : validation complète des preuves courantes et du contexte PKCE, avec deux tests négatifs supplémentaires |

L’avis npm annonçant une version plus récente est apparu pendant le premier run. Aucune installation ou mise à jour n’a été effectuée.

## Couverture fonctionnelle finale

### Identity et association

- connexion e-mail valide et identifiants invalides ;
- réponse fournisseur incohérente ;
- identité Google inconnue refusée sans création de compte/famille/session ;
- association Google vérifiée vers le même parent et la même famille ;
- association non vérifiée, sans réauthentification, avec preuve incomplète ou sans confirmation refusée ;
- conflit d’identité sans fusion de comptes/familles ;
- suppression de la dernière identité refusée ;
- dissociation vérifiée conservant la méthode restante.

### Sessions et isolation

- sessions multiples sur le même compte ;
- révocation d’un appareil sans affecter l’autre ;
- refus de révocation inter-comptes ;
- déconnexion et refus de session révoquée ;
- lecture inter-famille refusée ;
- restauration refusée avec session révoquée.

### Restauration serveur et cache

- restauration famille/profils/données sur nouvel appareil ;
- cache vide conservé séparément ;
- cache ancien incapable d’écraser une révision serveur plus récente ;
- propriétaire, famille de profil, révision et données incohérents refusés ;
- réponse incohérente injectée après l’adaptateur familial refusée.

### Récupération

- réponse générique pour e-mail connu et inconnu ;
- réponse incohérente refusée ;
- création de session après récupération ;
- rejeu de preuve refusé ;
- incohérence compte/sujet refusée.

### Google OAuth/OIDC simulé

- Authorization Code + PKCE S256, state et nonce ;
- contexte PKCE incomplet refusé avant échange ;
- absence de `client_secret` dans l’URL ;
- callback valide ;
- state incorrect refusé avant échange ;
- erreur fournisseur refusée ;
- nonce, signature, issuer, audience et expiration invalides refusés ;
- e-mail non vérifié, réponse malformée, sujet absent et réauthentification absente refusés.

### Contrôles statiques

- aucune dépendance runtime ou de développement ;
- aucune primitive cryptographique, aucun stockage de mot de passe et aucun `client_secret` dans `src/` ;
- endpoints OAuth uniquement en `.invalid` ;
- SHA-256 des quatre fichiers applicatifs existants inchangés.

## Ressources

- Avant la première suite : 6 zombies, `pids.current=29`, mémoire `214 130 688` octets.
- Après la première suite : 6 zombies, `pids.current=29`, mémoire `221 585 408` octets.
- Après la troisième suite : 6 zombies, `pids.current=29`, mémoire `218 406 912` octets.
- Après la suite finale : 6 zombies, `pids.current=29`, mémoire `219 164 672` octets.
- `pids.max=2357` et `memory.max=4236247040` octets.

Aucune hausse de zombies n’a été observée pendant les suites. Les seuils DEC-027 sont très loin d’être atteints.

## Limites de preuve

Ces résultats sont des tests unitaires et simulés de niveau L1. Ils ne prouvent pas :

- le hachage ou la vérification réelle des mots de passe ;
- la sécurité des cookies et du stockage des sessions ;
- la validation de signature JWT ou le comportement du service Google ;
- l’autorisation d’un backend réel ;
- le comportement IndexedDB, navigateur ou multi-appareils réel ;
- la récupération après suppression complète ;
- la protection contre toutes les attaques CSRF, rejeu, énumération ou déni de service.

Aucun test navigateur, backend réel, compte Google réel, appareil réel ou production n’a été exécuté.
