# P9-R6 — Hygiène des artefacts CI, configuration publique et en-têtes web

**Référence :** baseline `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Portée :** dépôt Git et workflow GitHub Actions inspectés ; aucun paramètre de compte GitHub, hébergeur ou déploiement réel inspecté.

## 1. Artefacts de la CI P9-R4

Le workflow `.github/workflows/p9-r4-pre-auth-investigation.yml` :
- définit `permissions: contents: read`, ce qui limite les droits du job au contenu ;
- utilise une stack Supabase locale jetable ;
- emploie une clé IA explicitement synthétique et un endpoint fournisseur local simulé ;
- détruit la stack locale et retire le runtime-config généré dans son étape de nettoyage ;
- publie un artefact `p9-r4-investigation-proof` contenant les fichiers TAP et deux fichiers JSON de preuve ;
- ne fixe pas explicitement `retention-days` pour cet artefact ;
- assainit les journaux de démarrage Supabase en cas d'échec, mais la copie des TAP et JSON de preuve ne passe pas par cette même fonction de nettoyage.

**Lecture correcte :** le workflow paraît conçu autour de données et de secrets synthétiques ; les éléments publiés doivent néanmoins être contrôlés comme des sorties potentiellement sensibles. Le fait qu'un jeu de test soit synthétique doit être prouvé par sa construction, pas supposé pour tous les artefacts futurs.

### Exigences

- Définir explicitement une durée de rétention d'artefact adaptée à sa finalité, après arbitrage de politique.
- N'archiver que les rapports nécessaires ; exclure logs bruts, dumps DB, captures avec données réelles, runtime-config, variables d'environnement et traces HTTP.
- Appliquer une étape de sanitation commune à chaque artefact avant upload, et échouer le job si un motif secret ou une donnée canari est détecté.
- Garder les preuves de test reproductibles, mais préférer des résumés TAP/JSON réduits aux traces intégrales.
- Auditer les artefacts des workflows historiques avant de décider s'ils doivent être conservés ou supprimés ; ne pas supposer que la politique d'un workflow s'applique à tous les runs.
- Conserver les permissions minimales et ajouter des permissions spécifiques seulement si nécessaires.

## 2. Secrets et configuration de build

Les fichiers `.gitignore` de `backend` et `runtime-app` excluent `.env`, `.env.*` (sauf `.env.example`), et les répertoires de dépendances/build.
Les exemples runtime exposent uniquement une URL API, une URL Supabase et une clé publishable de remplacement. Le parseur de configuration refuse plusieurs noms de champs de secrets serveur, et exige HTTPS hors environnement local.

Dans le workflow R4, la clé fournisseur IA est un placeholder synthétique ; la configuration Supabase locale est récupérée depuis la stack jetable. Aucun secret de production n'est requis par ce workflow.

**Limite :** un `.gitignore` ne protège pas contre un secret déjà commité, un artefact, un log, une capture ou un dépôt de configuration externe. Une vérification dédiée d'historique et de secret scanning reste nécessaire avant mise en production.

## 3. En-têtes et cache du site statique

Le fichier racine `_headers` contient seulement :
- `Cache-Control: no-cache` pour toutes les routes ;
- `Cache-Control: no-cache` pour `/sw.js`.

Le code API renvoie en plus `Cache-Control: no-store` et `X-Content-Type-Options: nosniff`. Le client API utilise `cache: no-store`, `credentials: omit` et `redirect: error`.

Le fichier `_headers` ne déclare pas de politique CSP, HSTS, `Referrer-Policy`, `Permissions-Policy` ni `frame-ancestors`. Cela ne prouve pas qu'aucune couche d'hébergement ne les ajoute, mais le dépôt seul ne permet pas de confirmer leur présence effective.

### Exigences avant exposition publique

- Vérifier les en-têtes réellement servis sur le domaine de préproduction et après déploiement.
- Définir une CSP adaptée au fonctionnement réel (scripts/modules, styles, fonts, images, API et Supabase) sans ajouter de domaines permissifs « au cas où ».
- Définir HSTS uniquement lorsque HTTPS et tous les sous-domaines concernés sont correctement prêts.
- Définir une politique Referrer-Policy et Permissions-Policy proportionnée.
- Vérifier l'absence de cache des réponses privées, des snapshots, documents, sessions et réponses IA.
- Garder une stratégie de cache explicite pour les assets versionnés immuables ; ne pas utiliser une règle globale qui rendrait la mise à jour ou l'effacement confus.

## 4. Contrôles automatisés à ajouter

1. Scanner le dépôt et l'historique accessible pour les clés et tokens connus, sans afficher les valeurs détectées.
2. Scanner les artefacts avant upload avec une liste de motifs (JWT, clés Supabase, Bearer, URLs signées, e-mails de test, marqueurs canaris).
3. Tester le contenu de chaque artefact publié : aucun dump, aucune image, aucun prompt ou payload de profil.
4. Tester les en-têtes de la build locale et contrôler les en-têtes effectifs de préproduction.
5. Vérifier les permissions de chaque workflow et la nécessité des permissions d'écriture.
6. Vérifier que les fichiers runtime générés et `.env` ne sont ni suivis, ni archivés, ni intégrés au bundle.
7. Documenter la rétention et l'accès aux artefacts GitHub Actions dans les réglages réels du dépôt.

## 5. État

- **Observé :** exclusions `.gitignore`, exemple de config publique, refus de certains champs secrets, workflow R4 avec données IA synthétiques, upload d'artefacts sans rétention explicite, en-têtes statiques limités dans `_headers`.
- **Non observé :** paramètres GitHub du dépôt, historique complet des secrets, artefacts réels de tous les workflows, en-têtes servis par l'hébergeur, configuration DNS/CDN, politique de rétention réelle.
- **Non décidé :** durées de rétention, CSP finale, HSTS, fournisseur/hébergeur et politique juridique de conservation.

Ce document est un contrôle de préparation, pas une preuve de configuration effective ni une déclaration de conformité.
