# P9 — Vérification de l'âge et de l'autorité parentale : options proportionnées

**Statut :** analyse de conception préparatoire ; aucune méthode n'est adoptée juridiquement ou techniquement.
**Branche :** `prep/p9-minors-compliance-20261229`.
**Périmètre :** vérification nécessaire uniquement lorsqu'un traitement repose sur le consentement et que le droit impose l'accord conjoint du mineur et du titulaire de l'autorité parentale.

## 1. Point de départ juridique

En France, pour les traitements relevant de l'offre directe de services de la société de l'information et fondés sur le consentement, l'article 45 de la loi Informatique et Libertés fixe le seuil à 15 ans : en dessous, le consentement doit être donné conjointement par le mineur et le ou les titulaires de l'autorité parentale.

La CNIL précise notamment :
- qu'il n'existe pas de solution miracle ;
- qu'une simple déclaration d'âge peut être contournée ;
- qu'une vérification par e-mail peut être insuffisante selon le contexte ;
- que la méthode doit être proportionnée aux risques et minimiser les données ;
- que, pour le consentement visé, l'accord d'un seul titulaire de l'autorité parentale est en principe considéré suffisant pour un acte usuel, l'autre titulaire devant pouvoir exprimer son opposition.

Références : recommandations CNIL n°4 et n°7 et article 45. La qualification d'un traitement comme relevant de l'article 45 et la portée de l'acte usuel doivent être confirmées pour Flam'Quiz.

## 2. Séparer trois vérifications différentes

Ne pas confondre :

1. **Tranche d'âge de l'enfant** : nécessaire pour savoir quelles règles s'appliquent.
2. **Contrôle de la personne adulte** : établir qu'une personne adulte est bien à l'origine de l'action.
3. **Autorité parentale** : établir, avec un niveau d'effort raisonnable, que cette personne est habilitée à donner l'accord pour l'enfant concerné.

Une adresse e-mail confirmée prouve principalement la maîtrise de cette adresse. Elle ne prouve pas à elle seule l'âge, l'identité civile, le lien avec l'enfant ni l'autorité parentale.

La décision M170-P10 exige déjà une confirmation réelle de l'e-mail avant d'attribuer des droits parentaux ; cette exigence technique est un minimum, pas une preuve juridique complète d'autorité parentale.

## 3. Évaluation du risque propre à Flam'Quiz

Facteurs qui réduisent le risque :
- profil enfant pseudonyme et mono-appareil en mode invité ;
- pas de réseau social, publication publique, messagerie ou géolocalisation envisagée ;
- pas de publicité ni profilage commercial enfant ;
- photos limitées à la génération pédagogique, sous réserve d'une minimisation et d'une rétention vérifiées.

Facteurs qui augmentent le risque :
- utilisateurs principalement mineurs ;
- photos de supports scolaires pouvant contenir des données personnelles ;
- transmission à un fournisseur IA externe ;
- conservation d'un historique pédagogique lié à un profil ;
- possibilité qu'un adulte obtienne un accès parental sur le profil d'un enfant.

Conséquence : une déclaration d'âge seule ou une simple confirmation d'e-mail ne doit pas être présentée comme une garantie suffisante pour activer le contrôle parental ou autoriser à elle seule un traitement photo à risque plus élevé.

## 4. Options de vérification

### Option A — Déclaration d'âge + e-mail adulte confirmé

Parcours :
- l'enfant indique sa tranche d'âge ;
- si moins de 15 ans et si le traitement est fondé sur le consentement, l'enfant exprime son propre choix ;
- un adulte saisit son e-mail ;
- l'adulte confirme la possession de l'adresse par lien ou code ;
- il atteste être titulaire de l'autorité parentale et accepte l'information correspondante.

Avantages :
- très faible friction ;
- faible collecte ;
- cohérent avec le flux Supabase déjà étudié.

Limites :
- l'âge déclaré peut être faux ;
- l'e-mail ne prouve pas l'autorité parentale ;
- l'attestation n'est pas une vérification indépendante.

Usage possible : première couche de vérification pour un traitement de risque faible, seulement après analyse et validation juridique. Ne pas l'utiliser comme preuve forte pour ouvrir toutes les fonctions parentales.

### Option B — Confirmation par un canal adulte déjà vérifié

