# M168 — Résilience et mode dégradé du service IA

Statut : préparation technique, fondée sur le code M166 observé ; aucune implémentation ni campagne de panne exécutée.
Référence applicative : branche `feature/m166-e2e-integrated-20261228`, HEAD `608a273d394f72923bbf3b2a1b57ad05e5881a63`. À revalider sur le HEAD M167 accepté.
Branche documentaire : `prep/m168-ai-quality-20261228`.

## 1. Objectif produit

Une indisponibilité du fournisseur IA ne doit pas rendre Flam'Quiz inutilisable. Le service IA est une capacité de création, pas le cœur du jeu.

Priorités :
1. Continuer à ouvrir et jouer les quiz déjà enregistrés.
2. Préserver la progression, les résultats et les sessions en cours, y compris les opérations hors ligne prévues par M160/M164/M165.
3. Expliquer simplement que la création d'un nouveau quiz est momentanément indisponible.
4. Éviter les appels répétés, les doublons, les dépenses inutiles et les pertes de résultat.
5. Reprendre la création uniquement sur action explicite ou récupération d'une opération déjà engagée, selon l'état serveur.

Ne jamais bloquer le jeu, les leçons, l'historique ou les quiz enregistrés parce que le fournisseur IA est en panne.

## 2. État observé dans M166

### Client / jeu historique

- La fonction de création vérifie `navigator.onLine === false` avant l'appel IA et affiche un message de connexion absente.
- La création utilise un verrou local `if (creation) return` et un `AbortController` pour permettre l'annulation côté navigateur.
- En cas d'échec, l'écran propose actuellement un bouton Réessayer, sans stratégie de backoff démontrée.
- Après génération réussie, le quiz est placé dans l'état local `saved`, puis sauvegardé via `store(q)`.
- Les fichiers/quiz déjà présents sont gérés par le stockage historique local ; la session de jeu dispose en plus du mécanisme M164.

### Runtime / API

- Le runtime propage le signal d'annulation au fetch HTTP.
- L'API distingue une erreur réseau `NETWORK_UNAVAILABLE` d'une erreur backend et transporte `retryable`.
- Le code ne démontre pas de reprise automatique avec temporisation ni de file locale de génération IA.
- Le client ne doit pas supposer qu'un fetch annulé signifie que le fournisseur a arrêté le traitement.

### Backend / fournisseur

- `backend/src/ai.js` appelle le fournisseur directement avec `fetchImpl`, sans timeout explicite, limite de concurrence, coupe-circuit ni politique de retry bornée visible dans ce module.
- Les erreurs fournisseur 429/5xx sont converties en `AI_PROVIDER_ERROR`, avec `retryable` true pour 429/5xx. Les autres erreurs réseau sont converties en `AI_PROVIDER_UNAVAILABLE`, retryable true.
- Le backend expose des métriques globales très simples (requêtes, complétions, erreurs) dans `/health`. Elles ne mesurent pas la santé du fournisseur IA, les délais, la concurrence ou les coûts.
- Le code observé n'effectue pas de bascule automatique vers un second fournisseur.
- La route publie un quiz après génération, sans mécanisme d'idempotence de génération dans le code M166 observé ; le document M168 « contrat erreurs, délais et idempotence » traite séparément ce risque.

Ces constats sont limités aux fichiers examinés. Ils ne décrivent pas les mécanismes éventuels de l'hébergeur, du reverse proxy ou du fournisseur.

## 3. Comportement attendu en mode dégradé

| Situation | Création IA | Quiz déjà enregistrés | Action recommandée |
|---|---|---|---|
| Appareil hors ligne avant envoi | Refus immédiat, aucune mise en file photo | Jouables si disponibles localement | Informer que la création nécessite Internet |
| Perte réseau avant réponse | État incertain récupérable via generationId futur | Jouables | Ne pas relancer avec une nouvelle clé ; récupérer l'opération |
| Fournisseur lent / timeout | Interrompre selon délai serveur ; statut déterministe | Jouables | Afficher attente ou échec temporaire, sans boucle automatique |
| Fournisseur HTTP 429 | Refuser temporairement les nouvelles demandes selon Retry-After borné | Jouables | Afficher « service occupé » et proposer de réessayer plus tard |
| Fournisseur HTTP 5xx / panne réseau | Dégradation temporaire, ouverture du coupe-circuit si seuil atteint | Jouables | Échec temporaire explicite |
| Sortie IA invalide | Ne rien publier | Jouables | Nouvelle tentative explicite ou nouvelle photo selon erreur |
| Backend IA non configuré | Fonction indisponible | Jouables | Message non technique, pas de retry |
| Base de données indisponible après génération | Ne pas annoncer le quiz comme enregistré ; opération récupérable | Jouables depuis les données locales | Reprendre/réconcilier la publication via générationId |
| Déploiement/redémarrage backend | État de génération durable requis pour reprise | Jouables | Rechercher l'état de l'opération, ne pas recréer aveuglément |

