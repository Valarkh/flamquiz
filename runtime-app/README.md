# Flam’Quiz — application indépendante

Cette application web sert de nouvelle enveloppe d'exécution de Flam’Quiz. Elle utilise le backend M159, Supabase Auth et le pont de compatibilité isolé pour réutiliser temporairement l'expérience M136/M138 sans restaurer ni exécuter l'ancien runtime Claude.

## Configuration publique du navigateur

Copier `public/runtime-config.example.json` vers `public/runtime-config.json`, puis renseigner :
- l'URL HTTPS publique du backend (HTTP accepté uniquement en local) ;
- l'URL Supabase ;
- la clé Supabase anon/publishable publique.

Ce fichier local est ignoré par Git. Il ne doit jamais contenir de clé service_role, de secret fournisseur IA ou de mot de passe.

Le port d'API local par défaut est `43229`.

## Démarrage local

1. Démarrer Supabase localement avec le projet `backend/supabase`.
2. Appliquer les migrations avec `supabase db reset`.
3. Démarrer l'API backend avec `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` et, pour le navigateur Vite, `CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173`.
4. Copier la configuration publique et renseigner les valeurs locales.
5. Installer les dépendances puis lancer `npm run dev -- --host 127.0.0.1`.

## Génération IA

La génération est désactivée par défaut. Pour l'activer, configurer uniquement côté serveur :
- `AI_PROVIDER=anthropic` ou `AI_PROVIDER=openai` ;
- `AI_API_KEY` ;
- `AI_MODEL` ;
- facultativement `AI_BASE_URL` pour un endpoint compatible.

La clé n'est jamais transmise au navigateur. Le contrat de sortie est validé par le backend : 1 à 8 questions selon le contenu exploitable, 3 ou 4 choix, indice de réponse, explication et astuce. L'interface publique ne choisit que `ai.provider=server` lorsque le backend est configuré.

## Pont M136/M138

La copie dérivée se trouve dans `public/legacy/index.html`, avec ses 74 illustrations WebP. Les sources historiques conservées ailleurs dans le dépôt ne sont pas modifiées.

Le pont fournit uniquement les trois ressources nécessaires au code existant :
- `sample` : génération serveur des quiz ;
- `db` : lecture et écriture des documents par famille/profil avec CAS ;
- `user` : identifiant de famille.

Les documents sont isolés par famille et profil : 48 Kio par document ordinaire, 200 Kio pour le document de progression `etoiles`, 256 Kio au total par profil. Les images et données d'authentification sont refusées. Un conflit de révision est remonté au centre de synchronisation de l'ancienne interface ; il n'est pas écrasé silencieusement.

## Fin de quiz et récompenses

Les quiz photo générés par l'IA sont publiés côté serveur avant leur retour au navigateur et reçoivent une version immuable. Le client ne peut publier directement que des quiz d'entraînement/bonus sans récompense. Les mises à jour de métadonnées copient les questions et réponses de la version serveur sans accepter de nouvelle clé de correction. Les identifiants de choix sont conservés lorsque l'interface mélange l'ordre des réponses.

Les quiz publiés reçoivent une version immuable côté serveur. À la fin d'une partie, le runtime persiste d'abord la tentative dans l'outbox IndexedDB M153, puis restaure le snapshot serveur et synchronise avec les mêmes identifiants en cas de rejeu. Une perte de connexion conserve l'opération localement ; elle ne confère pas d'étoiles faisant autorité.

Le serveur calcule le score et les récompenses : une récompense quotidienne par quiz, +1 étoile de base, +1 à partir de 75 %, +1 en cas de nouveau record, aucune étoile pour les quiz bonus. Le total d'étoiles et le meilleur score sont dérivés des tentatives serveur et ne peuvent pas être imposés par les documents client. Le journal des nouvelles tentatives est lui aussi reconstruit depuis les tentatives et métadonnées immuables serveur ; les anciennes entrées sans identifiant de tentative restent préservées comme historique legacy non vérifié. Le fuseau de récompense par défaut est `Europe/Paris`, configurable avec `REWARD_TIME_ZONE`.

## Limites actuelles

Ce jalon ne constitue pas encore une version prête pour des familles externes :
- aucune clé IA ni aucun hébergement distant n'est configuré ;
- le PIN enfant et la synchronisation réelle entre plusieurs appareils doivent encore être raccordés et validés ;
- Google OAuth n'est pas activé ;
- tests appareils physiques, migrations réelles, sauvegarde/restauration et revue de sécurité préproduction restent à faire ;
- les badges, la flamme et certains états d'entraînement restent partiellement liés aux documents de compatibilité ; leur réconciliation serveur reste à terminer ;
- les quiz historiques Claude sans version serveur nécessitent un import contrôlé après export vérifié ; le point d'entrée de publication client refuse les quiz photo arbitraires ;
- le pont M136/M138 est une couche transitoire, à remplacer progressivement par des appels natifs au runtime.

Aucun déploiement n'est effectué par ce dépôt.
