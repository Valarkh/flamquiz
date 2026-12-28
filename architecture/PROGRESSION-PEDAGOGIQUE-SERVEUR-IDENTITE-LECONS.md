# Architecture préparatoire — progression pédagogique serveur et identité stable des leçons

> Proposition technique de travail, non normative. À confronter par Vibe au code réel après M163. Elle ne modifie aucune règle produit historique et n'autorise pas à changer les seuils des badges. Les comportements incomplets ou ambigus doivent être signalés plutôt que devinés.

## 1. Objectif

Faire de la progression pédagogique une projection fiable, cohérente entre appareils et reconstruisible à partir d'événements vérifiés par le serveur, sans perdre les 19 badges historiques, la logique de flamme, les révisions quotidiennes, les paliers d'avatar/couleur et les statistiques existantes.

L'architecture doit distinguer :
- événements pédagogiques confirmés par le serveur ;
- opérations offline en attente ;
- données historiques legacy dont la provenance ne permet pas de certification ;
- projections calculées et cache d'affichage ;
- catalogue stable des leçons et métadonnées des quiz.

## 2. État de départ observé (à revalider sur le HEAD Vibe)

Sources consultées sur `feature/m161-m136-baseline` :
- `runtime/src/claude-compat.js`, blob `001b41896e54cd5e29868dd09837b88ab8d855bd` ;
- `prototype-local/m153-quiz-completion/src/model.js`, blob `4676a083eafaa8f2b801d6f974f42982e3c90938` ;
- `backend/src/completions.js`, blob `cf66278037c5150ffc2306e9759fbf8f06938a7c` ;
- `backend/src/documents.js`, blob `843aedd474edf3b1dfc5f8db2b8c0c0ab269eeb5`.

Constats :
- le serveur calcule le résultat d'une tentative à partir de la version immuable du quiz ;
- les tentatives, récompenses et projection de base sont écrites dans le flux transactionnel de complétion ;
- la projection M153 expose `completedQuizIds`, `bestPercentByQuiz`, `chapterAverages`, `starsTotal` ;
- le journal de progression du backend fusionne des tentatives serveur et certains logs locaux legacy/pending ;
- les logs legacy sans tentative vérifiable peuvent rester visibles pour préserver l'historique, mais ne sont pas des tentatives certifiées et ne doivent pas déclencher des récompenses serveur ;
- les badges, la flamme, les révisions et certaines progressions restent calculés/stockés côté navigateur dans le modèle legacy ;
- `prepareQuiz()` utilise un ID fourni, un ID de document ou un fallback dérivé du contenu des questions. Les questions générées aléatoirement peuvent donc changer l'ID d'une même leçon ;
- matière, niveau et chapitre peuvent manquer ou retomber sur des valeurs génériques (`Autres`, `sans-chapitre`). Le titre seul n'est pas une identité fiable.

## 3. Principes non négociables

1. **Événements vérifiés comme source de vérité** : le client ne fournit jamais score, étoiles, date de récompense, badge débloqué, série ou progression certifiée.
2. **Projection reconstruisible** : les agrégats sont dérivés d'événements conservés ; la projection peut être recalculée et comparée.
3. **Séparation confirmé / pending / legacy** : un événement offline en attente n'est pas confirmé avant reçu serveur. Un ancien log non vérifiable est conservé comme historique non certifié.
4. **Identité stable** : une leçon du catalogue doit posséder un identifiant durable indépendant des questions générées.
5. **Compatibilité** : conserver les 19 badges, leurs identifiants et leurs seuils historiques tant qu'aucune décision utilisateur ne les modifie.
6. **Idempotence** : un même événement ne peut compter qu'une fois, même après retry, multi-appareil ou restauration.
7. **Scope** : toutes les requêtes et projections sont strictement bornées à `familyId + profileId`.
8. **Temps serveur** : ne pas croire l'horloge client. Garder la date de réception serveur comme date de crédit tant qu'une preuve offline vérifiable n'a pas été adoptée.
9. **Pas de régression silencieuse** : si une donnée historique est insuffisante pour reconstruire une statistique, signaler son statut au lieu de fabriquer une certitude.

## 4. Contrat d'identité du contenu

### 4.1 Leçon de catalogue

Définir un identifiant stable de leçon, attribué par le catalogue et conservé dans toutes les versions générées :
- `curriculumId` ou identifiant de programme ;
- `lessonId` stable ;
- `curriculumVersion` ou version de contenu ;
- `classLevel` (classe) ;
- `subjectId` (matière normalisée) ;
- `chapterId` (chapitre stable) ;
- titre d'affichage séparé de l'identité.

