# Spécification technique — sélection du profil enfant et PIN

> **Statut :** spécification technique de référence pour DEC-031 et DEC-032. Les cinq arbitrages fonctionnels de la section 10 sont adoptés ; les détails cryptographiques, la persistance des délais et les contrats techniques restent à concevoir et tester. Ce document ne prouve aucune implémentation.
> **État :** spécification technique mise à jour après validation des cinq arbitrages le 27/12/2026 ; non implémenté et non validé par des tests d'intégration.  
> **Périmètre :** parcours de sélection du profil, ouverture avec PIN facultatif, changement de profil, gestion parentale du PIN et attribution des opérations.  
> **Hors périmètre :** authentification parentale (M149/M151), moteur de fin de quiz M153, choix du fournisseur backend, intégration au HTML actif, migration et déploiement.

## 1. Objectif et règles non négociables

L'expérience doit permettre à plusieurs enfants d'utiliser simplement le même appareil familial, chacun dans son profil.

1. Un compte parent authentifié représente une famille.
2. Le sélecteur enfant permet de passer librement d'un profil familial à un autre.
3. Un profil sans PIN s'ouvre immédiatement.
4. Un profil avec PIN ne s'ouvre qu'après validation du PIN.
5. Chaque enfant peut activer, modifier ou retirer son propre PIN depuis son espace, sous réserve de confirmer le code actuel pour le modifier ou le retirer.
6. Le parent authentifié peut supprimer le PIN d'un profil, notamment en cas d'oubli. Cette opération ne modifie aucune donnée pédagogique.
7. Le PIN est une protection d'usage sur appareil partagé, pas une authentification forte ni une frontière de sécurité entre familles.
8. Toute lecture ou écriture de données reste autorisée côté serveur à partir de la session parentale et de l'appartenance du profil à la famille.
9. Toute opération commencée est définitivement rattachée au profil qui l'a créée. Un changement de profil ne la réattribue jamais.
10. Les fonctions parentales ne sont jamais accessibles depuis l'espace enfant.

## 2. Modèle de données logique

Les noms ci-dessous sont des contrats conceptuels, pas un schéma SQL imposé.

### ChildProfile
- `id` : identifiant stable créé par le serveur.
- `familyId` : famille propriétaire, vérifiée côté serveur.
- `displayName`, `avatar`, `schoolLevel` : données descriptives.
- `pinEnabled` : indicateur de protection.
- `pinCredentialVersion` : version du mécanisme de vérification, sans secret.
- `updatedAt` : horodatage serveur de la dernière modification.

### ActiveProfileContext (local à l'application)
- `activeChildProfileId` : profil actuellement ouvert.
- `profileContextVersion` : version locale incrémentée à chaque changement.
- `unlockedAt` : horodatage local d'ouverture du profil, utile à l'UX et à l'expiration de confort.
- Ce contexte n'est ni une identité enfant ni une autorisation serveur.

### ChildOperation
Chaque opération métier créée dans l'espace enfant transporte au minimum :
- `operationId` stable et unique ;
- `childProfileId` capturé à la création ;
- `profileContextVersion` capturé à la création, à titre de garde locale ;
- `createdAt` ;
- son type et sa charge utile métier.

Le serveur vérifie toujours que `childProfileId` appartient à la famille de la session parentale. Il ne fait jamais confiance au seul `activeChildProfileId` envoyé par le client.

### PIN credential
Le secret PIN brut ne doit être conservé ni en base, ni dans IndexedDB/localStorage, ni dans les journaux, ni dans les rapports d'erreur. Le stockage doit utiliser un mécanisme de dérivation de clé adapté aux secrets de faible entropie, avec sel unique et secret serveur (pepper) lorsque le contrôle est distant. Le choix précis de l'algorithme, du coût, du stockage et de la stratégie hors ligne est un point d'architecture à arrêter avec le backend ; aucun hash rapide simple ne doit être retenu.

## 3. États et transitions

### États de navigation
- `family-profile-picker` : liste des profils de la famille chargée.
- `pin-required(profileId)` : profil protégé sélectionné, espace non ouvert.
- `child-space(profileId)` : profil ouvert.
- `parent-space` : espace parental authentifié.
- `profile-switch-pending` : transition courte pendant l'arrêt/sauvegarde des interactions en cours.

### Transitions autorisées
- Sélecteur → profil sans PIN → espace enfant.
- Sélecteur → profil avec PIN → écran PIN → espace enfant si vérification réussie.
- Écran PIN → sélecteur si annulation.
- Espace enfant → sélecteur via action visible « Changer de profil ».
- Espace enfant → réglages du PIN du profil actif.
- Espace enfant → espace parent uniquement par un parcours parental distinct exigeant une session/confirmation parentale ; le simple fait de connaître le sélecteur ou un PIN enfant ne donne aucun droit parental.
- Espace parent → gestion d'un profil → suppression du PIN après autorisation parentale côté serveur.

Un profil protégé ne doit pas être marqué actif/ouvert avant validation du PIN. En cas d'annulation ou d'échec, l'application reste sur le sélecteur ou l'écran PIN et ne révèle pas les données du profil.

