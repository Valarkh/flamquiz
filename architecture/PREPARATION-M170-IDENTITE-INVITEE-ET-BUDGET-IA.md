# Préparation M170 — identité invitée, rattachement familial et garde-fous financiers IA

Date : 2026-12-29  
Statut : analyse préparatoire non normative ; aucune implémentation, migration, mesure fournisseur ou dépense.  
Baseline relue : M168 `feature/m168-ai-reliability-20261228`, HEAD `0aa53ce5fb3f3317887c838d9dcfc54938880ae7`.  
Branche : `prep/m170-guest-cost-governance-20261229`, créée depuis le HEAD M168 exact.  
M169 reste un chantier actif indépendant ; cette préparation ne modifie aucun de ses fichiers ni sa branche.

## 1. Pourquoi préparer ce chantier

M168 a livré un registre de génération idempotent et un mécanisme de quota profil, mais son rapport final identifie trois points produit non livrés :
1. le parcours invité « trois générations gratuites avant rattachement à un compte adulte » ;
2. la valeur et la période du quota des profils rattachés ;
3. le plafond financier interne fournisseur, y compris les appels échoués ou incertains.

Ces sujets sont liés, mais ne doivent pas être confondus. M170 doit d'abord spécifier l'identité et la migration invité, puis définir les contrôles financiers indépendants des quotas pédagogiques. Les nombres commerciaux et la dépense de tests restent à arbitrer séparément.

## 2. Décisions produit existantes à préserver

La relecture de `docs/DECISIONS.md` confirme les décisions suivantes :
- l'usage pédagogique de base doit fonctionner avant le rattachement à un compte adulte ;
- le compte adulte n'est pas obligatoire pour les usages pédagogiques de base ;
- trois générations IA sont offertes avant le rattachement à un compte adulte ;
- les quotas de génération sont par profil et synchronisés côté serveur après rattachement ;
- seules les nouvelles générations IA consomment le quota ;
- les quiz existants, révisions, résultats, exercices et leçons restent accessibles sans quota IA ;
- une panne ou erreur technique ne consomme pas le quota utilisateur ;
- les protections pédagogiques et des données doivent rester identiques en gratuit et Premium ;
- les valeurs Premium, prix et modalités restent en attente.

M170 ne doit ni transformer le compte adulte en prérequis à toute utilisation, ni réinitialiser l'offre gratuite au changement d'appareil.

## 3. Constat technique confirmé sur M168

### 3.1 Le parcours serveur actuel exige un compte authentifié

Dans `backend/src/auth.js` :
- `authenticate()` valide un bearer token par Supabase Auth `admin.auth.getUser()` ;
- l'identité est dérivée d'un compte adulte et de son `accountId` ;
- `authorize()` exige par défaut une famille existante ;
- la validation de profil vérifie l'appartenance à cette famille ;
- l'enrôlement appareil est rattaché à une session Auth Supabase.

Dans `backend/src/app.js`, la route IA appelle `authenticator.authorize(req, profileId)`, donc le parcours génération est famille/profil/session/appareil authentifiés. La route de récupération M168 réutilise la même frontière.

Le shell actuel charge Supabase Auth et expose inscription/connexion adulte. Aucun parcours d'identité invitée ni endpoint guest dédié n'a été identifié dans les fichiers consultés.

**Conséquence :** la règle produit des trois générations avant compte adulte n'est pas démontrée ni servie par le runtime M168. Un compteur local dans le navigateur ne suffirait pas : il serait réinitialisable par suppression du stockage, réinstallation ou changement d'appareil.

### 3.2 Quota pédagogique M168

La migration `20261228070000_m168_ai_generations.sql` crée :
- `flamquiz.ai_generations`, idempotence famille/profil/generationId ;
- `flamquiz.profile_ai_usage`, compteurs réservés et débités par famille/profil/période.

Le service `backend/src/ai-generations.js` réserve atomiquement une unité avant l'appel et débite après publication réussie. Les erreurs techniques et sources inutilisables ne débitent pas le quota utilisateur.

La limite est configurée par `AI_QUOTA_LIMIT`. Sans valeur, le compteur existe mais le blocage n'est pas activé. `AI_QUOTA_PERIOD` est une clé statique de configuration (défaut `all`) et non un mécanisme de renouvellement calendaire automatique. Aucun nombre ni renouvellement commercial ne doit être inféré de ces valeurs par défaut.

### 3.3 Budget fournisseur absent