Parcours :
- l'adulte s'authentifie avec un compte adulte distinct ;
- confirmation par e-mail et, si nécessaire, second facteur ou canal déjà vérifié ;
- attestation explicite de l'autorité parentale ;
- liaison enfant-parent explicite, journalisée et révocable.

Avantages :
- séparation nette de la session enfant et de la session parent ;
- moins de risque de simple clic accidentel ;
- réutilise le compte adulte et le contrôle de session.

Limites :
- prouve le contrôle du compte/canal, pas automatiquement l'autorité parentale ;
- un compte adulte peut être partagé ou contrôlé par une personne non habilitée.

Usage possible : fonctions parentales ordinaires et consentements de risque faible à modéré, si l'analyse de risque et la validation juridique l'acceptent.

### Option C — Attestation renforcée / justificatif via tiers spécialisé

Parcours :
- solliciter une vérification renforcée uniquement si les risques le justifient ;
- privilégier un tiers qui renvoie un résultat minimal (par exemple, vérification effectuée / tranche d'âge) sans remettre le document à Flam'Quiz ;
- ne pas conserver copie de pièce d'identité ni données biométriques chez Flam'Quiz ;
- documenter les données vues par le tiers, les transferts, la durée, la sécurité, le contrat et la preuve fournie.

Avantages :
- niveau d'assurance potentiellement plus élevé.

Limites :
- coûts, friction et dépendance fournisseur ;
- risque de collecte excessive ;
- une pièce d'identité seule peut être empruntée et ne prouve pas le lien parental ;
- la biométrie ou reconnaissance faciale serait disproportionnée en première intention pour le service.

Usage possible : uniquement si une analyse de risque démontre qu'une mesure plus forte est nécessaire et si une solution proportionnée est disponible.

### Option D — Signal d'âge ou contrôle parental fourni par le système d'exploitation

La CNIL encourage les outils non intrusifs des systèmes d'exploitation, capables de communiquer une tranche d'âge ou une permission parentale sans multiplier les données envoyées à des tiers.

Avantages :
- potentiellement respectueux de la vie privée ;
- peut éviter une vérification distante.

Limites :
- disponibilité et comportement dépendants de la plateforme ;
- ne prouve pas automatiquement l'autorité parentale pour tous les appareils ;
- pas de garantie que le navigateur ou l'appareil expose aujourd'hui un signal exploitable.

Usage possible : piste à étudier, pas une dépendance du lancement tant que la disponibilité réelle n'est pas démontrée.

## 5. Recommandation provisoire pour Flam'Quiz

Ne pas imposer de pièce d'identité à toutes les familles.

Adopter une approche par niveaux, sous réserve de validation juridique :

**Niveau 1 — accès invité et fonctions sans traitement fondé sur consentement parental**
- accès enfant direct selon la décision produit ;
- tranche d'âge demandée uniquement si nécessaire ;
- ne pas activer de fonction parentale par simple déclaration de l'enfant ;
- fonctions distantes limitées à celles dont la base légale et le parcours ont été validés.

**Niveau 2 — rattachement parent et fonctions parentales**
- compte adulte séparé ;
- e-mail confirmé par le backend ;
- attestation explicite de l'autorité parentale ;
- liaison à l'enfant avec trace horodatée et révocable ;
- mécanisme permettant à un autre titulaire de l'autorité parentale de signaler une opposition ou un problème ;
- ne pas affirmer que ces mesures prouvent irréfutablement l'autorité parentale.

**Niveau 3 — traitement facultatif plus sensible**
- analyse de risque spécifique ;
- accord conjoint enfant + parent si la base légale est le consentement et si l'enfant a moins de 15 ans ;
- preuve versionnée de chaque choix ;
- mesure de vérification renforcée uniquement si nécessaire et proportionnée ;
- aucun envoi photo avant que les conditions juridiques et techniques soient satisfaites.

## 6. Garde-fous UX et sécurité

- L'adulte doit agir dans un parcours distinct de l'enfant, sans demander à l'enfant de transmettre un code parental.
- Les codes et liens sont à usage unique, à durée courte, liés à une intention précise et protégés contre le rejeu.
- L'adresse e-mail ne doit pas être visible dans l'espace enfant.
- Le serveur, et non le navigateur, décide si le statut parent est vérifié.
- Un changement d'adresse ou une révocation invalide les autorisations qui en dépendent selon une procédure définie.
- Ne pas autoriser l'accès à tous les profils ou données d'une famille sur la seule base de l'e-mail confirmé.
- Prévoir le traitement des cas de séparation, désaccord, autorité parentale exclusive, tutelle et demande de retrait.
- Ne pas demander de copie de jugement ou de pièce d'identité par défaut ; prévoir un traitement exceptionnel et sécurisé des situations litigieuses.
- Toute opposition ou contestation doit suspendre le traitement facultatif concerné jusqu'à résolution, sans supprimer automatiquement les acquis de l'enfant.
- Limiter les traces de vérification à ce qui est nécessaire pour démontrer les efforts raisonnables.

## 7. Modèle de preuve minimal à envisager

Pour un consentement lié à une finalité précise :
- identifiant de preuve aléatoire ;
- identifiant de l'enfant/profil pseudonyme ;
- identifiant du compte adulte ;
- code de finalité et version de l'information ;
- choix de l'enfant et horodatage ;
- choix de l'adulte et horodatage ;
- méthode et résultat de vérification ;
- statut (actif, retiré, contesté, remplacé) ;
- référence de l'opération précédente si renouvellement.

Ne pas enregistrer dans cette preuve : copie d'identité, visage, photo scolaire, mot de passe, access token, contenu de quiz ou données inutiles.

Les durées de conservation des preuves doivent être justifiées séparément et documentées dans le registre.

## 8. Questions à résoudre avant implémentation

1. Quels traitements de Flam'Quiz reposent réellement sur le consentement au sens de l'article 45 ? Ne pas présumer que toutes les données du service en dépendent.
2. Le service peut-il fournir une découverte locale sans compte ni transmission IA avant l'intervention d'un parent ?
3. Pour la génération photo, la base légale finale est-elle le consentement, et quel est le niveau de risque après sélection du fournisseur et de ses conditions ?
4. Le parcours de rattachement adulte doit-il permettre une preuve supplémentaire dans certains cas (opposition, incohérence, contestation) ?
5. Quel mécanisme de preuve est acceptable au regard du rapport entre risque, friction et minimisation ?

## 9. Critères d'acceptation avant mise à disposition

- Aucun e-mail simplement saisi ou envoyé ne confère de droits parentaux.
- Confirmation réelle vérifiée côté serveur.
- Les droits parentaux ne sont pas déduits uniquement de `is_anonymous = false`.
- Consentement enfant et parent enregistrés séparément lorsque requis.
- Refus de l'enfant bloque le traitement fondé sur son consentement.
- Refus/absence de validation parentale bloque le traitement concerné pour les moins de 15 ans lorsque requis.
- Aucun justificatif d'identité ou donnée biométrique collecté par défaut.
- Un compte adulte ne peut pas accéder à un profil enfant sans liaison vérifiée.
- Une contestation ou opposition déclenche une procédure définie, sans effacement automatique des données pédagogiques.
- Tests des cas de séparation, autorité exclusive, tutelle, changement d'adresse, lien expiré, rejeu, révocation et conflit.

## 10. Références officielles

- CNIL, recommandation 7 : vérifier l'âge et l'accord parental dans le respect de la vie privée : https://www.cnil.fr/fr/recommandation-7-verifier-lage-de-lenfant-et-laccord-des-parents-dans-le-respect-de-sa-vie-privee
- CNIL, recommandation 4 : rechercher le consentement d'un parent pour les moins de 15 ans : https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans
- Loi Informatique et Libertés, article 45 : https://www.cnil.fr/fr/le-cadre-national/la-loi-informatique-et-libertes
- CEPD, lignes directrices sur le consentement, paragraphes relatifs à la vérification de l'âge et de l'autorité parentale : https://www.cnil.fr/sites/default/files/atoms/files/lignes_directrices_du_cepd_sur_le_consentement.pdf
- CNIL, recommandation applications mobiles modifiée, section protection des mineurs : https://www.cnil.fr/sites/default/files/2025-04/recommandation-applications-mobiles-modifiee.pdf

## 11. Statut

Document de conception préparatoire, non juridique et non implémenté. La méthode définitive dépend de la qualification de chaque finalité, du fournisseur IA retenu, des risques réels et de la validation du responsable de traitement / conseil compétent.

**P9 reste bloquante** avant toute mise à disposition réelle à des familles. Aucun changement de code, collecte réelle, fournisseur distant, déploiement ou dépense n'est autorisé par ce document.