## 4. Contrats de services

Les signatures sont indicatives et indépendantes du fournisseur.

### ProfileDirectory
- `listFamilyProfiles(parentSession)` : renvoie uniquement les profils de la famille autorisée.
- `getProfile(profileId, parentSession)` : refuse un profil hors famille.
- `updateProfilePin(profileId, action, proof, parentSession)` : applique une activation/modification/retrait autorisé et retourne le nouvel état `pinEnabled` et sa version.

### ChildPinService
- `checkPinPolicy(pin)` : applique la politique de longueur et de saisie retenue.
- `setOwnPin(profileId, newPin, currentPinProof?)` : activation initiale ou modification/retrait depuis le profil ouvert ; la première activation ne doit pas être confondue avec une authentification parentale.
- `verifyPin(profileId, pin)` : retourne un résultat générique succès/échec ; ne retourne jamais le vérificateur ni des détails permettant de deviner le secret.
- `removePinAsParent(profileId, parentSession, explicitConfirmation)` : action parentale authentifiée, contrôlée et auditée côté serveur.

**Décision validée — vérification hybride :** le serveur est la référence du PIN et de sa version. Les appareils familiaux autorisés conservent un matériel de vérification local protégé permettant l'ouverture hors ligne avec le dernier état synchronisé. Une vérification locale n'accorde aucun droit serveur et ne permet jamais une requête inter-familles. Les détails cryptographiques du vérificateur hors ligne (dérivation, protection contre l'extraction et limitation persistante des essais) restent à spécifier avec le backend ; aucun PIN brut ni vérificateur serveur ne doit être exposé au client.

## 5. Règles PIN et protection contre les essais

**Politique validée :** PIN numérique de 4 à 6 chiffres, choisi par l'enfant et confirmé à la création. Après cinq erreurs consécutives, blocage temporaire de 30 secondes ; les échecs répétés augmentent progressivement le délai. Aucun renouvellement périodique obligatoire. La limitation doit résister au rechargement et au redémarrage ; son mécanisme de persistance et sa coordination multi-appareils sont à définir techniquement. En cas d'oubli, le parent peut supprimer le PIN sans effacer le profil ni ses données.

Exigences minimales :
- aucune indication dans l'interface sur la partie correcte d'un PIN ;
- messages d'erreur génériques ;
- limitation des essais qui ne peut pas être réinitialisée simplement en rechargeant la page ;
- absence de secret dans les logs, analytics, URL, crash reports et sauvegardes ;
- changement/suppression du PIN atomique : l'ancien état reste valable si l'opération échoue ;
- la suppression parentale est idempotente et ne modifie que la protection PIN et ses métadonnées.

## 6. Changement de profil et attribution des opérations

Au démarrage d'une activité, capturer une fois le contexte :
`operation.childProfileId = activeChildProfileId`.

Toutes les écritures ultérieures de cette activité utilisent cette valeur capturée, jamais une lecture tardive du profil actif.

Lors d'un changement de profil :
1. empêcher le démarrage de nouvelles opérations dans l'ancien contexte ;
2. mettre automatiquement en pause toute activité/quiz en cours et sauvegarder son état de reprise (questions, réponses déjà données, progression et identifiants de session) ;
3. conserver les opérations locales en attente avec leur `childProfileId` d'origine ;
4. invalider le contexte d'interface précédent ;
5. demander le PIN si le profil cible en possède un ;
6. ouvrir le nouveau contexte seulement après validation requise.

La session mise en pause doit rester récupérable après fermeture ou redémarrage de l'application. Lorsque l'enfant revient sur son profil, l'application lui propose/restitue automatiquement la session interrompue. Cette reprise ne doit ni recommencer le quiz, ni perdre les réponses, ni créer une seconde tentative.

Un résultat qui revient après un changement de profil doit être enregistré pour le profil d'origine, ou rejeté si son opération n'est plus valide ; il ne doit jamais être redirigé vers le nouveau profil. Les opérations hors ligne gardent leur rattachement lors de la synchronisation.

Les garanties transactionnelles, l'idempotence, les révisions, l'outbox et la réconciliation serveur relèvent du contrat M153 et ne sont pas redéfinies ici.

## 7. Autorisation et séparation familiale

Pour chaque lecture/écriture serveur :
- authentifier la session parentale ;
- déterminer la famille depuis cette session côté serveur ;
- charger le profil par identifiant stable ;
- vérifier l'appartenance du profil à cette famille ;
- vérifier le droit correspondant à l'action ;
- refuser sans révéler l'existence ou le contenu d'un profil d'une autre famille.

Le PIN enfant ne remplace jamais ces contrôles. Le fait qu'un enfant puisse choisir librement un autre profil de sa famille est une règle produit explicite, pas une permission globale.

Les fonctions suivantes restent parentales : gestion des comptes et de la famille, gestion des appareils/sessions, restauration/sauvegarde, abonnement/facturation, suppression de profil et suppression parentale d'un PIN.

## 8. Critères d'acceptation

### Parcours
- [ ] Un profil sans PIN s'ouvre directement.
- [ ] Un profil avec PIN reste fermé tant que le code n'est pas correct.
- [ ] Annuler la saisie ne donne accès à aucune donnée du profil protégé.
- [ ] Un enfant peut passer au sélecteur depuis son espace et ouvrir un autre profil familial sans intervention parentale si aucun PIN n'est défini.
- [ ] Un PIN est propre à son profil et ne bloque pas les autres profils.

### Gestion du PIN
- [ ] L'enfant peut activer un PIN et le confirmer.
- [ ] La modification/retrait par l'enfant exige la preuve définie par la politique retenue.
- [ ] Le parent authentifié peut supprimer le PIN d'un profil.
- [ ] Après suppression parentale, le profil s'ouvre sans PIN.
- [ ] La suppression du PIN ne modifie ni quiz, ni tentatives, ni résultats, ni étoiles, ni badges, ni progression.
- [ ] Les échecs et limites d'essais sont cohérents entre rechargement et appareils selon la stratégie retenue.

### Intégrité et sécurité
- [ ] Une opération commencée dans A reste attribuée à A après passage vers B.
- [ ] Une opération hors ligne conserve A lors de sa synchronisation ultérieure.
- [ ] Un identifiant de profil d'une autre famille est refusé côté serveur, même si le client le manipule.
- [ ] Le PIN brut et son vérificateur ne sont jamais exposés au client ou aux journaux.
- [ ] Un enfant ne peut pas accéder à l'espace parent par le seul changement de profil.
- [ ] Les opérations concurrentes de changement/suppression du PIN ne rétablissent pas un ancien état.

## 9. Plan de validation et niveaux de preuve

- **L0 — spécification :** présent document et contrat fonctionnel cohérents avec DEC-031.
- **L1 — tests déterministes isolés :** transitions, PIN correct/incorrect, annulation, essais limités, suppression parentale, attribution stable des opérations.
- **L2 — navigateur réel :** interactions multi-onglets, rechargement, fermeture pendant activité, stockage local, changements de profil.
- **L3 — backend de test réel :** autorisations multi-profils/multi-familles, limitation d'essais, changement PIN multi-appareils, opérations hors ligne et synchronisation.
- **L4 — appareils réels :** ergonomie tactile, compréhension enfant, usage familial et reprise réseau.

Aucun niveau au-delà de la documentation n'est revendiqué à ce stade.

## 10. Arbitrages d'architecture validés

Les cinq arbitrages fonctionnels suivants ont été validés par le propriétaire du projet le 27/12/2026 :

1. **Vérification hybride :** le serveur est la référence ; les appareils familiaux autorisés vérifient hors ligne le dernier PIN synchronisé au moyen d'un mécanisme local protégé.
2. **Politique du PIN :** 4 à 6 chiffres, confirmation à la création, cinq erreurs consécutives déclenchent 30 secondes de blocage, puis délais progressifs en cas d'échecs répétés ; aucun renouvellement périodique obligatoire.
3. **Synchronisation :** création/modification enregistrée sur le serveur et propagée automatiquement aux autres appareils familiaux à leur prochaine synchronisation. Un appareil hors ligne conserve le dernier état connu. La suppression parentale serveur prévaut dès reconnexion ; un état ancien hors ligne ne peut jamais écraser une version serveur plus récente. Un ancien PIN peut donc rester temporairement accepté sur un appareil isolé.
4. **Suppression parentale :** réservée à l'espace parent connecté, avec confirmation explicite et réauthentification si la fraîcheur de session ou le niveau de risque l'exige. La suppression doit être confirmée par le serveur et ne modifie aucune donnée pédagogique. Hors ligne, elle n'est pas considérée comme effective.
5. **Changement de profil :** tout quiz en cours est automatiquement mis en pause et son état durablement conservé ; il reste attribué au profil d'origine et reprend lorsque cet enfant revient, y compris après fermeture ou redémarrage.

### Conséquences techniques à respecter

- La synchronisation du PIN doit être versionnée et monotone : aucun appareil ne peut rétablir un état antérieur au serveur.
- Le matériel local de vérification ne doit pas contenir le PIN brut ni le vérificateur serveur ; sa protection, sa rotation et la limitation locale des essais doivent être conçues avant implémentation.
- Les délais d'essai doivent être persistants et résistants au rechargement ; la coordination entre appareils doit être définie sans rendre l'usage hors ligne impossible.
- La suppression parentale est une mutation serveur autorisée par la session parentale et, si nécessaire, une preuve de réauthentification liée à l'action, selon le contrat Identity M151. Une simple confirmation UI ne constitue pas une preuve d'identité.
- L'état de quiz mis en pause doit être durable, idempotent et restaurable ; le changement de profil ne doit jamais réattribuer ni dupliquer une tentative. Les garanties de transaction et de synchronisation restent coordonnées avec M153, sans élargir son périmètre.

Ces décisions ferment les cinq arbitrages fonctionnels, mais ne constituent ni une implémentation ni une validation de sécurité/backend. Les détails cryptographiques, la persistance des délais, les versions de synchronisation et le format de reprise restent à traduire en contrats et tests.
