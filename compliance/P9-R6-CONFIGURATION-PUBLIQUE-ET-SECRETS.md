# P9-R6 — Configuration runtime publique et frontière des secrets

**Référence :** baseline `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Nature :** analyse statique des parseurs, du générateur de configuration CI et du serveur ; aucune configuration de déploiement réel inspectée.

## 1. Contrat actuellement implémenté

`runtime/src/config.js` charge `/runtime-config.json` avec `cache: no-store`, `credentials: omit`, puis construit un objet runtime limité à :
- URL API ;
- URL Supabase ;
- clé anon/publishable ;
- indicateur IA `unconfigured` ou `server`.

Le parseur :
- impose HTTPS hors localhost ;
- refuse les identifiants intégrés, query et fragment dans les URL ;
- valide la clé publique Supabase et refuse le préfixe `sb_secret_` ;
- vérifie le rôle `anon` des anciens JWT ;
- rejette plusieurs noms de champs secrets connus ;
- ne restitue pas les champs inconnus dans l'objet runtime final.

Le générateur CI `runtime-app/scripts/write-runtime-config.mjs` construit explicitement un objet avec ces seules propriétés publiques et refuse une clé `sb_secret_` ou un JWT dont le rôle n'est pas `anon`. Il indique dans ses commentaires que `service_role`, `DATABASE_URL` et `PIN_PEPPER` restent dans l'environnement backend/setup.

## 2. Limite de la liste noire

Le parseur est une protection de validation, pas une barrière contre la publication d'un secret dans le fichier lui-même : le navigateur télécharge le JSON complet avant que `parseRuntimeConfig` ne puisse rejeter un champ.

La liste `SECRET_KEYS` est une liste noire partielle de noms exacts. Elle ne constitue pas une détection exhaustive de tous les alias possibles. Même si un champ inconnu est ensuite ignoré par le parseur, sa valeur aurait déjà été servie au navigateur si elle était présente dans le fichier public.

Le générateur CI observé est plus robuste car il construit un objet allowlisté, mais il ne prouve pas qu'un futur pipeline de déploiement utilisera ce même générateur.

## 3. Contrat à imposer à tous les builds publics

- Construire le runtime config à partir d'une allowlist fermée de champs et de sources publiques.
- Ne jamais injecter de variable d'environnement serveur dans un bundle ou fichier public, même temporairement.
- Garder hors du frontend : service-role key, secret key, DATABASE_URL, PIN_PEPPER, AI_API_KEY, SMTP credentials, clés de signature et tokens d'administration.
- Ne pas considérer une clé publique anon/publishable comme un secret ; elle doit néanmoins être protégée par les politiques Auth/RLS et les contrôles backend.
- Vérifier le fichier JSON brut avant publication, pas uniquement l'objet après parsing.
- Inspecter le contenu de `dist/` après build pour les motifs de secrets, les valeurs d'environnement inattendues et les URLs de services non approuvés.
- Faire échouer le build si une propriété non autorisée apparaît dans `runtime-config.json`, même si le parseur runtime l'ignore.
- Garder un exemple de configuration sans valeur réelle et un schéma JSON strict versionné.
- Vérifier que les fichiers générés sont exclus du commit et des artefacts CI.

## 4. Tests de sécurité à ajouter

1. Générer une config avec chaque secret backend connu : le script refuse de l'écrire.
2. Insérer artificiellement un champ inconnu `serviceRole`, `AI_API_KEY`, `databaseUrl` ou `smtpPassword` dans le JSON public : le contrôle prépublication doit échouer avant que le fichier soit servi.
3. Vérifier l'allowlist exacte des propriétés autorisées et refuser les propriétés supplémentaires.
4. Scanner les fichiers `dist/`, les source maps et les artefacts de CI sans imprimer les valeurs détectées.
5. Vérifier que les clés publiables seules sont présentes et que les secrets backend ne sont jamais accessibles depuis le navigateur.
6. Tester la configuration de préproduction réellement servie, car le générateur CI local ne prouve pas le pipeline de déploiement.

## 5. État

- **Observé :** parseur runtime à sortie allowlistée ; générateur CI à construction allowlistée ; clé publishable validée ; secrets backend absents du générateur CI.
- **Risque résiduel :** le parseur seul ne peut pas empêcher l'exposition d'un secret déjà inclus dans le JSON public ; liste noire partielle.
- **Non observé :** pipeline de déploiement réel, variables du fournisseur d'hébergement, fichier runtime-config réellement servi en préproduction.
- **Recommandation :** faire de l'allowlist du générateur un contrôle commun à tous les builds et scanner les artefacts avant publication.

Aucun secret réel n'a été recherché ni exposé pendant cette analyse.
