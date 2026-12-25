# ARCHITECTURE.md — Architecture actuelle et cible

> **Statut :** version de travail consolidée proposée — non publiée.
> **Important :** ce document sépare les constats observés des objectifs d'architecture. Les éléments inconnus ne doivent pas être considérés comme établis.
> Les statuts suivent les deux axes définis dans `README.md` et `DECISIONS.md`.

## 1. Objet du document

Décrire l'architecture connue de Flam’Quiz, ses limites identifiées, les inconnues à lever et les principes d'architecture cible. Ce document ne constitue pas une autorisation de refonte ou de modification du code.

## 2. Dépôt, référence et structure observés

**Référence technique :**

- Dépôt : `Valarkh/flamquiz`, branche `main`.
- Commit de référence des documents publiés : `ce83d5f795a03c71b1c9d62538581467a7f79135` — commit du 24 décembre 2026 à 23:29:38 UTC.
- `FlamQuiz-vivante.html` : blob `69966362ca213e763dcd708736890acb3a9fb38c`.
- `sw.js` : blob `dc18eb4a3f09d22d38ad7ed3dce23a5f726bc05c`.
- `_headers` : blob `293a7f2fc38b8f3e207a2214ab60e0293e0a031a`.
- Le code applicatif examiné est identique à celui de `ef2e7c0` pour les fichiers concernés ; le delta `ef2e7c0 → ce83d5f` ne contient que de la documentation.

Fichiers et dossiers principaux observés :

- `FlamQuiz-vivante.html` : application principale.
- `index.html` : redirection vers l'application principale.
- `sw.js` : service worker.
- `_headers` : configuration d'en-têtes.
- `illustrations/` : ressources graphiques, avec exactement 74 fichiers WebP sur le commit examiné.
- `docs/` : huit documents de référence en cours de consolidation.

Lors des audits initiaux, aucun `package.json`, suite de tests, CI ou dossier de documentation n'avait été identifié. Le dossier `docs/` a depuis été créé et contient progressivement les documents de référence.

L'application est principalement construite en HTML, CSS et JavaScript, sous forme de SPA avec un conteneur de rendu `#app`, SVG, Canvas, WebP et Web Audio.

**Nature des examens :** lecture seule du dépôt et du code, avec vérifications ciblées antérieures. Aucun test de bout en bout avec une vraie réponse du service IA, aucun test avec réponse simulée et aucun test visuel sur appareil ne sont documentés dans les sources disponibles.

## 3. Application actuelle : constats

### 3.1 Interface et profil

- Interface à cinq onglets.
- Un identifiant de profil codé en dur (`const PROFIL='p1'`, `FlamQuiz-vivante.html:1860`) a été observé.
- Le fonctionnement multi-profils n'est donc pas démontré.
- Le profil propose notamment les classes 6e et Seconde ; les contenus pédagogiques restent partiels.
- Les classes annoncées lors de la création de quiz sont plus nombreuses que celles dont la configuration complète a été établie.

### 3.2 Création de quiz

- Acceptation de 1 à 3 photos, avec aperçu, suppression et zoom.
- Redimensionnement à 1600 pixels maximum sur le plus grand côté, proportions conservées.
- Conversion en JPEG qualité 0,85.
- Envoi des photos et instructions au mécanisme de génération via `sample.json` (`:1914`).
- Une génération à la fois.
- Les URL d'objets utilisées pour l'aperçu sont révoquées après réussite de la génération.
- Structure attendue : exactement huit questions.
- `preparer()` (`:1864-1875`) exige :
  - une question non vide ;
  - au moins deux choix non vides et uniques après normalisation des espaces ;
  - une explication `why` non vide ;
  - un index de bonne réponse entier et valide.
- `tip` est demandé dans le prompt mais reste facultatif dans la validation structurelle.
- Les contrôles observés vérifient principalement la structure des données, pas la justesse pédagogique ou la sécurité.
- **INCONNUE** — La rétention effective des photos côté prestataire n'est pas établie.
- Aucun test de bout en bout avec une vraie réponse du service IA n'est démontré. Aucun test avec réponse simulée n'est documenté dans les sources disponibles.

