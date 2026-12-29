# P9 — Architecture d'information enfant / parent et textes provisoires

**Statut :** proposition UX et rédactionnelle préparatoire. Les textes ne sont pas publiables en l'état : identité du responsable, bases légales, prestataires, durées, transferts et modalités de droits restent à confirmer.
**Branche :** `prep/p9-minors-compliance-20261229`.

## 1. Objectif

Informer l'enfant sans le submerger, donner au parent les informations complètes et présenter les informations au moment où elles sont utiles. Une notice courte ne remplace jamais la politique complète ni les informations obligatoires du RGPD.

La CNIL recommande une information concise, accessible, adaptée au support et à l'âge ; les informations destinées aux mineurs doivent être rédigées en termes clairs et simples. L'article 45 de la loi Informatique et Libertés impose expressément cette clarté pour les traitements concernés.

## 2. Architecture en couches

### Couche A — information enfant, au démarrage

À afficher avant la création du profil ou tout traitement distant, selon le parcours validé :
- phrase simple sur les données enregistrées ;
- indication claire que les photos peuvent être envoyées à un service d'IA seulement lors d'une action explicite ;
- rappel de ne pas photographier de visages, noms complets, coordonnées ou documents personnels ;
- accès visible à « En savoir plus » et à « Demander à un parent » ;
- choix compréhensible, sans bouton précoché ni formulation culpabilisante.

### Couche B — information parentale complète

Accessible avant l'autorisation d'un traitement qui nécessite son intervention :
- identité et coordonnées du responsable de traitement ;
- finalités, bases légales et caractère obligatoire/facultatif ;
- données et catégories de données ;
- destinataires et sous-traitants, pays et transferts ;
- durées ou critères de conservation ;
- droits et moyens de les exercer ;
- retrait du consentement et conséquences ;
- éventuelle prise de décision automatisée (à confirmer ; aucune décision produisant un effet juridique ou similaire ne doit être présumée).

### Couche C — information contextuelle au bon moment

Ne pas demander un consentement global au premier écran. Présenter un rappel bref juste avant :
- la première création de profil ;
- la première photo et transmission au fournisseur IA ;
- le rattachement à un compte adulte ;
- l'activation d'une fonctionnalité facultative nouvelle ;
- une demande d'effacement ou une opération irréversible.

Chaque écran doit expliquer la finalité précise et ce qui se passe si l'utilisateur refuse.

## 3. Textes enfant provisoires — à valider

### 3.1 Écran de bienvenue

**Titre :** Bienvenue dans Flam'Quiz !

**Texte :**
« Flam'Quiz t'aide à réviser avec des quiz. Pour garder tes quiz et tes progrès, l'application enregistre quelques informations comme ton pseudo, ton niveau et tes résultats sur ton espace.

Quand tu demandes un quiz à partir d'une photo, cette photo peut être envoyée à un service d'intelligence artificielle pour préparer les questions. Ne photographie pas ton visage, ton nom complet, ton adresse ou les informations d'autres personnes.

Tu peux demander à un parent de lire les explications avec toi. »

