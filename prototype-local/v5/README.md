# Flam’Quiz — espace parent et gestion familiale V5

V5 est une couche locale isolée au-dessus de V4. Elle ne modifie ni la copie HTML, ni l’interface générale, ni les animations, la mascotte ou les fonctionnalités pédagogiques. Toutes les données, tous les comptes et tous les codes des fixtures sont fictifs. Ce prototype n’est pas prêt à accueillir de vraies familles ou de vrais enfants.

## Flux et responsabilités

```text
copie FlamQuiz-vivante.html
  → v5/browser-adapters.cjs
      ├── client enfant V4 (cookie flamquiz_session)
      └── client parent V5 (cookie flamquiz_parent_session)
  → v5/worker.js
      ├── authentification adulte et familles V5
      └── délégation des routes enfant à v4/worker.js
  → v4/v3/v2/v0 repositories et adaptateurs
  → D1 local
```

Les deux cookies sont distincts. Une session adulte valide interdit l’accès aux routes enfant (`adult_session_active`, HTTP 403), même si le cookie enfant est aussi présent. Une route adulte sans session adulte valide renvoie `adult_required` (HTTP 401). Les routes non API ne sont pas utilisées pour transporter une identité.

## Comptes adultes

- Création locale avec identifiant fictif, nom affiché et mot de passe ; l’e-mail est facultatif et ne déclenche aucun service externe.
- PBKDF2-HMAC-SHA-256, 100 000 itérations par défaut, sel aléatoire de 16 octets et hash de 32 octets. Aucun mot de passe en clair n’est stocké.
- Cinq échecs déclenchent un verrouillage temporaire de 15 minutes par défaut ; la configuration de test utilise 1 seconde.
- Sessions aléatoires avec expiration d’une heure par défaut, révocation à la déconnexion et invalidation de toutes les sessions adultes après changement de mot de passe.
- Le cookie `flamquiz_parent_session` est `HttpOnly` et `SameSite=Strict`. Il n’a pas l’attribut `Secure`, car le prototype utilise HTTP loopback.

| Route | Accès |
|---|---|
| `POST /api/v5/adults` | création locale en loopback |
| `POST /api/v5/adults/login` | identifiant + mot de passe, vérification serveur |
| `GET /api/v5/adults/session` | session adulte valide |
| `POST /api/v5/adults/logout` | révocation du jeton courant |
| `POST /api/v5/adults/password` | mot de passe actuel + nouveau, révocation des sessions |
| `GET|POST /api/v5/families` | liste ou création des familles du parent |
| `GET /api/v5/families/:id` | famille et membres si le parent est propriétaire |
| `GET|POST /api/v5/families/:id/members` | consultation ou association d’un profil |
| `DELETE /api/v5/families/:id/members/:profileId` | retrait d’un profil de la famille |
| `POST /api/v5/families/:id/children` | création d’un profil enfant et de son lien familial |
| `POST /api/v5/families/:id/recover` | réinitialisation autorisée du code enfant |
| `GET /api/v5/families/:id/export` | export versionné limité à la famille |
| `POST /api/v5/families/:id/restore` | restauration dans une cible vide de données métier |

## Familles et isolation

`v5_families.owner_adult_id` est la seule source d’autorisation pour les routes familiales. `v5_family_members` impose `UNIQUE(profile_id)` : un profil appartient à au plus une famille. Les identifiants transmis par le navigateur ne remplacent jamais le principal dérivé du cookie serveur.

Un parent peut créer ou retirer des liens et réinitialiser le code d’un enfant de sa famille. Il ne peut pas utiliser les routes pédagogiques enfant pour modifier les quiz, les résultats, les étoiles, la progression ou les récompenses. La restauration famille est une opération de secours dans une base cible vide de données métier ; une seconde restauration est refusée (`restore_not_empty`) au lieu de modifier des données existantes.

Les exports famille contiennent les enveloppes V4 de chaque enfant, avec un filtrage strict par `profileId`. Ils ne contiennent ni mot de passe, ni sel, ni hash de code, ni cookie de session. Ils peuvent néanmoins contenir des données pédagogiques fictives : ils doivent être protégés comme des données personnelles dans une future utilisation réelle.

## Récupération d’un profil enfant

La procédure locale est :

1. le parent se connecte avec son compte adulte ;
2. il choisit une famille dont il est propriétaire et un profil actuellement associé à cette famille ;
3. il appelle la route de récupération avec une `Idempotency-Key` ;
4. le serveur vérifie la session, la propriété de la famille et l’appartenance du profil ;
5. le serveur remplace le hash du code avec une mise à jour conditionnée à l’ancien hash et au sel, supprime les sessions enfant et enregistre une opération technique ;
6. un nouveau code fourni par le parent n’est pas renvoyé. Si le serveur génère le code, il le renvoie une seule fois dans la réponse.

L’opération `v5_recovery_operations` conserve les métadonnées et un `request_hash`, jamais le nouveau code. Une répétition avec le même code fourni renvoie `alreadyCompleted: true`. Une répétition d’une génération de code renvoie `recovery_code_unavailable`, car le code unique ne peut pas être rejoué ou stocké pour une nouvelle transmission. Une clé réutilisée avec une autre demande renvoie `idempotency_conflict`.

Il n’y a pas de récupération par e-mail, de question secrète ou de procédure permettant de retrouver un profil après perte simultanée du code et de l’appareil sans intervention adulte autorisée. La création locale de comptes adultes ne remplace pas une inscription, une invitation ou une preuve d’identité de production.

## Compatibilité et synchronisation future

Les identifiants, quiz historiques, questions, choix, index de réponses, résultats, étoiles, récompenses, progression et champs inconnus sont préservés. Aucun profil existant n’est réinitialisé ou fusionné automatiquement. Le mapping V4 de l’ancien `p1` reste inchangé.

Les identifiants de famille, la propriété des profils et les relations parent/enfant sont déjà structurés pour une future synchronisation. Il restera à définir l’enrôlement des appareils, la révocation globale, la résolution des conflits, la traçabilité et les règles de restauration. La synchronisation distante, les comptes adultes de production, la liaison familiale réelle, l’authentification externe, la récupération par e-mail et le déploiement ne sont pas implémentés.

IndexedDB, le fallback local et les exports ne chiffrent pas les données. Le navigateur, le terminal, les fixtures et les journaux doivent rester locaux et protégés. Les garanties de transaction distribuée entre navigateur et serveur ne sont pas revendiquées.

## Tests

```bash
cd prototype-local
npm ci
npx playwright install chromium
npm run test:v5
npm test
```

La suite V5 couvre l’authentification adulte, le verrouillage, l’expiration et la révocation, la séparation des cookies, les familles multiples, les liens concurrents, la création d’enfants fictifs, la récupération autorisée et frauduleuse, l’invalidation des sessions, l’idempotence, l’export/restauration scopée, la persistance après redémarrage et un parcours Chromium avec blocage du réseau externe. Les suites V0 à V4 sont relancées avec `npm test`.