**Décision de conception recommandée :** ne pas mettre les photos en file d'attente hors ligne. Les images sont des données personnelles d'enfants, peuvent être volumineuses et leur traitement ultérieur peut déclencher une dépense inattendue. L'utilisateur doit relancer explicitement la création lorsqu'il retrouve une connexion. Une opération déjà acceptée par le serveur est différente : elle doit être récupérable via son identifiant stable.

## 4. Politique de retry

### Côté interface

- Aucun retry automatique de génération après erreur réseau, timeout, 429 ou 5xx tant que l'idempotence serveur et le budget de retry ne sont pas effectifs.
- Conserver le même `generationId` lors de la récupération d'une opération déjà acceptée.
- Une nouvelle génération voulue par le parent reçoit un nouvel identifiant.
- Désactiver les actions répétées pendant une requête en cours, sans faire reposer la protection uniquement sur le bouton.
- Présenter une action simple : « Réessayer » lorsque l'erreur est réellement temporaire ; « Reprendre une photo » pour les erreurs de source.
- Ne pas afficher un compte à rebours exact si le serveur ne fournit pas une valeur `Retry-After` fiable.

### Côté serveur

- Ne pas réessayer automatiquement un appel fournisseur dont l'issue est ambiguë : le fournisseur peut avoir traité et facturé la requête.
- Pour une réponse 429, respecter `Retry-After` lorsqu'il est valide, mais le borner à une valeur maximale configurée ; ne pas boucler.
- Pour les 5xx et erreurs réseau, un seul retry technique éventuel ne peut être activé qu'après définition du budget par génération et preuve d'idempotence/contrôle de doublon auprès du fournisseur. À défaut, aucune répétition automatique.
- Les erreurs de validation (400), sortie invalide (502) et configuration manquante (503) ne doivent pas déclencher de retry automatique.
- Les retries éventuels doivent être comptés comme tentatives distinctes dans le coût de génération.

Les valeurs numériques (timeouts, nombre de retries, délais, budgets) restent à mesurer et arbitrer. Ne pas les inventer dans le code ou l'interface.

## 5. Coupe-circuit et admission contrôlée

Un coupe-circuit peut protéger Flam'Quiz lorsque le fournisseur est en panne :
- **Closed** : appels autorisés selon la limite de concurrence.
- **Open** : appels refusés rapidement pendant une période de refroidissement ; aucune requête n'est envoyée au fournisseur.
- **Half-open** : un petit nombre de sondes contrôlées vérifie le retour du service ; succès permet de refermer, échec réouvre.

Exigences :
- seuils et fenêtre d'observation configurables, pas des nombres arbitraires ;
- distinguer erreurs fournisseur (429/5xx/réseau/timeout) des erreurs utilisateur et des réponses métier invalides ;
- ne pas ouvrir le circuit pour une photo invalide, une session expirée ou une réponse de contenu inexploitable ;
- limiter les sondes concurrentes en half-open ;
- exposer un statut opérationnel agrégé, jamais les prompts, images ou secrets ;
- si plusieurs instances backend existent, choisir explicitement un état partagé ou accepter/documenter qu'un coupe-circuit mémoire par instance ne coordonne pas l'ensemble du service ;
- ne pas ajouter un système distribué externe tant que le déploiement et le volume ne le justifient pas.

Un coupe-circuit ne remplace ni les quotas ni l'idempotence. Il réduit la pression pendant une panne, mais ne protège pas à lui seul des doubles demandes ou d'une facture élevée.

## 6. Limites de concurrence et protection des ressources

La génération image/IA est coûteuse et peut consommer mémoire, réseau et connexions. Prévoir :
- une limite globale de générations simultanées par instance ;
- une limite par famille/profil pour éviter qu'un seul compte monopolise le service ;
- une file d'attente très courte ou un refus immédiat explicite lorsque la capacité est atteinte ;
- une durée maximale d'attente avant admission ;
- une libération garantie du slot sur succès, erreur, timeout et annulation ;
- un contrôle de taille du corps avant accumulation excessive ;
- une limite de fréquence en complément des quotas pédagogiques et financiers.

La limite par instance ne constitue pas un plafond global si plusieurs instances sont déployées. La protection globale et les limites de dépenses doivent être assurées au niveau adapté à l'architecture réelle. Aucun chiffre n'est fixé avant mesure de la capacité et des coûts.

## 7. Ne pas confondre les trois files

1. **Outbox des opérations pédagogiques** : M160/M164 et synchronisation des sessions/résultats. Elle doit continuer à fonctionner selon ses contrats.
2. **Opération de génération IA** : état serveur durable pour récupérer une demande déjà acceptée, son résultat ou son échec. Elle est définie par le contrat M168 idempotence.
3. **Retry fournisseur** : répétition d'un appel externe potentiellement facturable. Elle doit rester séparée et strictement bornée.

Ne jamais placer une photo dans l'outbox de progression ni traiter une génération IA comme une simple mutation offline rejouable.

## 8. Observabilité et diagnostic

