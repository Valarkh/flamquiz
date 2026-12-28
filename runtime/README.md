# Runtime indépendant Flam’Quiz — tranche 1

Cette tranche introduit le socle runtime indépendant, sans modifier le HTML M136/M138 ni les sources M153/M157. Elle n'est pas encore l'application intégrée ni une version déployable.

## Responsabilités

- `config.js` : charge et valide une configuration publique versionnée ; seules les URL et la clé Supabase anon/publishable sont admises.
- `supabase-auth.js` : enveloppe le client Supabase injecté par l'application hôte ; l'e-mail/mot de passe et la persistance de session sont délégués au SDK officiel.
- `api-client.js` : ajoute le bearer Supabase et l'identifiant d'appareil enrôlé aux appels API, interdit les credentials implicites et normalise les erreurs.
- `runtime.js` : expose les opérations de famille, profils, snapshots, complétions, appareils et le contrat IA côté serveur.

## Configuration publique

Copier `runtime-config.example.json` vers `runtime-config.json` pour un environnement local. Le fichier réel ne doit contenir que :
- URL de l'API ;
- URL Supabase ;
- clé publique anon/publishable ;
- mode IA `unconfigured` ou `server`.

Ne jamais mettre de `service_role`, secret API, clé privée ou mot de passe dans le client, le dépôt ou ce fichier. La clé publique anon n'est pas un secret ; les politiques et vérifications serveur restent obligatoires.

## Contrat IA

Le navigateur n'appelle jamais directement un fournisseur IA et ne reçoit aucune clé fournisseur. `generateQuiz()` utilise uniquement `POST /ai/quiz` quand `ai.provider = "server"`. Cette route et son adaptateur serveur restent à implémenter ; tant qu'ils ne le sont pas, la génération doit rester désactivée. Aucun fournisseur n'est présélectionné.

## Ordre d'intégration

1. Terminer les routes backend nécessaires au catalogue immuable de quiz et au flux de complétion.
2. Ajouter la route IA serveur avec un port fournisseur et un mode explicitement non configuré par défaut.
3. Construire l'écran d'auth parent, création/reprise de famille et choix du profil.
4. Brancher la persistance locale M138 et son outbox sur les contrats M153/M157 et les reçus serveur.
5. Intégrer le HTML préservé dans un build reproductible, en remplaçant seulement les appels de capacités runtime.
6. Valider par tests unitaires, Chromium, Supabase local et plusieurs appareils avant toute ouverture privée.

## État de preuve

Tranche 1 : code runtime et tests unitaires. Aucun test navigateur, aucune intégration au HTML, aucun compte réel, aucun backend distant et aucun déploiement.