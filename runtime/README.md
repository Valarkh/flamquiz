# Runtime indépendant Flam’Quiz

État au 28 décembre 2026. Cette branche est un chantier de remplacement autonome ; elle ne modifie pas `main`, ne fusionne aucune PR et ne déploie rien.

## Architecture actuelle

- `runtime/src/config.js` : configuration publique versionnée ; seules les URL et la clé Supabase anon/publishable sont admises.
- `runtime/src/supabase-auth.js` : authentification parent e-mail/mot de passe déléguée au SDK Supabase officiel.
- `runtime/src/api-client.js` : bearer Supabase, identifiant d'appareil, erreurs typées ; les snapshots de conflit de complétion sont conservés.
- `runtime/src/runtime.js` : opérations Auth, famille, profils, documents, snapshots, publication de quiz, complétions et génération IA côté serveur.
- `runtime/src/claude-compat.js` : pont transitoire pour les trois capacités historiques `sample`, `db` et `user`. Aucun accès à un runtime Claude n'est restauré.
- `runtime-app/` : enveloppe web parent, sélection du profil et chargement de la copie M136/M138.
- `runtime-app/public/legacy/index.html` : copie dérivée de l'interface M136/M138, 74 illustrations WebP ; les sources historiques restent intactes.
- `backend/` : API Node, Supabase Auth et PostgreSQL privé.

## Complétion et synchronisation des quiz

1. Les quiz photo générés par l'IA sont publiés côté serveur avant d'être remis au client, sous une version immuable liée à la famille et au profil. Le client ne peut publier directement que des quiz d'entraînement/bonus sans récompense.
2. À la fin du quiz, les réponses sont enregistrées dans un outbox IndexedDB transactionnel avant tout envoi.
3. Le noyau M153 restaure d'abord le snapshot serveur, rebase si nécessaire, puis envoie les opérations séquentiellement.
4. Les identifiants d'opération et de tentative restent durables ; un rejeu après réponse perdue ne double pas la tentative ni la récompense.
5. Le serveur calcule le score, les étoiles, le total, le meilleur score et les nouvelles performances. Le client ne peut pas imposer `etoiles.total`, `quiz.best` ni le journal des tentatives confirmées par une écriture de document.
6. Les mises à jour de titre/matière/classe/chapitre créent une nouvelle version en recopiant les questions et réponses depuis la version serveur ; elles ne peuvent pas modifier la clé de correction. Les identifiants de choix sont conservés pendant le mélange aléatoire des réponses.
7. L'interface affiche les étoiles seulement après confirmation serveur ; une opération hors ligne reste en attente et n'accorde pas de récompense locale faisant autorité.

Règles de récompense conservées depuis l'application historique :
- une récompense quotidienne par quiz et profil ;
- +1 étoile de base ;
- +1 si le score atteint au moins 75 % ;
- +1 si le score bat un meilleur score précédent ;
- aucune étoile pour les quiz bonus.
Le jour de récompense utilise `Europe/Paris` par défaut, configurable côté serveur par `REWARD_TIME_ZONE`.

## Génération IA et secrets

La génération IA est désactivée par défaut. Le navigateur appelle uniquement le backend. Le fournisseur et le modèle restent configurables côté serveur (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`). Aucune clé fournisseur n'est transmise au client. Aucun fournisseur ni hébergement distant n'est choisi.

## Configuration locale

Copier `runtime-app/public/runtime-config.example.json` vers `runtime-app/public/runtime-config.json`, puis renseigner l'URL de l'API, l'URL Supabase et la clé publique anon/publishable. Le fichier réel est ignoré par Git. Ne jamais y placer de `service_role`, secret IA ou mot de passe.

Le backend local utilise le port API `43229`. Supabase local est démarré depuis `backend/supabase`.

## Preuves obtenues sur cette branche

Run Runtime independent validation [#52295029283](https://github.com/Valarkh/flamquiz/actions/runs/52295029283), commit testé `6b253b83985a307fe46e6a53b07656cd64b8670c` :
- runtime : 21/21 tests ;
- backend : 12/12 tests ;
- build Vite : succès ;
- Chromium : 2/2 tests smoke.

Run M159 independent reconstruction — L3 [#52295029225](https://github.com/Valarkh/flamquiz/actions/runs/52295029225), même commit :
- M153 L1 : 53/53 ;
- M157 IndexedDB L2 : 15/15 deux fois consécutivement ;
- Supabase Auth local réel + PostgreSQL local réel : 2/2 tests TAP ;
- migration, arrêt de Supabase et dépôt de l'artefact de preuves : succès.

Ces résultats démontrent L0/L1, L2 Chromium et L3 local. Ils ne constituent pas une validation de production.

## Limites restantes

- Les nouvelles entrées du journal de progression sont reconstruites depuis les tentatives serveur (titre, matière, classe, score, étoiles et record). Les anciennes entrées sans identifiant de tentative sont préservées comme historique legacy non vérifié. Les badges, la flamme et certains états d'entraînement restent encore partiellement issus des documents de compatibilité.
- Les données historiques Claude ne sont pas encore exportées, vérifiées et importées.
- Les quiz existants sans version serveur doivent être publiés avant leur première complétion hors ligne.
- Le PIN enfant n'est pas raccordé.
- Google OAuth reste désactivé conformément au périmètre M159.
- Pas de configuration IA réelle, de secrets, de fournisseur ni d'hébergement distant.
- Pas de test multi-appareils réels, appareils physiques, migration de données réelles, sauvegarde/restauration de production ni revue sécurité préproduction.
- Le pont de compatibilité reste transitoire ; son remplacement progressif par des appels natifs est à poursuivre.

Aucun compte familial réel, aucune donnée Claude réelle, aucun déploiement, merge ou PR n'a été utilisé dans ces validations.