Ajouter des mesures agrégées, sans données personnelles :
- demandes reçues, admises, refusées par capacité et terminées ;
- latence fournisseur et latence totale, sous forme de distributions ;
- taux de succès, erreurs par code normalisé, timeouts, 429 et 5xx ;
- nombre de générations actives, files en attente et état du coupe-circuit ;
- retries par demande, coût/tokens si disponibles, et coût moyen/percentiles ;
- opérations dont le résultat est publié mais dont la réponse client n'a pas été confirmée ;
- disponibilité DB et fournisseur mesurée séparément.

Les métriques doivent être corrélables avec un identifiant d'opération aléatoire, sans e-mail, nom d'enfant, prompt, image, texte extrait ou jeton d'authentification.

Ne pas exposer les détails internes du fournisseur sur l'écran enfant. Un panneau de diagnostic parent peut afficher un état synthétique si cela aide réellement le support.

## 9. Préserver l'application lorsque l'IA est indisponible

- Les quiz existants restent listés, consultables et jouables.
- La progression certifiée conserve sa dernière projection serveur connue ; ne pas la recalculer à partir d'une panne IA.
- Une session de quiz en cours continue à utiliser les mécanismes M164 et les règles offline existantes.
- Les opérations pédagogiques hors ligne ne sont ni annulées ni bloquées par le coupe-circuit IA.
- Le shell, le PIN, la sélection de profil et l'espace enfant ne doivent pas dépendre d'un ping IA.
- Une panne IA ne doit pas effacer une photo prévisualisée localement, un quiz existant ou une session en cours ; la photo de création non envoyée peut rester uniquement le temps de l'écran, sans être mise en file.
- Si l'API IA est indisponible, masquer/désactiver uniquement l'action de création ou afficher une indisponibilité temporaire ; éviter de transformer tout le profil enfant en écran d'erreur.

## 10. Tests de résilience sans fournisseur réel

1. Hors ligne au début : aucun appel backend, aucune image mise en file, quiz local jouable.
2. Perte réseau pendant l'appel : aucune nouvelle génération automatique ; état récupérable si opération serveur acceptée.
3. Fournisseur lent : timeout déterministe, slot libéré, aucune boucle de retry.
4. 429 avec Retry-After valide, absent et malformé : comportement borné et cohérent.
5. 5xx successifs : coupe-circuit s'ouvre après seuil de test configuré ; appels suivants échouent rapidement sans fournisseur.
6. Half-open : une seule sonde autorisée ; succès referme, échec réouvre.
7. Erreur de validation/photo invalide : ne compte pas comme panne fournisseur et n'ouvre pas le circuit.
8. Saturation de concurrence : demandes au-delà du plafond refusées proprement ; aucun slot perdu.
9. Redémarrage backend pendant une opération : état durable récupéré, aucune seconde publication.
10. Panne DB après réponse IA : pas de faux succès ; réconciliation possible.
11. Panne IA pendant un quiz : session et progression continuent ; aucun impact sur complétion.
12. Retour du fournisseur : nouvelle demande possible après récupération ; aucun rejeu automatique de photos abandonnées.
13. Plusieurs instances : comportement du circuit et des limites globales vérifié selon architecture de déploiement.
14. Observabilité : les métriques reflètent les pannes sans exposer de données personnelles.
15. Non-régression M166 : login, profils, quiz, reprise, progression, offline, isolation et idempotence des complétions restent inchangés.

Tous les tests de panne fournisseur doivent utiliser un faux serveur/fetch déterministe. Aucun appel réel ni dépense n'est nécessaire pour valider la logique de résilience.

## 11. Ordre d'implémentation recommandé

1. Revalider après M167 les écrans de création et les états de sauvegarde locale.
2. Mettre en place le contrat d'opération durable et idempotente (référence au document M168 idempotence) avant tout retry automatique.
3. Ajouter timeout fournisseur, classification stable des erreurs et libération garantie des ressources.
4. Ajouter limites de concurrence et admission contrôlée.
5. Ajouter coupe-circuit seulement avec seuils mesurables et connaissance du nombre d'instances.
6. Ajouter observabilité agrégée et sans données sensibles.
7. Tester les pannes et non-régressions intégrées.
8. Mesurer les coûts et valider plafonds/quota avant toute ouverture plus large.

## 12. Arbitrages et limites

- Ne pas choisir de seuils, délais, nombre de retries ou budgets sans données.
- Ne pas basculer automatiquement vers un autre fournisseur : cela change le sous-traitant, la région, les conditions de rétention et potentiellement les coûts ; décision explicite et vérification contractuelle requises.
- Ne pas stocker ni rejouer automatiquement les photos hors ligne.
- Ne pas rendre l'accès aux quiz existants dépendant du statut du fournisseur.
- Ne pas déclarer un résultat enregistré tant que la publication durable n'est pas confirmée.
- Aucun fournisseur réel, secret, dépense, changement d'infrastructure, merge ou déploiement n'est autorisé par cette préparation.

État : **PREPARED**. Ce document décrit une cible et des tests à réaliser ; aucune de ces protections n'est déclarée implémentée ou validée.
