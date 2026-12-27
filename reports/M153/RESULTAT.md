# M153 — Reconstruction et test de la base V0–V6

- **Mission :** M153, étape « reconstituer et tester la base » uniquement.
- **Statut :** base reconstituée et suite complète réussie ; corrections fonctionnelles M153 non démarrées.
- **Branche :** `vibe/m153-quiz-completion-7eb751`.
- **Base :** `main@7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- **Rapport terminé :** 2026-12-27T23:13:30.548Z.
- **Coût financier :** 0 € ; aucun service payant, compte réel ou déploiement.

## 1. Objectif et périmètre

Reconstituer une base V0–V6 exécutable à partir de sources GitHub vérifiées, installer les outils verrouillés et exécuter les tests locaux. Cette étape ne modifie ni le HTML applicatif racine, ni les services externes, et n’implémente pas les corrections du noyau de fin de quiz proposées pour M153.

## 2. Sources et intégrité

| Source | Commit | Utilisation |
|---|---|---|
| `backup/v5-v6-export-20261225` | `7d46a48361c7ec2d8c7ef393c0bff9f443b4110d` | 89 fichiers V0–V5, tests, configurations et lockfile |
| `vibe/m152-v6-preservation-7eb751` | `b101c47f7bc57ed9b887f5eea0b1dfc11381c1df` | 16 fichiers de surcouche V6 |

La surcouche remplace explicitement seulement `prototype-local/package.json` et `prototype-local/v5/recovery.js`. Elle ajoute les autres fichiers V6 et leurs tests.

Vérifications effectuées :

- **103 fichiers uniques** matérialisés et relus octet par octet ;
- **141 imports relatifs vérifiés, 0 manquant** ;
- `package.json` et `package-lock.json` cohérents pour le nom, la version, les dépendances et les devDependencies ;
- Playwright **1.66.1** et Wrangler **4.177.0** identiques dans le package et le lockfile ;
- **64/64** contrôles `node --check` réussis ;
- **0 erreur** du manifeste des 103 sources après tous les tests.

Le détail par fichier, avec taille, SHA-256 et source, est conservé dans [RECONSTRUCTION-MANIFEST.json](RECONSTRUCTION-MANIFEST.json).

## 3. Installation réellement effectuée

Depuis `prototype-local/` :

- `npm ci` : **52 paquets ajoutés**, **0 vulnérabilité** signalée par npm ;
- `npx playwright install chromium` : Chromium, Chrome Headless Shell et FFmpeg téléchargés ;
- `apt-get update` puis `npx playwright install-deps chromium`, après autorisation explicite : **97 paquets OS installés**, environ **348 Mo** supplémentaires ;
- contrôle final `npx playwright install-deps --dry-run chromium` : **« All system dependencies are installed. »**

Le premier essai V6 avait échoué uniquement au lancement de Chromium faute de bibliothèques OS. Après l’installation autorisée, le contrôle des dépendances et tous les tests navigateur ont réussi.

## 4. Suite complète finale

Commande exécutée depuis `prototype-local/` :

```bash
tini -s -g -- npm test
```

**Code retour : 0.**

| Suite | Tests réussis |
|---|---:|
| V0 — unitaire | 17 |
| V0 — intégration Worker/D1 | 9 |
| V1 | 25 |
| V2 | 14 |
| V3 | 8 |
| V4 | 6 |
| V5 | 12 |
| V6 | 8 |
| **Total** | **99/99** |

Aucun test en échec, annulé, ignoré ou marqué `todo`. Les Worker et bases D1 sont locaux, les navigateurs sont Chromium headless et les écoutes sont limitées à `127.0.0.1`. Les tests navigateur bloquent les requêtes externes.

## 5. Ressources et nettoyage

- Aucun processus de test actif et aucun répertoire temporaire `flamquiz-*` à la fin.
- Les premiers essais, avant `tini -s`, ont laissé **100 zombies `workerd`** reparentés à PID 1. Ils n’ont pas pu être récupérés par cette session ; PID 1 n’a pas été perturbé.
- Avec `tini -s -g`, le nombre de zombies est resté à **100**, delta **0**, pendant la suite V6, les suites navigateur et le `npm test` complet.
- Relevé final : **216/2357 PID (9,16 %)** et **1 252 462 592/4 236 247 040 octets de mémoire (29,56 %)**, sous le seuil de suspension de 95 %.
- `node_modules/` et `.wrangler/` sont des artefacts générés et ne doivent pas être commités.

## 6. Fichiers de livraison

- 103 fichiers sources sous `prototype-local/` ;
- `reports/M153/RECONSTRUCTION-MANIFEST.json` ;
- `reports/M153/RESULTAT.md`.

Aucun fichier applicatif racine existant n’a été modifié.

## 7. Limites

- Preuves limitées au Wrangler/D1 local, à Chromium headless et aux fixtures fictives.
- Aucun D1 distant, worker distribué, compte réel, donnée familiale réelle, appareil physique, test de charge ou déploiement.
- Les défauts P0 reproduits dans M152 ne sont **pas corrigés** par cette reconstruction. Le succès des suites historiques ne clôt pas ces anomalies.
- Les corrections fonctionnelles du noyau M153 n’ont pas été démarrées et nécessitent une autorisation distincte.

## 8. Décisions attendues

1. Relire et accepter ou refuser cette base de reconstruction.
2. Autoriser séparément les corrections fonctionnelles M153 après revue de cette base.
3. Traiter séparément l’échec Cloudflare préexistant, qui demande les logs Cloudflare et n’est pas attribué à cette reconstruction sans preuve.
