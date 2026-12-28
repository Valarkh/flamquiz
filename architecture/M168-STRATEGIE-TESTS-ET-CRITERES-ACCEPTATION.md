# M168 — Stratégie de tests ciblés et critères d'acceptation

Statut : plan de validation préparatoire ; aucun test M168 exécuté et aucun code modifié.
Références : M166 E2E intégré (Chromium + backend HTTP + GoTrue + PostgreSQL réels locaux), corpus pédagogique M168 et contrats transversaux M168.
Branche : `prep/m168-ai-quality-20261228`.
À revalider et adapter sur le HEAD M167 accepté avant lancement de M168.

## 1. Principe : compléter M166, ne pas le reconstruire

M166 fournit déjà une preuve intégrée forte des parcours de compte, profils, jeu iframe, reprise, progression certifiée, synchronisation offline, idempotence des complétions et isolation inter-familles. Sa suite ne teste toutefois pas la génération photo IA réelle : les quiz de démonstration sont des fixtures seedées en SQL, et aucun fournisseur IA n'est appelé.

M168 doit ajouter une couverture ciblée du parcours de création IA et de ses risques propres, sans recopier les six scénarios M166 ni lancer toute la suite lourde après chaque changement.

La cible d'intégration recommandée est :
- navigateur Chromium et UI réelle ;
- runtime réel ;
- backend HTTP réel ;
- GoTrue et PostgreSQL locaux réels en CI ;
- fournisseur IA remplacé par un serveur HTTP simulé déterministe, au niveau de la frontière réseau fournisseur.

Ainsi, le backend, les routes, les transactions, le runtime, les états d'interface et la persistance sont réellement exercés, tandis que seul le service fournisseur externe est simulé. Le rapport doit nommer précisément cette frontière.

## 2. Pyramide de preuve M168

| Niveau | Couverture M168 | Dépendances réelles | Dépendances simulées |
|---|---|---|---|
| L0 | lint/syntaxe, schémas, migrations, build, contrôle secrets/config | dépôt et outils locaux | aucune |
| L1 | machine à états, idempotence, hash, quota, coût, timeout, erreurs, validation image/sortie, redaction logs, coupe-circuit | modules Node isolés | horloge, DB/ports, fournisseur HTTP |
| L2 | écran création, états loading/erreur/retry, aperçu photos, accessibilité et responsive | Chromium, DOM, IndexedDB/localStorage | backend ou fournisseur selon suite explicitement identifiée |
| L3 | parcours création photo complet, réservations transactionnelles, publication durable, reprise après perte de réponse, isolation, redémarrage | backend HTTP, GoTrue, PostgreSQL, runtime et Chromium si suite intégrée | fournisseur HTTP local simulé |
| L4 | ergonomie appareils, permissions photos, réseau mobile, cycle de vie OS, vraie configuration fournisseur si autorisée | appareils et environnement de préproduction réellement nommés | aucun fournisseur réel sans autorisation explicite |

Ne pas appeler « fournisseur réel » un stub HTTP local. Ne pas appeler « E2E complet IA » un test qui contourne le backend ou la publication.

## 3. Réutilisation des tests existants

Avant d'ajouter un fichier, Vibe doit inventorier les tests présents sur le HEAD M167 accepté :
- `backend/test/ai.test.js` : adaptateurs OpenAI/Anthropic simulés, fournisseur non configuré et sortie structurellement vide ;
- `runtime-app/test/integrated/m166.e2e.test.js` : parcours UI/backend réel, mais quiz seedés et non générés par l'IA ;
- suites L1 runtime/backend et L2 Chromium existantes ;
- workflows M166 et autres workflows CI utiles.

Réutiliser les ports injectables et l'orchestration CI existants. Ajouter uniquement les scénarios absents. Ne pas déplacer ou affaiblir les suites M166.

## 4. Tests L1 — rapides, déterministes et prioritaires

