# Flam’Quiz — profils enfants et identification locale V4

V4 est une couche locale isolée au-dessus de V3. Elle ne modifie ni la copie HTML, ni l’interface générale, ni les animations, la mascotte ou les fonctionnalités pédagogiques. Toutes les données et tous les codes utilisés dans les tests sont fictifs. Ce prototype n’est pas prêt à accueillir de vrais enfants.

## Flux et responsabilités

```text
copie FlamQuiz-vivante.html
  → v4/browser-adapters.cjs (IndexedDB + outbox + sessions V4)
  → v4/worker.js (identité serveur et routes V4)
  → v3/repository.js et V2/V0 (documents, quiz, état structuré)
  → D1 local
```

Chaque profil possède un identifiant serveur stable, un pseudonyme, un avatar, une classe et ses propres documents sous `data/users/<profile-id>`. La création initialise un document `etoiles` vide avec les métadonnées du profil. Les quiz, résultats, étoiles, récompenses et la progression ne sont jamais partagés entre identifiants.

| Route | Accès |
|---|---|
| `POST /api/v4/profiles` | création locale en loopback |
| `POST /api/v4/login` | pseudonyme + code, vérification serveur |
| `GET /api/v4/session` | session serveur valide |
| `POST /api/v4/switch` | changement de profil avec nouveau code |
| `POST /api/v4/logout` | révocation du jeton courant |
| `POST /api/v4/secret/change` | code actuel + nouveau code, révocation de toutes les sessions |
| `PATCH /api/v4/profiles/me` | avatar et classe du profil courant |
| `GET /api/v4/export` | export limité au profil courant |
| `POST /api/v4/restore` | restauration limitée au profil courant |

Les routes `/api/local/login`, `/api/export` et `/api/restore` sont désactivées en V4 (`legacy_login_disabled` et `global_export_disabled`). Les routes V3 de documents et d’état structuré restent derrière la vérification de session V4. Le navigateur ne fournit jamais une identité fiable : un `profileId` dans un corps de requête ou un chemin ne remplace pas le principal dérivé du jeton serveur.

## Codes secrets

- Un code fourni doit contenir 8 à 128 caractères ASCII visibles. À la création, il peut être omis : le serveur en génère un code aléatoire de 12 caractères et le renvoie **une seule fois** dans la réponse de création.
- Le stockage utilise PBKDF2-HMAC-SHA-256 avec 100 000 itérations, un sel aléatoire de 16 octets et un hash de 32 octets. Le sel et le hash sont stockés en hexadécimal ; aucun code en clair n’est stocké.
- La vérification utilise `crypto.subtle` côté Worker et une comparaison à temps constant. Les erreurs de pseudonyme, de code, de verrouillage et de session sont renvoyées avec des codes compréhensibles, sans journaliser le code.
- Les exports ordinaire et scopés ne contiennent ni code, ni sel, ni hash de code, ni hash PIN legacy, ni jeton de session. Les fixtures de test restent fictives et publiques.

### Tentatives répétées

Cinq échecs pour un pseudonyme déclenchent un verrouillage temporaire de 15 minutes par défaut. La configuration de test utilise un délai de 1 seconde pour tester la reprise. Le compteur est stocké dans `v4_login_attempts`, pas dans le code. Une connexion réussie réinitialise le compteur.

Ce mécanisme local ne remplace pas une protection de production : un verrouillage basé sur le pseudonyme peut être utilisé pour une déni de service, et il n’y a pas encore de limitation par appareil, IP ou compte adulte.

## Sessions et isolation

Les sessions sont des jetons aléatoires stockés côté serveur avec expiration. Le cookie local est `HttpOnly` et `SameSite=Strict`. La durée par défaut est d’une heure. La déconnexion révoque le jeton courant ; le changement de profil révoque l’ancien jeton ; la rotation du code révoque toutes les sessions du profil. Une connexion ordinaire révoque aussi l’ancien jeton courant.

Le cookie n’a pas l’attribut `Secure` parce que le prototype utilise HTTP loopback. Une mise en production exigerait HTTPS, `Secure`, une protection CSRF adaptée, une politique de session plus robuste et une revue complète de sécurité.

Les exports V4 utilisent une enveloppe versionnée avec `profileId`. Toutes les lignes importées doivent appartenir au même profil que la session. La restauration utilise une cible vierge de données métier ; elle ne réinitialise pas les autres profils. Les identifiants de quiz restent soumis aux contraintes d’unicité et de propriété D1.

## Compatibilité V3 et ancien `p1`

Les données V3 sont conservées : quiz, questions, choix, index de réponses, résultats, étoiles, récompenses, progression et champs inconnus. Aucun profil existant n’est réinitialisé.

`p1` est une ancienne valeur de résultat, pas une identité serveur. Le mapping `legacy_profile_id` est stocké côté serveur dans `v4_profiles` ; la fixture Alice conserve le mapping V3 `profile-alice`, tandis que les nouveaux profils ont `NULL`. Le HTML existant peut ainsi reconnaître `p1` ou `legacy-profile` uniquement pour le profil explicitement mappé. Les payloads historiques ne sont pas réécrits automatiquement et deux profils ne sont jamais fusionnés sur la base de `p1`.

Les profils V3 sans métadonnées ou sécurité V4 reçoivent `profile_migration_required` : ils ne sont pas mélangés ni recréés implicitement. `v4/seed.sql` et `v4/auth.sql` démontrent une migration locale contrôlée sur fixtures fictives. Toute migration réelle future demandera une autorisation distincte, une sauvegarde/export versionné, une procédure de rotation des codes et un retour arrière testé.

## Récupération et limites de sécurité

Il n’existe **aucune procédure de récupération** dans cette V4. La perte du code et de l’appareil ne permet pas de retrouver le profil par le pseudonyme, par un e-mail ou par une question secrète. Une future récupération adulte nécessite un mécanisme fiable distinct, avec vérification d’identité et traçabilité ; elle n’est pas inventée ici.

IndexedDB et le fallback `localStorage` ne chiffrent pas les données. Le navigateur, le terminal, les exports et les journaux de test peuvent exposer des informations si ils sont partagés. Les codes de test sont fictifs, mais un usage réel exigerait chiffrement côté client, gestion des clés, protection du terminal, politique de rétention et revue des dépendances.

## Préparation de la synchronisation future

L’identifiant serveur stable, les sessions révocables, les exports versionnés scopés et la séparation par profil constituent les bases d’une future synchronisation. Il faudra ensuite définir l’inscription d’un appareil, la rotation des codes, la résolution de conflits, la révocation globale et une récupération adulte fiable. La synchronisation distante, les comptes adultes, la liaison familiale, l’authentification externe et la récupération par e-mail ne sont pas implémentés.

## Tests

```bash
cd prototype-local
npm install
npx playwright install chromium
npm run test:v4
npm test
```

Les suites V4 couvrent la création de plusieurs profils, la connexion/déconnexion, les mauvais codes, le verrouillage, la rotation du code, l’expiration et la révocation des sessions, les accès croisés, la falsification des identifiants, la concurrence, la persistance après redémarrage Chromium, les exports/restaurations scopés et la compatibilité V3/`p1`. Les suites V0, V1, V2 et V3 sont relancées avec `npm test`.