**Distinction `tip` :**

- **Objectif produit — décision validée, réalisation à implémenter/tester :** fournir des explications et des astuces pédagogiques adaptées.
- **État du code observé (`:2016`) :** le repli d'astuce est conditionné à `wrongNow`, donc à une mauvaise réponse, avec repli sur `x.tip`, `LESSON_TIPS` ou un message générique.
- L'affichage réel reste `À TESTER`. Il ne faut pas affirmer que l'astuce est affichée après chaque réponse.

### 3.3 Runtime et intégrations

Le code utilise une interface de la forme :

- `window.claude.use('sample')`
- `window.claude.use('db')`
- `window.claude.use('user')`
- `sample.json(prompt, options)`

**INCONNU :**

- runtime exact et fournisseur ;
- modèle IA réellement utilisé ;
- endpoints et authentification ;
- mécanisme d'injection de `window.claude` ;
- contrat de traitement et de conservation des données ;
- dépendance éventuelle à un environnement d'exécution propriétaire.

Le nom `window.claude` ne suffit pas à démontrer que le service est fourni par Anthropic ou qu'un modèle Claude est utilisé.

### 3.4 Persistance et progression

Constats du code audité :

- écriture de quiz avec `col.doc(q.id).set(q)` ;
- écoute de données avec `onSnapshot` (`:2442-2446`) ;
- variables de progression telles que `stars`, `saved`, `combo` et `enAttente` ;
- historique `stars.log` limité en taille ;
- sauvegarde de certaines données conditionnée par un indicateur de chargement ;
- erreurs de persistance susceptibles d'être silencieuses ;
- possibilité qu'un snapshot remplace des données locales.

Limites :

- aucune stratégie complète de sauvegarde/restauration n'a été démontrée ;
- aucun export/import complet n'a été identifié dans l'interface auditée ;
- aucune perte de données effective n'est affirmée : les audits ont relevé des risques, pas un incident avéré.

### 3.5 Hors ligne

Le service worker :

- intercepte uniquement les requêtes de navigation (`event.request.mode === 'navigate'`) ;
- met en cache le HTML principal à l'installation ;
- utilise une stratégie réseau d'abord avec `cache: 'reload'` ;
- en cas d'échec réseau, essaie `caches.match()` puis le HTML principal en repli.

`sw.js` ne précache pas les illustrations. Le cache HTTP du navigateur est distinct et ne doit pas être nié.

Aucun mécanisme complet de synchronisation différée, de résolution des conflits ou de reprise automatique n'a été démontré. La création IA vérifie `navigator.onLine === false` (`:1911`), sans garantir la connectivité réelle.

**Conclusion actuelle :** fonctionnement hors ligne limité, non validé sur appareil physique. Ne pas le présenter comme un mode hors ligne complet.

## 4. Infrastructure : constats et inconnues

**Décision du propriétaire :** Netlify n'est plus utilisé comme solution d'hébergement du projet. Cloudflare est la solution retenue. Le type exact du service Cloudflare — Pages, Workers ou autre configuration — reste à identifier précisément.

**Observations antérieures, à dater et sourcer si possible ; leur date exacte n'est pas établie dans les sources disponibles :**

- une URL du domaine `flamquiz.valarkh.workers.dev` a été observée derrière Cloudflare ;
- une redirection de l'URL avec extension `.html` vers l'URL sans extension a été observée en `307` ;
- une version du HTML servie correspondait au blob du dépôt examiné à l'époque de la vérification ;
- GitHub Pages servait également un HTML correspondant au dépôt à l'époque de la vérification ;
- Netlify servait un HTML différent, avec un script Netlify HUD. Il s'agit d'une observation historique, et non de la description de l'hébergement actuel.

Ces observations historiques ne sont pas une vérification actuelle de la production et ne permettent pas de conclure avec certitude :

- quel service exact est utilisé côté Cloudflare — Pages, Workers ou configuration personnalisée ;
- quel rôle réel joue chaque environnement dans la production ;
- quelles intégrations GitHub sont encore actives et quel rôle exact elles ont ;
- quel rôle exact joue l'ancienne intégration Netlify associée au dépôt ;
- où se trouve le runtime qui injecte `window.claude` ;
- si des environnements distincts développement, test/préproduction et production existent.