### 4.1 Contrat de génération et qualité structurelle
- exactement huit questions exploitables, trois ou quatre choix, index valide, explication et astuce ;
- zéro question, moins de huit, plus de huit, doublons, index hors plage, texte vide, JSON tronqué, enveloppe fournisseur malformée ;
- source inutilisable distincte d'une panne fournisseur ;
- aucun quiz partiel publié ;
- niveau lu côté serveur, jamais accepté depuis le modèle ou le client ;
- sortie modèle incapable de définir score, récompense, badge ou progression.

### 4.2 Machine à états et idempotence
- même clé + même empreinte : état/résultat existant, un seul appel fournisseur et une seule publication ;
- même clé + empreinte différente : conflit, aucun appel supplémentaire ;
- deux requêtes simultanées : une seule admission et un seul worker actif ;
- réponse fournisseur reçue puis coupure avant publication : réconciliation sans double appel si résultat récupérable ;
- publication confirmée puis réponse HTTP perdue : récupération du quiz existant ;
- `outcome_unknown` : aucune nouvelle génération tant que l'état n'est pas réconcilié ;
- état terminal non réouvert implicitement ;
- TTL/expiration de clé : comportement défini et testable, sans réutiliser une clé encore active.

### 4.3 Quotas et coûts
- réservation atomique avant appel externe ;
- deux demandes concurrentes au solde restant d'une seule unité : une seule admise ;
- quota débité une seule fois après publication durable ;
- erreur technique et source inutilisable : aucun débit quota selon règle produit, mais coût fournisseur engagé suivi séparément ;
- perte de réponse, timeout et état incertain : réservation financière conservée jusqu'à réconciliation ;
- refus budget global : aucune requête fournisseur ;
- rate-limit anti-abus indépendant du quota pédagogique ;
- quiz existants toujours accessibles même si quota/budget épuisé.

### 4.4 Timeout, annulation et erreurs
- délai dépassé avant réponse : classification et libération des ressources ;
- annulation client : ne pas confondre abandon du navigateur et arrêt fournisseur ;
- 429 avec Retry-After valide, absent ou malformé ;
- 5xx, erreur réseau, DNS, JSON fournisseur invalide, configuration absente ;
- aucun retry automatique par défaut ;
- un retry explicitement autorisé reste dans le même generationId, avec plafond de tentatives et coût comptabilisé ;
- mapping backend → runtime → UI sans perte de code, retryable ou Retry-After.

### 4.5 Confidentialité et validation des images
- formats, type réel, taille décodée, dimensions et nombre de pixels ;
- data URL malformée, MIME falsifié, base64 invalide, image tronquée et décompression pathologique ;
- EXIF/GPS supprimé si le pipeline de normalisation le prévoit ;
- ni photo/base64, ni prompt brut, ni réponse brute, ni secret dans les logs/erreurs ;
- pas de photo source dans les tables quiz, snapshots ou registre idempotence ;
- limite du corps appliquée en flux avant accumulation excessive ;
- aucune donnée sensible dans les traces et artefacts CI.

### 4.6 Résilience
- coupe-circuit fermé/ouvert/half-open avec horloge contrôlée ;
- seules les erreurs fournisseur alimentent le circuit ;
- validation utilisateur, auth, quota et source inutilisable ne l'ouvrent pas ;
- concurrence plafonnée, slots libérés après succès/erreur/timeout ;
- circuit ouvert bloque les nouvelles générations, pas la récupération des résultats ni le jeu ;
- panne IA sans effet sur session M164, progression certifiée et outbox offline.

## 5. Tests L2 — interface et parcours enfant/parent