Le rapport M168 précise qu'aucun plafond financier interne n'est implémenté. Le registre conserve notamment les compteurs techniques de tokens, mais il n'existe pas encore de registre de coût confirmé/réservé, d'enveloppe monétaire atomique ni de disjoncteur financier applicatif.

Un timeout, une annulation client ou une perte de réponse ne prouvent pas que le fournisseur n'a pas exécuté/facturé l'appel. La réservation du quota utilisateur ne remplace donc pas une réservation de coût.

## 4. Architecture invitée à comparer avant choix

Ne pas implémenter sans comparer au moins les options suivantes sur la base de l'architecture réelle et des contraintes de déploiement.

### Option A — identité anonyme Supabase

Créer une identité Supabase anonyme pour l'usage sans compte adulte, avec un parcours de conversion vers une identité adulte.

Points à vérifier :
- compatibilité des tokens anonymes avec le backend et les appareils enrôlés ;
- possibilité de rattacher/convertir l'identité anonyme sans perdre l'historique ;
- politique de session, expiration, récupération après réinstallation et multi-appareil ;
- séparation nette entre identité invitée et compte adulte ;
- protection contre la création massive d'identités et coûts d'abus ;
- comportement lorsque le fournisseur Auth est indisponible.

Avantage : réutilise le mécanisme de jeton/Auth déjà validé. Risque : l'identité anonyme reste un compte Auth côté infrastructure, et la conversion/récupération doit être prouvée.

### Option B — principal invité dédié

Créer une identité invitée distincte du compte adulte, délivrée par le backend sous forme d'un jeton opaque à forte entropie (ou jeton signé à durée/renouvellement bornés), avec secret de renouvellement stocké localement de façon adaptée.

Données minimales possibles :
- `guest_id` opaque ;
- empreinte du jeton/refresh secret, jamais le secret brut ;
- statut, dates de création/expiration/révocation ;
- compteur de générations gratuites consommées/réservées ;
- identifiants d'appareils autorisés et métadonnées strictement nécessaires ;
- lien de migration vers compte/famille/profil une fois converti.

Points à prouver :
- authentification et révocation sans Supabase Auth ;
- protection contre rejeu, vol, rotation et renouvellement ;
- sauvegarde et récupération locale ;
- politique multi-appareil avant compte adulte ;
- absence de réinitialisation gratuite triviale ;
- aucune confiance dans un `guestId`, un compteur ou un plan fourni par le navigateur.

Avantage : sépare proprement identité invitée et compte adulte. Coût : nouveau cycle de vie d'identité, session, révocation, support et tests de sécurité.

### Option C — parcours local jusqu'au rattachement, générations IA différées

Le profil et le contenu local fonctionnent sans compte ; la génération IA n'est possible qu'après création d'un compte adulte.

Cette option est techniquement plus simple mais **ne respecte pas** la décision existante des trois générations gratuites avant rattachement. Elle ne doit être envisagée que si le propriétaire modifie explicitement cette décision.

### Recommandation de préparation

Évaluer A et B en premier. Ne pas adopter C par commodité technique. Le choix doit considérer l'expérience d'une famille qui commence sans compte, la récupération après changement d'appareil et l'effort de support en cas de perte du secret invité.

## 5. Contrat de migration invité → famille/profil

Quel que soit le choix d'identité, le rattachement doit être atomique, idempotent et irréversible dans son attribution.

Séquence cible à étudier :
1. Le parent crée/ouvre un compte adulte et authentifie son appareil.
2. Il confirme explicitement le rattachement de l'espace invité à la famille.
3. Le serveur verrouille l'identité invitée et refuse toute seconde migration concurrente.
4. Le serveur crée/associe le profil cible et vérifie les contraintes de nom/niveau selon les règles de profil existantes.
5. Les quiz déjà générés, documents affichables, métadonnées pédagogiques et références nécessaires sont transférés sans changer leur contenu ni perdre leur historique.
6. L'historique de consommation des trois générations est transféré une seule fois ; le rattachement ne recrée pas trois crédits.
7. Les identifiants de génération et clés d'idempotence sont conservés ou reliés par une table de correspondance unique afin qu'un retry après perte de réponse ne duplique pas quiz, quota ou récompense.
8. Le serveur inscrit un lien guest→family/profile, marque l'invité comme migré et révoque les anciens jetons invités selon une politique de transition explicite.
9. Une réponse perdue permet de retrouver le résultat du rattachement sans le rejouer.
10. Après migration, les autres appareils autorisés récupèrent l'état familial par le mécanisme de synchronisation existant.

Ne pas migrer une identité invitée vers un profil si le propriétaire du compte n'a pas confirmé l'action. Ne jamais permettre au client de choisir arbitrairement un `family_id` ou un `profile_id`.

