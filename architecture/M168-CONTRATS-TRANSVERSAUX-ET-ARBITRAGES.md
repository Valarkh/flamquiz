# M168 — Contrats transversaux, incohérences et arbitrages de cohérence

Statut : revue documentaire préparatoire ; aucune implémentation ni modification de décision produit existante.
Base de comparaison : documents M168 présents sur `prep/m168-ai-quality-20261228`, code observé M166. À revalider sur le HEAD M167 accepté avant lancement de M168.

## 1. Verdict

Les documents M168 couvrent des risques complémentaires et ne présentent pas de contradiction fondamentale sur les objectifs. Plusieurs contrats doivent toutefois être harmonisés avant de les confier à l'implémentation. Ce document fixe un vocabulaire commun proposé et identifie les décisions qui restent réellement ouvertes.

Priorités de cohérence :
1. unifier les états d'une génération IA ;
2. distinguer quota utilisateur, réservation de quota et coût fournisseur ;
3. clarifier la signification de `retryable` et interdire tout retry automatique non autorisé ;
4. distinguer récupération d'une opération existante et nouvel appel fournisseur ;
5. préciser le périmètre de l'empreinte idempotente sans conserver les photos ;
6. séparer métriques opérationnelles, journaux de diagnostic et corpus pédagogique.

## 2. Machine à états canonique proposée

Les documents utilisent aujourd'hui deux ensembles d'états légèrement différents :
- contrat idempotence : `accepted`, `in_progress`, `completed`, `unusable_source`, `failed_retryable`, `failed_final` ;
- modèle quota : `reserved`, `running`, `succeeded`, `unusable_source`, `failed`, `cancelled`, `unknown`.

Ne pas implémenter deux machines à états concurrentes. Adopter une seule machine persistée :

| État canonique | Signification | Appel fournisseur possible ? | Quiz publié ? |
|---|---|---:|---:|
| `accepted` | Demande enregistrée et réservations atomiques effectuées | Pas encore | Non |
| `running` | Un worker détient le traitement de cette génération | Oui / en cours | Non |
| `completed` | Quiz validé, publié et résultat récupérable | Non | Oui |
| `unusable_source` | Source non exploitable, résultat métier définitif | Non | Non |
| `failed_retryable` | Échec classé temporaire ; reprise explicite autorisée sous conditions | Non, jusqu'à reprise | Non |
| `failed_final` | Erreur définitive nécessitant une nouvelle intention ou une nouvelle photo | Non | Non |
| `outcome_unknown` | Résultat fournisseur ou publication incertain après coupure/crash | Inconnu | Inconnu jusqu'à réconciliation |

Règles :
- `accepted` correspond à la réservation durable réussie ; il n'est pas nécessaire de conserver un état `reserved` séparé si la transaction crée atomiquement la ligne et ses réservations.
- `running` ne peut avoir qu'un propriétaire actif par `generationId`, protégé par transaction/lease ou mécanisme équivalent.
- `completed` signifie publication durable et récupération possible, pas simplement réponse positive du fournisseur.
- `outcome_unknown` conserve les réservations financières prudentes et bloque un nouvel appel fournisseur tant que la réconciliation n'a pas conclu.
- `failed_retryable` n'autorise pas un retry automatique. Il signifie qu'une action de reprise est possible selon les règles de coût et de clé.
- `unusable_source` est une issue pédagogique, pas une panne fournisseur.
- Les états terminaux ne doivent pas être réouverts implicitement ; une nouvelle intention utilisateur crée un nouveau `generationId`.

Le code peut utiliser un statut interne supplémentaire pour les leases ou l'archivage, mais l'API et les documents doivent conserver cette taxonomie stable.

## 3. Idempotence et empreinte sans conservation des photos

- Clé unique : `(family_id, profile_id, generation_id)` pour les comptes familiaux.
- Le parcours invité pré-compte doit avoir un scope d'identité serveur distinct et durable, défini par M167/architecture d'identité ; ne pas inventer une identité à partir du seul stockage local.
- Empreinte : calculée sur une représentation canonique du prompt utile, du niveau autoritaire serveur, des paramètres de génération et des octets d'image normalisés dans un ordre défini.
- Les octets, data URLs, images, miniatures, prompts bruts et sorties brutes ne sont pas persistés dans le registre d'idempotence.
- Enregistrer uniquement le hash, les métadonnées minimales, l'état, les timestamps, les compteurs, l'usage/coût et la référence du quiz publié.
- La comparaison de même clé + même empreinte retourne état/résultat ; même clé + empreinte différente renvoie conflit et zéro nouvel appel.
- La politique de hash doit éviter d'exposer l'empreinte dans des logs publics. L'empreinte n'est pas une anonymisation des données et doit être protégée comme donnée technique liée à une demande familiale.
- Si l'image est réencodée côté client ou serveur, la règle de canonicalisation doit être stable et versionnée. Un changement de version de traitement ne doit pas rendre une reprise de la même intention faussement conflictuelle.

