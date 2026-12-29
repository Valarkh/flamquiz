# P9 — Parcours direct enfant : cadrage fonctionnel et points de contrôle

**Statut :** proposition d'architecture produit préparatoire, à valider ; aucune implémentation autorisée.
**Décision produit source :** accès direct de l'enfant en espace invité, sans compte parent préalable.
**Base produit :** P1–P10 et M170-B2 ; décision P9 consignée dans `compliance/P9-DECISION-PARCOURS-INVITE-ENFANT.md`.
**Portée :** distinguer l'entrée dans l'application, la création d'une identité invitée, l'accès aux fonctions pédagogiques et l'envoi de photos à un fournisseur IA.

## 1. Principe directeur

L'enfant doit pouvoir découvrir Flam'Quiz et démarrer un parcours invité sans créer au préalable un compte adulte. Cette exigence produit ne signifie pas que tous les traitements distants ou toutes les fonctionnalités peuvent être activés sans condition.

Le parcours doit séparer explicitement :
1. **Découverte** : présentation de l'application et de ses limites.
2. **Démarrage invité** : création de l'identité invitée et du profil unique, uniquement après validation de la base légale et de l'information requise pour ces traitements.
3. **Usage pédagogique** : accès aux fonctions invitées autorisées.
4. **Génération IA à partir d'une photo** : point de contrôle spécifique avant toute transmission d'image ou de contenu à un fournisseur.
5. **Rattachement adulte** : parcours M170 existant, distinct de l'autorisation de traitement des données d'un enfant.

Ne pas confondre consentement RGPD, autorisation parentale, création d'un compte adulte et preuve de confirmation d'adresse e-mail (P10). Ces mécanismes ont des finalités et des preuves différentes.

## 2. Limites invitées qui restent invariantes

| Règle | Comportement attendu |
|---|---|
| P1 / M170-B2 | Trois générations publiées au maximum au total ; aucun renouvellement périodique ; erreurs certaines non débitées ; état incertain réconcilié ; solde restant conservé au rattachement. |
| P2 | Un seul profil enfant dans l'espace invité. |
| P3 | Un seul appareil avant rattachement. |
| P4 | Perte de l'espace invité et de la progression si les données locales sont perdues ; avertissement compréhensible avant usage. |
| P5 | E-mail déjà associé à un compte : refus non destructif, aucune fusion. |
| P7 | Niveau scolaire modifiable ; historique des niveaux non mélangé ; PIN parental indisponible en invité. |
| P9 | Aucune mise à disposition réelle aux familles avant validation documentée de la conformité. |
| P10 | Les droits parentaux du compte adulte ne sont accordés qu'après confirmation réelle de l'e-mail et vérification serveur. |

Les trois crédits ne doivent jamais être présentés comme une garantie de génération immédiate : une fonction peut être temporairement indisponible si un contrôle de conformité ou une autorisation requise n'a pas été obtenu.

## 3. Proposition de parcours par étapes

### Étape A — Avant le démarrage invité

- Afficher une explication courte, lisible par un enfant, indiquant que Flam'Quiz aide à réviser et que le mode invité est limité.
- Présenter séparément les informations essentielles relatives aux données : quelles données sont utilisées, pour quelle raison, et où obtenir l'explication complète.
- Ne pas demander d'emblée le nom complet, la date de naissance exacte, l'établissement, la classe précise, la localisation ou des coordonnées non nécessaires.
- Ne pas créer de compte adulte ni attribuer de droits parentaux implicitement.
- Ne pas déclencher de génération IA ni transmettre de photo à ce stade.

**Point juridique bloquant :** la création d'une identité Supabase anonyme, l'enrôlement appareil et le compteur de quota sont déjà des traitements de données. Leur base légale, leur information et, si nécessaire, le consentement applicable doivent être validés avant leur activation pour des enfants. Une simple page d'accueil locale ne doit pas être confondue avec le démarrage d'un espace invité distant.

### Étape B — Démarrage de l'espace invité

Après validation du cadre légal applicable :
- créer une seule identité invitée et un seul profil enfant ;
- ne conserver que les attributs indispensables au fonctionnement ;
- afficher clairement la limite de trois générations au total ;
- expliquer la perte possible de l'espace et de la progression en cas de suppression des données locales ;
- permettre le changement du niveau scolaire sans mélanger les historiques ;
- interdire les fonctions parentales et le PIN en mode invité.

