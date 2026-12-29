# P9 — Matrice préparatoire des bases légales par finalité

**Statut :** analyse préparatoire à faire valider par le responsable de traitement et un conseil compétent. Les bases indiquées sont des hypothèses à instruire, pas des décisions juridiques définitives.
**Date de rédaction :** 29 décembre 2026.
**Branche :** `prep/p9-minors-compliance-20261229`.

## 1. Règle de méthode

Le RGPD exige une base légale déterminée pour chaque finalité. Une base légale ne se choisit pas globalement pour l'application et ne se cumule pas artificiellement pour une même finalité. Il faut distinguer :
- la finalité exacte ;
- les données strictement nécessaires ;
- la personne concernée ;
- la base légale retenue et sa justification ;
- l'information délivrée à l'enfant et au parent ;
- le mécanisme de choix, d'opposition ou de retrait ;
- la durée et les destinataires.

La CNIL rappelle notamment que le contrat ne convient que si le traitement est objectivement nécessaire à l'exécution du contrat avec la personne concernée ; l'intérêt légitime nécessite une mise en balance documentée, particulièrement attentive lorsque des enfants sont concernés.

## 2. Matrice de travail

| Finalité | Données minimales envisagées | Base légale à instruire | Information / contrôle | Décision préparatoire |
|---|---|---|---|---|
| Création et fonctionnement du profil invité | Identifiant pseudonyme, alias facultatif, niveau scolaire, préférences d'affichage | Contrat ou mesures précontractuelles seulement si une relation valable avec la personne concernée et nécessité démontrée ; sinon autre base à identifier | Information courte adaptée à l'enfant ; information parentale claire ; éviter nom complet | Ne pas présumer que l'enfant peut conclure seul tout contrat. Valider le parcours juridique du mode invité |
| Authentification et maintien de session | Identifiant Auth, jetons, identifiant d'appareil | Nécessité liée au service si relation contractuelle valable ; intérêt légitime de sécurité pour certains contrôles distincts, après mise en balance | Expliquer la persistance de session, les appareils et la perte d'accès en cas d'effacement local | Séparer fonctionnement de session et sécurité anti-abus |
| Sauvegarde de quiz et progression | Quiz, réponses, tentatives, étoiles, badges, niveau, historique | Contrat si objectivement nécessaire au service choisi et relation valable ; sinon base alternative à déterminer | Dire clairement ce qui est sauvegardé, qui y accède, combien de temps et comment effacer | La sauvegarde ne doit pas être conditionnée à un abonnement payant. Base à valider |
| Génération d'un quiz à partir de photos | Image, paramètres pédagogiques, niveau, sortie IA | Consentement envisageable pour l'envoi facultatif de photos à un prestataire ; contrat seulement si strictement nécessaire et relation valable | Avant envoi : expliquer destinataire, finalité, éventuel transfert, rétention, réutilisation, suppression ; choix distinct et compréhensible | Gate spécifique avant première transmission ; ne pas supposer que le consentement au service couvre l'envoi de photos |
| Hébergement / stockage du quiz généré | Texte du quiz, identifiants, références, métadonnées nécessaires | Même base que la fourniture du quiz si nécessaire au service ; réexaminer les finalités secondaires | Informer sur la conservation et le partage avec le parent | Éviter d'inclure des données identifiantes provenant des photos dans les quiz |
| Sécurité, prévention de fraude et abus | Événements limités, identifiants pseudonymes, compteurs, signaux appareil/IP si justifiés | Intérêt légitime potentiellement envisageable après test nécessité/mise en balance ; obligation légale si une obligation précise s'applique | Information sur les contrôles, durées, droits et éventuelles conséquences ; limiter les faux positifs | Concevoir une protection proportionnée ; ne pas activer de fingerprinting ni collecte supplémentaire sans décision documentée |
| Journaux techniques et diagnostic | Événements techniques minimisés, erreurs, horodatages | Intérêt légitime de sécurité/maintenance à instruire ; obligation légale uniquement si applicable précisément | Information transparente, accès restreint et durée propre | Exclure tokens, photos, prompts bruts, e-mails et noms des logs |
| Rattachement à un compte adulte | E-mail, preuve de confirmation, identifiants de compte et de profil | Mesures précontractuelles/contrat pour le compte adulte si conditions réunies ; sécurité et preuve à qualifier séparément | Le parent doit comprendre ce qui est rattaché et ce qui ne l'est pas ; confirmer l'adresse réellement | La confirmation d'e-mail prouve la maîtrise de l'adresse, pas automatiquement l'autorité parentale |
| Gestion des droits et demandes d'effacement | Identifiants nécessaires à la demande, demande et suivi minimal | Obligation légale pour répondre aux droits RGPD ; intérêt légitime éventuellement pour sécuriser et tracer le traitement de la demande | Procédure accessible, vérification proportionnée, réponse dans les délais légaux | Séparer les preuves minimales des données pédagogiques supprimées |
| Facturation / abonnement futur | Identité adulte, coordonnées et données de transaction nécessaires | Contrat et obligations légales selon le traitement précis | Parcours réservé à l'adulte ; information commerciale et comptable distincte | Aucun paiement n'est dans le périmètre invité actuellement ; ne pas collecter de données de paiement auprès de l'enfant |
| Mesure d'audience / amélioration produit | Événements d'usage, diagnostics | Intérêt légitime ou consentement selon les traceurs, la granularité et les traitements ; à analyser séparément | Désactivation simple si consentement requis ; minimisation et transparence | Aucun analytics publicitaire ou profilage commercial d'enfant ; ne pas ajouter de SDK avant qualification |
| Communication commerciale / publicité | Coordonnées, préférences, profils éventuels | Consentement et règles sectorielles à analyser ; proscrire toute publicité ciblée/profilage commercial de l'enfant dans le produit | Aucun ciblage publicitaire enfant | Hors périmètre produit actuel ; ne pas développer |

