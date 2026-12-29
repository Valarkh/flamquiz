# M170 — Préparation corrective après B0 : séparation invité/adulte et prérequis B1

**Statut :** préparation technique non normative, aucune implémentation.
**Baseline :** M170-B0 final, `129aaf2ba844bf727cf46d6a3dde70b1fb85f75b`.
**Preuve code B0 :** `6382e8c7a7cc19894a0947e62078e16fea4fdc44`.
**Rapport B0 :** `reports/M170B0-RAPPORT-20261229.md`.

## 1. Décision de sortie

B0 est validée comme investigation empirique locale. Elle ne constitue pas une autorisation de démarrer B1.

Les constats bloquants sont :
- l'authentification actuelle crée un `parent_accounts` pour tout utilisateur Auth valide, y compris anonyme ;
- les routes `POST /guest/bootstrap` et `POST /account/complete-registration` sont absentes ;
- les règles d'autorisation invitées, notamment niveau modifiable et PIN interdit, ne sont pas définies dans le backend ;
- l'autoconfirmation ne prouve pas la possession de l'adresse e-mail ;
- aucun registre anti-abus ni quota invité n'est démontré.

## 2. Cause technique vérifiée : authentification et provisionnement adulte confondus

Dans `backend/src/auth.js`, `authenticate(req)` :
1. extrait le bearer token ;
2. appelle `admin.auth.getUser(token)` ;
3. obtient `data.user.id` ;
4. insère immédiatement `flamquiz.parent_accounts(account_id)` ;
5. recherche la famille du compte.

La sonde `tests/b0/backend-anonymous.probe.mjs` confirme qu'un appel à `POST /devices/enroll` avec un JWT anonyme crée effectivement cette ligne.

Le problème n'est pas le contrôle device/session : celui-ci fonctionne et bloque les rejeux après révocation. Le problème est que le provisionnement du compte adulte est déclenché dans le chemin d'authentification générique.

### Direction de correction

Séparer strictement les responsabilités, sans changer le sens de l'authentification serveur :

- **Résolution d'identité** : vérifier le token via `getUser()`, extraire l'identifiant serveur, le statut anonyme et l'état de confirmation e-mail ; ne créer aucune donnée métier adulte.
- **Résolution de session/appareil** : vérifier `session_id`, l'enrôlement et les statuts actifs ; ce contrôle doit rester valable pour invité et adulte.
- **Autorisation métier invitée** : autoriser uniquement les opérations explicitement prévues par P1–P7.
- **Autorisation métier adulte** : exiger un état de finalisation adulte vérifié côté serveur et provisionner `parent_accounts` uniquement dans une transition explicite, atomique et idempotente.

Ne pas corriger le problème par un simple test du claim JWT ou d'une métadonnée client. B0 montre que les claims historiques et l'état Auth courant peuvent différer, et que les métadonnées client sont falsifiables.

## 3. Modèle d'états à préserver

États conceptuels à distinguer :

1. `guest_uninitialized` : identité anonyme authentifiée, aucun espace métier créé ;
2. `guest_active` : bootstrap invité réalisé, famille technique et profil unique créés ;
3. `adult_conversion_pending_email_confirmation` : adresse soumise, confirmation en attente, droits invités seulement ;
4. `adult_email_confirmed` : preuve e-mail observée côté serveur, mais finalisation métier non encore atomiquement terminée ;
5. `adult_finalized` : compte adulte métier finalisé, `parent_accounts` créé et droits parentaux disponibles ;
6. `conversion_rejected_existing_email` : refus non destructif, aucun rattachement ni fusion.

Ces états doivent être persistés côté serveur et être idempotents. Ils ne doivent pas être déduits d'un écran client ou d'une seule métadonnée.

### Conversion e-mail

- En production, ne pas utiliser l'autoconfirmation comme preuve de possession.
- Le mode confirmation désactivée testé dans B0 marque immédiatement l'e-mail comme confirmé ; il ne peut donc pas servir à accorder des droits parentaux.
- La finalisation adulte doit exiger une preuve de confirmation réelle et un contrôle serveur de l'identité stable.
- La saisie d'un e-mail ou le simple retour de `updateUser` ne suffit pas.
- Les e-mails existants doivent rester refusés sans fusion, conformément à P5.
- Les anciens access/refresh tokens ne doivent pas être supposés invalidés par conversion ou rotation. La révocation applicative device/session reste obligatoire.

## 4. Bootstrap invité et invariants

Route absente à B0 : `POST /guest/bootstrap`.

Contrat à concevoir avant implémentation :
- authentifier une identité anonyme par preuve serveur ;
- vérifier le device enrôlé et actif ;
- créer une seule famille technique et un seul profil enfant ;
- rendre la création atomique et idempotente ;
- sérialiser les appels concurrents par identité invitée ;
- imposer les contraintes d'unicité en base, en plus des verrous ;
- ne jamais créer `parent_accounts` ;
- retourner le même résultat canonique lors d'un retry après perte de réponse ;
- refuser tout second profil invité ;
- empêcher la création de plusieurs devices/sessions invités selon P3.

Les six réponses 404 de B0 démontrent seulement que la route n'existe pas ; elles ne constituent pas un test de concurrence du futur bootstrap.

## 5. Matrice d'autorisation à préparer