Une ancienne intégration Netlify semble encore associée au dépôt GitHub. Son origine et son fonctionnement exact sont inconnus ; cette association ne prouve pas que Netlify est encore utilisé pour l'hébergement.

Il reste à identifier la configuration Cloudflare réellement utilisée et les éventuelles intégrations GitHub encore actives. Cette clarification documentaire ne supprime, ne désactive et ne modifie aucune intégration, aucun compte, aucun secret et aucune configuration externe.

Aucun environnement de préproduction clairement identifié n'a été démontré lors des audits.

La cible validée prévoit trois environnements distincts : développement, test/préproduction et production. Leur existence effective reste `INCONNUE`.

**Aperçu Netlify de la PR #61 — signalé lors de la revue indépendante :** le contrôle GitHub `netlify/flamquiz/deploy-preview` a été signalé comme réussi, avec une URL d'aperçu de PR. Un aperçu automatique Netlify est associé à la PR, distinctement d'un déploiement en production. **Aucun déploiement en production n'a été effectué dans le cadre de cette PR**, mais un déploiement de prévisualisation a bien été signalé. Le mécanisme qui a déclenché cet aperçu reste incertain et ne doit pas être attribué à une personne sans preuve.

## 5. Graphismes et mascotte

### 5.1 Ressources

L'application utilise des ressources WebP et un rig SVG en couches. L'audit graphique de Claude du 24 décembre 2026, effectué en lecture seule sur le commit `ef2e7c0`, décrit :

- environ 23 ressources WebP dont le nom commence par `mascotte-svg-*` pour le corps, la crête, les mèches, les segments de bras et la flammèche ;
- un visage vectoriel ;
- plusieurs expressions et poses fixes ;
- des états d'expression et des animations pilotés par le code.

La source originale de la planche de découpe n'a pas été retrouvée dans le dépôt audité. L'historique exact de segmentation reste inconnu.

### 5.2 États et animations rapportés

L'audit décrit notamment les états `ouvert`, `joie`, `triste`, `sourire`, `surpris` et `inquiet`, ainsi que des transitions du visage, clignements, mouvements du regard, réactions et animations du bras.

Il signale des points à vérifier :

- retour à l'état normal après une erreur ;
- clignement après certains états ;
- comportement de la réduction des animations ;
- performances mobiles et superpositions ;
- cohérence visuelle des accessoires après redimensionnement.

L'audit était en lecture seule et ne comportait pas de test visuel réel. Ces descriptions ne valent donc pas validation graphique.

### 5.3 Historique des PR graphiques

| PR | Commit | Résumé | Validation connue |
|---|---|---|---|
| #55 | `2f5b410` | Extraction initiale de 69 images WebP | Fusionnée ; nombre initial non inventaire final |
| #56 | `fd33e6c` | Restauration des positions d'origine des conteneurs et échange des images gauche/droite | Sens des images accepté ; conteneurs non inversés |
| #57 | `70235af` | Mains remontées de 40 px | Alignement des pouces explicitement approuvé pour l'ajustement présenté uniquement |
| #58 | `8b65f0f` | Lucioles espacées et variées | Fusionnée ; validation visuelle globale non établie |
| #59 | `46b3e75` | Accessoires au premier plan, sans animation | Présence acceptée ; position et comportement à vérifier selon les écrans |
| #60 | `ef2e7c0` | Repositionnement après chargement et redimensionnement | Code fusionné ; validation visuelle finale non établie |

L'inventaire confirmé sur `main@ce83d5f` comprend exactement **74 fichiers WebP** ; les 69 images de PR #55 correspondent à l'étape d'extraction initiale et ne doivent pas être confondues avec l'inventaire final.

Les petites étincelles décoratives sur l'accueil produisant un petit point noir sont `REFUSÉES`.