### Points produit à trancher avant implémentation

Les décisions existantes ne précisent pas complètement :
- les trois générations sont-elles offertes par espace invité/appareil, par profil local, ou une seule fois pour le foyer ? La formulation actuelle ne permet pas de choisir arbitrairement ;
- un invité peut-il utiliser plusieurs appareils avant rattachement ? Si oui, par quel mécanisme de récupération ;
- plusieurs profils enfants peuvent-ils exister dans un espace invité, et comment les trois crédits sont-ils répartis ;
- que faire si l'invité est perdu avant rattachement : perte des quiz locaux, export, ou récupération par code ;
- à quel moment le quota du profil rattaché commence-t-il après consommation des trois crédits invités ;
- faut-il permettre plusieurs profils de destination ou une seule migration vers un profil initial.

Ces décisions sont réellement bloquantes pour le contrat de données ; elles ne doivent pas être inventées par l'implémentation.

## 6. Trois contrôles à garder indépendants

### A. Quota pédagogique utilisateur

Règle visible et compréhensible pour le parent :
- invité : trois générations offertes selon le scope restant à décider ;
- profil rattaché : quota par profil et synchronisé serveur ;
- Premium : valeurs à déterminer ultérieurement ;
- quiz déjà publiés et révisions toujours accessibles sans quota ;
- erreurs techniques non débitées.

Le quota est un droit d'usage, pas une mesure de coût réel.

### B. Anti-abus opérationnel

Indépendant du forfait :
- limite de concurrence par identité invitée, profil, famille et fournisseur ;
- fréquence de démarrage et burst limits partagés entre instances ;
- limites de taille, pixels, nombre d'images, prompt et durée ;
- protection contre rotation d'identités et réinstallation abusive, sans fingerprinting invasif ;
- règles distinctes pour invités et comptes, sans baisser les protections de sécurité des enfants ;
- limites IP uniquement comme signal secondaire et avec rétention minimale.

### C. Budget financier interne

Protection de l'exploitant, jamais affichée comme quota enfant :
- enveloppe de coût réservée avant chaque appel fournisseur ;
- coût confirmé selon les données d'usage et tarifs du fournisseur/modèle ;
- coûts estimés conservateurs lorsque l'usage exact est indisponible ;
- état `unknown`/incertain qui conserve une réserve tant que l'appel n'est pas réconcilié ;
- plafond global par période et sous-plafond fournisseur/modèle ;
- disjoncteur qui refuse les nouvelles générations avant appel si l'enveloppe est épuisée ;
- alertes à plusieurs seuils ;
- les quiz existants, révisions et activités locales restent accessibles si le disjoncteur est ouvert.

Le budget interne ne doit pas être libéré simplement parce que le navigateur a annulé sa requête.

## 7. Modèle financier technique à concevoir

Ne pas coder des prix fournisseur en dur dans les routes. Proposer une configuration versionnée de tarifs et une unité monétaire entière (par exemple micros de devise), avec date d'effet et fournisseur/modèle exacts.

Tables/agrégats à évaluer :
- `ai_cost_reservations` : une réservation par generationId, montant prudent réservé, devise, modèle, état ;
- `ai_provider_usage` : événements d'usage réconciliés, tokens entrée/sortie, unités image si facturées, source de mesure, coût réel calculé ;
- `ai_cost_budgets` : plafond par période, coût confirmé, coût réservé, état du disjoncteur ;
- `ai_pricing_versions` : tarif/version, modèle, unité, devise, dates d'effet ;
- agrégats quotidiens sans prompt, image ni contenu scolaire.

Invariants :
- réservation financière atomique avant appel fournisseur ;
- une seule réservation par génération idempotente ;
- aucune double comptabilisation lors d'une reprise ;
- coût réel idempotent et append-only, correction via événement compensatoire ;
- coût incertain garde une réserve conservatrice ;
- aucun coût calculé à partir d'un prix envoyé par le client ;
- une génération publiée ne peut pas être annulée du registre de coût par suppression du localStorage ;
- le budget doit être partagé entre toutes les instances backend, pas seulement une variable mémoire ;
- si le fournisseur ne retourne pas l'usage exact, marquer explicitement estimation et méthode.

M168 classe certains timeouts/5xx comme `failed_retryable`. M170 doit définir comment une réservation de coût survit à ces états : un statut utilisateur retryable ne signifie pas automatiquement que l'appel fournisseur n'a rien coûté.

## 8. Plan de mesure avant choix des nombres