| Opération | Invité | Adulte finalisé |
|---|---:|---:|
| Enrôlement / validation device | Oui, sous contrôle session | Oui |
| Bootstrap initial | Une fois, idempotent | Non applicable |
| Lire / créer ses quiz | Oui, profil unique | Oui, profils autorisés |
| Progression et historique propres | Oui | Oui |
| Changer le niveau de son profil | Oui, CAS | Oui, CAS |
| Créer un profil supplémentaire | Non | Oui |
| Créer ou gérer une famille parentale | Non | Oui |
| Définir / vérifier / supprimer PIN parental | Non | Oui, selon réauth |
| Gestion multi-appareils | Non | Oui, après rattachement |
| Rattachement à un e-mail déjà utilisé | Refus non destructif | Connexion compte existant séparée |
| Révocation device/session | Politique dédiée, sans élargir les droits | Oui |

Toute route métier doit appliquer explicitement cette matrice. Ne pas considérer `familyRequired: false` comme synonyme de permission invitée : ce paramètre ne prouve pas à lui seul un rôle ou une finalité.

## 6. Niveau scolaire et PIN

P7 est la décision produit courante :
- niveau modifiable à tout moment en invité ;
- changement de niveau soumis à CAS/révisions et cohérence du snapshot ;
- historique pédagogique antérieur conservé ;
- PIN parental désactivé en invité.

La route actuelle `POST /profiles/:id/level` passe par `authorize(req, profileId)`, qui suppose une famille adulte et un profil de cette famille. Elle n'est donc pas directement réutilisable telle quelle par l'invité.

Prévoir une autorisation invitée distincte, limitée au profil unique appartenant à l'identité invitée. Les routes PIN doivent refuser explicitement un principal invité, même si aucune ligne PIN n'existe encore.

## 7. Anti-abus : séparation des finalités

P1 exige trois générations gratuites par espace invité et une protection anti-abus persistante. B0 ne démontre ni quota invité, ni registre dédié, ni résistance à la suppression des données pédagogiques.

Trois domaines distincts :
1. **Quota pédagogique** : réservations, générationId, débit après publication réussie, idempotence et solde restant transféré.
2. **Anti-abus opérationnel** : compteurs pseudonymisés, fréquence de création, signaux appareil/session/réseau, détection et seuils progressifs.
3. **Budget fournisseur** : enveloppe financière et disjoncteur, traité dans un chantier séparé.

Exigences :
- le registre anti-abus ne doit pas être supprimé en cascade avec les quiz/profils ;
- sa finalité, ses accès, sa durée de conservation et sa purge doivent être spécifiés ;
- ne pas présenter IP ou user-agent comme identifiant de personne/famille ;
- ne pas bloquer automatiquement une famille sur la seule IP partagée ;
- ne pas utiliser de fingerprinting intrusif comme preuve d'identité ;
- aucune garantie « trois crédits par personne » ne doit être annoncée si le système ne peut pas la démontrer ;
- tests concurrents, retries, erreurs et suppression pédagogique obligatoires avant validation.

## 8. Ordre de travail recommandé

### Étape préalable — cadrage correctif

Avant code :
- corriger la frontière entre résolution Auth et création de compte adulte ;
- définir les types de principal et états serveur ;
- établir la matrice exhaustive route par route ;
- définir le contrat transactionnel du bootstrap ;
- définir la preuve de possession e-mail et la finalisation adulte ;
- mettre à jour l'ADR M170-A, notamment la divergence P7 sur le niveau scolaire.

### B1 — implémentation identité et bootstrap

À autoriser séparément après revue du cadrage :
- séparation invité/adulte dans le backend ;
- bootstrap invité atomique ;
- profil unique ;
- rattachement adulte sécurisé et idempotent ;
- contrôles explicites niveau/PIN ;
- tests L1, L2 et stack Supabase locale L3 ;
- non-régression M160–M169.

### B2 — quotas et anti-abus

Mission séparée :
- registre anti-abus et conservation ;
- quota invité de trois générations ;
- transfert du solde restant ;
- tests de concurrence, suppression et reprise ;
- aucune dépense fournisseur réelle sans autorisation explicite.

### P9 — conformité

P9 reste un verrou indépendant avant tout test avec des familles ou ouverture réelle. Le présent document ne constitue pas une validation juridique.

## 9. Critères d'acceptation avant B1

B1 ne démarre qu'après validation d'un plan technique qui garantit :

- un JWT anonyme ne crée jamais `parent_accounts` ;
- un invité ne peut pas appeler les routes parentales ;
- un invité peut utiliser uniquement son profil unique ;
- aucun PIN parental n'est accessible en invité ;
- un niveau invité peut être modifié avec les révisions cohérentes ;
- le bootstrap concurrent ne crée qu'une famille et un profil ;
- la finalisation adulte exige une confirmation e-mail réelle ;
- un e-mail déjà utilisé provoque un refus non destructif ;
- les sessions/appareils révoqués restent bloqués côté backend ;
- les tests n'affaiblissent aucune garantie M160–M169.

## 10. Gouvernance

- Aucun code applicatif ni migration dans cette préparation.
- Aucun changement Supabase distant.
- Aucun secret réel, appel IA ou dépense.
- Aucun merge, PR ou déploiement.
- B1/B2 ne sont pas autorisés par ce document.
