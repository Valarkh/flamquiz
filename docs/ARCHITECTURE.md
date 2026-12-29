# ARCHITECTURE.md — Architecture actuelle et cible

> **Statut :** version de travail reconstituée à partir des audits disponibles.  
> **Dernière consolidation :** 25 décembre 2026.  
> **Important :** ce document sépare les constats observés des objectifs d'architecture. Les éléments inconnus ne doivent pas être considérés comme établis.

## 1. Objet du document

Décrire l'architecture connue de Flam’Quiz, ses limites identifiées, les inconnues à lever et les principes de l'architecture cible. Ce document ne constitue pas une autorisation de refonte ou de modification du code.

## 2. Dépôt et structure observés

Dépôt : `Valarkh/flamquiz`, branche auditée : `main`.

Fichiers et dossiers principaux observés :
- `FlamQuiz-vivante.html` : application principale.
- `index.html` : redirection vers l'application principale.
- `sw.js` : service worker.
- `_headers` : configuration d'en-têtes.
- `illustrations/` : ressources graphiques.
- `docs/` : documentation de référence en cours de constitution.

Lors des audits initiaux, aucun `package.json`, suite de tests, CI ou dossier de documentation n'avait été identifié. Le dossier `docs/` a depuis été créé et contient progressivement les documents de référence.

L'application est principalement construite en HTML, CSS et JavaScript, sous forme de SPA avec un conteneur de rendu `#app`, SVG, Canvas, WebP et Web Audio.

## 3. Application actuelle : constats

### 3.1 Interface et profil
- Interface à cinq onglets.
- Un identifiant de profil codé en dur (`const PROFIL='p1'`) a été observé.
- Le fonctionnement multi-profils n'est donc pas démontré.
- Le profil propose notamment les classes 6e et Seconde ; les contenus pédagogiques restent partiels.
- Les classes annoncées lors de la création de quiz sont plus nombreuses que celles dont la configuration complète a été établie.

### 3.2 Création de quiz
- Acceptation de 1 à 3 photos.
- Redimensionnement à 1600 pixels maximum sur le plus grand côté, proportions conservées.
- Conversion en JPEG qualité 0,85.
- Envoi des photos et instructions au mécanisme de génération.
- Structure attendue : 1 à 8 questions selon le contenu exploitable, avec choix, index de bonne réponse, explication et astuce ; aucune complétion artificielle pour atteindre huit.
- Les contrôles observés vérifient principalement la structure des données, pas la justesse pédagogique.
- Les URL d'objets utilisées pour l'aperçu sont révoquées après réussite de la génération.
- **INCONNUE** — La rétention effective des photos côté prestataire n'est pas établie.

La présence du code de génération ne prouve pas qu'une réponse réelle du service IA a été testée de bout en bout en production. Les tests précédemment rapportés utilisaient une réponse simulée.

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
- écoute de données avec `onSnapshot` ;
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
Le service worker intercepte les requêtes de navigation (`event.request.mode === 'navigate'`) et met en cache le HTML principal avec une page de repli.

Les illustrations ne sont pas toutes précachées. Aucun mécanisme complet de synchronisation différée, de résolution des conflits ou de reprise automatique n'a été démontré. La création IA vérifie la connexion réseau.

**Conclusion actuelle :** fonctionnement hors ligne limité, non validé sur appareil physique. Ne pas le présenter comme un mode hors ligne complet.

## 4. Infrastructure : constats et inconnues

Des vérifications ont observé :
- une URL Cloudflare Workers répondant à l'application ;
- une redirection de l'URL avec extension vers l'URL sans extension ;
- une version du HTML servie identique au blob du dépôt examiné ;
- GitHub Pages servant également un HTML correspondant au dépôt ;
- Netlify servant un HTML différent, avec un script Netlify HUD.

Ces observations ne permettent pas de conclure avec certitude :
- quel service est la production réelle ;
- si Cloudflare Pages, Workers ou une configuration personnalisée est utilisée ;
- quel rôle exact jouent Netlify et GitHub Pages ;
- où se trouve le runtime qui injecte `window.claude` ;
- si des environnements distincts développement, test et production existent.

Aucun environnement de préproduction clairement identifié n'a été démontré lors des audits.

## 5. Graphismes et mascotte

### 5.1 Ressources
L'application utilise des ressources WebP et un rig SVG en couches. L'audit graphique de Claude du 24 décembre 2026, effectué en lecture seule sur le commit `ef2e7c0`, décrit :
- environ 23 ressources `mascotte-svg-*` pour le corps, la crête, les mèches, les segments de bras et la flammèche ;
- un visage vectoriel ;
- plusieurs expressions et poses fixes ;
- des états d'expression et des animations pilotés par le code.

La source originale de la planche de découpe n'a pas été retrouvée dans le dépôt audité. L'historique exact de segmentation reste inconnu.

### 5.2 États et animations rapportés
L'audit décrit notamment les états `ouvert`, `joie`, `triste`, `sourire`, `surpris` et `inquiet), ainsi que des transitions du visage, clignements, mouvements du regard, réactions et animations du bras.

