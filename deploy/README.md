# Préproduction Linux — paquet de déploiement

> **Statut : modèle à valider, pas une procédure de mise en production.** Aucun serveur, domaine, certificat, compte fournisseur ou secret n'est créé par ces fichiers. Le fournisseur et la région restent à approuver.

## Architecture visée

- Frontend Vite compilé en fichiers statiques dans `runtime-app/dist/`, servi par Nginx.
- API Node.js 22.12+ exécutée par systemd, liée à `127.0.0.1:43229`.
- Nginx termine TLS et relaie uniquement les routes API vers Node.
- Supabase hébergé (Auth + PostgreSQL) reste un service séparé ; la clé service-role et l'URL PostgreSQL ne quittent jamais le serveur.
- Les appels navigateur à Supabase Auth doivent utiliser la configuration publique dédiée ; ne jamais publier la clé service-role.
- Le serveur ouvre un pool PostgreSQL de **12 connexions par processus** : dimensionner le pooler et le nombre d'instances en conséquence.

## Prérequis

- Linux Debian/Ubuntu maintenu, accès administrateur initial, DNS et nom de domaine approuvés.
- Node.js `>=22.12.0`, Nginx, systemd, Git.
- Projet Supabase hébergé créé explicitement dans une région UE approuvée ; migrations et Auth configurés séparément.
- Sauvegardes PostgreSQL automatiques configurées et test de restauration réalisé avant données réelles.
- Secrets générés hors dépôt et injectés via un fichier root-only.

## Préparer une release

Depuis la racine du dépôt, sur un SHA explicitement validé :

```sh
git status --short
git rev-parse HEAD
(cd runtime-app && npm ci && npm run build)
(cd backend && npm ci --omit=dev && npm run check && npm run test:unit)
```

La suite L3 nécessite une instance Supabase/PostgreSQL de test ; elle ne doit pas être exécutée contre la base de préproduction ou de production.

Publier les fichiers compilés de `runtime-app/dist/` vers un répertoire de release immuable, par exemple `/var/www/flamquiz/releases/<sha>/`. Installer le backend dans `/opt/flamquiz/releases/<sha>/backend/` avec son `package.json` et ses dépendances de production. Ne jamais copier `.env`, fichiers de test, données locales ou clés dans les artefacts statiques.

Créer ensuite des liens `current` atomiques vers la release validée. Conserver au moins la release précédente pour rollback. Les chemins de ce document sont des conventions proposées, pas des répertoires déjà provisionnés.

### Permissions de releases

Le processus Nginx (généralement `www-data`) doit pouvoir traverser les répertoires et lire le frontend, sans pouvoir le modifier. Pour chaque release frontend :

```sh
sudo install -d -o root -g www-data -m 0750 /var/www/flamquiz/releases
sudo chown -R root:www-data /var/www/flamquiz/releases/<sha>
sudo find /var/www/flamquiz/releases/<sha> -type d -exec chmod 0750 {} +
sudo find /var/www/flamquiz/releases/<sha> -type f -exec chmod 0640 {} +
```

Le compte `www-data` doit appartenir au groupe de lecture utilisé par les répertoires. Garder les parents nécessaires traversables (par exemple `/var/www` en 0755 et `/var/www/flamquiz` en 0750, groupe `www-data`). Ne jamais rendre le répertoire frontend inscriptible par Nginx.

Pour le backend, conserver les releases non modifiables par le service, mais lisibles/traversables par `flamquiz` :

```sh
sudo install -d -o root -g flamquiz -m 0750 /opt/flamquiz/releases
sudo chown -R root:flamquiz /opt/flamquiz/releases/<sha>
sudo find /opt/flamquiz/releases/<sha> -type d -exec chmod 0750 {} +
sudo find /opt/flamquiz/releases/<sha> -type f -exec chmod 0640 {} +
sudo install -d -o flamquiz -g flamquiz -m 0750 /var/lib/flamquiz
```

Adapter les permissions des binaires et liens symboliques si une installation Node locale spécifique l'exige. Le service ne doit pas écrire dans son répertoire de release ; seules les données explicitement prévues dans `/var/lib/flamquiz` peuvent être modifiables.

## Configuration des secrets

Créer `/etc/flamquiz/backend.env` à partir de `backend.env.example`, remplacer chaque valeur et appliquer :

```sh
sudo chown root:flamquiz /etc/flamquiz/backend.env
sudo chmod 0640 /etc/flamquiz/backend.env
```

Variables minimales obligatoires : `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`. Définir aussi `HOST=127.0.0.1`, `PORT=43229`, `NODE_ENV=production`, `CORS_ALLOWED_ORIGINS` et `REWARD_TIME_ZONE=Europe/Paris`.

