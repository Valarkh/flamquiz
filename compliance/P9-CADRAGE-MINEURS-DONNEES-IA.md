# P9 — Préparation du cadrage conformité mineurs de Flam'Quiz

**Statut :** dossier préparatoire produit / protection des données, non juridique et non validant.
**Base technique :** `vibe/m170b2-guest-quota-634a74` @ `2666946c542a81276b6096ad18841b6eaf27705e`.
**Branche :** `prep/p9-minors-compliance-20261229`.
**Aucun code, migration, collecte ou activation n'est autorisé par ce document.**

> Ce document organise les décisions et les vérifications à faire. Il ne constitue ni une consultation juridique, ni une AIPD achevée, ni une validation de conformité. Les qualifications, bases légales, contrats, durées et obligations doivent être validés par le responsable de traitement et, si nécessaire, un professionnel compétent / DPO.

## 1. Pourquoi P9 est un vrai verrou

Flam'Quiz vise des enfants, avec des profils scolaires, de la progression, des quiz générés à partir de photos de supports d'apprentissage et un fournisseur IA en aval. Le traitement peut donc concerner :
- données d'identification du compte adulte et identifiants pseudonymes d'espace/profil enfant ;
- niveau scolaire, matières, résultats, erreurs, progression et historique ;
- photos de cahiers, fiches et documents qui peuvent révéler noms, établissement, classe, écriture manuscrite ou informations sur des tiers ;
- prompts, contenus extraits, quiz générés et données techniques ;
- données transmises aux hébergeurs, à Supabase/Auth et au fournisseur IA.

L'objectif produit ne justifie pas automatiquement chaque collecte. Il faut relier chaque donnée à une finalité, une base légale, une durée, des destinataires, des droits et des mesures.

## 2. Repères réglementaires à ne pas simplifier

### 2.1 Âge et consentement des mineurs en France

L'article 8 RGPD vise le cas où le traitement est fondé sur le consentement dans le cadre d'une offre directe de service de la société de l'information à un enfant. La France a fixé à **15 ans** l'âge auquel un mineur peut consentir seul à ce traitement. En-dessous de 15 ans, la loi Informatique et Libertés prévoit un consentement conjoint du mineur et du ou des titulaires de l'autorité parentale.

Cela ne signifie pas :
- que 15 ans est un âge général d'accès à toute application ;
- que le consentement est nécessairement la bonne base légale pour chaque finalité ;
- qu'une simple case « parent » ou la création d'un compte adulte suffit à démontrer l'autorité parentale ;
- qu'un consentement unique couvre les traitements du fournisseur IA, de l'hébergeur et toutes les finalités.

Il faut d'abord qualifier le service : Flam'Quiz est-il proposé directement à l'enfant, au parent, ou aux deux ? Qui choisit les finalités et les moyens ? Pour chaque finalité, déterminer la base légale appropriée. Si le consentement est retenu, concevoir un recueil valable, granulaire, documenté, retirable et adapté à l'âge.

### 2.2 Information adaptée à l'enfant

L'information doit être claire, simple, accessible et compréhensible pour l'enfant, en plus de l'information destinée à l'adulte responsable. L'enfant doit comprendre au minimum :
- quelles informations sont utilisées ;
- pourquoi les photos sont envoyées à une IA ;
- qui reçoit les photos ou leur contenu ;
- si les photos sont conservées, combien de temps et où ;
- comment demander aide, accès ou suppression avec l'adulte ;
- ce qui se passe en cas de perte d'un espace invité.

Une longue politique de confidentialité seule ne suffit pas comme expérience d'information adaptée.

### 2.3 Responsable de traitement et sous-traitants

Ne pas présumer que le fournisseur IA est automatiquement un simple sous-traitant. Il faut analyser les rôles réels : finalités propres, réutilisation, entraînement, historique, support, télémétrie, conservation, sous-traitants ultérieurs et transferts.

Pour chaque prestataire traitant des données pour le compte de Flam'Quiz, vérifier le contrat article 28 RGPD : objet, durée, nature, finalités, catégories de données/personnes, instructions, confidentialité, sécurité, assistance droits/AIPD, sort des données en fin de service, audits et sous-traitants ultérieurs.

### 2.4 Transferts hors UE/EEE

Pour chaque flux, identifier pays d'hébergement, support, accès distant, sous-traitants et éventuels transferts ultérieurs. Un transfert hors UE/EEE exige un mécanisme du chapitre V RGPD (décision d'adéquation ou garanties appropriées telles que clauses contractuelles types, selon le cas) et une analyse des garanties effectives. Une promesse commerciale « données européennes » ne suffit pas sans examiner les flux d'accès et de support.

### 2.5 AIPD

L'AIPD est obligatoire si le traitement est susceptible d'engendrer un risque élevé pour les droits et libertés. Il faut réaliser au minimum un examen documenté des critères et risques, et non déclarer automatiquement « AIPD obligatoire » ou « inutile ». Le contexte mineurs, les photos, l'IA, l'évaluation/progression et l'échelle envisagée justifient un examen formel avant ouverture.