Tests Chromium ciblés sur le vrai shell M167 et le jeu intégré :
1. sélection d'images, aperçu, suppression d'une image et limites de nombre/taille ;
2. création en cours : prévention du double clic, retour arrière/annulation et état non ambigu ;
3. source inutilisable : message qui invite à reprendre la photo, aucun quiz dans Mes quiz ;
4. panne réseau, 429, 5xx, timeout et budget atteint : messages adaptés, pas de stack trace ni de détail fournisseur ;
5. action manuelle de reprise distincte d'une nouvelle génération ;
6. perte de réponse après publication : récupération du même quiz, sans doublon visible ;
7. quiz publié : accès immédiat à Mes quiz et lancement dans le jeu historique ;
8. fournisseur indisponible : quiz existants, progression, profil et session continuent de fonctionner ;
9. responsive mobile/tablette, clavier, focus, annonces d'état et réduction des animations.

Étiqueter les tests L2 avec API interceptée comme « UI isolée ». Les tests L2 utilisant le backend local réel doivent être identifiés comme tels. Ne pas faire passer un simple mock de route pour un test de bout en bout.

## 6. Tests L3 — petite suite intégrée à forte valeur

Créer au maximum une suite intégrée dédiée M168, réutilisant l'orchestration M166, avec un fournisseur HTTP local simulé. Scénarios recommandés :

| ID | Parcours | Assertions essentielles |
|---|---|---|
| AI-E2E-1 | Photo valide → génération → publication → UI | un quiz versionné, huit questions, niveau serveur, affiché une fois |
| AI-E2E-2 | Source inutilisable | statut métier explicite, zéro quiz/version, zéro quota débité |
| AI-E2E-3 | Même generationId rejoué et concurrence | un seul appel fournisseur, une seule publication, résultat identique |
| AI-E2E-4 | Réponse perdue après publication | récupération de l'opération et du quiz, aucun doublon ni second appel |
| AI-E2E-5 | Fournisseur 429/5xx/timeout | code stable, état cohérent, retry non automatique, coûts/réservations corrects |
| AI-E2E-6 | Backend redémarré pendant opération | reprise/réconciliation, pas de génération fantôme ni publication double |
| AI-E2E-7 | Famille B tente d'accéder à l'opération de A | refus API/SQL, aucune fuite de métadonnées ni résultat |
| AI-E2E-8 | Logs et DB après génération/échec | aucun octet image, base64, prompt brut ou secret ; seuls champs autorisés |
| AI-E2E-9 | Panne IA pendant un quiz existant | session et progression inchangées, quiz toujours jouable |
| AI-E2E-10 | Quota/budget/concurrence saturés | refus avant appel fournisseur, aucune dépense simulée ni publication |

Ne pas répéter les tests M166 d'isolation, d'idempotence de complétion ou de reprise M164 sauf si M168 touche réellement ces modules. Ajouter seulement une non-régression ciblée de leurs interfaces.

## 7. Corpus pédagogique : protocole séparé des tests techniques

Le corpus de 24 cas défini dans `M168-CORPUS-EVALUATION-PEDAGOGIQUE.md` sert à évaluer la qualité du modèle, pas à remplacer les tests unitaires ou E2E.

- D'abord valider les annotations et la grille sur un petit pilote humain.
- Exécuter le corpus avec des images synthétiques ou sous licence.
- Enregistrer version du corpus, prompt, modèle, paramètres et date.
- Faire noter indépendamment les sorties par deux évaluateurs lorsque possible.
- Rapporter les résultats par catégorie, matière et niveau ; ne pas masquer les échecs par une moyenne.
- Critères éliminatoires restent à zéro tolérance sur le jeu évalué.
- Les 24 cas sont un pilote exploratoire, pas une preuve statistique de performance générale.
- Toute exécution réelle nécessite fournisseur/modèle, plafond monétaire, nombre d'appels et consentements/contrats validés explicitement.

## 8. Ordre d'exécution efficace

### Boucle locale pendant développement
1. L0 sur les fichiers touchés.
2. Tests L1 du module modifié.
3. Test ciblé L2 si comportement UI modifié.
4. Test ciblé L3 si contrat DB, auth, transaction ou publication modifié.