Actions possibles :
- « Continuer » (uniquement si le parcours juridique autorise effectivement la création de l'espace) ;
- « Lire les informations » ;
- « Demander à un parent ».

Ne pas présenter « Continuer » comme un consentement à toutes les finalités.

### 3.2 Avant la première photo / transmission IA

**Titre :** Avant d'envoyer ta photo

**Texte :**
« Pour fabriquer ton quiz, Flam'Quiz doit envoyer la photo que tu as choisie et les informations nécessaires au quiz à notre fournisseur d'intelligence artificielle [nom à confirmer].

Cette photo sert à préparer les questions. Elle n'est pas utilisée pour faire de la publicité. [La règle de non-réutilisation pour l'entraînement doit être garantie contractuellement avant d'afficher cette phrase.]

Vérifie que la photo ne montre pas de visage, de nom complet, d'adresse ou de document personnel. Tu peux aussi annuler et choisir une autre façon de réviser. »

Actions :
- « Continuer avec un parent » si un accord conjoint est juridiquement requis ;
- « Annuler » ;
- lien « Ce qui est envoyé et combien de temps c'est gardé ».

Ne pas afficher ce texte tant que le fournisseur, les transferts, la rétention et la base légale ne sont pas renseignés. Les crochets sont des champs bloquants, pas du texte à publier.

### 3.3 Refus ou annulation

**Titre :** Pas de problème

**Texte :**
« Tu peux continuer à utiliser les fonctions qui ne nécessitent pas l'envoi d'une photo. Rien ne sera envoyé au service d'intelligence artificielle pour cette demande. »

Cette promesse n'est valable que si le parcours technique garantit effectivement zéro envoi et aucune génération distante.

## 4. Textes parent provisoires — à valider

### 4.1 Résumé parent

**Titre :** Les données utilisées par Flam'Quiz

« Flam'Quiz utilise un profil pseudonyme, le niveau scolaire, les quiz et les résultats pour fournir les fonctions de révision et conserver la progression. Lorsque l'enfant demande une génération à partir d'une photo, les données nécessaires sont transmises à [fournisseur et pays à confirmer] pour produire le quiz.

Le profil invité est conservé sur le même appareil et n'expire pas après quelques jours ou semaines. La perte ou l'effacement des données locales avant rattachement peut rendre la progression irrécupérable. La progression n'est pas conditionnée à un abonnement.

Vous pouvez consulter la politique complète, demander l'accès, la rectification ou l'effacement lorsque ces droits s'appliquent, et retirer un consentement lorsque le traitement repose sur celui-ci. »

Cette synthèse ne remplace pas l'information détaillée prévue aux articles 13/14 RGPD. Le texte final doit préciser les bases légales et les durées exactes.

### 4.2 Écran de décision parentale pour traitement fondé sur consentement

**Titre :** Autorisation de l'envoi de la photo

« Vous autorisez [nom du responsable] à transmettre la photo choisie et les paramètres strictement nécessaires à [fournisseur] afin de générer un quiz. La photo peut contenir des informations personnelles visibles ; vérifiez son contenu avant validation.

Finalité : génération du quiz demandé.
Base légale : consentement, uniquement si cette base est confirmée dans la matrice finale.
Destinataire : [fournisseur, entité contractante et pays].
Conservation par Flam'Quiz : [durée validée].
Conservation par le fournisseur : [durée contractuelle vérifiée].
Réutilisation pour entraînement : interdite par la politique produit ; ne l'affirmer qu'après preuve contractuelle.
Retrait : [chemin simple dans l'espace parent].

Le refus n'efface pas la progression déjà acquise et n'empêche pas l'utilisation des fonctions qui ne nécessitent pas cet envoi. »

Ne pas activer le bouton de confirmation tant que les champs entre crochets ne sont pas remplacés par des informations exactes.

## 5. Règles d'interface et de preuve

- Aucun consentement précoché, implicite ou noyé dans les CGU.
- Séparer chaque finalité facultative et éviter les cases groupées.
- Le bouton « Continuer » pour créer un espace ne doit pas enregistrer un consentement IA si ce n'est pas sa finalité clairement indiquée.
- Si l'enfant a moins de 15 ans et que le traitement repose sur le consentement dans le cadre visé par l'article 45, prévoir le consentement conjoint de l'enfant et du titulaire de l'autorité parentale.
- Pour 15 ans et plus, ne pas demander automatiquement un consentement parental au titre de l'article 45 ; analyser les autres règles applicables et le parcours contractuel.
- La preuve de consentement doit conserver au minimum : finalité/version du texte, horodatage, état du choix, identifiant de la personne/du compte concerné, méthode de vérification appropriée et retrait éventuel. Éviter de stocker une copie de pièce d'identité sauf nécessité démontrée et proportionnée.
- La confirmation d'adresse e-mail seule ne prouve pas l'autorité parentale. Le contrôle requis doit être déterminé selon le risque et le cadre juridique.
- Enregistrer les versions de notices affichées ; pouvoir prouver quelle information était présentée au moment du choix.
- Rendre les droits accessibles depuis l'espace parent et expliquer à l'enfant qu'il peut demander de l'aide.
- Prévoir l'information des deux publics sans transmettre automatiquement au parent des contenus sensibles ou non nécessaires ; les modalités d'accès aux données du profil enfant doivent être analysées et annoncées.

## 6. Modèle minimal de preuve à concevoir (non implémenté)

Une future table de preuve pourrait contenir :
- `id` (UUID aléatoire) ;
- `subject_scope` (profil / compte adulte / appareil, sans dupliquer de données inutiles) ;
- `purpose_code` ;
- `notice_version` ;
- `choice` (granted / refused / withdrawn) ;
- `recorded_at` ;
- `verification_method` et résultat ;
- `parent_account_id` seulement lorsque nécessaire ;
- `supersedes_id` pour relier un retrait ou une nouvelle version.

Ne pas inclure photo, prompt, mot de passe, jeton d'accès ou contenu de quiz dans la preuve. Les durées de conservation et droits d'accès à cette preuve doivent être définis séparément.

## 7. Cas de test à exiger

1. Enfant refuse l'envoi photo : aucun appel fournisseur, aucune réservation ou consommation de crédit.
2. Enfant annule après sélection : aucun fichier temporaire restant au-delà du délai technique documenté.
3. Enfant de moins de 15 ans : le flux ne transmet rien au fournisseur tant que les consentements conjoints requis ne sont pas valablement recueillis.
4. Utilisateur de 15 ans ou plus : le système n'impose pas mécaniquement une validation parentale au titre du seul seuil de l'article 45 ; les autres contrôles applicables restent en place.
5. Consentement retiré : les futurs traitements concernés sont bloqués ; les données sont traitées selon la politique de retrait/effacement applicable.
6. Nouvelle version de notice : l'ancienne preuve reste traçable et ne vaut pas consentement à une finalité nouvelle.
7. Aucun texte ne promet une durée, une absence d'entraînement, une localisation ou une suppression non démontrée par les contrats et la technique.
8. Les notices restent lisibles à 360 px, compatibles lecteur d'écran, contrastées et sans dark pattern.
9. L'enfant peut accéder à l'information sans être forcé de lire une notice juridique intégrale avant chaque quiz.
10. L'information complète reste disponible depuis le parcours enfant et l'espace parent.

## 8. Références officielles

- Loi Informatique et Libertés, article 45 : https://www.cnil.fr/fr/le-cadre-national/la-loi-informatique-et-libertes
- CNIL, rechercher le consentement d'un parent pour les moins de 15 ans : https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans
- CNIL, information et droits des mineurs par le design : https://www.cnil.fr/fr/recommandation-6-renforcer-linformation-et-les-droits-des-mineurs-par-le-design
- CNIL, information des personnes et transparence : https://www.cnil.fr/fr/conformite-rgpd-information-des-personnes-et-transparence
- CNIL, recommandation applications mobiles modifiée : https://www.cnil.fr/fr/la-recommandation-de-la-cnil-sur-les-applications-mobiles

## 9. Statut

Les textes ci-dessus sont des prototypes UX/rédactionnels, pas des mentions légales définitives. Les champs relatifs au responsable, au fournisseur IA, aux transferts, aux durées, aux bases légales et aux mécanismes de vérification sont bloquants.

**P9 reste bloquante** avant toute mise à disposition réelle à des familles. Les tests synthétiques locaux peuvent continuer. Aucun fournisseur distant, aucune collecte réelle, aucun changement de production et aucune dépense ne sont autorisés par ce document.
