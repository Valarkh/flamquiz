# P9-R6 — Matrice des contrôles par opération

**Nature :** analyse technique en lecture seule et préparation d'implémentation.  
**Branche documentaire :** `prep/p9-r6-pre-auth-architecture-20261229`.  
**Code observé :** branche `vibe/p9-r4-pre-auth-gates-634a74`, HEAD de référence `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Dépendance :** intégrer après livraison et revue de P9-R5 ; ne pas modifier en parallèle ses fichiers runtime/backend.  
**Portée :** cette matrice décrit des contrôles techniques. Elle ne détermine aucune base légale, obligation de consentement, qualité d'acteur ni durée de conservation.

## 1. Règle de conception

Un endpoint protégé doit suivre cet ordre logique :

1. contrôle HTTP préliminaire : méthode, origine, taille maximale au niveau du proxy/serveur, en-têtes indispensables ;
2. authentification du bearer et vérification de l'état réel du sujet ;
3. vérification de l'appareil et de la session active lorsque l'opération l'exige ;
4. contrôle de la finalité/version et de l'état d'autorisation requis, calculé côté serveur ;
5. lecture/validation du corps lorsque celui-ci n'est pas nécessaire aux contrôles précédents ;
6. autorisation du périmètre famille/profil et validation métier ;
7. transaction/écriture atomique, y compris contrôle de finalité et débit de quota lorsqu'ils sont liés ;
8. appel fournisseur ou transfert externe seulement après les contrôles requis.

**Précision réseau :** un serveur HTTP reçoit nécessairement les octets transmis au niveau transport. « Contrôler avant réception » n'est donc pas une promesse réaliste au niveau du handler applicatif. Pour éviter qu'une photo parte du navigateur, le client doit bloquer avant sérialisation/envoi. Pour éviter de bufferiser, parser ou traiter un corps non autorisé, le serveur doit authentifier et contrôler avant lecture du flux lorsque possible, avec limites strictes au proxy et au serveur.

## 2. Matrice des opérations observées

| Opération / route observée | État R4 constaté | Contrôle à placer / renforcer | Résultat attendu |
|---|---|---|---|
| Chargement initial `/runtime-config.json`, Google Fonts | Requêtes observées avant création d'identité | Inventaire des requêtes, ressources locales/système si possible, classification et configuration sans traceur implicite | Découverte locale sans appel Auth ni requête tierce non justifiée |
| Supabase `signInAnonymously()` | Appelé dans le parcours invité après clic de découverte | Gate côté client immédiatement avant l'appel Auth ; état serveur vérifiable avant toute opération métier ultérieure | Aucun utilisateur Auth invité créé si les prérequis applicables ne sont pas satisfaits |
| `POST /devices/enroll` | Lit le JSON avant `authenticator.enroll` | Authentifier le bearer avant lecture du corps ; vérifier session et état invité/adulte ; vérifier gate applicable | Aucun appareil enrôlé pour une session invalide ou non autorisée |
| `POST /guest/bootstrap` | Lit le corps avant `authenticator.bootstrap` | Authentifier et vérifier l'identité invitée avant lecture ; gate avant création famille/profil ; transaction atomique | Pas de profil/famille invité créé hors parcours autorisé |
| `POST /account/adult/provision` | Lecture du corps puis provisioning | Authentifier avant lecture ; exiger identité non anonyme, e-mail confirmé et preuve de réauthentification déjà codées ; contrôler le parcours de conversion | Aucun privilège adulte sur simple saisie d'adresse ou session anonyme |
| `POST /account/conversion/start` | Lit le corps avant contrôle par le service Auth | Auth/session/appareil avant lecture ; valider intent et état ; vérifier les règles applicables au transfert de données | Aucun démarrage de conversion sans sujet et état valides |
| `GET /account/conversion/status` | Authentification effectuée par le service | Contrôle session et accès à l'intent appartenant au sujet ; ne pas exposer l'état d'un autre compte | Statut strictement isolé |
| `POST /account/complete-registration` | Lit le corps avant `completeConversion` | Auth/session avant lecture ; preuve de confirmation e-mail vérifiée par Supabase ; conversion et transfert atomiques | Conversion seulement après preuve serveur valide |
| `POST /family` | Lit le corps avant authentification ; transaction et verrouillage ensuite | Authentifier avant lecture ; rôle adulte et état confirmé ; gate avant création ; conserver verrou et transaction | Un invité ne peut pas créer de famille parentale |
| `GET /family/snapshot` | Authentification avant lecture des données | Vérifier session active, finalités applicables à la consultation et isolation famille | Pas de lecture inter-famille |
| `POST /profiles` | Lit le corps avant `authorizeAdult` ; mutation transactionnelle/CAS | Authentifier avant lecture ; rôle adulte, gate, version ; maintenir CAS et transaction | Pas de création de profil hors droit et finalité active |
| `POST /profiles/:id/level` | Lit le corps avant autorisation profil ; CAS profil/famille | Authentifier et contrôler finalité avant lecture ; conserver vérification du profil, session, CAS atomique | Seul le profil autorisé peut changer de niveau |
| `POST /profiles/:id/quizzes` | Lit le corps avant autorisation profil | Authentifier/gate avant lecture ; garder restriction publication entraînement/bonus et contrôle profil | Pas de publication non autorisée |
| `POST /profiles/:id/quizzes/:quiz/metadata` | Lit le corps avant autorisation profil | Authentifier/gate avant lecture ; valider le périmètre quiz/profil | Métadonnées strictement scopées |
| `GET /profiles/:id/documents` | Autorisation profil avant lecture | Ajouter contrôle finalité de lecture après authentification et avant requête métier | Pas de lecture sans finalité active applicable |
| `PUT /profiles/:id/documents/:doc` | Lit le corps avant autorisation profil | Authentifier/gate avant lecture ; vérifier profil et révision ; mutation atomique | Pas d'écriture sur simple contrôle client |
| `POST /profiles/:id/pin/*` | Corps lu avant `authorizeAdult` pour set/verify/remove ; GET device protégé | Authentifier avant lecture ; rôle adulte, réauthentification/contrôle PIN et finalité pertinente ; ne jamais élargir le droit PIN à l'invité | PIN toujours parent-only selon décision produit |
| `POST /profiles/:id/ai/quiz` | Corps JSON jusqu'à 18 Mo lu avant authentification profil | Gate client avant sérialisation/envoi photo ; côté serveur authentifier/session/appareil et vérifier finalité avant buffer/parse ; limites proxy/flux ; vérifier profil et quota avant fournisseur | Aucun appel fournisseur, stockage métier ou débit quota sans contrôle préalable |
| `GET /profiles/:id/ai/quota` | Autorisation profil avant lecture quota | Contrôle de finalité de lecture si requis ; scope famille/profil | Quota visible uniquement au sujet autorisé |
| `GET /profiles/:id/ai/quiz/:generation` | Autorisation profil avant lecture génération | Contrôle de finalité de lecture ; génération strictement scopée | Aucun résultat d'une autre famille/profil |
| `GET /profiles/:id/snapshot` | Autorisation profil avant projection | Contrôle finalité de lecture et session ; garder projection certifiée serveur | Projection seulement pour le profil autorisé |
| `POST /profiles/:id/completions` | Corps lu avant autorisation ; complétion transactionnelle et idempotente | Auth/session/gate avant lecture ; contrôle finalité à l'intérieur de la transaction avant mutation ; garder idempotence et CAS | Offline local conservé, mais aucune synchro distante si gate refusé |
| `GET /profiles/:id/attempts/:id` | Autorisation profil avant lecture | Contrôle finalité de lecture et scope profil | Aucun résultat inter-profil |
| `POST /sessions/logout`, `/sessions/revoke-all` | Corps lu avant révocation | Authentifier avant lecture ; révocation reste toujours possible même si finalité pédagogique retirée | Le retrait d'une finalité ne doit jamais empêcher de se déconnecter/révoquer |
| `POST /devices/:id/revoke` | Corps lu avant révocation | Auth/session avant lecture ; autorisation propriétaire et cible ; garder révocation accessible au sujet habilité | Aucun appareil tiers révoqué |
| Outbox M153 / sync legacy | Rejeu asynchrone côté client au retour réseau | Gate par opération juste avant chaque POST ; backend revalide à chaque requête ; marquer bloqué sans boucle de retry | Une opération locale ne vaut jamais autorisation distante |

## 3. Constat transversal : lecture du corps avant authentification

Dans `backend/src/app.js`, de nombreuses routes font `await readJson(req)` avant d'appeler `authenticator.authorize(...)`. C'est observé sur les routes de profil, documents, quiz, complétions, PIN et conversion. La route IA est particulièrement sensible : elle appelle `readJson(req, 18 * 1024 * 1024)` avant l'autorisation du profil.

La correction architecturale à privilégier est une séparation claire :

- middleware d'authentification/autorisation précoce basé sur les en-têtes et paramètres de route ;
- lecture du corps ensuite, avec limite adaptée au type d'opération ;
- validation métier et mutation ensuite ;
- contrôles de finalité répétés/atomiques au point où la mutation, le quota ou l'appel externe devient irréversible.

Ne pas déplacer mécaniquement tous les contrôles : certaines opérations de conversion ont besoin d'un identifiant d'intention dans le corps. Authentifier d'abord, lire ensuite, puis autoriser l'intention et la preuve.

## 4. Synchronisation et opérations hors ligne

Les deux familles de stockage observées doivent être traitées séparément :

- IndexedDB M153 : outbox, reçus, snapshots, conflits et quarantaine ;
- IndexedDB legacy : opérations et métadonnées.

À la reconnexion, ne pas envoyer le lot complet sur la seule base d'un statut local. Pour chaque opération :
1. vérifier que le sujet/session est toujours le même ;
2. demander au backend le droit d'exécuter l'opération ;
3. vérifier la version active de la règle et son état ;
4. envoyer seulement si autorisé ;
5. conserver un état bloqué non rejoué en boucle en cas de refus ;
6. préserver les données pédagogiques locales tant qu'une politique validée ne demande pas autre chose.

L'idempotence M153/M168 et les garanties de complétion doivent être préservées. Un refus P9 ne doit ni doubler les résultats, ni consommer le quota, ni provoquer une perte locale silencieuse.

## 5. Ordre de réalisation recommandé après R5

1. Introduire le modèle serveur de règles/finalités, sans inventer les valeurs juridiques manquantes.
2. Ajouter un middleware précoce commun pour authentification, session, appareil et gate, avec exceptions explicites pour logout/révocation.
3. Reclasser chaque route de la matrice en lecture, mutation, génération, conversion ou révocation.
4. Déplacer la lecture des corps après les contrôles réalisables à partir des en-têtes et paramètres.
5. Pour IA, mettre le contrôle client avant sérialisation/envoi et le contrôle serveur avant buffering/parsing/fournisseur ; vérifier limites ingress.
6. Rendre le contrôle et le débit quota atomiques pour éviter la course retrait/génération.
7. Ajouter le contrôle de chaque opération d'outbox au moment du replay.
8. Tester appels directs, session restaurée, version obsolète, retrait concurrent, offline/reconnexion, compte témoin et idempotence.

## 6. Tests de non-régression obligatoires

- Requête sans bearer : rejet avant lecture complète du corps sur routes protégées.
- Bearer valide mais appareil absent/révoqué : rejet avant parsing du corps si le contrôle ne dépend pas du corps.
- Profil appartenant à une autre famille : rejet sans mutation.
- Gate absent/retiré/version obsolète : aucun provider, upload applicatif, mutation métier ou débit quota.
- Génération IA volumineuse : limites ingress et absence de buffer/parse/provider en cas de refus.
- Retrait entre création d'outbox et replay : aucune opération distante.
- Retrait concurrent à une génération : résultat déterministe selon la règle validée, sans débit indu.
- Logout/révocation toujours possible, même lorsque les finalités pédagogiques sont bloquées.
- Toutes les suites existantes L1/L2/L3 restent vertes ; L4 explicitement séparé.

## 7. Limites et décisions non prises

- Aucun texte de notice, base légale, consentement, âge, qualité de titulaire ou durée de conservation n'est défini ici.
- Le comportement des logs distants, sauvegardes, prestataires, CDN et environnements de production doit être inventorié séparément.
- Les contrôles applicatifs ne garantissent pas à eux seuls qu'un fournisseur externe efface les données déjà transmises.
- Aucun déploiement, aucune fusion et aucun changement de configuration de production n'est autorisé par cette préparation.
