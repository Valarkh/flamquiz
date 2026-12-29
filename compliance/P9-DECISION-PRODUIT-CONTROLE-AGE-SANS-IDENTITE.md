# P9 — Décision produit : contrôle d'âge simple, sans pièce d'identité

**Décision produit exprimée par le porteur :** Flam'Quiz ne demandera pas de pièce d'identité, de selfie, de reconnaissance faciale ou de justificatif d'identité aux familles dans le parcours normal.
**Statut juridique :** modalité à faire valider au regard des traitements effectivement fondés sur le consentement et des efforts raisonnables exigibles.
**Branche :** `prep/p9-minors-compliance-20261229`.

## 1. Règle produit

- Ne pas mettre en place de vérification systématique d'identité.
- Ne pas demander de copie de carte d'identité, passeport, titre de séjour, jugement ou livret de famille dans le parcours normal.
- Ne pas utiliser de reconnaissance faciale, biométrie ou estimation faciale de l'âge.
- Lorsqu'une règle impose de connaître la majorité, commencer par une déclaration simple de majorité, avec une formulation claire.
- Pour un abonnement, demander au souscripteur de déclarer qu'il est majeur et qu'il agit en qualité d'adulte responsable du compte.
- Ne pas considérer le seul paiement ou la seule possession d'une carte bancaire comme une preuve juridique absolue de majorité ou d'autorité parentale.
- Ne pas bloquer l'accès aux fonctions enfant qui ne nécessitent pas légalement une validation parentale au seul motif qu'aucune pièce d'identité n'a été fournie.

## 2. Distinction importante concernant la carte bancaire

La CNIL décrit la **validation d'une carte de paiement** comme un moyen possible de contribuer à la vérification de l'âge. Elle précise toutefois que :
- des mineurs peuvent disposer d'une carte de paiement permettant les achats en ligne ;
- des adultes peuvent ne pas disposer de carte ;
- le mécanisme repose sur la vérification de la validité de la carte, pas nécessairement sur un paiement ;
- le contrôle devrait en principe être réalisé par un tiers indépendant, avec des garanties de sécurité.

Un paiement d'abonnement ordinaire ne démontre donc pas, à lui seul, que le payeur est majeur, titulaire personnel de la carte ou titulaire de l'autorité parentale. Il peut constituer un signal complémentaire, pas une preuve absolue.

Référence CNIL : « Vérification de l'âge en ligne : trouver l'équilibre entre protection des mineurs et respect de la vie privée », section « La vérification de l'âge par validation de la carte de paiement » :
https://www.cnil.fr/fr/verification-de-lage-en-ligne-trouver-lequilibre-entre-protection-des-mineurs-et-respect-de-la-vie

La Banque de France confirme qu'un mineur peut détenir un compte bancaire et une carte de paiement, parfois dès 12 ou 14 ans :
https://www.banque-france.fr/fr/votre-service/particuliers/la-banque-de-france-vous-aide/connaitre-les-pratiques-bancaires-et-dassurance/compte-et-frais/compte-bancaire-individuel-de-lenfant-mineur

## 3. Parcours minimal proposé

### A. Simple déclaration de majorité

Lorsque la majorité doit être demandée :
- question claire : « Avez-vous 18 ans ou plus ? » ;
- choix explicite oui/non ;
- ne collecter ni date de naissance complète ni justificatif si la seule information nécessaire est la majorité ;
- conserver uniquement le résultat et l'horodatage si une preuve est nécessaire et proportionnée ;
- prévoir une alternative non discriminatoire si la personne ne peut pas ou ne souhaite pas répondre, lorsque le traitement peut être proposé autrement.

Cette déclaration est une mesure déclarative et ne doit pas être présentée comme une vérification forte.

### B. Rattachement à un profil enfant / autorisation parentale

Lorsque le consentement d'un titulaire de l'autorité parentale est requis :
- le parent agit dans un parcours adulte distinct ;
- il confirme son adresse e-mail par le mécanisme réel déjà exigé par M170-P10 ;
- il déclare explicitement être majeur et titulaire de l'autorité parentale ou représentant légal de l'enfant concerné ;
- l'enfant exprime séparément son choix lorsque le consentement conjoint est requis ;
- le serveur enregistre la finalité, la version de notice, les deux choix, les horodatages et le statut ;
- une procédure simple permet à l'autre titulaire de l'autorité parentale de signaler une opposition ou un problème ;
- la confirmation d'e-mail et l'attestation restent des efforts raisonnables documentés, pas une preuve irréfutable du lien parental.