## 4. Quota utilisateur vs coût fournisseur

Ne pas confondre trois compteurs :

1. **Quota pédagogique** : unités de génération que la famille/profil a effectivement consommées.
2. **Réservation de quota** : protection temporaire contre les demandes simultanées qui pourraient dépasser le solde.
3. **Budget fournisseur** : exposition financière réelle ou estimée, y compris les appels échoués, sources inutilisables, retries et opérations incertaines.

Règles communes proposées :
- Réserver quota et enveloppe de coût avant l'appel fournisseur dans une transaction cohérente.
- Une seule réservation de quota est associée à un `generationId`.
- Débiter le quota utilisateur uniquement lorsque le quiz est validé et publié durablement, conformément à la décision « les erreurs techniques ne consomment pas ».
- Une source inutilisable ne débite pas le quota utilisateur, mais tout coût fournisseur réellement engagé est imputé au budget interne.
- Une erreur technique ou un timeout ne débite pas le quota utilisateur. Si le fournisseur a peut-être facturé, garder une réservation financière jusqu'à réconciliation ; ne pas rembourser fictivement le budget interne.
- Un résultat IA reçu mais publication non confirmée reste récupérable ou en `outcome_unknown` ; ne pas débiter quota avant publication durable.
- Le quota réservé doit être pris en compte dans les contrôles de concurrence, même avant le débit final.
- Les limites anti-abus/rate-limit restent actives même quand le quota n'est pas débité, afin qu'une répétition de photos inutilisables ne crée pas une charge illimitée.
- Le plafond financier global peut refuser une nouvelle génération même si le quota utilisateur est disponible. Les quiz existants restent jouables.

Le traitement précis du quota invité des trois générations initiales doit être défini à partir du parcours M167 et des décisions existantes, pas résolu par un compteur local réinitialisable.

## 5. Retry, `retryable` et récupération

Clarification normative proposée :
- `retryable` indique qu'une action ultérieure est autorisée selon l'état serveur ; il ne demande jamais au client de relancer automatiquement.
- Aucun retry automatique côté navigateur.
- Une action « Réessayer » pour `failed_retryable` doit réutiliser le même `generationId` uniquement si le backend confirme que la tentative précédente est définitivement non active et que la reprise ne risque pas de doubler un appel facturable.
- Pour `outcome_unknown`, seule une récupération/réconciliation est autorisée ; pas de nouvel appel fournisseur.
- Un retry fournisseur technique ne peut exister que s'il est explicitement borné, compté dans le coût et sûr selon le fournisseur et le contrat d'idempotence. Par défaut : zéro retry automatique.
- HTTP 429 : conserver `Retry-After` valide et borné dans les métadonnées de réponse ; l'interface peut proposer une reprise manuelle après le délai, sans timer ou appel automatique.
- HTTP 5xx, réseau, timeout : classer l'issue comme certaine ou incertaine ; ne pas classer automatiquement tous les cas en `failed_retryable`.
- Le bouton « Réessayer » doit différencier une récupération d'opération et une nouvelle génération. Le parent ne doit pas être amené à payer deux fois par ambiguïté d'interface.

## 6. Codes d'erreur et responsabilité des couches

La matrice UI observe que le backend M166 émet actuellement `AI_PROVIDER_ERROR` pour 429/5xx, tandis que les propositions M168 prévoient des codes plus précis. Harmonisation proposée :

- Backend : propriétaire du code canonique, du statut HTTP et de la classification certaine/incertaine.
- Runtime API client : transporte le code, statut, `retryable`, `Retry-After` borné et identifiant d'opération sans le renommer.
- Adaptateur legacy : pont technique seulement ; pas de taxonomie concurrente.
- UI enfant : traduction des codes canoniques en messages rassurants et actionnables.
- UI parent : informations supplémentaires utiles, sans prompt, image, réponse brute ni détails secrets fournisseur.

Codes canoniques recommandés :
- `AI_PROVIDER_NOT_CONFIGURED`
- `AI_SOURCE_UNUSABLE`
- `AI_IMAGE_INVALID`
- `AI_IMAGE_TOO_LARGE`
- `AI_PROVIDER_RATE_LIMITED`
- `AI_PROVIDER_UNAVAILABLE`
- `AI_PROVIDER_TIMEOUT`
- `AI_RESPONSE_INVALID`
- `AI_QUIZ_INVALID`
- `AI_GENERATION_IN_PROGRESS`
- `AI_GENERATION_KEY_CONFLICT`
- `AI_GENERATION_OUTCOME_UNKNOWN`
- `AI_GENERATION_CAPACITY_EXCEEDED`
- `AI_BUDGET_EXHAUSTED`
- `NETWORK_UNAVAILABLE`