Le titre, le chapitre affiché et le contenu des questions ne doivent jamais servir seuls d'identifiant. Un changement de questions ou une nouvelle génération ne crée pas une nouvelle leçon.

### 4.2 Quiz publié

Compléter les métadonnées immuables de la version de quiz par un contexte pédagogique optionnel mais structuré :
- `quizType`: photo / training / revision / bonus ;
- `curriculumId`, `lessonId`, `curriculumVersion` lorsque le quiz est issu du catalogue ;
- `classLevel`, `subjectId`, `chapterId` ;
- `sourceKind`: catalogue / photo / import / legacy ;
- `metadataVersion`.

Pour les quiz photo, ne pas inventer un `lessonId` si l'utilisateur n'a pas choisi de le rattacher à une leçon. Ils peuvent contribuer aux statistiques photo et aux badges globaux selon les règles existantes, mais ne doivent pas être arbitrairement assimilés à une leçon de catalogue.

### 4.3 Compatibilité des anciens quiz

- conserver `quizId` et `quizVersion` historiques quand ils existent ;
- mapper vers `lessonId` seulement avec une preuve de correspondance déterministe ;
- sinon classer comme `unmapped_legacy` et préserver le journal ;
- une tentative historique sans reçu/ligne serveur ne devient pas une tentative vérifiée par simple import ;
- prévoir un outil de migration avec dry-run, rapport des correspondances et anomalies, import idempotent après validation.

## 5. Modèle événementiel et projection

### 5.1 Événements canoniques possibles

Les noms ci-dessous sont conceptuels ; Vibe doit les aligner sur les tables existantes avant d'ajouter un schéma.

- `quiz_attempt_confirmed` : tentative validée depuis la version immuable, résultat et date serveur ;
- `quiz_reward_granted` : récompense calculée côté serveur (étoiles, bonus record) ;
- `lesson_practice_completed` : dérivé d'une tentative confirmée liée à un `lessonId`, pas d'un événement client autonome ;
- `daily_revision_credited` : activité de révision reconnue selon la règle historique, dérivée d'une action vérifiée ;
- `streak_day_credited` : jour de flamme crédité selon politique temporelle ;
- `badge_unlocked` : projection déterministe d'un seuil atteint, pas un fait fourni par le client.

Il peut être préférable de ne pas stocker certains événements dérivés si les calculer depuis les tentatives/récompenses conservées suffit. Éviter la double source de vérité.

### 5.2 Projection

Étendre la projection existante plutôt que créer un deuxième moteur :
- total étoiles ;
- meilleur score par quiz stable ;
- moyenne par chapitre selon la règle existante : moyenne des pourcentages des quiz distincts, chaque quiz ayant le même poids ; les tentatives répétées ne sont pas comptées plusieurs fois dans cette moyenne ;
- progression par leçon stable ;
- jours actifs et révisions quotidiennes ;
- série de flamme et récupération ;
- badges débloqués ;
- paliers d'avatar/couleur ;
- date et version de projection, dernière révision source.

La projection doit être calculée dans le scope familial/profil et versionnée. Elle doit pouvoir être reconstruite à partir des événements et du catalogue, puis comparée à la projection matérialisée. Un recalcul ne doit pas créer de récompense.

### 5.3 Badge

Conserver exactement les 19 IDs historiques :
`q1`, `q10`, `q50`, `j5`, `j30`, `p1`, `p10`, `u1`, `u10`, `s25`, `s100`, `r1`, `r10`, `r30`, `e3`, `em`, `ef`, `ea`, `ex`.

Avant implémentation, extraire du HTML historique la définition exacte de chaque condition, catégorie incluse et exclusions (notamment quiz photo vs training/revision/bonus). Ne pas déduire les seuils uniquement depuis les identifiants. Le rapport de migration doit comparer ancien et nouveau résultat pour des jeux de données de référence.

### 5.4 Flamme et révisions

- préserver la logique historique observée : les quiz terminés nourrissent la flamme ; certains quiz bonus permettent une récupération ;
- préserver les distinctions entre quiz photo, entraînement, révision et bonus ;
- définir une seule règle de journée, cohérente pour flamme et révisions, basée sur `REWARD_TIME_ZONE` (Europe/Paris par défaut) ;
- le serveur attribue le jour selon l'heure de réception tant qu'aucun protocole d'horodatage offline vérifiable n'est adopté ;
- une opération pending ne modifie pas la série confirmée ;
- après synchronisation, recalculer la projection sans double crédit.