La suffisance de cette méthode doit être validée par l'analyse du risque et le conseil compétent, en tenant compte des recommandations CNIL. Aucun justificatif n'est demandé par défaut.

### C. Abonnement adulte

- Le parcours de paiement est clairement identifié comme un parcours destiné à l'adulte.
- Avant paiement, afficher : « Je confirme être majeur et souscrire cet abonnement en qualité d'adulte responsable du compte. »
- Le fournisseur de paiement confirme la transaction et fournit uniquement les références nécessaires à la gestion de l'abonnement.
- Ne pas inférer l'autorité parentale du seul paiement.
- Ne pas déduire la majorité du seul fait qu'une carte bancaire a été utilisée.
- La confirmation du compte adulte et l'attestation sont conservées selon une durée documentée.
- Si un mécanisme tiers de validation d'âge par carte devait être envisagé plus tard, il ferait l'objet d'une décision séparée, d'une analyse de proportionnalité et d'une vérification des conditions CNIL. Il n'est pas requis par la présente décision.

## 4. Limites et cas particuliers

- Un mineur peut posséder une carte bancaire ; une carte ne prouve donc pas systématiquement la majorité.
- Le titulaire du moyen de paiement peut être différent du parent rattachant le profil.
- Un adulte peut payer pour un autre foyer ou un autre enfant.
- Le paiement ne prouve pas l'autorité parentale.
- En cas de contestation crédible, de conflit parental ou de doute sérieux, suspendre uniquement la fonction ou le traitement facultatif concerné et proposer une résolution humaine proportionnée ; ne pas demander automatiquement une pièce d'identité à toutes les familles.
- Aucun justificatif exceptionnel ne doit être collecté sans procédure dédiée, base légale, minimisation, sécurité, durée et validation préalable.

## 5. Conséquences techniques futures

- UI : champ de déclaration simple, sans collecte de date de naissance complète sauf nécessité démontrée.
- Backend : ne jamais transformer automatiquement un paiement réussi en statut « majorité vérifiée » ou « autorité parentale vérifiée ».
- Backend : conserver séparément `adult_attested`, `email_confirmed`, `parental_authority_attested` et les preuves de consentement par finalité.
- Le statut parent reste distinct de l'état Supabase `is_anonymous = false`.
- Une session adulte authentifiée ne peut accéder qu'aux profils explicitement liés.
- Journaliser les choix et versions de notice sans stocker de pièces d'identité.
- Les contrôles doivent être spécifiques aux finalités et non imposés indistinctement à toutes les fonctionnalités enfant.

## 6. Références officielles

- CNIL, vérification de l'âge en ligne : https://www.cnil.fr/fr/verification-de-lage-en-ligne-trouver-lequilibre-entre-protection-des-mineurs-et-respect-de-la-vie
- CNIL, recommandation 7 : https://www.cnil.fr/fr/recommandation-7-verifier-lage-de-lenfant-et-laccord-des-parents-dans-le-respect-de-sa-vie-privee
- CNIL, recommandation 4 : https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans
- Loi Informatique et Libertés, article 45 : https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000037823135
- Banque de France, compte bancaire individuel de l'enfant mineur : https://www.banque-france.fr/fr/votre-service/particuliers/la-banque-de-france-vous-aide/connaitre-les-pratiques-bancaires-et-dassurance/compte-et-frais/compte-bancaire-individuel-de-lenfant-mineur

## 7. Statut

La règle « aucune pièce d'identité par défaut » est une décision produit du porteur. Le parcours déclaratif proposé est une hypothèse de conception à valider juridiquement ; il ne certifie ni l'âge ni l'autorité parentale. Aucun code n'est implémenté par ce document.

**P9 reste bloquante** avant toute mise à disposition réelle à des familles. Aucun fournisseur distant, collecte réelle, changement de production ou dépense n'est autorisé.