## 3. Cartographie initiale des traitements à valider

| Traitement | Données possibles | Question / décision attendue |
|---|---|---|
| Compte adulte | e-mail, identifiant Auth, état de confirmation | Qui est responsable, quelles finalités, quelles preuves d'autorité parentale sont réellement nécessaires ? |
| Espace invité | identifiant pseudonyme, appareil, dates | Quelles données sont indispensables avant rattachement ? |
| Profil enfant | prénom/pseudonyme, niveau, avatar/couleur | Peut-on éviter nom complet, date de naissance et données non nécessaires ? |
| Progression | quiz, réponses, scores, matières, badges | Durée utile, accès parent/enfant, export/suppression, séparation des profils |
| Génération photo IA | image, métadonnées, prompt, résultat | Traitement exact, destinataires, conservation temporaire, réutilisation, transferts |
| Quiz généré | questions, réponses, chapitre, image éventuelle | Durée de conservation, suppression, contenu pouvant révéler des informations personnelles |
| Support / sécurité | journaux techniques, erreurs, appareil | Minimisation, accès, durée et dissociation des données pédagogiques |
| Anti-abus futur | signaux pseudonymes éventuels | Bloqué tant que finalité, proportionnalité, base, durée, accès et recours ne sont pas validés |
| Budget IA | compteurs/coûts techniques | Éviter d'y inclure des données enfant ; distinguer facturation et données pédagogiques |

## 4. Photos scolaires : garde-fous produit et techniques à décider

Les photos peuvent contenir davantage que la leçon à réviser : nom/prénom, établissement, classe, annotations de l'enseignant, visages en arrière-plan, autres élèves, coordonnées ou informations sensibles accidentelles.

Avant toute ouverture :
1. Informer avant l'envoi que la photo sera transmise au service IA et expliquer le chemin de traitement.
2. Demander de cadrer uniquement la page utile et de masquer les noms, visages et informations non nécessaires.
3. Étudier une prévisualisation avec recadrage/retouche locale et avertissement explicite.
4. Supprimer les métadonnées EXIF/GPS côté client avant envoi ; vérifier les octets réellement transmis.
5. Éviter la conservation serveur des images sources si elle n'est pas strictement nécessaire ; si conservation nécessaire, fixer finalité, accès, chiffrement et durée.
6. Vérifier si le fournisseur conserve images, prompts, sorties ou journaux, et s'il les réutilise pour entraîner/améliorer ses modèles.
7. Documenter les sous-traitants ultérieurs et les flux hors UE/EEE.
8. Définir les procédures de suppression, y compris fournisseur, stockage temporaire, sauvegardes et journaux.
9. Prévoir un mécanisme de signalement si une photo contient les données d'un tiers ou un contenu sensible.

La validation doit porter sur les requêtes réellement émises par le runtime et le fournisseur retenu, pas seulement sur les déclarations de l'interface.

## 5. Principes de minimisation proposés

À confirmer avec le responsable de traitement :
- préférer un pseudonyme/prénom d'usage au nom complet ;
- ne pas collecter date de naissance précise si une tranche d'âge suffit ;
- ne pas collecter adresse, établissement, classe ou localisation ;
- ne pas ajouter de publicité, profilage commercial ou revente de données enfant ;
- ne pas entraîner de modèle sur les données Flam'Quiz ;
- ne pas conserver les images sources ou prompts au-delà du temps strictement nécessaire ;
- ne pas inclure contenu de quiz, photo, nom d'enfant ou token dans logs techniques ;
- ne pas utiliser de fingerprinting invasif ;
- séparer les données pédagogiques, sécurité/anti-abus et comptabilité/coût fournisseur ;
- fournir des paramètres protecteurs par défaut.

## 6. Droits, rétention et suppression

Il faut construire une matrice par catégorie de données :
- responsable de la demande (parent, enfant, mineur de 15 ans ou plus selon le fondement et les droits applicables) ;
- vérification proportionnée de l'identité et de l'autorité ;
- accès, rectification, effacement, limitation, opposition et portabilité selon les conditions applicables ;
- délai de réponse et canal de contact ;
- suppression active, files d'attente, sauvegardes, fournisseur IA et sous-traitants ;
- exceptions et obligations légales de conservation, documentées ;
- traitement des espaces invités perdus ou abandonnés ;
- gestion des données d'un enfant lorsque le compte adulte est supprimé ou converti.

Aucune durée chiffrée ne doit être décidée par intuition. Pour chaque donnée : finalité, durée d'utilité, obligation éventuelle, point de départ, purge, sauvegarde et preuve de purge. Les traces anti-abus prévues par P1 restent bloquées tant que leur finalité et leur durée ne sont pas validées.

## 7. Sécurité et gouvernance

