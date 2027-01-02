# Protocole d'installation et de recette sur VM Linux jetable — 2 janvier 2027

## Statut et règle d'autorisation

Ce document prépare une recette manuelle reproductible. **Il n'autorise aucun provisionnement** : aucun fournisseur, compte, région, VM, DNS, domaine, certificat public, abonnement ou secret ne doit être créé sans approbation explicite. Tant que cette approbation n'est pas donnée, les étapes ci-dessous restent une procédure, pas une action exécutée.

La VM devra être jetable, isolée, sans données familiales réelles et sans accès à une base de production. Utiliser uniquement des comptes de test et un projet Supabase de test.

## Cible de recette

- Debian ou Ubuntu maintenu, systemd réel en PID 1.
- Node.js >= 22.12, Nginx, Git, curl, ss, systemd-analyze.
- Frontend statique servi par Nginx.
- Backend Node exécuté sous l'utilisateur système non privilégié `flamquiz`, via systemd.
- Backend lié exclusivement à `127.0.0.1:43229`.
- Supabase/PostgreSQL de test séparé, dans une région UE approuvée.
- HTTPS public via Nginx ; seuls les ports 80/443 exposés.

Le paquet de référence est la branche `ops/linux-preprod-package-20270102` au SHA `52cece8bbc83b0e489d16d6f8907d28d3fb01dc8`. Campagne M171 : [53304467426](https://github.com/Valarkh/flamquiz/actions/runs/53304467426), SUCCESS sur ce SHA. CI dédiée paquet : [53304467431](https://github.com/Valarkh/flamquiz/actions/runs/53304467431), SUCCESS sur ce SHA. Ces preuves CI ne remplacent pas cette recette.

## Phase 0 — fiche de changement avant création

Consigner et faire approuver avant provisionnement :

- fournisseur, région exacte, taille et durée de vie de la VM ;
- coût estimé et procédure d'arrêt/suppression ;
- nom DNS de test et méthode TLS ;
- projet Supabase de test et région ;
- personne responsable des secrets et méthode de rotation ;
- fenêtre de test et critères de destruction de la VM.

Refuser de poursuivre si la région, les coûts ou la destination des données ne sont pas explicitement approuvés.

## Phase 1 — contrôles système

Sur la VM fraîche :

```sh
cat /etc/os-release
uname -a
systemctl is-system-running
node --version
nginx -v
systemd --version
```

Critères :
- système Debian/Ubuntu maintenu ;
- systemd fonctionne réellement ;
- Node >= 22.12 ;
- Nginx et outils de diagnostic disponibles ;
- pare-feu limité à SSH administré, HTTP et HTTPS ; aucun accès entrant à 43229.

Créer le compte système dédié uniquement après validation de la VM :

```sh
sudo useradd --system --no-create-home --shell /usr/sbin/nologin flamquiz
sudo install -d -o root -g flamquiz -m 0750 /opt/flamquiz/releases
sudo install -d -o flamquiz -g flamquiz -m 0750 /var/lib/flamquiz
sudo install -d -o root -g root -m 0750 /etc/flamquiz
```

Si le compte existe déjà, vérifier UID, shell, groupes et absence de privilèges avant toute réutilisation.

## Phase 2 — préparer et identifier une release immuable

Cloner le dépôt puis vérifier le SHA exact avant build :

```sh
git clone https://github.com/Valarkh/flamquiz.git
cd flamquiz
git fetch origin ops/linux-preprod-package-20270102
git checkout --detach 52cece8bbc83b0e489d16d6f8907d28d3fb01dc8
git rev-parse HEAD
git status --short
```

Le SHA affiché doit être exactement celui ci-dessus et l'arbre de travail propre.

Construire :

```sh
(cd runtime-app && npm ci && npm run build)
(cd backend && npm ci --omit=dev && npm run check && npm run test:unit)
```

Créer deux releases portant le même SHA, sans copier de secrets ni fichiers locaux :

- frontend : `/var/www/flamquiz/releases/52cece8bbc83b0e489d16d6f8907d28d3fb01dc8/` depuis `runtime-app/dist/` ;
- backend : créer le répertoire racine `/opt/flamquiz/releases/52cece8bbc83b0e489d16d6f8907d28d3fb01dc8/`, puis y installer le contenu de `backend/` dans son sous-répertoire `backend/`, avec les dépendances de production. Le chemin final doit donc être `/opt/flamquiz/releases/52cece8bbc83b0e489d16d6f8907d28d3fb01dc8/backend/src/server.js`.

Le lien `/opt/flamquiz/current` doit pointer vers la racine de release `/opt/flamquiz/releases/52cece8bbc83b0e489d16d6f8907d28d3fb01dc8` (et non vers son sous-répertoire `backend/`), car l'unité systemd référence `/opt/flamquiz/current/backend/src/server.js` et `/opt/flamquiz/current/backend`.

Permissions frontend : propriétaire root, groupe www-data, répertoires 0750 et fichiers 0640 ; vérifier que tous les répertoires parents sont traversables par Nginx. Permissions backend : propriétaire root, groupe flamquiz, répertoires 0750 et fichiers 0640. Le compte flamquiz ne doit pas pouvoir modifier le code de sa release.

Créer les liens `current` séparément :
- `/var/www/flamquiz/current` → release frontend ;
- `/opt/flamquiz/current` → release backend (dont le sous-répertoire `backend/`).

Vérifier les deux cibles avec `readlink -f` avant de démarrer le service.

## Phase 3 — configuration secrète et dépendances externes

Créer `/etc/flamquiz/backend.env` à partir de `deploy/backend.env.example`, avec des valeurs de test réellement émises par le projet Supabase de test. Ne jamais coller les secrets dans le dépôt, une issue, une capture ou les journaux.

Minimum requis :
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `DATABASE_URL`
- `HOST=127.0.0.1`
- `PORT=43229`
- `NODE_ENV=production`
- `CORS_ALLOWED_ORIGINS=https://<origine-de-test>`
- `REWARD_TIME_ZONE=Europe/Paris`

Appliquer `root:flamquiz`, mode `0640`. Contrôler que les placeholders ont tous été remplacés et que la clé service-role n'apparaît ni dans le frontend compilé, ni dans les journaux, ni dans la configuration Nginx.

Ne pas renseigner de variables IA, PIN pepper ou clés de signature offline sans décision dédiée et procédure de génération/rotation. Ne pas annoncer la génération IA active si aucun fournisseur réel n'est configuré.

Avant le premier démarrage :
- appliquer uniquement les migrations prévues sur le projet Supabase de test ;
- vérifier TLS PostgreSQL et la connectivité depuis la VM ;
- vérifier que le pool PostgreSQL (12 connexions par processus) est compatible avec le pooler et les limites du projet ;
- vérifier que les sauvegardes sont configurées ; ne pas introduire de données réelles.

## Phase 4 — Nginx et systemd

Adapter les modèles du paquet sans élargir les routes API ni exposer 43229 :
- `deploy/nginx/flamquiz.conf` : domaine de test, certificats TLS, racine frontend ;
- `deploy/systemd/flamquiz-api.service` : chemins réels de la release et Node.

Installer les configurations seulement après adaptation et relecture :

```sh
sudo install -o root -g root -m 0644 deploy/systemd/flamquiz-api.service /etc/systemd/system/flamquiz-api.service
sudo install -d -o root -g root -m 0755 /etc/nginx/sites-available /etc/nginx/sites-enabled
sudo install -o root -g root -m 0644 deploy/nginx/flamquiz.conf /etc/nginx/sites-available/flamquiz
sudo ln -sfn /etc/nginx/sites-available/flamquiz /etc/nginx/sites-enabled/flamquiz
```

Vérifier qu'aucun autre virtual host par défaut ne prend le domaine de test et que les chemins des certificats existent avant activation.

Contrôler avant activation :

```sh
sudo nginx -t
sudo systemd-analyze verify deploy/systemd/flamquiz-api.service
sudo systemctl daemon-reload
sudo systemctl enable --now flamquiz-api
sudo systemctl --no-pager --full status flamquiz-api
sudo journalctl -u flamquiz-api -n 100 --no-pager
```

Ne pas poursuivre si le service redémarre en boucle, si les journaux contiennent un secret, si le backend écoute sur une interface autre que loopback ou si Nginx expose le port API.

## Phase 5 — smoke test installé

Depuis la racine du dépôt, sur cette VM de test uniquement :

```sh
sudo bash deploy/scripts/smoke-installed.sh https://<domaine-approuve>
```

Critères obligatoires :
- systemd actif ;
- backend réel répondant sur loopback ;
- seul listener `127.0.0.1:43229` ;
- health HTTPS traversant Nginx ;
- en-têtes navigateur attendus ;
- `/sw.js` et `/offline-shell-manifest.json` revalidés sans cache ;
- fallback SPA HTML.

Archiver le SHA, l'OS, versions Node/Nginx/systemd, date, sortie expurgée du smoke test et journaux expurgés. Ne jamais archiver de secrets, tokens, cookies ou chaînes de connexion.

## Phase 6 — tests de cycle de vie et rollback

À effectuer uniquement avec comptes et données synthétiques :

1. Redémarrer le service et vérifier le retour de `/health`.
2. Envoyer SIGTERM via `systemctl stop`, vérifier fermeture HTTP et pool PostgreSQL, puis redémarrer.
3. Redémarrer la VM et vérifier le démarrage automatique.
4. Vérifier les journaux et l'absence de secrets.
5. Simuler une indisponibilité de la base de test dans une fenêtre contrôlée ; vérifier le comportement et le retour à l'état sain.
6. Basculer les liens `current` vers une release précédente connue, redémarrer et vérifier les smoke checks.
7. Consigner les migrations : un rollback applicatif ne restaure jamais automatiquement la base. Toute restauration DB est une opération distincte, approuvée, avec sauvegarde préalable et cible isolée.

Critère de réussite : aucune perte de données de test non expliquée, aucun secret exposé, aucun listener API public, arrêt/redémarrage propres et rollback applicatif documenté.

## Phase 7 — destruction et clôture

Après export des preuves expurgées :
- arrêter puis détruire la VM selon la procédure approuvée ;
- révoquer les credentials de test et supprimer le projet de test si cela a été explicitement autorisé ;
- vérifier la fin de facturation et l'absence de ressources résiduelles ;
- publier le rapport de recette avec les limites restantes.

## Hors périmètre de cette recette

Cette recette ne valide pas à elle seule Google OAuth réel, fournisseur IA réel, conformité juridique, restauration de sauvegarde complète, charge, appareils physiques Android/iOS, ni bêta familiale. Ces validations restent des gates séparées. Aucun accès à des données familiales réelles n'est permis à ce stade.