**Interdiction de refonte du rig SVG :** aucune refonte avant le bilan complet — architecture graphique, tests visuels sur appareils représentatifs, superpositions et zones de contenu, performances sur appareils modestes, réduction des animations, états et transitions — puis décision explicite du propriétaire. L'audit en lecture seule sans test visuel ne lève pas cette exigence.

## 6. Risques et limites actuels

1. Runtime et fournisseur IA non identifiés avec certitude.
2. Environnements de déploiement non clarifiés ; existence effective des trois environnements inconnue.
3. Un seul profil codé en dur observé ; pas d'isolation multi-profils démontrée.
4. Persistance et synchronisation avec erreurs potentiellement silencieuses.
5. Sauvegardes et restauration non démontrées.
6. Hors ligne limité et non testé sur appareil réel.
7. Rétention des photos et contrats prestataires inconnus.
8. Tests automatisés et CI non établis dans les audits disponibles.
9. Qualité pédagogique des quiz générés non garantie par les contrôles structurels.
10. Implémentation des contrôles automatisés pédagogiques et de sécurité des quiz IA non démontrée.
11. Implémentation des quotas par profil synchronisés côté serveur non démontrée.
12. Validation visuelle de plusieurs modifications graphiques encore nécessaire, notamment PR #60 et le bilan complet du rig.

Ces risques ne constituent pas la preuve qu'une perte, une fuite ou un incident s'est produit.

## 7. Principes d'architecture cible

Les principes suivants sont des objectifs d'architecture. Les décisions validées sont distinguées des propositions techniques qui restent à arbitrer. Ils ne sont pas présentés comme déjà implémentés.

### 7.1 Séparation des responsabilités

Objectif : prévoir des responsabilités distinctes et documentées pour :

- interface enfant ;
- espace adulte ;
- gestion des profils et autorisations ;
- catalogue pédagogique et versions de leçons ;
- quiz, exercices et résultats ;
- progression et répétition espacée ;
- génération IA ;
- persistance et synchronisation ;
- publicité et abonnement ;
- administration, support et signalements ;
- statistiques techniques et agrégées.

La modularisation progressive du monolithe et la séparation en composants/services constituent une **proposition technique à arbitrer**, pas une refonte validée.

### 7.2 Données et isolation

Exigences `VALIDÉES`, réalisation `À IMPLÉMENTER` et `À TESTER` :

- modèle de données documenté ;
- séparation logique stricte des comptes adultes et profils enfants ;
- contrôles d'accès côté serveur pour chaque opération ;
- aucun accès à un profil sur la seule base d'un identifiant fourni par le client ;
- codes secrets protégés par une méthode de stockage adaptée, jamais en clair ;
- journaux d'accès administratifs pour les actions sensibles ;
- données pédagogiques non accessibles aux prestataires publicitaires.

### 7.3 Couche IA

Objectifs et exigences :

- point d'entrée centralisé pour les générations — proposition technique à arbitrer ;
- prestataire et modèle identifiés et configurables ;
- secrets conservés côté serveur, jamais dans le client ;
- données transmises strictement limitées au besoin ;
- contrôles de structure, de pédagogie et de sécurité avant exposition — contrôles automatisés `VALIDÉS` comme décision, implémentation `NON DÉMONTRÉE` ;
- gestion des quotas, erreurs, délais, coûts et alertes — quotas par profil serveur `VALIDÉS` comme décision, implémentation `NON DÉMONTRÉE` ;
- possibilité de changer de fournisseur sans réécrire les parcours pédagogiques ;
- photos non conservées au-delà de la durée nécessaire, selon des garanties vérifiées — état réel du prestataire `INCONNU`.

### 7.4 Persistance, synchronisation et continuité

Exigences `VALIDÉES`, réalisation `À IMPLÉMENTER` et `À TESTER` :

- enregistrement fiable avec retours d'erreur explicites ;
- gestion des conflits et prévention des écrasements ;
- cache local des contenus nécessaires au mode hors ligne ;
- file d'attente et synchronisation différée contrôlée ;
- sauvegardes automatiques et copie indépendante chiffrée ;
- tests réguliers de restauration ;
- export, suppression et purge documentés ;
- conservation de l'historique pédagogique malgré les mises à jour.