- Cartographier les flux et les accès de chaque prestataire.
- Vérifier contrôle d'accès, chiffrement en transit et au repos, séparation des profils/familles, sauvegardes et restauration.
- Définir procédure de violation de données, notification interne, évaluation du risque et notifications réglementaires/personnes si requises.
- Définir qui peut accéder aux photos, contenus de quiz, logs et demandes de support.
- Tenir le registre des traitements si applicable et documenter les décisions de conformité.
- Évaluer la nécessité d'un DPO/DPO externe selon les obligations et le contexte réel.
- Vérifier les contrats et la liste des sous-traitants avant tout fournisseur réel.
- Réexaminer l'analyse lors d'un changement de fournisseur, finalité, fonctionnalité, catégorie de données ou volume.

## 8. Conditions minimales avant tout test avec des familles

P9 ne doit être considérée comme levée que lorsque les points suivants sont documentés et validés par le responsable de traitement :
- qualification du service et des rôles des acteurs ;
- cartographie complète des données et flux ;
- base légale par finalité ;
- dispositif valable d'information et, si requis, de consentement parent/enfant ;
- parcours adapté aux enfants et aux parents ;
- contrats de sous-traitance et sous-traitants ultérieurs examinés ;
- transferts hors UE/EEE encadrés ;
- politique de conservation/suppression opérationnelle et testée ;
- droits des personnes et contact opérationnels ;
- examen AIPD réalisé et AIPD finalisée si requise ;
- photos IA et politique fournisseur validées ;
- sécurité, incidents, support et contrôle d'accès documentés ;
- anti-abus réévalué avec finalité, proportionnalité, rétention et recours ;
- décision écrite de mise à disposition, périmètre et population de test.

Les tests techniques sur données synthétiques et environnements locaux peuvent continuer. Aucun test familial ou externe n'est autorisé par ce document.

## 9. Décisions produit à obtenir — sans les présupposer

1. **Public et rôle** : le service est-il destiné d'abord au parent, à l'enfant, ou aux deux ? Le parent doit-il être présent pour le premier usage ?
2. **Tranches d'âge** : quelles tranches sont réellement visées ? La présence de profils 6e et Seconde ne suffit pas à définir l'âge légal.
3. **Photos** : les photos peuvent-elles être envoyées directement par l'enfant, ou seulement depuis une session parentale autorisée ?
4. **Données fournisseur IA** : fournisseur envisagé, région, rétention, entraînement, support, sous-traitants et mécanisme de transfert.
5. **Compte invité** : comment l'information et les autorisations sont-elles présentées avant la première photo, sachant que le mode invité ne possède pas encore de compte adulte ?
6. **Rétention** : quelles données sont nécessaires pour fournir le service, lesquelles sont nécessaires pour la sécurité, et lesquelles doivent être supprimées immédiatement après traitement ?
7. **Droits parent/enfant** : qui peut consulter/exporter/supprimer les données et comment traiter une demande contradictoire ?
8. **Test privé** : population, appareils, durée, données autorisées, information et mécanisme de retrait.

Ces choix ne sont pas codés et ne doivent pas être transformés en cases cochées par défaut.

## 10. Sources officielles de départ

- Loi Informatique et Libertés, article 45 (mineurs, seuil français de 15 ans) : https://www.cnil.fr/fr/le-cadre-national/la-loi-informatique-et-libertes
- CNIL, consentement et mineurs : https://cnil.fr/fr/les-bases-legales/consentement
- CNIL, recommandation relative aux applications mobiles, version modifiée publiée le 8 avril 2025 : https://www.cnil.fr/sites/default/files/2025-04/recommandation-applications-mobiles-modifiee.pdf
- CNIL, information et droits des mineurs par le design : https://cnil.fr/fr/recommandation-6-renforcer-linformation-et-les-droits-des-mineurs-par-le-design
- CNIL, questions-réponses sur l'IA générative : https://cnil.fr/fr/les-questions-reponses-de-la-cnil-sur-lutilisation-dun-systeme-dia-generative
- CNIL, responsable de traitement et sous-traitant : https://www.cnil.fr/fr/responsable-de-traitement-et-sous-traitant-6-bonnes-pratiques-pour-respecter-les-donnees
- CNIL, AIPD : https://www.cnil.fr/fr/definition/analyse-dimpact
- CNIL, transferts hors UE : https://www.cnil.fr/fr/les-outils-de-la-conformite/transferer-des-donnees-hors-de-lue
- RGPD (UE) 2016/679, notamment articles 5, 6, 8, 12–14, 25, 28, 32, 35 et chapitre V : https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX%3A32016R0679

**Conclusion :** P9 est un chantier de gouvernance et de protection des données, pas une simple case de consentement à ajouter. Il faut d'abord qualifier le service, les finalités et les prestataires ; ensuite seulement concevoir le parcours et les mécanismes techniques correspondants.
