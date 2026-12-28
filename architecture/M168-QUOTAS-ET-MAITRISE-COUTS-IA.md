# M168 — Quotas, limites de consommation et maîtrise des coûts IA

Statut : préparation architecturale documentaire, fondée sur le code observé au HEAD M166 et les décisions produit existantes. Aucun code applicatif ni migration modifiés ; aucun appel fournisseur réel.
Branche : `prep/m168-ai-quality-20261228`.
Référence de code : branche `feature/m166-e2e-integrated-20261228`, HEAD `608a273d394f72923bbf3b2a1b57ad05e5881a63` (à revalider après acceptation de M167).

## 1. Décisions produit déjà acquises — à ne pas rediscuter

Les décisions et documents produit posent déjà les règles suivantes :

- Le quota porte uniquement sur les nouvelles générations IA.
- Les quiz existants, révisions, résultats, exercices et leçons restent accessibles sans quota IA.
- Le quota est individualisé par profil enfant et synchronisé côté serveur.
- Trois générations sont offertes avant le rattachement à un compte adulte.
- Une panne ou erreur technique de génération ne consomme pas le quota utilisateur.
- Les protections de sécurité sont identiques en gratuit et Premium.
- Les valeurs définitives des quotas Premium, prix et modalités restent en attente de mesures de coûts.

Références : `docs/DECISIONS.md`, `docs/VISION.md`, `docs/FONCTIONNALITES.md`. Cette préparation ne fixe donc aucun nombre Premium, prix, ni budget monétaire arbitraire.

## 2. État observé dans le code

Sur le code consulté :

- `POST /profiles/:id/ai/quiz` authentifie une famille et un profil, puis appelle directement `generateQuiz`.
- Aucun contrôle de quota familial ou profil n'est exécuté avant cet appel.
- Aucune réservation de consommation, aucun registre durable des générations IA et aucune réconciliation de coût fournisseur ne sont visibles dans ce parcours.
- Les `metrics` du serveur sont des compteurs en mémoire de requêtes/complétions/erreurs ; ils ne résistent pas au redémarrage, ne sont pas ventilés par famille et ne constituent pas une limite.
- La route accepte un corps jusqu'à 18 Mio ; le parseur IA limite chaque image décodée à 4 Mio et le nombre d'images à trois.
- Le verrou local du jeu contre le double-clic ne protège pas deux onglets, appareils, retries après perte de réponse ni appels directs.
- L'authentification actuelle de cette route impose un profil familial. Le parcours des trois générations avant rattachement à un compte adulte n'est donc pas démontré par cette route ; il faudra vérifier le parcours invité historique et concevoir un identifiant invité pseudonyme, limité et migrable sans créer une faille d'abus.

Conclusion : absence de protection durable confirmée dans la route consultée ; cela ne prouve pas qu'aucune limite n'existe chez le fournisseur ou l'infrastructure d'hébergement.

## 3. Séparer trois mécanismes qui ne doivent pas être confondus

### A. Quota pédagogique visible par la famille

C'est la règle produit : combien de nouvelles générations un profil peut encore demander sur sa période et selon son offre.

- Compteur serveur, jamais calculé comme autorité dans le navigateur.
- Scope primaire : profil ; rattachement à la famille et au compte adulte pour les droits.
- La synchronisation multi-appareils lit la même source serveur.
- Les échecs techniques ne débitent pas le quota.
- Une génération déjà créée reste accessible et jouable même si le quota est épuisé.
- Le parent, et non l'enfant, voit le quota restant, la période de renouvellement et les possibilités liées à l'offre.

### B. Limitation anti-abus / débit

Elle protège le service indépendamment du forfait :

- limite de demandes simultanées par profil et famille ;
- fréquence de démarrage par profil, famille, appareil et, en dernier recours, origine réseau ;
- taille maximale du corps, nombre et taille des images, longueur du prompt ;
- protection contre les retries rapides et demandes parallèles ;
- limites appliquées côté serveur et partagées entre toutes les instances.

