# P9 — Conservation de l'espace invité et de la progression dans le temps

**Statut :** règle produit confirmée par l'utilisateur le 29 décembre 2026 ; les paramètres juridiques de rétention et les tests de durée restent à valider.
**Base technique examinée :** M170-B2, branche `vibe/m170b2-guest-quota-634a74`, HEAD `2666946c542a81276b6096ad18841b6eaf27705e`.
**Base produit :** P1 à P10, M170-B1/B2 et décision d'accès direct de l'enfant.

## 1. Réponse produit

Oui, l'enfant doit pouvoir utiliser son profil invité pendant plusieurs semaines, retrouver sa progression sur le même appareil et attendre qu'un parent décide ultérieurement de rattacher l'espace à un compte adulte.

Le fait de ne pas s'abonner immédiatement ne doit pas effacer les quiz, résultats, étoiles, badges ou historique déjà acquis. Le rattachement adulte ne doit pas remettre la progression à zéro.

Il faut distinguer :
- **compte adulte** : rattachement de l'espace invité et accès aux fonctions parentales après les contrôles M170 ;
- **abonnement** : éventuelle offre commerciale et déverrouillage de fonctionnalités payantes, qui n'est pas implémenté par M170-B1/B2 ;
- **conservation des acquis** : règle indépendante de la souscription, sous réserve des durées légales de conservation et du droit à l'effacement.

Aucun paiement ni abonnement ne doit être présenté comme condition de conservation des acquis déjà créés, sauf décision produit ultérieure explicite et analyse juridique correspondante.

## 2. Vérification du code M170-B1/B2

### Éléments effectivement présents

- `runtime/src/supabase-auth.js` configure `persistSession: true` et `autoRefreshToken: true`.
- `runtime/src/runtime.js` conserve l'identifiant d'appareil via `createBrowserDeviceStorage`, qui utilise `localStorage`.
- `runtime-app/src/main.js` propose le démarrage invité, le bootstrap du profil, l'affichage du solde et le rattachement adulte.
- `backend/src/auth.js` crée l'espace/famille/profil invité côté serveur et rend le bootstrap idempotent : un second appel retrouve le même profil.
- La migration M170-B1 crée `account_identities`, `guest_profiles` et les liens vers famille/profil. Elle ne contient pas de champ d'expiration ou de purge temporelle pour l'espace invité.
- La migration M170-B2 crée `guest_ai_allocations` attachée à l'identité invitée et au profil d'origine ; elle ne contient pas de date d'expiration de quota.
- Les données pédagogiques et la progression sont enregistrées côté backend, pas uniquement dans une variable d'écran. Le rattachement conserve l'identité et les ressources associées selon le contrat M170.

### Ce que cela permet de conclure

Le code examiné ne prévoit pas d'expiration automatique de l'espace invité après quelques jours ou semaines. La session Supabase est configurée pour persister et se rafraîchir. La structure serveur permet donc le scénario « revenir plus tard sur le même appareil », tant que l'identité et les moyens locaux d'accès restent disponibles et que les services restent opérationnels.

### Ce qui n'est pas encore démontré

- Aucun test M170-B1/B2 ne prouve explicitement une reprise après plusieurs semaines de temps réel.
- Le stockage de session et l'identifiant d'appareil reposent sur le stockage navigateur. Si l'utilisateur efface les données du navigateur, désinstalle l'application ou change d'appareil avant rattachement, l'accès à l'identité invitée peut être perdu.
- La configuration de production des durées d'inactivité/révocation Auth et la politique de rétention des données doivent être vérifiées ; l'absence de colonne `expires_at` dans ces migrations ne constitue pas à elle seule une garantie de conservation illimitée.
- Une suppression de compte Auth entraîne des suppressions en cascade sur les identités invitées et certaines ressources liées. Il faut donc gouverner explicitement les suppressions administratives et les demandes d'effacement.
- Le maintien d'un espace abandonné n'est pas une autorisation de conserver toutes les données sans limite : une durée de conservation proportionnée doit être définie par finalité et validée dans P9.