Ajouter les variables fonctionnelles seulement après décision et configuration correspondante : `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, `AI_QUOTA_LIMIT`, `AI_QUOTA_PERIOD`, `AI_MAX_CONCURRENT`, `PIN_PEPPER`, `REVISION_OFFLINE_PRIVATE_KEY`, `REVISION_OFFLINE_KEYRING`, `REVISION_OFFLINE_TTL_MS`. Ne pas inventer de fournisseur IA ni de valeurs cryptographiques. Sans fournisseur IA configuré, ne pas annoncer la génération IA comme disponible.

La clé service-role est strictement serveur. Les clés privées, pepper et clés de chiffrement doivent être générés avec une procédure dédiée, sauvegardés de façon chiffrée et soumis à une politique de rotation. Ne jamais mettre ces valeurs dans le frontend, Nginx, les journaux ou Git.

## systemd et Nginx

- Adapter `deploy/systemd/flamquiz-api.service` au chemin réel de Node et au chemin `current`.
- Adapter `deploy/nginx/flamquiz.conf` au domaine réel, au certificat TLS et au chemin réel du frontend.
- Activer le service après avoir vérifié les permissions du compte système non privilégié `flamquiz`.
- Ouvrir publiquement uniquement 80/443 ; le port 43229 reste loopback et ne doit pas être ouvert au pare-feu.
- Configurer TLS (par exemple ACME) et renouvellement avant toute exposition.
- La politique navigateur autorise la caméra uniquement pour la même origine (`camera=(self)`) et refuse microphone/géolocalisation par défaut. Toute évolution doit être justifiée par une fonctionnalité explicite.
- `/sw.js` et `/offline-shell-manifest.json` sont servis avec `Cache-Control: no-cache` pour permettre la revalidation du shell offline à chaque visite ; les autres assets versionnés gardent un cache long.
- Vérifier les en-têtes de sécurité, limites de corps, timeouts, journaux et politique de conservation avant usage réel.

## Contrôles après installation

1. `systemctl is-active flamquiz-api` et `journalctl -u flamquiz-api` : pas de secret ni erreur de démarrage.
2. Depuis le serveur : `curl --fail http://127.0.0.1:43229/health`.
3. Depuis l'extérieur : HTTPS frontend et `/health` via Nginx ; aucune écoute publique sur 43229.
4. Vérifier les routes API et CORS avec des comptes de test dédiés, jamais avec des données familiales réelles.
5. Vérifier les sauvegardes et exécuter une restauration dans un environnement isolé.
6. Tester SIGTERM, redémarrage, indisponibilité PostgreSQL, saturation de connexions et retour arrière.
7. Réaliser les parcours réels sur Android/iOS et navigateurs ciblés ; CI et tests locaux ne remplacent pas ces validations.

## Rollback

1. Basculer atomiquement les liens `current` vers les répertoires de la release précédente.
2. Redémarrer `flamquiz-api` et vérifier `/health` et les parcours de fumée.
3. Ne jamais restaurer une sauvegarde DB automatiquement lors d'un rollback applicatif. Une restauration DB est une opération distincte, approuvée, après analyse de compatibilité et sauvegarde préalable.
4. Consigner le SHA, l'heure, la cause, les migrations appliquées et les résultats de vérification.

## Limites / validations restantes

Ce paquet ne provisionne rien et ne valide pas : fournisseur/région, DNS, TLS réel, Supabase hébergé, Google OAuth, fournisseur IA, politiques de sauvegarde/restauration, supervision externe, tests appareils réels, conformité juridique, ni capacité de charge. La préproduction ne doit pas accueillir de données réelles avant validation de ces points.

## Validation automatisée du paquet

Le workflow `.github/workflows/linux-preprod-package.yml` exécute `deploy/scripts/validate.sh` sur un runner Linux Ubuntu. Le validateur contrôle les prérequis, les racines API, le proxy loopback, les placeholders de secrets, la politique caméra same-origin, les en-têtes de sécurité sur la page principale et les assets statiques, puis démarre réellement Nginx avec certificat auto-signé temporaire et un serveur Node mock sur loopback. Il vérifie la redirection HTTP→HTTPS, le proxy live de `/health` et `/guest/bootstrap`, le fallback SPA, un asset statique, les réponses de `sw.js` et `offline-shell-manifest.json`, leurs en-têtes `Cache-Control: no-cache`, les en-têtes de sécurité et enfin `systemd-analyze verify`.

Le smoke test API utilise volontairement un mock local : il valide le routage Nginx, pas le vrai backend ni Supabase hébergé. Le script ne démarre pas le service sous systemd et ne remplace pas un essai d'installation sur VM jetable. Les avertissements Nginx concernant la forme historique `listen ... http2` sont conservés pour compatibilité avec des versions Nginx plus anciennes ; ils ne sont pas des erreurs de syntaxe.


## Smoke test après installation sur VM

Après avoir installé une release sur une VM Linux jetable et configuré le domaine TLS, lancer depuis la racine du dépôt :

```sh
sudo bash deploy/scripts/smoke-installed.sh https://<domaine-approuve>
```

Ce contrôle est en lecture seule : il vérifie que le service systemd est actif, que le vrai backend répond sur loopback, que le port 43229 n'écoute que sur `127.0.0.1`, que le health check public traverse Nginx en HTTPS, que les en-têtes de sécurité sont présents, que le service worker et son manifeste sont revalidés sans cache et que le fallback SPA renvoie du HTML. Il ne crée ni compte ni donnée, ne modifie pas la base et ne teste pas les opérations métier authentifiées. Exécuter uniquement sur une VM de test sans données réelles ; la validation de sauvegarde/restauration et les parcours fonctionnels restent des étapes séparées.