Les limites IP ne doivent pas être le seul mécanisme : plusieurs familles peuvent partager une adresse et un utilisateur peut changer de réseau. Elles sont un signal secondaire, avec prudence et sans conservation excessive.

### C. Plafond financier interne

Il protège l'exploitant contre un pic d'utilisation, un bug ou un abus qui passerait les quotas individuels.

- Budget maximal configurable par période pour l'ensemble du service.
- Sous-plafonds par fournisseur et modèle, avec seuils d'alerte.
- Disjoncteur serveur qui refuse les nouvelles générations lorsque le budget réservé/consommé atteint le plafond.
- Les quiz déjà publiés et les activités pédagogiques ne sont jamais bloqués par ce disjoncteur.
- Le plafond fournisseur (si le prestataire le propose) doit être configuré en complément ; le plafond applicatif seul ne peut pas empêcher une dépense déjà engagée ou une facturation retardée.

## 4. Contrat de comptabilisation recommandé

Ne pas débiter au clic. Utiliser un cycle transactionnel explicite :

1. Authentifier le compte, le profil et l'appareil.
2. Valider les paramètres et les images sans appeler le fournisseur.
3. Vérifier la clé d'idempotence et l'empreinte de requête.
4. Dans une transaction SQL : verrouiller le compteur de quota du profil, vérifier le quota, vérifier les limites de concurrence et réserver une unité de quota ainsi qu'une enveloppe de coût maximale.
5. Enregistrer une génération durable avec état `reserved`, puis passer à `running`.
6. Appeler le fournisseur avec timeout et annulation serveur.
7. Valider intégralement la sortie ; publier une version immuable uniquement si elle est exploitable.
8. Finaliser le registre et réconcilier la réservation financière avec l'usage réel rapporté par le fournisseur.
9. Rendre le résultat récupérable avec le même identifiant de génération, même si la réponse HTTP initiale a été perdue.

### Quand consommer le quota utilisateur ?

Règle proposée à valider avant implémentation :

- Validation locale/serveur refusée avant appel fournisseur : aucun débit.
- Panne technique fournisseur, timeout avant résultat exploitable, erreur interne ou annulation confirmée avant exécution facturable : aucun débit utilisateur ; libérer la réservation.
- Résultat complet et quiz publié : débiter une unité.
- Source illisible ou sortie IA inutilisable : ne pas débiter le quota utilisateur conformément à l'esprit de la règle « une erreur technique ne consomme pas » et à l'expérience familiale ; enregistrer néanmoins le coût réel fournisseur dans le budget interne. Appliquer une limite anti-abus distincte pour éviter les répétitions massives de photos inutilisables.
- Résultat fournisseur obtenu mais publication échouée : ne pas débiter le quota utilisateur tant que le quiz n'est pas publié ; garder l'opération récupérable et réconcilier le coût fournisseur.

Une annulation navigateur ne prouve pas que le fournisseur a arrêté le traitement. Ne libérer ni la réservation financière ni le verrou de génération avant que le serveur sache si l'appel a été interrompu ou terminé. En cas d'état incertain, conserver une réservation conservatrice puis la réconcilier par statut fournisseur ou expiration contrôlée.

## 5. Données persistantes proposées

Le modèle exact dépendra du schéma M167/M168 final, mais il faut séparer au minimum :

### `ai_generation_requests` — journal d'idempotence et d'exécution

Champs proposés :

