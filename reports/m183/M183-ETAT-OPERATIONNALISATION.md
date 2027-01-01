# M183 — État de l'opérationnalisation de Flam’Quiz

- **Date de l'examen :** 2027-01-01.
- **Statut global : PARTIEL.** Les parcours cœur sont testables avec des fixtures synthétiques, mais Flam’Quiz n'est **pas prête pour une bêta familiale privée**.
- **Dépôt :** `Valarkh/flamquiz`.
- **Branche de travail :** `vibe/m183-operationalisation-c4823e`.
- **Branche de base :** `integration/progression-hardening-m171-20261229`.
- **HEAD de base examiné :** `6b1be45a22837bd2140772a947c9cbb13e3f2873`.
- **HEAD de `main` constatée :** `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- **État testé :** le HEAD de base ci-dessus plus le diff M183 décrit dans ce dossier. Correctifs, tests et déclencheurs CI : commit `68f45e8df077455cd300563a37a205fac5949275` ; les présents livrables font l'objet d'un commit documentaire distinct. Le SHA final est porté par la branche et la PR de livraison.
- **Working tree initial :** propre. `main` et `preserved/` n'ont pas été modifiés.
- **Corpus pédagogique :** aucun contenu modifié, soumis, autorisé ou publié.
- **Opérations exclues :** aucun merge, déploiement, appel à un véritable fournisseur IA, usage de données réelles d'enfants ou migration hébergée.

## 1. Architecture et livraisons effectivement présentes

La base d'intégration ne doit pas être confondue avec `main` :

- `backend/` : API Node 22, Auth Supabase et PostgreSQL privé, completions idempotentes, snapshots, quotas, PIN, catalogue et curation.
- `runtime/` : client Auth/API, compatibility layer historique, sessions de quiz, outbox, reprise hors ligne et contrats de révision.
- `runtime-app/` : application Vite, espace parent, sélection des profils, accueil enfant natif et lecteur legacy en iframe.
- `tests/l3/` : scénarios Auth/PostgreSQL réels sur stack jetable.
- `runtime-app/test/` : tests unitaires, Chromium L2 et parcours intégrés navigateur/backend.
- `.github/workflows/home-native-v1.yml` et `progression-hardening-m171.yml` : contrôles L1, L2, L3 et intégrés.

Les livraisons jusqu'à M182 sont présentes sur la base. Elles comprennent notamment les profils et le PIN, la progression certifiée, la résilience hors ligne des quiz, la génération IA contrôlée, le catalogue partagé, la curation M174 et les révisions préproduites M180/M181. Les lots éditoriaux M182 présents restent des **brouillons** : droits non confirmés, revue professionnelle et bindings correctifs requis selon les rapports existants.

## 2. État fonctionnel constaté

| Domaine | Statut | Constats et limites |
|---|---|---|
| Compte parent, famille et profils | **PARTIEL** | Connexion, création de famille, création de deux profils, changement de profil et PIN démontrés avec Auth/PostgreSQL réels. Suppression d'un profil adulte, suppression de famille et export absents. |
| Accueil et navigation enfant | **VALIDÉ** | Accueil, bon profil, matières/niveaux, navigation, retour et isolation du contexte testés en Chromium et sur stack réelle. Validation limitée aux fixtures et aux contenus autorisés disponibles. |
| Catalogue pédagogique | **PARTIEL** | Navigation hiérarchie, recherche titre/identifiant avec normalisation des accents, filtres niveau/matière/chapitre, états vide/erreur et autorisation fail-closed testés. Recherche complète par notion/mot-clé/compétence/type et lecteur de cours éditorial complet non démontrés. |
| Cycle complet d'un quiz | **VALIDÉ** | Sélection, questions, réponses, validation, progression, fin, score, corrections, enregistrement et reprise démontrés avec fixtures. Double avancement corrigé et corrections post-résultat ajoutées en M183. |
| Progression et récompenses | **VALIDÉ** | Tentatives, historique, étoiles, badges, acquis et projections serveur testés unitaires, L3 et intégrés. Appareils physiques non testés. |
| Génération IA | **PARTIEL** | Paramètres, images, validation, quotas, erreurs, reprise et absence de débit sur échec testés avec fournisseur HTTP simulé et vrai backend. Aucun fournisseur IA réel testé. |
| Hors ligne et synchronisation | **PARTIEL** | Quiz hors ligne, outbox IndexedDB, reprise, synchronisation, idempotence et fraîcheur CAS démontrés. Le rechargement complet du shell hors ligne échoue encore ; restauration physique multi-appareils non démontrée. |
| Cycle de vie des données | **PARTIEL / ABSENT** | Révocation de session et effacement invité couverts par des lots existants. Suppression d'un profil enfant adulte, suppression de famille, export et restauration complète absents ou non démontrés. |
| Environnement de test | **VALIDÉ** | Stack native Supabase jetable en loopback, fixtures isolées, reset, scénarios d'erreur et résultats TAP reproductibles. Aucune exposition publique. |
| CI et publication technique | **PARTIEL / BLOQUÉ** | Les deux workflows GitHub de la base sont verts. Le check externe `Workers Builds: flamquiz` est rouge sans cause accessible dans GitHub ; aucun déploiement n'a été effectué pendant M183. |

## 3. Changements réalisés dans M183

1. **Double activation de « Question suivante »**
   - Constat initial : deux activations du même bouton sautaient Q2 et affichaient Q3.
   - Correction : verrou local `advancing` dans `runtime-app/public/legacy/index.html`.
   - Preuve : échec avant dans `preuves/double-activation-avant.tap`, succès après dans `preuves/regressions-apres.tap`.

2. **Consultation des corrections après le score**
   - Constat initial : les explications étaient visibles pendant le quiz, mais absentes de l'écran de résultat.
   - Correction : bloc natif `<details>` en lecture seule avec question, réponse choisie, bonne réponse, explication et astuce. Aucun nouvel appel de complétion.
   - Preuve : échec avant dans `preuves/corrections-avant.tap`, succès après dans `preuves/regressions-apres.tap` et capture mobile.

3. **Tests et CI**
   - Deux tests de régression ajoutés dans `runtime-app/test/m164-session.e2e.test.js`.
   - Déclenchement `pull_request` ajouté aux deux workflows existants pour la branche d'intégration, afin d'exécuter les contrôles sur la PR M183.

4. **Preuves**
   - Quatre documents M183, TAP finaux, captures synthétiques et procédure de test reproductible dans `reports/m183/`.

## 4. Divergences roadmap / code à arbitrer

- `main` contient l'ancienne SPA monofichier et une documentation ancienne, sans le socle `backend`/`runtime`/`runtime-app` récent. Une mission fondée sur `main` examinerait la mauvaise version.
- La roadmap d'intégration conserve des formulations historiques M182 sur l'absence de contenus 5e, tandis que ses sections tardives et les tests actuels reconnaissent des lots 5e **draft** et 94 leçons canoniques, additions éditoriales comprises. Ces lots ne sont ni autorisés ni publiés. Le propriétaire doit arbitrer la formulation de synthèse sans effacer l'historique.
- `docs/README.md` décrit encore des documents reconstitués au 25 décembre, alors que la roadmap d'intégration est actualisée au 31 décembre et contient des sections du 1er janvier. La documentation centrale n'a pas été modifiée pendant M183.
- La roadmap annonce un espace parental partiel : le code et les tests M183 confirment ce statut, notamment pour la suppression et l'export.
- Le check Cloudflare du HEAD de base renvoie seulement un identifiant de build dans GitHub. Sans les logs Cloudflare, aucune cause racine n'est affirmée.

## 5. Niveau de préparation pour une bêta familiale privée

**NON PRÊTE.** Les parcours synthétiques Parent → profils → catalogue → quiz → résultat/corrections → progression → synchronisation sont désormais démontrés. Restent bloquants : suppression de profil, export/restauration, shell hors ligne, contenus réels autorisés, fournisseur IA réel, appareils physiques, conformité P9 globale et check Cloudflare inexpliqué. Les lots et dépendances sont détaillés dans `M183-RESTANT-A-FAIRE.md`.