### 7.5 Environnements et déploiement

Cible `VALIDÉE`, existence effective `INCONNUE` :

- développement, test/préproduction et production séparés ;
- données fictives en développement et en test ;
- secrets et bases séparés ;
- tests automatisés avant promotion ;
- revue des changements, procédure de retour arrière et accord du propriétaire avant production.

### 7.6 Statistiques et supervision

Exigences `VALIDÉES`, réalisation `À IMPLÉMENTER` et `À TESTER` :

- mesures techniques : disponibilité, erreurs, temps de génération, volumes, coûts et synchronisations ;
- statistiques produit anonymisées ou suffisamment agrégées ;
- pas de suivi individuel des enfants à des fins commerciales ;
- alertes administratives sans exposer de données pédagogiques inutiles ;
- journaux techniques sans photos, codes secrets ou contenu de cours.

## 8. Contraintes non négociables

Exigences `VALIDÉES`, dont la réalisation effective reste à démontrer lorsque applicable :

- protection de la vie privée des enfants ;
- isolation réelle des profils ;
- chiffrement des échanges et protection des données sensibles au repos ;
- contrôle des accès et MFA pour le propriétaire et les accès d'administration concernés, sans étendre l'exigence à tous les utilisateurs ;
- sauvegardes et restauration vérifiables ;
- architecture remplaçable et documentée ;
- pas de secret dans le code ;
- pas de déploiement sans accord explicite du propriétaire ;
- priorité à la sécurité et à la fiabilité sur la réduction des coûts.

L'exception d'urgence est strictement définie dans `COORDINATION.md` sections 3 et 8 et `DECISIONS.md` sections 10.4 et 11 : confinement initial temporaire strictement nécessaire possible sans autorisation préalable du propriétaire dans les accès et autorisations techniques existants, avec notification immédiate et traçabilité ; toute correction durable, modification plus large, refonte, remise en service ou évolution ultérieure nécessite une autorisation explicite préalable du propriétaire.

## 9. Vérifications techniques prioritaires

| Priorité | Vérification | Preuve attendue |
|---|---|---|
| Critique | Identifier runtime et fournisseur IA | Configuration, documentation et test réel |
| Critique | Identifier la production et les services | Inventaire d'infrastructure vérifié |
| Critique | Vérifier les règles d'accès et l'isolation | Tests négatifs entre profils |
| Critique | Vérifier sauvegarde et restauration | Restauration réelle documentée |
| Haute | Vérifier persistance et conflits | Tests de synchronisation et de panne |
| Haute | Vérifier rétention des photos | Contrats, configuration et test de suppression |
| Haute | Tester le mode hors ligne | Tests sur appareils réels |
| Haute | Établir tests automatisés | Suite reproductible et résultats |
| Haute | Implémenter et tester les contrôles IA automatisés | Preuves d'implémentation et tests pédagogiques/sécurité |
| Haute | Implémenter et tester les quotas serveur | Tests de synchronisation, isolation et anti-abus |
| Moyenne | Vérifier animations et accessibilité | Tests visuels et appareils représentatifs, bilan complet du rig avant refonte |

## 10. Règle de maintenance documentaire

Pour chaque évolution d'architecture, indiquer :

- date et commit ;
- composants et services touchés ;
- architecture avant/après ;
- migrations de données éventuelles ;
- impacts sécurité et confidentialité ;
- tests et résultats ;
- procédure de retour arrière ;
- inconnues restantes.

Pour chaque constat technique, indiquer autant que possible :

- commit examiné ;
- fichier, fonction ou zone concernée ;
- date de l'audit ;
- nature de l'examen : lecture seule, test simulé, test réel ou test visuel ;
- limites et éléments non vérifiés.

Les observations historiques d'hébergement doivent être datées et sourcées si possible. Sinon, indiquer explicitement que leur date exacte n'est pas établie.

La date de consolidation documentaire ne doit pas être présentée comme la date de réalisation d'un test.

Ne jamais présenter une cible comme un état actuel sans preuve. Les constats doivent être datés et rattachés à un audit ou à un test reproductible.