- `generation_id` : identifiant opaque UUID créé côté client pour une intention unique ;
- `family_id`, `profile_id` : scopes serveur authentifiés ;
- `request_hash` : empreinte du contenu utile, sans stocker les images ni le prompt brut ;
- `status` : `reserved`, `running`, `succeeded`, `unusable_source`, `failed`, `cancelled`, `unknown` ;
- `provider`, `model` : identifiants opérationnels ;
- `quota_debited` : booléen serveur ;
- `reserved_cost_micros`, `actual_cost_micros` : valeurs entières dans une unité monétaire explicite ;
- `input_tokens`, `output_tokens`, `image_count`, `input_bytes` si le fournisseur les retourne ou si ces mesures sont nécessaires ;
- `created_at`, `started_at`, `finished_at`, `reconciled_at`.

Contrainte unique sur `(family_id, profile_id, generation_id)`. Même clé + même empreinte retourne l'état ou le résultat existant ; même clé + empreinte différente retourne un conflit. Ne jamais journaliser clé fournisseur, image, prompt complet, réponses générées ou données scolaires détaillées.

### `profile_ai_quotas` — droits et consommation

- clé par `family_id, profile_id` ;
- identifiant de période et dates de début/fin ;
- quota autorisé et unités débitées ;
- offre/entitlement calculé côté serveur ;
- version de règle appliquée pour audit et migrations.

Le solde est dérivé de limites serveur moins unités effectivement débitées. Les réservations concurrentes doivent également être prises en compte afin que deux appareils ne puissent pas dépasser le quota avant la finalisation.

### `ai_cost_budgets` et agrégats

- période, fournisseur, modèle, devise ;
- plafond configuré, coût réservé, coût confirmé ;
- seuils d'alerte et état du disjoncteur ;
- agrégation sans contenu personnel.

Les agrégats doivent être mis à jour atomiquement avec une réservation ; ne pas se contenter d'additionner des logs asynchrones après coup.

## 6. Offres et compte invité

- Les trois générations gratuites avant rattachement à un compte adulte sont une décision existante. Il faut préserver ce parcours sans permettre de réinitialiser le compteur en supprimant le stockage local ou en changeant d'appareil.
- Un compteur invité purement local serait trivial à contourner. Prévoir un jeton invité opaque, signé et limité, avec compteur serveur et mécanisme de migration vers le compte adulte.
- À la liaison, transférer l'historique de consommation invité une seule fois, de façon atomique et idempotente ; ne jamais recréer trois générations gratuites pour chaque profil/appareil.
- Après rattachement, le quota reste par profil et synchronisé côté serveur.
- Les valeurs Premium ne sont pas fixées ici : les déterminer après mesure du coût réel moyen et du percentile haut par génération, du nombre de profils par famille, de l'usage mensuel et de la marge de sécurité.
- Toute future formule commerciale doit être gérée par un droit d'accès serveur vérifié, jamais par un booléen Premium envoyé par le client.

Point à confirmer après lecture du parcours invité M167 : comment l'application permet actuellement de générer avant la création/connexion d'un compte, et où réside la source de vérité de ce compteur.

## 7. Protection de l'appel fournisseur et maîtrise des tokens

- Timeout total explicite, distinct des délais de connexion et de lecture si le client HTTP le permet.
- `AbortSignal` serveur propagé au fetch fournisseur ; écouter la fermeture/déconnexion HTTP, mais conserver un état d'exécution fiable.
- Nombre maximum de tokens de sortie configuré par modèle ; ne pas accepter ce paramètre depuis le client.
- Limite d'entrée sur le prompt, les octets et dimensions/pixels des images ; vérifier/décoder réellement les images et refuser les fichiers malformés avant appel.
- Pas de retry automatique non borné. Les retries éventuels doivent être limités, comptabilisés et ne pas lancer deux appels simultanés.
- Ne pas faire de fallback automatique vers un modèle plus cher sans plafond et règle explicite.
- Collecter les usages facturés du fournisseur quand ils existent ; si l'usage est absent, enregistrer une estimation conservatrice et marquer sa qualité.
- Clés API côté serveur uniquement, rotation et permissions minimales.
- Les erreurs 429, 5xx, timeout et contenu invalide doivent avoir des codes stables et ne jamais déclencher une boucle côté interface.

