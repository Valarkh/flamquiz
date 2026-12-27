# Rapport de tests M151

## Environnement

- Node : `v22.24.0`
- npm : `10.9.9`
- Système : `node:test` et `node:assert/strict`
- Concurrence des fichiers de tests : 1
- Dépendances installées : aucune
- Réseau : aucun
- Données : exclusivement fictives (`example.test` et `.invalid`)

Commandes :

```bash
cd /workspace/github__Valarkh__flamquiz/prototype-local/m151-identity
npm test

cd /workspace/github__Valarkh__flamquiz/prototype-local/m149-identity
npm test
```

Script commun :

```bash
node --test --test-concurrency=1 test/*.test.js
```

## Résultats

| Exécution | Résultat | Durée | Objet |
|---|---:|---:|---|
| M151 initiale | 74/74 réussis, 0 échec | 644,084165 ms | Nouveau port et suite de réauthentification avant le contrôle statique supplémentaire |
| **M151 finale** | **75/75 réussis, 0 échec** | **632,082653 ms** | Code, tests et contrôle statique anti-`currentProof` finalisés |
| **Régression M149 inchangée** | **47/47 réussis, 0 échec** | **460,865625 ms** | Prototype initial exécuté séparément sans modification |

Aucun test ignoré, annulé ou à faire. Les 75 résultats M151 incluent les sous-tests de cas incohérents ; 66 tests de premier niveau sont affichés par Node.

## Couverture M151 ajoutée

### Émission et liaison

- preuve liée au compte, à la session, à la méthode, à l’action et à sa fenêtre de validité ;
- credential fictif invalide refusé sans émission ;
- méthode différente de celle de la session refusée ;
- action absente ou `merge` refusée ;
- réponse d’émission incohérente refusée par le service ;
- identifiant opaque sans credential, compte ou session exposé dans la réponse publique.

### Refus des preuves invalides

- ancien `currentProof` déclaratif refusé pour association et dissociation ;
- identifiant falsifié ou inconnu refusé ;
- preuve expirée refusée à l’instant exact `expiresAt` ;
- preuve utilisée avant `issuedAt` refusée ;
- mauvais compte, mauvaise session, mauvaise méthode, mauvaise action et mauvais identifiant refusés ;
- réponses de port inauthentiques, non consommées, expirées ou incohérentes refusées par le service.

### Anti-rejeu et concurrence

- rejeu refusé par le garde du service sans nouvel appel backend ;
- rejeu refusé par le backend entre deux instances de service ;
- deux consommations concurrentes sur des instances indépendantes : exactement un succès et un `REAUTH_PROOF_REPLAY` ;
- session révoquée incapable de consommer sa preuve.

### Invariants conservés

- confirmations `LINK_IDENTITY` et `UNLINK_IDENTITY` obligatoires avant consommation ;
- dernière méthode impossible à supprimer, y compris avec une preuve valide ;
- conflit d’identité sans fusion de comptes ou familles ;
- session Google capable de fournir une preuve Google pour supprimer e-mail, sans supprimer la dernière méthode ;
- tests M149 existants adaptés et toujours fonctionnels ;
- contrôle statique interdisant `currentProof` et `LINK_PROOF_REQUIRED` dans `src/identity-service.js` ;
- empreintes des quatre fichiers applicatifs historiques inchangées.

## Ressources

| Relevé | Zombies | `pids.current/max` | Mémoire courante |
|---|---:|---:|---:|
| Avant M151 initial | 6 | 32/2357 | 210 161 664 octets |
| Après M151 initial | 6 | 32/2357 | 222 724 096 octets |
| Avant M151 final | 6 | 32/2357 | 222 990 336 octets |
| Après M151 final | 6 | 32/2357 | 223 473 664 octets |

`pids.max=2357` et `memory.max=4236247040` octets. Aucune hausse de zombies n’a été observée pendant les suites. Aucune action sur les processus ou PID 1 n’a été effectuée.

## Limites de preuve

Ces résultats sont des tests unitaires et simulés de niveau L1. Le test de concurrence utilise des promesses dans un processus Node ; il ne prouve pas une transaction distribuée.

Ils ne prouvent pas :

- la vérification réelle des credentials ou le hachage des mots de passe ;
- la signature, le stockage sécurisé ou l’unicité globale des identifiants de preuve ;
- l’atomicité d’un backend réel entre plusieurs nœuds ;
- la sécurité des cookies, sessions, navigateurs ou appareils ;
- la validation OAuth/OIDC réelle ou le comportement de Google ;
- l’autorisation d’un backend public ou la sécurité de production.

Aucun test navigateur, backend réel, compte Google réel, appareil réel ou production n’a été exécuté.
