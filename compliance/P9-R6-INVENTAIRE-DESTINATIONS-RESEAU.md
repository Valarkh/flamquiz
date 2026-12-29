# P9-R6 — Inventaire des destinations réseau et dépendances tierces visibles

**Baseline :** `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Méthode :** recherche statique des URL littérales, appels réseau, dépendances et configurations runtime ; aucune capture réseau de préproduction ni inspection DNS/CDN/ingress.
**Aucune destination distante n'a été appelée dans cette analyse.**

## 1. Destinations réseau explicites dans le code

| Destination | Déclencheur | Données potentiellement transmises | Statut |
|---|---|---|---|
| `fonts.googleapis.com` | Chargement des pages runtime et legacy | requête de police et métadonnées réseau du navigateur | chargement direct observé |
| `fonts.gstatic.com` | Préconnexion du shell runtime, puis éventuels fichiers de police | requête de police et métadonnées réseau | preconnect observé ; requête effective à confirmer en navigateur |
| `api.anthropic.com/v1/messages` | génération IA si fournisseur Anthropic configuré | prompt et images | destination par défaut dans le backend |
| `api.openai.com/v1/chat/completions` | génération IA si fournisseur OpenAI configuré | prompt et images | destination par défaut dans le backend |
| URL API runtime | appels backend | jeton bearer, identifiant appareil et payload métier | URL injectée par `runtime-config.json`, destination réelle non connue |
| URL Supabase | Auth, sessions et accès selon SDK/runtime | identifiants de session et données métier prévues par les routes | URL injectée par `runtime-config.json`, destination réelle non connue |

Les occurrences `http://www.w3.org/2000/svg` présentes dans le HTML sont des espaces de noms XML/SVG, pas des connexions réseau.

## 2. Dépendances et SDK visibles

- `@supabase/supabase-js` est une dépendance runtime et backend ; il communique avec le projet Supabase indiqué par la configuration runtime.
- `@noble/hashes` est une bibliothèque de calcul cryptographique côté runtime.
- `postgres` est le client Postgres côté backend.
- `vite`, `playwright` et le CLI Supabase sont des dépendances de développement/test.
- Aucun SDK dédié à Google Analytics, Firebase Analytics, PostHog, Segment, Sentry ou Datadog n'apparaît dans les trois manifestes package examinés.

**Limite :** cette lecture ne prouve pas l'absence de télémétrie indirecte dans les dépendances transitives, les services d'hébergement, le navigateur, le système d'exploitation ou la plateforme Supabase. Il faut une capture réseau navigateur et backend sur build finale pour conclure.

## 3. Contacts tiers et choix de réduction

### Polices
Le navigateur contacte Google Fonts au chargement. Option proposée : auto-héberger les polices après contrôle de licence, retirer les preconnect/imports distants et vérifier l'absence de requêtes externes.

### Fournisseur IA
Le backend utilise une destination par défaut correspondant au fournisseur configuré, avec possibilité d'override par `AI_BASE_URL`. Exiger une allowlist de fournisseurs/hostnames HTTPS et une validation au démarrage. Aucun prompt ni image ne doit être envoyé à une destination non qualifiée.

### Supabase et API
Les URL sont dynamiques via le runtime-config. Le contrôle doit donc porter sur le JSON effectivement servi et sur les requêtes observées en préproduction. Vérifier les domaines, régions, sous-traitants, logs et paramètres du projet réel. Ne pas considérer le caractère « publishable » de la clé comme une autorisation à ouvrir les données : Auth, RLS et autorisations backend restent obligatoires.

## 4. Protocole de vérification réseau avant test avec familles

1. Construire la version exacte destinée à la préproduction avec configuration synthétique.
2. Exécuter Chromium avec journal CDP des requêtes, redirections, initiateurs, tailles et destinations.
3. Parcourir découverte sans compte, création invitée, création quiz, session, reprise offline, rattachement, retrait et effacement.
4. Classer chaque requête en nécessaire, optionnelle, inconnue ou interdite ; relier à une finalité et à une catégorie de données.
5. Échouer le test si une destination inconnue, une requête Google Fonts non prévue après auto-hébergement, un tracker, un payload sensible ou une redirection inattendue apparaît.
6. Refaire le test sur les builds desktop/mobile et avec la configuration réelle de préproduction, sans donnée réelle d'enfant.
7. Comparer les requêtes réseau aux contrats et sous-traitants documentés ; aucune destination ne doit être approuvée par simple présence dans le code.

## 5. Conclusion

Les seules destinations tierces fixes identifiées dans le code frontend sont Google Fonts ; les deux fournisseurs IA sont des destinations backend conditionnelles. Les services API et Supabase sont configurés dynamiquement. Aucun SDK d'analytics ou de crash reporting dédié n'est déclaré dans les manifestes directs examinés.

**Non démontré :** absence totale de télémétrie, flux des dépendances transitives, destinations de production, CDN/ingress, logs de plateforme, transferts et sous-traitants effectifs.

Ce document est un inventaire statique et un plan de test réseau, pas une preuve de conformité ni une capture réseau exhaustive.