Aucune valeur Premium, prix d'abonnement ni plafond de dépenses ne doit être inventé à ce stade.

Avant tout appel réel, il faut une autorisation explicite précisant :
- fournisseur et modèle exacts ;
- projet/compte de facturation ;
- nombre maximal d'appels et retries ;
- corpus de test sans données personnelles ;
- plafond absolu de dépense ;
- responsable de la configuration des secrets ;
- présence d'un plafond dur fournisseur ou solution prépayée ;
- conditions de rétention, région et usage des données du fournisseur.

Mesurer séparément :
- coût par génération publiée ;
- coût d'une source illisible/inutilisable ;
- coût des erreurs, timeouts et appels incertains ;
- tokens entrée/sortie et unités image ;
- latence médiane et percentiles hauts ;
- retries, taux de sortie inutilisable et distribution par matière/niveau ;
- usage par profil et famille sur une période réaliste ;
- coûts fixes d'hébergement/observabilité.

Calculer ensuite le coût prudent par profil actif et par famille, inclure le percentile haut et les coûts fixes, puis seulement proposer les quotas Premium et le budget global. Les essais simulés n'ont pas besoin de fournisseur ni de secrets.

## 9. Plan de développement futur proposé

À planifier après clôture de M169 et arbitrages de scope :
1. M170-A : décision identité invitée et scope des trois crédits ; ADR et modèle de menace.
2. M170-B : implémentation identité invitée et parcours local→génération, avec tests d'isolation, expiration, révocation et anti-reset.
3. M170-C : migration atomique invité→compte/famille/profil et reprise multi-appareil.
4. M171 : budget interne fournisseur, réservation de coût, réconciliation, disjoncteur et observabilité.
5. Campagne de mesure réelle uniquement après autorisation de dépense et validation fournisseur.
6. Décision commerciale ultérieure sur quotas Premium/prix, fondée sur mesures.

Les étapes peuvent être regroupées si le code réel le permet, mais identité/migration et budget ne doivent pas être mélangés dans une seule migration risquée sans tests indépendants.

## 10. Tests obligatoires à prévoir

### Identité invitée
- création idempotente et renouvellement du jeton ;
- stockage local sans secret brut côté serveur ;
- token forgé, expiré, révoqué, rejoué ou volé ;
- perte du stockage, réinstallation, changement appareil ;
- limites d'abus et de concurrence ;
- isolement entre invités ;
- refus d'accès à une famille/profil tiers ;
- aucune réinitialisation du compteur par nouveau token sans preuve d'une nouvelle identité autorisée.

### Migration
- transfert atomique quiz/documents/usage ;
- perte de réponse HTTP et retry idempotent ;
- deux migrations simultanées ;
- invitation déjà migrée ou révoquée ;
- destination familiale non autorisée ;
- historique pédagogique et identifiants préservés ;
- aucune duplication de crédit gratuit ;
- session et appareil correctement ré-enrôlés.

### Budget
- dernière enveloppe réservée simultanément par deux demandes ;
- appel non lancé si plafond déjà atteint ;
- coût confirmé une seule fois ;
- timeout/annulation/5xx avec coût incertain ;
- réconciliation après redémarrage ;
- coût fournisseur inconnu conserve la réserve ;
- budget épuisé bloque seulement nouvelles générations ;
- aucune fuite de données personnelles dans les agrégats et logs.

## 11. Gouvernance et limites

- Aucun code applicatif modifié dans cette préparation.
- Aucun appel IA réel, secret fournisseur, mesure réelle ou dépense.
- Aucun montant, quota Premium ou période commerciale décidé.
- Ne pas modifier M169 ni attendre de M169 qu'elle résolve l'identité invitée.
- Toute création de branche de développement future doit partir du HEAD réellement accepté après M169.
- Aucun merge, PR, déploiement, changement d'hébergement ou suppression de données sans autorisation explicite.
- Distinguer strictement décision produit, architecture spécifiée, code implémenté et tests réussis.

## 12. Synthèse

M168 a fiabilisé la génération pour les identités familiales déjà authentifiées. Il ne livre pas le parcours des trois générations invitées, car le backend actuel exige Supabase Auth, famille, session et appareil enrôlé.

La prochaine vraie décision d'architecture est l'identité anonyme et sa migration atomique vers le compte adulte. Le quota pédagogique ne doit pas être confondu avec le budget fournisseur : ce dernier doit réserver et réconcilier un coût même lorsque l'utilisateur n'est pas débité.

Les deux sujets sont préparables sans gêner M169. Les nombres commerciaux et toute dépense réelle restent volontairement hors périmètre.