Ces noms sont un contrat cible, pas des codes déjà implémentés. Ne pas exposer les messages techniques bruts du fournisseur.

## 7. Coupe-circuit, quotas et concurrence

- Le coupe-circuit mesure la santé fournisseur, pas les erreurs de validation, les sources illisibles, les erreurs de session ou les refus de quota.
- Le rate-limit famille/profil, le plafond global financier et le coupe-circuit sont des contrôles indépendants.
- La réservation de quota/coût est atomique et antérieure à l'appel externe.
- La limite de concurrence doit être libérée sur toutes les issues, mais pas si une opération reste réellement active/à réconcilier.
- Une limite mémoire par instance ne garantit pas un plafond global en multi-instance. Avant choix technique, vérifier le nombre d'instances et les capacités transactionnelles disponibles ; éviter un service distribué additionnel non justifié.
- Un circuit ouvert refuse les nouvelles générations, mais permet la récupération d'une opération déjà `completed` et l'accès à tous les quiz existants.

## 8. Confidentialité, logs et corpus pédagogique

Trois usages de données doivent être séparés :
- **Production** : les images et prompts sont temporaires, pas de stockage métier, pas de logs de contenu.
- **Mesure opérationnelle** : identifiant d'opération, horodatages, modèle, taille/type image, statut, latence, usage/coût et codes normalisés ; pas de photos, prompt brut, transcription ou réponse complète.
- **Corpus d'évaluation** : documents synthétiques ou sous licence, annotations humaines, sorties nécessaires à la notation dans un espace test à accès restreint et rétention définie. Pas de photo personnelle d'enfant ou donnée famille.

La conservation temporaire d'une sortie brute pour évaluation ne doit jamais être confondue avec la télémétrie de production. Les conditions fournisseur et la rétention effective restent à vérifier avant tout essai réel.

## 9. Qualité pédagogique et échecs techniques

- Le parseur/schema valide la structure, mais ne prouve pas l'exactitude pédagogique.
- Une sortie JSON invalide ou un quiz ne respectant pas le schéma devient `failed_final` ou `failed_retryable` selon décision explicite ; ne jamais publier une sortie partielle.
- Une source lisible mais ambiguë peut être refusée prudemment ; ce refus doit être mesuré séparément d'une panne technique.
- Les seuils de qualité proposés sur 24 cas sont des seuils de revue pilote, non une preuve statistique. Les critères éliminatoires (invention, mauvaise réponse, ambiguïté majeure, données personnelles) restent indépendants de la moyenne.
- Un second passage IA ou une réparation automatique n'est pas activé par défaut : mesurer son gain pédagogique, son taux d'échec, sa latence et son coût avant décision.

## 10. Points bloquants à vérifier après M167

1. Parcours invité des trois générations : identité stable, anti-réinitialisation, transfert atomique à l'inscription/rattachement.
2. Flux photo exact dans le nouveau parcours visuel : sélection, preview, redimensionnement, métadonnées, annulation et cache.
3. Contrat réel du fournisseur configuré : rétention, entraînement, région, sous-traitants, prix et support d'annulation/idempotence.
4. Infrastructure réelle : nombre d'instances, reverse proxy, logs, APM, caches, limites de corps et sauvegardes.
5. Contrat de suppression famille/profil et expiration des sauvegardes.
6. Politique de quota en cas d'échec source inutilisable et procédure anti-abus correspondante.
7. Délai, TTL des clés, lease/worker et réconciliation d'une opération `outcome_unknown`.
8. Budget maximal, coût réservé par demande, réserve pour coûts différés et procédure de réouverture.
9. Validation des messages et actions de reprise dans le shell et dans l'iframe historique.

Aucun de ces points ne doit être considéré résolu par la seule présence de ces documents.

## 11. Ordre de mise en œuvre proposé pour M168

1. Revalidation sur HEAD M167 et confirmation du parcours invité.
2. Contrat canonique generationId, empreinte, états durables et récupération.
3. Réservation transactionnelle quota/coût et protections anti-concurrence.
4. Timeout/annulation serveur, classification d'erreurs et mapping UI.
5. Confidentialité du flux image, logs, paramètres fournisseur et contrôles de rétention.
6. Tests L1/L2/L3 simulés : idempotence, perte réponse, redémarrage, limites, erreurs, pannes, absence de fuite.
7. Corpus pédagogique synthétique et annotation.
8. Mesure réelle fournisseur uniquement après décision explicite, plafond de dépense et validation contractuelle.
9. Ajustement des quotas Premium et budgets après mesures ; aucune valeur arbitraire avant.

État : **PREPARED**. Ce document harmonise les contrats de conception. Il ne modifie aucune décision existante et ne prouve aucune implémentation, conformité, performance ou mesure réelle.