Il signale des points à vérifier :
- retour à l'état normal après une erreur ;
- clignement après certains états ;
- comportement de la réduction des animations ;
- performances mobiles et superpositions ;
- cohérence visuelle des accessoires après redimensionnement.

L'audit était en lecture seule et ne comportait pas de test visuel réel. Ces descriptions ne valent donc pas validation graphique.

### 5.3 Historique des PR graphiques
| PR | Commit | Résumé |
|---|---|---|
| #55 | `2f5b410` | Extraction de 69 images WebP |
| #56 | `fd33e6c` | Inversion des conteneurs gauche/droite |
| #57 | `70235af` | Mains remontées de 40 px |
| #58 | `8b65f0f` | Lucioles espacées et variées |
| #59 | `46b3e75` | Accessoires au premier plan, sans animation |
| #60 | `ef2e7c0` | Repositionnement des accessoires après chargement et redimensionnement |

L'alignement des mains de la PR #57 a été approuvé. La présence des accessoires de la PR #59 a été acceptée, mais leur position finale après la PR #60 n'a pas de validation visuelle établie. Les 69 images de la PR #55 ne correspondent pas à l'inventaire final d'environ 74 WebP.

## 6. Risques et limites actuels

1. Runtime et fournisseur IA non identifiés avec certitude.
2. Environnements de déploiement non clarifiés.
3. Un seul profil codé en dur observé ; pas d'isolation multi-profils démontrée.
4. Persistance et synchronisation avec erreurs potentiellement silencieuses.
5. Sauvegardes et restauration non démontrées.
6. Hors ligne limité et non testé sur appareil réel.
7. Rétention des photos et contrats prestataires inconnus.
8. Tests automatisés et CI non établis dans les audits.
9. Qualité pédagogique des quiz générés non garantie par les contrôles structurels.
10. Validation visuelle de plusieurs modifications graphiques encore nécessaire.

Ces risques ne constituent pas la preuve qu'une perte, une fuite ou un incident s'est produit.

## 7. Principes d'architecture cible

L'architecture cible doit rester simple, documentée, sécurisée et réversible. Elle ne doit pas être présentée comme déjà implémentée.

### 7.1 Séparation des responsabilités
Prévoir des responsabilités distinctes et documentées pour :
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

### 7.2 Données et isolation
- Modèle de données documenté.
- Séparation logique stricte des comptes adultes et profils enfants.
- Contrôles d'accès côté serveur pour chaque opération.
- Aucun accès à un profil sur la seule base d'un identifiant fourni par le client.
- Codes secrets protégés par une méthode de stockage adaptée, jamais en clair.
- Journaux d'accès administratifs pour les actions sensibles.
- Données pédagogiques non accessibles aux prestataires publicitaires.

### 7.3 Couche IA
- Point d'entrée centralisé pour les générations.
- Prestataire et modèle identifiés et configurables.
- Secrets conservés côté serveur, jamais dans le client.
- Données transmises strictement limitées au besoin.
- Contrôles de structure, de pédagogie et de sécurité avant exposition.
- Gestion des quotas, erreurs, délais, coûts et alertes.
- Possibilité de changer de fournisseur sans réécrire les parcours pédagogiques.
- Photos non conservées au-delà de la durée nécessaire, selon des garanties vérifiées.

### 7.4 Persistance, synchronisation et continuité
- Enregistrement fiable avec retours d'erreur explicites.
- Gestion des conflits et prévention des écrasements.
- Cache local des contenus nécessaires au mode hors ligne.
- File d'attente et synchronisation différée contrôlée.
- Sauvegardes automatiques et copie indépendante chiffrée.
- Tests réguliers de restauration.
- Export, suppression et purge documentés.
- Conservation de l'historique pédagogique malgré les mises à jour.

### 7.5 Environnements et déploiement
- Développement, test/préproduction et production séparés.
- Données fictives en développement et en test.
- Secrets et bases séparés.
- Tests automatisés avant promotion.
- Revue des changements, procédure de retour arrière et accord du propriétaire avant production.

### 7.6 Statistiques et supervision
- Mesures techniques : disponibilité, erreurs, temps de génération, volumes, coûts et synchronisations.
- Statistiques produit anonymisées ou suffisamment agrégées.
- Pas de suivi individuel des enfants à des fins commerciales.
- Alertes administratives sans exposer de données pédagogiques inutiles.
- Journaux techniques sans photos, codes secrets ou contenu de cours.

## 8. Contraintes non négociables
- Protection de la vie privée des enfants.
- Isolation réelle des profils.
- Chiffrement des échanges et protection des données sensibles au repos.
- Contrôle des accès et MFA pour l'administration.
- Sauvegardes et restauration vérifiables.
- Architecture remplaçable et documentée.
- Pas de secret dans le code.
- Pas de déploiement sans accord explicite du propriétaire.
- Priorité à la sécurité et à la fiabilité sur la réduction des coûts.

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
| Moyenne | Vérifier animations et accessibilité | Tests visuels et appareils représentatifs |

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

Ne jamais présenter une cible comme un état actuel sans preuve. Les constats doivent être datés et rattachés à un audit ou à un test reproductible.