## 3. Proposition de règle produit à valider

1. **Pas d'expiration automatique courte** : l'espace invité ne doit pas expirer au bout de quelques jours ou semaines simplement parce que le parent n'a pas encore créé de compte ou souscrit à une offre.
2. **Progression préservée** : quiz publiés, résultats, étoiles, badges, niveau et historique restent disponibles sur le même appareil tant que l'espace est actif et conservé conformément à la politique validée.
3. **Rattachement sans remise à zéro** : le compte adulte récupère l'espace et les acquis ; le solde de crédits invités restant suit M170-B2.
4. **Pas de condition d'abonnement rétroactive** : les acquis obtenus en mode invité ne sont pas supprimés parce qu'un abonnement n'est pas souscrit.
5. **Avertissement honnête** : avant utilisation, expliquer que le mode invité est lié à cet appareil et qu'une perte des données locales peut rendre la progression irrécupérable (P4).
6. **Suppression conforme** : l'utilisateur garde les droits applicables, notamment le droit à l'effacement ; « pas d'expiration automatique courte » ne signifie pas conservation indéfinie contre une demande de suppression.
7. **Pas de promesse multi-appareil en invité** : un seul appareil avant rattachement (P3). Le parent pourra rattacher l'espace sur l'appareil d'origine ; les autres appareils seront utilisables après conversion selon le parcours validé.

## 4. Tests à ajouter à une mission technique ultérieure

- Rechargement navigateur et fermeture/réouverture après plusieurs jours simulés : même identité, même profil, même progression, même solde.
- Renouvellement/rafraîchissement de session après expiration du JWT d'accès : l'enfant retrouve son espace sans recréer un compte invité.
- Reconnexion après période d'inactivité dans les limites de la politique Auth de production.
- Absence d'une tâche de purge qui supprimerait un invité uniquement en raison de l'absence d'abonnement.
- Rattachement adulte après plusieurs semaines : même profil, mêmes quiz/résultats/badges/historique, crédits restants conservés, aucune duplication.
- Rattachement refusé (e-mail déjà associé) : espace invité et progression inchangés.
- Perte du stockage local : comportement explicite conforme à P4, sans créer silencieusement un nouvel espace en laissant croire que l'ancien a été restauré.
- Suppression volontaire et exercice des droits : suppression effective selon la matrice de rétention validée, sans effacer prématurément les seules traces de sécurité encore légalement nécessaires.

Les tests de durée simulée démontrent la logique de conservation, mais ne remplacent pas une validation des paramètres Auth et de rétention réellement déployés.

## 5. Point d'attention commercial

M170 implémente le rattachement à un compte adulte ; il n'implémente pas encore de système d'abonnement ou de paiement. Il faut donc éviter de lier techniquement la migration de l'espace invité à un paiement qui n'existe pas encore.

Si Flam'Quiz propose plus tard une offre payante :
- rattacher l'espace et préserver les acquis doit rester un parcours distinct de l'achat ;
- le parent peut décider de souscrire ensuite ;
- les fonctions payantes peuvent être contrôlées par les droits d'abonnement, mais la progression existante reste attachée au profil ;
- aucun quota invité déjà accordé ne doit être réinitialisé à la conversion (P1/P6).

## 6. Décision produit confirmée

L'utilisateur confirme : **aucune expiration automatique de l'espace invité après quelques jours ou semaines ; conservation de la progression sur le même appareil, indépendamment de l'abonnement ; suppression seulement selon demande légitime ou politique de conservation proportionnée et annoncée.**

Cette décision produit est adoptée. Elle ne constitue pas une validation juridique de la durée maximale de conservation : P9 doit encore fixer et justifier les durées par finalité, les modalités d'information et les procédures d'effacement. La limite P4 demeure : perte des données locales ou de l'appareil avant rattachement = progression irrécupérable.