La règle précise des jours offline, des bonus de récupération, des révisions et des jours manqués doit être extraite du code legacy et validée par tests de caractérisation avant tout remplacement.

## 6. API et flux

Contrats indicatifs :
- lecture d'une projection familiale/profil, avec `projectionRevision` et `sourceRevision` ;
- lecture du détail d'une progression leçon ;
- lecture du journal avec statut `confirmed`, `pending`, `legacy_unverified` ;
- recalcul administratif contrôlé pour test/migration, jamais accessible au client enfant ;
- migration d'identité de leçon via outil serveur protégé et dry-run.

Le client affiche la projection reçue et peut afficher séparément les opérations pending. Il ne peut ni poster un badge, ni choisir le jour, ni déclarer une série ou une récompense.

## 7. Migration progressive

1. Inventorier et documenter les 19 conditions exactes à partir du HTML historique.
2. Ajouter un catalogue de référence stable pour les leçons, sans modifier immédiatement l'UI.
3. Compléter les métadonnées des nouvelles publications catalogue.
4. Étendre la projection serveur sur les seules tentatives vérifiées.
5. Comparer les résultats serveur aux résultats legacy sur des fixtures anonymisées/synthétiques.
6. Importer les anciens historiques comme non certifiés ; appliquer des correspondances de leçon uniquement quand prouvées.
7. Faire lire l'UI depuis la projection serveur ; conserver un mode de compatibilité temporaire et explicite.
8. Supprimer le calcul local autoritaire seulement après tests de non-régression et validation sur plusieurs profils/appareils.

Ne pas basculer tous les utilisateurs en une seule migration destructive. Prévoir version de projection, métriques d'écart et retour arrière applicatif.

## 8. Cas de tests

### Identité
- mêmes leçon/questions régénérées => même lessonId ;
- même titre dans deux classes ou matières => IDs distincts ;
- changement de titre sans changement d'identité => même lessonId ;
- changement de version de programme => correspondance explicite, pas collision ;
- quiz photo sans lessonId => aucune progression de leçon inventée.

### Événements / projection
- retries idempotents ;
- deux appareils soumettent la même opération ;
- tentatives multiples du même quiz : meilleur score conservé, moyenne chapitre compte le quiz une fois ;
- bonus/revision/training/photo correctement inclus ou exclus selon caractérisation legacy ;
- pending devient confirmed une seule fois après reçu ;
- log legacy non vérifié visible mais sans étoiles ni badge certifiés ;
- reconstruction complète produit le même hash de projection ;
- rollback/replay n'invente aucune récompense.

### Temps
- minuit Europe/Paris ;
- changement heure été/hiver ;
- opération offline synchronisée plusieurs jours plus tard ;
- retry le jour suivant ;
- bonus de récupération après jour manqué ;
- horloge client fausse.

### Isolation / sécurité
- deux familles avec mêmes lessonId ;
- profils distincts d'une même famille ;
- aucune projection consultable ou modifiable par un autre profil ;
- aucun champ reward/progress/date fourni par le client n'est accepté comme autorité.

## 9. Points à faire arbitrer uniquement si le code ne suffit pas

- règle de crédit d'une activité terminée offline : jour de synchronisation (comportement serveur actuel) ou protocole de preuve temporelle à concevoir ;
- définition exacte d'une révision quotidienne si le HTML historique est ambigu ;
- traitement des quiz catalogue historiques sans identifiant stable ;
- règles précises d'éligibilité des 19 badges et de récupération de flamme, à confirmer par tests de caractérisation plutôt que par interprétation.

## 10. Consignes pour Vibe

- Revalider tous les fichiers et hashes cités sur le HEAD courant après M163.
- Extraire les conditions exactes des badges, révisions et flammes du HTML historique préservé ; écrire des tests de caractérisation avant de coder.
- Ne pas modifier le fichier source historique préservé ; travailler sur l'adaptation runtime et le backend.
- Réutiliser la projection M153 et les tables d'événements/tentatives existantes.
- Pas de mission parallèle tant que M163 n'est pas terminée.
- Développement futur sur une branche dédiée, avec L1/L2/L3 et preuves ; pas de merge, déploiement, choix fournisseur ou données réelles sans autorisation explicite.