## 3. Mineurs : portée exacte de la règle des 15 ans

En France, l'article 45 de la loi Informatique et Libertés prévoit qu'un mineur peut consentir seul, à partir de 15 ans, à un traitement fondé sur le consentement dans le cadre de l'offre directe de services de la société de l'information. En dessous de 15 ans, le consentement doit être donné conjointement par le mineur et le ou les titulaires de l'autorité parentale.

Cette règle ne signifie pas :
- qu'un enfant de moins de 15 ans ne peut jamais utiliser une application ;
- que tous les traitements de l'application doivent reposer sur le consentement ;
- que 15 ans est un âge général de capacité contractuelle ;
- que la confirmation d'une adresse e-mail prouve à elle seule l'autorité parentale.

Elle concerne les traitements reposant sur le consentement dans le champ de l'offre directe de services de la société de l'information. Chaque finalité et sa base légale doivent être qualifiées. Le droit national des contrats et la capacité du mineur à s'engager restent une question distincte.

## 4. Conséquences de conception pour le mode invité enfant

Le produit a retenu un accès enfant direct, limité à un profil, un appareil et trois générations offertes. Cette décision produit ne détermine pas à elle seule la licéité des traitements.

Proposition de garde-fous à instruire :
1. Permettre une découverte locale sans transmission de données à un prestataire distant, si techniquement réalisable.
2. Présenter une information enfant courte avant la création du profil et une information parentale accessible.
3. Avant toute photo ou autre donnée envoyée à un fournisseur IA, présenter un écran distinct indiquant les données transmises, le fournisseur/catégorie de destinataire, les finalités, la rétention connue et les éventuels transferts.
4. Si cette opération repose sur le consentement, obtenir le consentement requis selon l'âge et le droit applicable avant l'envoi ; conserver une preuve minimale et versionnée.
5. Ne pas utiliser l'absence de consentement pour dégrader ou supprimer une progression déjà acquise ; prévoir une alternative locale ou un parcours sans génération distante.
6. Prévoir un mécanisme simple de retrait, avec explication des conséquences et arrêt des traitements futurs fondés sur le consentement.
7. Ne jamais présenter le consentement à l'IA comme une acceptation de publicité, d'analytics ou d'entraînement du modèle.

Ces propositions doivent être validées avant de devenir des spécifications normatives.

## 5. Photos scolaires : précautions spécifiques

Une photographie de page scolaire peut contenir des informations relatives à l'enfant ou à des tiers : nom, prénom, établissement, annotations manuscrites, visage, coordonnées ou autres détails visibles. Les photos doivent donc être traitées comme potentiellement personnelles.

Mesures à étudier :
- cadrage et recadrage côté appareil ;
- suppression des métadonnées EXIF/GPS ;
- avertissement de ne pas photographier de visages, noms complets, copies d'autres enfants ou documents administratifs ;
- détection ou masquage local lorsque raisonnablement possible ;
- transfert uniquement des images nécessaires à la génération demandée ;
- absence de réutilisation pour entraînement ou publicité, sauf analyse et consentement séparés valides — recommandation produit : interdire cette réutilisation ;
- suppression des fichiers temporaires après traitement selon un délai techniquement vérifié ;
- absence de stockage dans les logs, analytics et artefacts CI.

## 6. Registre de décision par finalité

Pour chaque finalité, le responsable de traitement devra compléter :
- finalité précise et absence de finalités incompatibles ;
- base légale unique retenue ;
- justification factuelle et test de nécessité ;
- catégorie de personnes concernées et tranche d'âge ;
- données, destinataires et transferts ;
- durée et événement déclencheur de suppression ;
- information et droits applicables ;
- mesures techniques et organisationnelles ;
- validation du DPO/conseil si applicable.

Aucune base légale ne doit être déclarée définitive sur la seule base de ce document.

## 7. Références officielles à faire vérifier au moment de la validation

- Loi Informatique et Libertés, article 45 (CNIL) : https://www.cnil.fr/fr/le-cadre-national/la-loi-informatique-et-libertes
- RGPD, article 8 et chapitre II (CNIL) : https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre2
- CNIL, le contrat comme base légale : https://www.cnil.fr/fr/les-bases-legales/contrat
- CNIL, l'intérêt légitime : https://www.cnil.fr/fr/les-bases-legales/interet-legitime
- CNIL, les bases légales : https://www.cnil.fr/fr/les-bases-legales/liceite-essentiel-sur-les-bases-legales
- CNIL, recommandation relative aux applications mobiles : https://www.cnil.fr/fr/la-recommandation-de-la-cnil-sur-les-applications-mobiles
- CNIL, encadrer la capacité d'agir des mineurs en ligne : https://www.cnil.fr/fr/recommandation-1-encadrer-la-capacite-dagir-des-mineurs-en-ligne

## 8. Statut

Document préparatoire. Les hypothèses doivent être confrontées au parcours contractuel réel, au fournisseur IA choisi, aux contrats, aux données effectivement collectées et à la qualification juridique de l'exploitant.

**P9 reste bloquante** avant toute mise à disposition réelle à des familles. Les tests synthétiques locaux peuvent continuer dans le périmètre autorisé. Aucun fournisseur distant, aucune collecte réelle, aucun changement de production et aucune dépense ne sont autorisés par ce document.