L'information doit être adaptée à l'âge et disponible à nouveau depuis l'application, pas uniquement affichée une fois dans un écran juridique.

### Étape C — Avant chaque première transmission de photo à l'IA

La première génération est un point de contrôle distinct, car elle entraîne un flux de données supplémentaire.

Avant le premier envoi :
- expliquer en langage enfant que la photo et son contenu seront transmis pour créer le quiz ;
- montrer les destinataires ou catégories de prestataires, la conservation et les éventuelles réutilisations, selon les faits vérifiés ;
- demander de photographier uniquement la leçon et de masquer noms, visages, annotations personnelles et informations de tiers ;
- proposer si possible un recadrage local avant envoi ;
- retirer les métadonnées EXIF/GPS côté client et vérifier les octets transmis ;
- recueillir les autorisations requises par la base légale retenue ;
- si une action parentale est légalement nécessaire et n'a pas été obtenue, suspendre l'envoi sans consommer de crédit et proposer le parcours autorisé.

Le système doit être capable de distinguer techniquement : information présentée, choix exprimé par l'enfant, autorisation parentale vérifiée si requise, version de l'information, finalité concernée et date. Ne pas enregistrer un simple booléen « parent=true » fourni par le client comme preuve.

Les générations suivantes peuvent éviter de répéter inutilement tout le parcours si la finalité, le fournisseur, les données et les conditions n'ont pas changé ; une modification substantielle doit déclencher une nouvelle information et, si nécessaire, un nouveau recueil.

## 4. Trois modèles à faire arbitrer juridiquement

Ces modèles sont des options de conception, pas des conclusions juridiques.

### Modèle 1 — Consentement conjoint avant l'espace invité

L'enfant entre directement dans l'application, mais l'activation du compte invité distant et des fonctions qui reposent sur le consentement attend l'intervention requise du parent lorsque l'enfant a moins de 15 ans.

- Avantage : cohérence entre l'identité invitée distante et l'autorisation nécessaire.
- Inconvénient : l'enfant ne peut pas utiliser immédiatement les fonctions dépendant de ces traitements.
- À vérifier : moyen proportionné de recueillir et vérifier l'autorisation, sans exiger automatiquement un compte adulte complet.

### Modèle 2 — Découverte locale puis autorisation avant les traitements distants

L'enfant peut explorer un mode de démonstration local avec contenu fictif ou préchargé, sans identité distante ni transmission de données. L'espace invité distant et la génération photo IA ne sont activés qu'après le recueil des autorisations nécessaires.

- Avantage : l'enfant découvre l'application sans déclencher immédiatement les traitements les plus sensibles.
- Inconvénient : la démonstration ne doit pas enregistrer de progression personnelle ni appeler des services distants avant autorisation.
- À vérifier : faisabilité technique d'un vrai mode démo local et qualification juridique des éventuels traitements de télémétrie/stockage.

### Modèle 3 — Bases légales distinctes selon les finalités

Certaines fonctions pourraient reposer sur une base légale autre que le consentement, tandis que des fonctions facultatives ou certains traitements de photos pourraient exiger un consentement distinct. Cette option suppose une analyse précise de nécessité, proportionnalité, attentes raisonnables, contrat et intérêt de l'enfant.

- Avantage : évite de faire reposer artificiellement tous les traitements sur un consentement global.
- Inconvénient : complexité juridique et UX ; aucune base ne doit être choisie pour contourner les règles de protection des mineurs.
- À vérifier : base légale par finalité et âge, rôle contractuel du parent et de l'enfant, et articulation avec les règles de capacité contractuelle.

**Aucune de ces options ne doit être implémentée avant validation du responsable de traitement / DPO ou conseil juridique compétent.**

## 5. Contrats d'interface à prévoir après validation

