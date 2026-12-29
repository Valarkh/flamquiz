# P9 — Spécification technique préparatoire des contrôles de conformité

**Statut :** spécification technique candidate à revue Vibe ; non normative tant que les bases légales, le responsable de traitement, les fournisseurs et les durées ne sont pas validés.
**Branche :** `prep/p9-minors-compliance-20261229`.
**Dépendances :** décisions P1–P10, M170-B1/B2, documents P9 parcours, information, contrôle d'âge et conservation.
**Aucune ouverture publique/familles, collecte réelle, activation de fournisseur distant ou migration destructive n'est autorisée par cette spécification.**

## 1. Objectif

Transformer les décisions produit P9 en contrats techniques vérifiables, sans demander à Vibe de choisir une base légale ou de déclarer l'application conforme.

Le système doit :
- permettre le parcours enfant invité direct lorsque les traitements correspondants sont légalement autorisés ;
- distinguer information, consentement de l'enfant, intervention/autorisation parentale et rattachement au compte adulte ;
- appliquer les contrôles côté serveur avant toute opération sensible ;
- permettre refus, retrait, effacement et traçabilité ;
- ne jamais déduire majorité ou autorité parentale du seul paiement, d'une carte bancaire ou d'un e-mail confirmé ;
- respecter les durées par finalité et la décision de ne pas faire expirer rapidement un espace invité pour absence d'abonnement.

## 2. Décisions produit considérées comme acquises

- L'enfant peut commencer directement en invité, sans compte parent préalable, sous réserve des gates juridiques par finalité.
- Invité : un profil, un appareil, trois générations totales, niveau modifiable, pas de PIN parental, pas de fonctions parentales.
- Perte du stockage local avant rattachement : espace invité et progression irrécupérables (P4).
- Rattachement adulte non destructif ; solde restant transféré ; e-mail réellement confirmé avant droits parentaux (P10).
- Aucune pièce d'identité, selfie, reconnaissance faciale ou biométrie dans le parcours normal.
- Déclaration simple de majorité uniquement lorsqu'elle est nécessaire ; le souscripteur déclare être majeur et agir comme adulte responsable.
- Paiement ou possession d'une carte = signal transactionnel éventuel, jamais preuve absolue de majorité ou d'autorité parentale.
- Pas d'expiration courte de l'espace invité ; progression conservée indépendamment de l'abonnement sur le même appareil, sous réserve des droits et durées légales.
- Photos scolaires : traitement distinct et gate dédié avant transmission au fournisseur IA.

## 3. Contrats fonctionnels à implémenter après validation des paramètres juridiques

### 3.1 Moteur de règles par finalité

Ne pas coder une condition globale `isParentConsent=true` ni un simple booléen `p9Accepted`.

Prévoir une configuration versionnée par finalité, alimentée uniquement après validation :
- `purposeId` stable ;
- base légale approuvée ;
- public concerné / seuil d'âge pertinent ;
- information et version de notice ;
- consentement enfant requis ou non ;
- intervention parentale requise ou non ;
- preuve attendue ;
- opérations bloquées si gate non satisfait ;
- règle de retrait ;
- règle de conservation/effacement.

Une finalité sans configuration approuvée doit rester en état `not_configured` et être refusée côté serveur pour les opérations qui la concernent. Ne pas inventer une base légale de repli.

### 3.2 États de contrôle

Modèle d'état conceptuel, à ajuster à la base existante :
- `not_required` : la finalité a été validée comme ne nécessitant pas de consentement pour ce sujet ;
- `pending` : information affichée, action attendue ;
- `granted` : choix valide recueilli pour cette finalité et cette version ;
- `refused` : choix refusé ;
- `withdrawn` : consentement retiré ;
- `blocked` : prérequis légal/contractuel ou preuve non satisfaite ;
- `expired` : preuve devenue invalide selon une règle validée.

Ne pas assimiler `not_required` à une absence de configuration : la première valeur doit être décidée et versionnée, la seconde est bloquante.

### 3.3 Preuves séparées

