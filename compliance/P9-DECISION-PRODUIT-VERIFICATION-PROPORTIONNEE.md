# P9 — Décision produit : vérification proportionnée, sans pièce d'identité systématique

**Statut :** décision produit validée par le porteur ; modalités juridiques et techniques à finaliser.
**Branche :** `prep/p9-minors-compliance-20261229`.

## 1. Décision du porteur

Flam'Quiz ne demandera pas systématiquement de pièce d'identité, de selfie, de reconnaissance faciale ou de justificatif officiel pour vérifier l'âge ou l'autorité parentale.

Le parcours doit rester simple et proportionné. Une vérification renforcée ne pourra être envisagée qu'en présence d'une obligation légale précise ou d'un risque concret démontré, après analyse de nécessité et de proportionnalité.

## 2. Règle produit souhaitée

- Lorsque la loi impose de distinguer les majeurs et les mineurs pour un traitement donné, demander une déclaration simple de tranche d'âge ou de majorité, avec une formulation compréhensible.
- Pour la souscription d'un abonnement, demander au souscripteur de déclarer qu'il est majeur et qu'il agit en qualité d'adulte responsable du compte.
- Le paiement par carte peut constituer un signal complémentaire, mais ne doit pas être considéré à lui seul comme une preuve juridique certaine de majorité ou d'autorité parentale.
- Ne pas collecter de pièce d'identité ou de donnée biométrique par défaut.
- Ne pas demander une vérification d'âge lorsqu'aucune règle ou finalité ne la rend nécessaire.

## 3. Nuance juridique sur les cartes de paiement

La détention d'une carte bancaire n'établit pas nécessairement la majorité : des mineurs peuvent disposer de comptes et de cartes, selon les conditions de leur banque et l'autorisation de leurs représentants légaux.

La CNIL a considéré que la validation d'une carte de paiement par un tiers indépendant peut contribuer à vérifier l'âge dans certains contextes, tout en rappelant les limites de cette méthode. Cela ne permet pas de déduire qu'un simple paiement d'abonnement prouve l'âge ou l'autorité parentale du payeur.

La confirmation d'une adresse e-mail ne prouve pas davantage l'autorité parentale.

## 4. Distinctions à préserver

- Déclaration de majorité : déclaration de l'utilisateur, utile pour le parcours mais non vérification indépendante.
- Paiement : preuve d'une transaction, pas preuve automatique de majorité.
- Compte adulte confirmé : contrôle de la session et de l'adresse e-mail, pas preuve absolue d'autorité parentale.
- Autorité parentale : qualification distincte, à traiter avec une attestation explicite et un mécanisme proportionné, sans exiger par défaut des documents officiels.

Pour les traitements fondés sur le consentement qui relèvent de l'article 45 de la loi Informatique et Libertés, l'accord conjoint de l'enfant de moins de 15 ans et du titulaire de l'autorité parentale reste à recueillir. Le moyen de vérification doit être proportionné au risque et à la nature du traitement.

## 5. Conséquences UX et techniques

1. Aucun écran standard ne doit demander une pièce d'identité.
2. Le parcours de souscription doit clairement identifier l'adulte souscripteur et recueillir sa déclaration de majorité.
3. Le système de paiement ne doit pas transmettre ou conserver plus de données de carte que nécessaire ; privilégier un prestataire de paiement et ne jamais stocker les données de carte dans Flam'Quiz.
4. Les fonctions parentales ne doivent pas être accordées à un enfant qui se contente de saisir une adresse e-mail.
5. Les autorisations nécessaires pour les traitements impliquant des mineurs doivent être recueillies avant le traitement concerné.
6. Si un cas litigieux ou un risque particulier apparaît, prévoir une procédure manuelle exceptionnelle et sécurisée, plutôt qu'une collecte généralisée de pièces d'identité.

## 6. Points à faire valider

- Quelles finalités nécessitent réellement une distinction d'âge ou un consentement parental ?
- La déclaration de majorité est-elle suffisante au regard des risques de chaque finalité ?
- Quel niveau de preuve proportionné retenir pour le rattachement d'un parent ?
- Le prestataire de paiement peut-il fournir un signal de vérification d'âge sans transmettre les données de carte à Flam'Quiz ?

## 7. Références officielles

- CNIL, recommandation 7 sur la vérification de l'âge et de l'accord parental : https://www.cnil.fr/fr/recommandation-7-verifier-lage-de-lenfant-et-laccord-des-parents-dans-le-respect-de-sa-vie-privee
- CNIL, équilibre entre vérification de l'âge et vie privée, notamment validation de carte par tiers : https://www.cnil.fr/fr/verification-de-lage-en-ligne-trouver-lequilibre-entre-protection-des-mineurs-et-respect-de-la-vie
- CNIL, recommandation 4 sur le consentement parental : https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans
- Banque de France, compte bancaire individuel d'un enfant mineur : https://www.banque-france.fr/fr/votre-service/particuliers/la-banque-de-france-vous-aide/connaitre-les-pratiques-bancaires-et-dassurance/compte-et-frais/compte-bancaire-individuel-de-lenfant-mineur

## 8. Statut

Décision produit validée : pas de vérification systématique de pièce d'identité. Déclaration de majorité lorsque nécessaire et déclaration adulte à la souscription. La carte bancaire est un signal éventuel, non une preuve absolue.

Cette décision ne vaut pas validation juridique de chaque traitement. P9 reste bloquante avant toute mise à disposition réelle à des familles. Aucun code ni changement de production n'est effectué par ce document.