## 8. Scénarios de test obligatoires sans fournisseur payant

Fournisseur simulé, horloge contrôlée et base PostgreSQL réelle en CI :

1. Quota profil disponible : réservation unique, génération réussie, un débit.
2. Quota épuisé : refus avant tout appel fournisseur, aucune dépense.
3. Deux appareils réservent simultanément la dernière unité : une seule réservation acceptée.
4. Deux requêtes identiques avec même `generationId` : un seul appel fournisseur, une publication.
5. Même `generationId` avec contenu différent : conflit, aucun second appel.
6. Échec de validation image/prompt : aucun débit, aucun appel.
7. 429, 5xx, timeout et erreur JSON : quota utilisateur non débité, réservation libérée ou mise en état incertain selon preuve d'exécution.
8. Source inutilisable : zéro publication et zéro débit famille ; coût interne comptabilisé.
9. Publication échouée après résultat fournisseur : reprise sans nouvel appel fournisseur.
10. Perte de réponse HTTP après publication : récupération du quiz existant sans nouvelle facturation.
11. Plusieurs profils d'une famille : compteurs séparés, plafond familial/global correctement appliqué.
12. Deux familles distinctes : aucune fuite ni partage de quota.
13. Redémarrage backend entre réservation et finalisation : reprise/réconciliation sans double appel.
14. Budget global épuisé : génération refusée avant appel ; quiz déjà enregistrés restent jouables.
15. Migration invité vers compte : compteur transféré exactement une fois.
16. Manipulation client du niveau, du plan, du quota ou du coût : ignorée et non autoritaire.
17. Annulation client pendant appel : statut serveur cohérent ; aucun faux remboursement si l'appel fournisseur a déjà été facturé.
18. Vérifier qu'aucun log ne contient photo, prompt brut, clé ou réponse IA complète.

## 9. Mesures nécessaires avant de fixer les nombres

Collecter sur des tests contrôlés et, plus tard, une bêta privée :

- coût réel par génération réussie, par source inutilisable et par erreur ;
- distribution tokens entrée/sortie, nombre/taille des images ;
- temps médian et percentile haut de génération ;
- fréquence de retry et taux de génération inutilisable ;
- générations par profil et par famille sur une période ;
- coût par modèle et comparaison des alternatives ;
- coûts fixes d'hébergement, observabilité et stockage.

Calculer ensuite le coût unitaire prudent avec le percentile haut pertinent, ajouter les coûts fixes répartis, puis fixer les quotas gratuits/Premium et le plafond global avec marge de sécurité. Les prix/quota ne doivent pas être décidés à partir d'une moyenne seule.

## 10. Ordre d'implémentation recommandé après M167

1. Confirmer le parcours invité et le point d'entrée de génération dans le HEAD M167.
2. Ajouter registre d'idempotence et réservation durable, sans changer l'UX ni le contrat du quiz.
3. Ajouter quota par profil et synchronisation multi-appareils.
4. Ajouter limite de concurrence et rate-limit partagé.
5. Ajouter budget fournisseur, réconciliation des coûts et disjoncteur global.
6. Propager timeout/annulation serveur et reprise d'état.
7. Ajouter supervision parentale agrégée, sans exposer de détails techniques à l'enfant.
8. Exécuter L1, L2, L3 réels puis les scénarios combinés ; aucun appel IA réel sans fournisseur/modèle/plafond de dépense explicitement autorisés.

## 11. Limites et statut

Cette préparation ne constitue ni une implémentation, ni une migration de base, ni une mesure de coût réel. Les trois générations invitées et le quota par profil sont des règles produit déjà décidées ; les seuils Premium, budgets monétaires, périodes, stratégie de comptabilisation des sources inutilisables et détails du parcours invité restent à confirmer avant développement. Revalider tous les contrats et chemins sur le HEAD M167 accepté.