Conserver des attributs distincts, sans les déduire les uns des autres :
- identité Auth et type anonyme/adulte ;
- `email_confirmed` provenant de l'état réel Supabase ;
- `adult_majority_attested` (déclaration de majorité) ;
- `parental_authority_attested` (déclaration distincte d'autorité parentale) ;
- choix/assentiment de l'enfant ;
- consentement du titulaire de l'autorité parentale lorsqu'il est requis ;
- preuve de la version de notice et de la finalité concernée ;
- paiement et abonnement, uniquement comme état commercial.

Aucun paiement ne peut mettre automatiquement `adult_majority_attested=true` ou `parental_authority_attested=true`. Un e-mail confirmé ne prouve ni majorité ni autorité parentale.

## 4. Parcours et points d'application

### A. Découverte

- Présenter l'application et ses limites invitées.
- Afficher l'information enfant au moment prévu.
- Ne pas créer de faux statut de consentement à partir d'une simple navigation ou d'un bouton « continuer » ambigu.
- Les fonctionnalités de démonstration locales peuvent être isolées des traitements distants si la conception et la base légale le permettent ; ne pas supposer que le démarrage invité est automatiquement exempté.

### B. Bootstrap invité

- Réutiliser l'identité anonyme M170-B1 et le bootstrap idempotent.
- Appliquer le gate correspondant à la finalité « création/maintien du profil » seulement après décision de sa base légale.
- Ne pas créer de droits parentaux ni de parent_accounts pour un principal anonyme.
- Ne pas exiger d'abonnement pour conserver le profil/progression.
- Ne pas mettre en place d'expiration courte non prévue par la décision produit.

### C. Génération photo IA

- Gate obligatoire côté backend avant que l'image soit envoyée au fournisseur.
- Le runtime doit afficher l'information spécifique à la photo avant sélection/transmission, selon le texte approuvé.
- Le backend vérifie identité, finalité, version de notice, statut de consentement/autorisation et disponibilité du fournisseur.
- En absence de gate valide : aucune transmission, aucun débit de crédit et aucun appel fournisseur.
- En cas de retrait ou refus : bloquer les futures générations relevant de cette finalité ; expliquer le refus sans pénaliser les données pédagogiques déjà acquises.
- Le traitement fournisseur, région, rétention, réutilisation pour entraînement, sous-traitants et suppression doivent être documentés avant activation.
- Ne pas stocker durablement les images sources ou prompts bruts si ce n'est pas nécessaire ; appliquer la matrice P9 de conservation.

### D. Rattachement adulte

- Réutiliser le flux M170-B1/B2 et l'identité stable.
- Exiger confirmation e-mail réelle P10.
- Présenter les déclarations de majorité et d'autorité parentale séparément si elles sont nécessaires.
- Recueillir le choix parental pour les finalités qui le requièrent ; l'attestation ne vaut pas preuve irréfutable.
- Ne jamais transformer le rattachement adulte en consentement global à toutes les finalités.
- Si l'adresse est déjà associée à un compte : préserver le refus non destructif P5.

### E. Retrait et effacement

- Prévoir retrait par finalité, avec date/acteur/version.
- Le retrait bloque les futurs traitements concernés avant tout nouvel envoi.
- Déclencher un workflow d'effacement sélectif pour les données dont la base de conservation disparaît, sauf obligation/exception précisément documentée.
- Ne pas effacer automatiquement la progression si un retrait relatif à la seule génération IA n'impose pas cet effacement.
- Tracer l'exécution sans conserver à nouveau le contenu effacé.
- Propager les demandes aux sous-traitants et tenir compte des sauvegardes.

## 5. Données et stockage : proposition minimale

Les noms ci-dessous sont conceptuels et ne prescrivent pas un schéma SQL final.

### Registre des règles
- `privacy_purpose_versions` : finalité, version, base légale approuvée, statut, dates d'effet, version notice, référence décision/validation.
- Pas d'activation de version en production sans approbation explicite.

### Registre des choix et preuves
- `privacy_choices` : sujet/profil, finalité, version, acteur, rôle déclaré, choix, horodatage, canal, référence de notice.
- Enregistrer les preuves enfant et adulte séparément.
- Ne pas stocker de pièce d'identité, photo biométrique ou date de naissance complète dans le parcours normal.
- Minimiser les données d'attestation et leur durée conformément à P9.

### État opérationnel
- Calculer le droit d'exécuter une opération à partir de la règle approuvée et des preuves disponibles.
- Ne pas faire confiance à un booléen envoyé par le client.
- Vérifier le principal Auth et les liens profil/famille côté serveur.
- Les statuts commerciaux restent isolés des autorisations RGPD.

Les tables exactes, contraintes, index, migrations, cascades et transactions devront être revus sur le HEAD réel de la branche d'implémentation avant codage.

## 6. API et sécurité

Pour chaque route concernée :
1. authentifier le principal ;
2. vérifier l'isolation famille/profil ;
3. identifier la finalité et sa version active ;
4. vérifier le gate serveur ;
5. exécuter l'opération seulement si le gate est satisfait ;
6. enregistrer une preuve minimale et idempotente si un nouveau choix est recueilli.

Les routes doivent refuser par défaut :
- finalité non configurée ;
- version de notice obsolète lorsqu'une nouvelle acceptation est légalement requise ;
- consentement refusé/retiré ;
- preuve parentale requise mais absente ;
- principal invité qui tente une opération parentale ;
- opération qui contourne le gate photo IA.

Le refus doit être stable et explicite, sans exposer de détails internes ni provoquer de débit quota.

## 7. Tests requis avant toute ouverture

### L1 — unitaires / backend
- transitions d'état valides et invalides ;
- séparation enfant / parent / e-mail / majorité / paiement ;
- finalité non configurée refusée ;
- version notice obsolète ;
- retrait bloquant immédiatement l'opération ;
- idempotence du recueil de choix ;
- aucune transmission IA ni débit si gate invalide ;
- séparation du statut abonnement et de la conservation des acquis ;
- effacement sélectif sans supprimer les preuves encore nécessaires ni garder des données hors délai.

### L2 — navigateur
- information enfant lisible et accessible ;
- refus d'une photo sans transmission ;
- demande parentale au bon moment ;
- rattachement adulte distinct ;
- aucun écran pièce d'identité ;
- aucune affirmation trompeuse « âge vérifié » après simple déclaration ;
- progression conservée sans abonnement.

### L3 — Supabase/PostgreSQL réels en CI jetable
- preuve et statut persistés transactionnellement ;
- contrôle serveur non contournable par payload client forgé ;
- isolation inter-familles ;
- retrait et effacement propagés ;
- comportement de reprise idempotent après timeout ;
- aucune vraie donnée enfant, aucun secret de production, aucun fournisseur IA payant.

### L4 — appareils réels
- lisibilité des informations sur petits écrans ;
- stockage local, perte d'accès et explications P4 ;
- navigation clavier/lecteur d'écran ;
- comportement réseau et reprise ;
- aucune donnée sensible dans logs système.

## 8. Critères d'arrêt et gouvernance

Vibe peut réaliser une revue de faisabilité, proposer les contrats et écrire des tests synthétiques sur branche dédiée. Avant implémentation active, il doit :
- identifier les routes, tables et flux réels du HEAD de départ ;
- signaler toute divergence avec M170-B1/B2 ;
- confirmer qu'aucune donnée de production ni fournisseur distant n'est utilisé ;
- proposer les migrations et tests dans un plan relisible ;
- attendre validation des bases légales, du responsable de traitement, des textes, du fournisseur et des durées avant activation des traitements réels.

Ne pas fusionner, créer une PR, déployer, changer de provider, activer une collecte réelle, dépenser ou lancer une purge sans autorisation explicite.

## 9. Références documentaires P9

- `P9-DECISION-PARCOURS-INVITE-ENFANT.md`
- `P9-PARCOURS-DIRECT-ENFANT-ET-GATES.md`
- `P9-INFORMATION-ENFANT-PARENT-TEXTES-PROVISOIRES.md`
- `P9-DECISION-PRODUIT-CONTROLE-AGE-SANS-IDENTITE.md`
- `P9-VERIFICATION-AGE-AUTORITE-PARENTALE.md`
- `P9-MATRICE-BASES-LEGALES-PAR-FINALITE.md`
- `P9-CARTOGRAPHIE-DONNEES-FLUX-RESPONSABILITES.md`
- `P9-MATRICE-CONSERVATION-EFFACEMENT.md`
- `P9-CONSERVATION-ESPACE-INVITE-PROGRESSION.md`

## 10. Limites

Cette spécification est un contrat de travail technique préparatoire. Elle ne décide pas des bases légales, ne valide pas les textes d'information, ne qualifie pas les prestataires et ne remplace ni l'analyse du responsable de traitement ni une AIPD si elle est requise. P9 demeure un verrou avant toute mise à disposition réelle à des familles.
