# P9 — Parcours d'effacement : périmètres, autorisations et preuves

**Statut :** conception préparatoire à valider juridiquement et produit. Ce document ne constitue pas un avis juridique.
**Base technique examinée :** M170-B2 @ `2666946c542a81276b6096ad18841b6eaf27705e`.
**Aucun code, migration, suppression réelle ou changement distant n'est autorisé par ce document.**

## 1. Objectif et principes non négociables

Le parcours doit permettre de répondre à une demande d'effacement sans supprimer les données d'une autre famille ou d'un autre enfant, sans laisser croire qu'une suppression est complète alors que des copies subsistent, et sans détruire par erreur des éléments faisant l'objet d'une obligation légale de conservation.

Principes proposés :
- vérifier l'identité et la qualité de la personne qui formule la demande de manière proportionnée ;
- identifier précisément le compte, l'espace, le profil et les traitements concernés ;
- appliquer une suppression ciblée, idempotente et traçable ;
- propager l'instruction aux destinataires et sous-traitants concernés ;
- distinguer base active, journaux, archives, sauvegardes et données légalement conservées ;
- fournir une confirmation exacte : supprimé, en attente d'effacement automatique des sauvegardes, ou conservé avec motif et échéance ;
- ne jamais promettre une suppression instantanée de toutes les copies si le prestataire a un cycle de sauvegarde documenté.

Le droit à l'effacement n'est pas absolu : les exceptions prévues par l'article 17 RGPD doivent être examinées au cas par cas. Une conservation exceptionnelle doit être limitée aux données strictement nécessaires et à la durée justifiée.

## 2. Quatre parcours distincts

### A. Suppression d'un profil enfant

**Déclencheur :** demande valable concernant un seul profil, lorsque le modèle de compte permet plusieurs profils.

Périmètre à supprimer :
- profil et paramètres (pseudonyme, niveau, avatar/couleur) ;
- quiz et versions appartenant à ce profil ;
- tentatives, résultats, récompenses et progression ;
- documents de profil et projections ;
- sessions et états de reprise associés ;
- générations IA et allocations/compteurs de crédits attachés à ce profil ;
- données locales synchronisées concernant ce profil, selon le mécanisme de révocation/effacement.

À préserver :
- autres profils de la famille ;
- compte adulte et appareils utilisés par les autres profils, sous réserve de révoquer seulement les sessions du profil supprimé si le modèle le permet ;
- données de sécurité strictement nécessaires à un incident ou à une obligation, dans un espace séparé avec durée propre.

**Risque technique identifié :** certaines tables sont en cascade depuis `profiles`, mais la suppression d'un profil doit être vérifiée sur l'ensemble des FK. Les tables `attempts`, `reward_events`, `receipts`, `conflicts` ne doivent pas être supposées toutes supprimées par une cascade directe ; leurs relations transitives et contraintes doivent être testées sur le schéma final.

### B. Suppression d'un espace invité

**Déclencheur :** demande d'effacement de l'espace invité entier ou suppression demandée par son utilisateur légitime après vérification proportionnée.

Périmètre :
- identité Auth anonyme et liens d'identité invités ;
- famille/profil uniques de l'espace invité ;
- quiz, progression, tentatives, récompenses, documents et sessions ;
- registre de génération et allocation de crédits ;
- appareils enrôlés et sessions associées ;
- données locales connues de l'application, dans la mesure techniquement possible.

À préserver uniquement si base légale et finalité distinctes sont validées :
- preuve minimale d'une demande ou d'une opération d'effacement ;
- traces de sécurité strictement nécessaires, pseudonymisées et à durée bornée.

**Attention :** supprimer l'utilisateur Auth peut déclencher des cascades SQL sur `families` et leurs descendants. L'opération doit être orchestrée, précédée d'une vérification de propriété et suivie d'un contrôle des tables restantes. Elle ne doit pas servir de raccourci sans audit de toutes les FK.

### C. Suppression d'un compte adulte

Ce parcours est plus complexe et ne doit pas être assimilé à la suppression d'un seul profil.

Étapes proposées :
1. authentifier à nouveau le titulaire du compte ;
2. afficher les conséquences sur tous les profils et espaces rattachés ;
3. proposer avant confirmation un export des données lorsque cela est demandé ou utile ;
4. identifier tous les espaces invités rattachés, appareils, sessions, profils et données pédagogiques ;
5. supprimer ou dissocier les données selon le périmètre et les obligations validés ;
6. révoquer sessions et appareils ;
7. supprimer l'identité Auth seulement après réussite des opérations dépendantes, ou dans une transaction/orchestration récupérable ;
8. confirmer les éventuelles exceptions de conservation.

Un compte adulte ne doit pas pouvoir effacer les données d'une famille qui ne lui appartient pas. Une ancienne identité invitée convertie/rattachée doit suivre le périmètre du compte désormais responsable, conformément aux décisions M170.

### D. Retrait des données chez les prestataires

Le responsable de traitement doit disposer d'un inventaire des destinataires : hébergement/Auth/base de données, fournisseur IA, observabilité, support, sauvegardes et sous-traitants ultérieurs.

Pour chaque destinataire :
- transmettre une instruction documentée d'effacement ou de limitation ;
- obtenir accusé de réception et échéance annoncée ;
- demander confirmation d'effacement en base active ;
- documenter le délai de purge des sauvegardes et éventuelles obligations légales ;
- conserver la preuve minimale de la demande et du résultat, sans conserver le contenu supprimé.

L'article 19 RGPD prévoit, sous réserve des exceptions applicables, de notifier les destinataires auxquels les données ont été communiquées de l'effacement ou de la rectification. Le sous-traitant doit assister le responsable de traitement pour répondre aux demandes de droits (article 28).

## 3. Machine à états proposée pour une demande