Prévoir des états explicites plutôt qu'un simple booléen :
- `discovery` : découverte locale, sans identité distante ;
- `guest_pending_authorization` : espace non activé ou fonction bloquée dans l'attente d'une autorisation requise ;
- `guest_active_limited` : espace invité activé, profil unique, appareil unique, quota restant ;
- `photo_processing_authorized` : transmission photo autorisée pour la finalité et le fournisseur concernés, selon les preuves valides ;
- `adult_link_pending` : rattachement en cours, sans droits parentaux anticipés ;
- `adult_linked` : rattachement confirmé selon M170, droits parentaux accordés après preuve serveur.

Ces états sont une proposition de contrat produit ; ils ne décrivent pas le code actuellement livré. L'état d'autorisation doit être vérifié côté serveur pour toute opération distante sensible et ne doit pas dépendre uniquement d'un état localStorage ou d'un paramètre client.

Un changement de fournisseur IA, de finalité, de conservation ou de catégorie de données doit invalider ou réexaminer l'autorisation correspondante selon l'analyse juridique.

## 6. Exigences spécifiques fournisseur IA

Avant toute activation réelle :
- identifier le fournisseur et les régions de traitement ;
- obtenir et examiner les conditions contractuelles et l'accord de sous-traitance ;
- vérifier rétention des images, prompts, sorties et journaux ;
- vérifier absence de réutilisation pour entraînement/amélioration si c'est l'engagement retenu ;
- identifier les sous-traitants ultérieurs, support et transferts hors UE/EEE ;
- tester la suppression réelle des images et contenus temporaires ;
- vérifier que les logs n'exposent ni image, ni prompt scolaire, ni nom d'enfant, ni token ;
- définir les procédures de violation et de demandes de droits.

Un fournisseur IA simulé dans les tests ne constitue pas une preuve de conformité du fournisseur réel.

## 7. Critères d'acceptation fonctionnels à préparer

Après arbitrage juridique, les tests devront démontrer au minimum :
1. aucune identité distante ni télémétrie non validée n'est créée dans le parcours de découverte locale ;
2. aucun appel IA et aucun transfert photo n'a lieu avant l'autorisation requise ;
3. une autorisation absente, expirée ou révoquée bloque le traitement concerné côté serveur ;
4. un refus ne débite aucun crédit et ne détruit pas l'espace invité ;
5. le quota ne dépasse jamais trois publications réussies ;
6. une photo ne contenant que la zone recadrée est transmise, sans EXIF/GPS ;
7. aucune donnée de quiz/photo n'apparaît dans les logs techniques ;
8. la suppression et les droits couvrent les données applicatives et les prestataires selon les durées validées ;
9. le rattachement adulte ne confond pas autorisation de traitement et attribution des droits parentaux ;
10. le parcours reste utilisable au clavier et compréhensible par les enfants concernés.

## 8. Questions à résoudre avant conception détaillée

1. La découverte locale sans compte ni photo est-elle acceptable comme première expérience enfant ?
2. La génération photo IA doit-elle être bloquée tant que l'autorisation parentale requise n'a pas été obtenue, même si d'autres fonctions invitées restent accessibles ?
3. Quel moyen de vérification proportionné de l'autorisation parentale sera validé juridiquement ?
4. Quelles tranches d'âge sont réellement visées, et comment éviter une collecte excessive pour les distinguer ?
5. Le responsable de traitement retient-il le consentement pour quelles finalités, et quelles autres bases sont pertinentes ?

## 9. Références de cadrage

- CNIL, article 45 de la loi Informatique et Libertés : https://www.cnil.fr/fr/le-cadre-national/la-loi-informatique-et-libertes
- CNIL, recommandation sur la recherche du consentement d'un parent pour les moins de 15 ans : https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans
- CNIL, information et droits des mineurs par le design : https://www.cnil.fr/fr/recommandation-6-renforcer-linformation-et-les-droits-des-mineurs-par-le-design
- CNIL, recommandation applications mobiles modifiée en avril 2025 : https://www.cnil.fr/sites/cnil/files/2025-04/recommandation-applications-mobiles-modifiee.pdf

**Conclusion :** l'accès direct de l'enfant est le choix produit. Le parcours doit néanmoins dissocier découverte, activation de l'espace invité et transmission de photos à l'IA. Le modèle juridique exact et le moyen de vérification parentale restent à valider ; aucun état d'autorisation ne doit être simulé par le client.