### Avant rapport final M168
1. L0 complet.
2. Toutes les suites L1 runtime/backend pertinentes.
3. Suite L2 IA + non-régression L2 existante.
4. Suite L3 IA intégrée + M166 intégré + tests L3 existants affectés.
5. Corpus pédagogique pilote uniquement si autorisation et configuration fournisseur validées.
6. L4 uniquement si appareils physiques réellement disponibles et autorisés.

Ne pas relancer M166 complet après une modification documentaire ou un changement isolé de message UI. Ne pas lancer plusieurs suites lourdes en parallèle dans l'environnement Vibe si les ressources sont limitées. Les workflows CI peuvent s'exécuter séparément selon capacité ; les rapports doivent relier chaque résultat au SHA exact testé.

## 9. Critères d'acceptation de M168

### Bloquants techniques
- aucun quiz vide, partiel ou invalide publié ;
- exactement une publication et un appel fournisseur pour une génération idempotente, hors retry fournisseur explicitement compté et autorisé ;
- aucune double facturation logique/aucun double débit de quota ;
- aucune perte silencieuse d'une opération dont le résultat est incertain ;
- aucune fuite inter-familles ;
- aucun secret, photo, base64, prompt brut ou donnée personnelle dans logs/artefacts ;
- erreurs et reprise compréhensibles, sans retry automatique non autorisé ;
- les quiz existants et les parcours M164/M165 restent utilisables en panne IA ;
- aucune régression des tests M166.

### Qualité pédagogique
- utiliser les seuils exploratoires du corpus, après validation pilote des annotations ;
- aucun critère éliminatoire sur les cas évalués ;
- rapporter chaque catégorie séparément ;
- ne pas déclarer la qualité générale acquise sur 24 cas seulement.

### Preuve et gouvernance
- chaque niveau L0-L4 indique exactement ce qui est réel et simulé ;
- tests liés au SHA testé et aux fichiers touchés ;
- main legacy intacte, aucune fusion/PR/déploiement non autorisé ;
- aucun fournisseur réel, secret ou dépense sans autorisation explicite ;
- limites et tests non couverts listés dans le rapport final.

## 10. Arrêts et limites de périmètre

Arrêter et demander arbitrage si :
- le parcours invité ou la propriété des trois générations initiales n'est pas clairement définie après M167 ;
- le fournisseur réellement configuré et ses conditions de traitement sont inconnus alors que la mission tente un appel réel ;
- une modification nécessite un nouveau service payant, une migration destructive, un changement d'hébergement ou une dépense ;
- une stratégie de reprise risque un second appel fournisseur alors que le premier résultat reste incertain ;
- la correction impose de modifier les contrats de progression, PIN, session ou récompense hors périmètre M168.

Ne pas étendre M168 à une refonte du jeu, du système de progression, des comptes ou de l'architecture globale. Préserver les contrats M160/M164/M165/M166.

## 11. Rapport final attendu de Vibe

- branche, parent exact, HEAD final et commit code ;
- liste des fichiers modifiés ;
- commandes et workflows exécutés ;
- matrice L0/L1/L2/L3/L4 : pass/fail/skipped, SHA, services réels/simulés ;
- nombre d'appels fournisseur simulés, tentatives, publications, quotas débités et coûts simulés ;
- résultats corpus et méthode de notation, si exécutés ;
- preuve SQL des réservations, transitions d'état, publications et isolation ;
- preuve de redaction des logs et absence des images ;
- captures/vidéos UI sans données personnelles ;
- limites restantes et décisions du propriétaire ;
- confirmation main intacte, aucun merge/PR/déploiement ou appel payant non autorisé.

État : **PREPARED**. Ce document est une stratégie de tests. Il ne prouve aucun test M168 exécuté, aucun fournisseur évalué et aucune fonctionnalité implémentée.