États :
- `received` : demande reçue, date et canal enregistrés ;
- `identity_check` : vérification proportionnée en cours ;
- `scope_review` : périmètre et éventuelles exceptions évalués ;
- `approved` : demande validée et plan de suppression figé ;
- `active_data_deleted` : données supprimées des systèmes actifs ;
- `processors_pending` : prestataires/sous-traitants encore en cours ;
- `backup_expiry_pending` : données absentes des systèmes actifs, mais sauvegardes soumises à une purge automatique documentée ;
- `completed` : toutes les actions requises terminées ou exceptions résiduelles explicitement justifiées et communiquées ;
- `rejected_or_limited` : demande refusée ou limitée avec motif juridique, données concernées et voies de recours.

Le même identifiant de demande rejoué ne doit jamais provoquer une nouvelle suppression dangereuse ni affecter un périmètre différent. Une demande portant sur un compte doit figer les identifiants internes ciblés avant exécution.

## 4. Délais et communication

- Le délai de réponse de principe à une demande de droits est d'un mois à compter de sa réception. Une prolongation dans les conditions du RGPD peut être possible pour les demandes complexes ou nombreuses ; la personne doit en être informée dans le délai initial.
- La confirmation ne doit pas déclarer « tout est supprimé » tant que le responsable ne dispose pas des éléments nécessaires sur les systèmes actifs, les prestataires et le cycle des sauvegardes.
- Si des données doivent être conservées pour une obligation légale ou une exception, communiquer la catégorie, le motif, l'accès restreint et la durée ou le critère de fin.
- Prévoir un canal accessible au parent et une explication compréhensible pour l'enfant. Le canal exact et les règles de représentation doivent être validés juridiquement.

## 5. Contrôles de sécurité avant toute suppression

- Réauthentification adulte pour les opérations de compte adulte et suppression familiale.
- Vérification serveur de l'appartenance de chaque famille/profil à l'identité authentifiée ; ne jamais faire confiance à un identifiant de profil envoyé par le navigateur seul.
- Pour une suppression de profil enfant, vérifier qui est autorisé à agir et le traitement des demandes de l'enfant lui-même.
- Verrouillage / sérialisation des mutations concurrentes et des opérations de rattachement.
- Révocation des sessions/appareils avant ou dans la même orchestration que la suppression des données.
- Transaction atomique lorsque les tables sont dans une même base ; sinon orchestration durable avec reprise, compensation et journal d'étapes.
- Tests négatifs inter-familles et inter-profils.
- Pas de journalisation de contenu de quiz, photos, prompts, tokens ou données personnelles inutiles dans la preuve de suppression.

## 6. Tests synthétiques obligatoires avant implémentation en production

Sur Supabase local jetable uniquement :
1. créer famille A avec deux profils, famille B avec un profil ;
2. alimenter chaque profil avec quiz, tentative, récompense, document, session, génération IA et quota ;
3. supprimer un profil de A : vérifier que l'autre profil A et B restent intacts ;
4. supprimer un espace invité : vérifier disparition de l'identité et de toutes les données rattachées ;
5. convertir/rattacher un invité à un compte adulte puis supprimer le compte : vérifier le périmètre complet et l'absence d'orphelins ;
6. simuler un échec au milieu d'une orchestration multi-système, puis reprendre avec le même request ID ;
7. rejouer la demande terminée : résultat idempotent, aucun effet sur une nouvelle identité ;
8. vérifier les files, documents, sessions, allocations, tables d'audit et références ;
9. simuler un prestataire qui confirme l'effacement actif mais conserve les sauvegardes jusqu'à leur échéance ;
10. vérifier que seules les exceptions explicitement autorisées survivent.

Aucun test ne doit toucher un projet Supabase distant ou des données réelles sans autorisation explicite.

## 7. Points encore ouverts — à arbitrer avant le développement

- Qui peut demander l'effacement d'un profil enfant : titulaire de l'autorité parentale, enfant, les deux, ou selon l'âge/la capacité et le fondement juridique ? À valider juridiquement.
- Lorsqu'un parent supprime son compte, faut-il proposer un export préalable des profils et progressions ? Recommandé comme confort, sans faire obstacle à un droit d'effacement.
- Quelle durée et quelles données minimales peuvent subsister dans les traces de sécurité après suppression ? À définir selon finalité et risques.
- Quel délai maximal les sauvegardes et le fournisseur IA mettent-ils à purger les copies ? Impossible à fixer sans contrats et configuration réels.
- Comment traiter une demande contradictoire entre parent et enfant ? Procédure humaine à définir, sans arbitrage automatique.

## 8. Références officielles

- RGPD, articles 12, 17, 19 et 28 : https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre3 et https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre4
- CNIL, responsable de traitement et sous-traitant : https://www.cnil.fr/fr/responsable-de-traitement-et-sous-traitant-6-bonnes-pratiques-pour-respecter-les-donnees
- CNIL, sécurité : tracer les opérations : https://www.cnil.fr/fr/securite-tracer-les-operations
- CNIL, certification sous-traitant RGPD, partie 4 (effacement, sous-traitants ultérieurs, sauvegardes et confirmation) : https://www.cnil.fr/sites/default/files/2026-12/certification_sous-traitant_rgpd.pdf

## 9. Conclusion

Le produit peut conserver la progression invitée tant que l'espace reste actif, sans expiration courte automatique, tout en proposant un véritable droit à l'effacement. Ces deux objectifs ne sont pas contradictoires : la conservation répond à la finalité pédagogique, l'effacement répond à une demande ou à la fin justifiée de la finalité.

**P9 reste bloquante** tant que les règles de représentation parent/enfant, les durées, les prestataires et la procédure d'effacement n'ont pas été validés, puis testés de bout en bout.
