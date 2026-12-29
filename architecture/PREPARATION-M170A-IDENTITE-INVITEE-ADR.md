# M170-A — cadrage identité invitée et migration vers compte adulte

Date : 2026-12-29  
Statut : préparation d'architecture, non normative. Aucun code applicatif modifié.  
Baseline : M169 `feature/m169-offline-resilience-20261229`, HEAD `c4916a37b53305bacf37b3cb261e6bb65b78f1fe`.  
Parent applicatif : M168 `0aa53ce5fb3f3317887c838d9dcfc54938880ae7`.  
Branche de préparation : `prep/m170-after-m169-20261229`.

## 1. Objectif

Préparer une décision d'architecture exploitable pour livrer les trois générations de quiz IA gratuites avant rattachement à un compte adulte, sans fragiliser l'isolation familiale, la synchronisation, les sessions M160/M164/M169, les quotas M168 ni la sécurité des profils enfants.

M170-A est une mission d'analyse/conception uniquement. Elle ne doit pas implémenter l'identité invitée, modifier le schéma, créer de migrations, modifier le runtime ou appeler un fournisseur IA.

## 2. Décisions produit déjà validées

La relecture de `docs/DECISIONS.md` sur le HEAD M169 confirme :
- le profil doit pouvoir fonctionner localement avant rattachement à un compte adulte ;
- la synchronisation complète entre appareils intervient après rattachement ;
- le compte adulte n'est pas obligatoire pour les usages pédagogiques de base ;
- trois générations de quiz IA sont offertes avant le rattachement à un compte adulte ;
- une erreur technique de génération ne consomme pas une tentative gratuite ;
- quotas par profil synchronisés côté serveur après rattachement ;
- seules les nouvelles générations consomment un quota ; les quiz existants et révisions restent accessibles ;
- les achats/abonnements sont réservés aux adultes et les protections des données identiques en gratuit/Premium.

Ne pas requalifier ces décisions comme hypothèses et ne pas remplacer le parcours invité par une obligation de compte adulte.

## 3. Constat technique sur le code actuel

### Backend Auth

Dans `backend/src/auth.js` :
- `authenticate()` valide le bearer token via Supabase Auth `admin.auth.getUser()` ;
- `accountId` est directement `data.user.id` ;
- le backend crée une ligne `parent_accounts` pour cette identité ;
- la famille est recherchée via `families.owner_account_id = accountId` ;
- `authorize()` exige par défaut une famille et vérifie que le profil appartient à cette famille ;
- l'enrôlement appareil et les sessions sont attachés à `accountId`.

Dans `backend/src/app.js` :
- création de famille disponible sans famille préalable ;
- routes quiz, documents et génération IA appellent l'autorisation famille/profil ;
- génération IA M168 attend donc un principal avec `familyId` et `profileId`.

Dans `backend/src/ai-generations.js` :
- le quota M168 est indexé par famille/profil/période ;
- la réservation et le débit supposent ces identifiants.

Dans `runtime/src/supabase-auth.js` :
- inscription email/mot de passe et connexion email/mot de passe existent ;
- aucun appel `signInAnonymously` n'a été identifié dans le fichier.

Conclusion factuelle : l'architecture actuelle ne démontre aucun principal invité. Ajouter un simple compteur local ou envoyer un faux `familyId` serait insuffisant et dangereux.

### M169 à préserver

M169 vient de livrer la sauvegarde locale immédiate, la file de synchronisation, le marqueur `cleared` et la reprise après coupure réseau. L'identité invitée doit conserver le fonctionnement local et ne doit pas faire dépendre la reprise d'un compte adulte inexistant. Ne pas modifier le chantier offline dans M170-A.

## 4. Options à comparer

### Option A — Supabase Auth anonyme

Créer une identité anonyme Supabase au premier usage nécessitant une génération IA. Comparer le flux officiel Supabase de conversion/liaison vers une identité email adulte, les effets de la confirmation email, la persistance du token, la rotation de session, la récupération après réinstallation et le fonctionnement multi-appareil.

À vérifier impérativement :
- le JWT anonyme est-il identifiable de manière fiable côté serveur (claim/metadata vérifiés, pas une valeur client) ?
- peut-on distinguer un utilisateur anonyme d'un compte adulte sans créer par erreur une ligne `parent_accounts` et une famille ?
- peut-on convertir/associer l'identité sans changer le sujet JWT ou perdre les données ?
- que devient l'identité en cas de compte adulte déjà existant ?
- quelles protections anti-abus et limites Supabase s'appliquent aux inscriptions anonymes ?
- le dispositif respecte-t-il le modèle « profil local avant compte adulte » ?
- la synchronisation familiale n'est-elle activée qu'après rattachement explicite ?

Avantages potentiels : réutilise le fournisseur d'identité et la validation JWT existants. Risques : identité Auth anonyme n'est pas automatiquement une famille, conversion et récupération peuvent être délicates ; risque de confondre compte Auth et compte adulte métier.

### Option B — identité invitée métier dédiée

Créer un principal invité géré par le backend, distinct de Supabase Auth, avec identifiant opaque et secret de session/renouvellement à haute entropie.

À vérifier :
- signature ou empreinte du secret stockée serveur, rotation, expiration, révocation, protection contre rejeu ;
- stockage client et limites de sécurité d'un navigateur partagé ;
- enrôlement appareil sans parent account ;
- quotas invités serveur, idempotence génération et anti-reset ;
- récupération après réinstallation et changement d'appareil ;
- capacité à migrer les données et le quota vers une famille ;
- surface d'attaque et coût de maintenance supplémentaires.

Avantage : séparation explicite entre invité et parent. Risque : nouveau système d'authentification, cycle de vie, révocation et support à sécuriser.

### Option C — tout local avant compte adulte

Le profil, les quiz et les données restent locaux jusqu'au rattachement. Mais la génération IA ne peut alors se faire qu'après création du compte, sauf à exposer un endpoint public anonyme fortement protégé.

Cette option n'est acceptable que si elle permet réellement les trois générations IA avant rattachement ; sinon elle contredit la décision produit et doit être écartée.

### Option D — jeton invité minimal délivré par Supabase Edge/Backend

Évaluer une variante hybride : l'authentification d'amorçage est confiée à Supabase ou au backend, puis un jeton invité spécifique est utilisé pour les opérations invitées. Ne la retenir que si elle simplifie réellement le cycle de vie sans ajouter deux sources d'autorité.

## 5. Questions produit réellement bloquantes

Les décisions actuelles ne précisent pas le périmètre des trois crédits gratuits. Ne pas inventer de réponse.

1. **Portée du lot de trois générations :** une fois par navigateur/appareil, une fois par espace invité, une fois par foyer, ou une fois par profil local ? La formulation « trois générations avant rattachement » ne tranche pas.
2. **Nombre de profils locaux :** un seul profil enfant dans l'espace invité ou plusieurs ?
3. **Multi-appareil avant rattachement :** autorisé ou non ? La décision actuelle dit que la synchronisation complète commence après rattachement, ce qui suggère un usage local mono-appareil avant compte, mais le confirmer sans extrapoler.
4. **Perte de l'invité :** l'utilisateur accepte-t-il que les données soient irrécupérables si stockage navigateur perdu avant rattachement, avec avertissement clair, ou faut-il une récupération par code ?
5. **Conversion vers compte existant :** rattacher l'espace invité à un compte adulte déjà existant et choisir un profil familial existant, ou créer automatiquement un nouveau profil ?
6. **Quota après conversion :** les générations gratuites consommées doivent-elles compter dans le quota du profil après rattachement ? La règle « trois générations avant rattachement » suggère oui pour éviter un renouvellement, mais cette interprétation doit être explicitement validée.

M170-A doit lister ces questions dans un bloc « décisions utilisateur requises » et proposer pour chacune les options, impacts et recommandation. Ne pas bloquer l'analyse technique en attendant ces réponses.

## 6. Contrat cible de migration à spécifier

Proposer une transaction serveur atomique et idempotente :
1. authentifier le compte adulte et autoriser la famille cible ;
2. vérifier la preuve de possession de l'identité invitée ;
3. verrouiller l'identité invitée et empêcher deux migrations concurrentes ;
4. vérifier que le guest n'est ni révoqué ni déjà migré vers une autre famille ;
5. sélectionner/créer un profil destination uniquement selon le choix parent validé ;
6. transférer quiz publiés, documents affichables, métadonnées, progression et sessions actives/terminées avec leurs identifiants et révisions sans écraser un état plus récent ;
7. transférer l'historique de génération et les crédits consommés sans les réinitialiser ;
8. préserver les operationId/generationId et garantir les retries après perte de réponse ;
9. enregistrer définitivement le lien guest→family/profile et révoquer ou restreindre le jeton invité ;
10. produire une réponse récupérable et un snapshot famille cohérent ;
11. synchroniser les autres appareils seulement après rattachement explicite.

Identifier les données M160 PIN, M164 session, M165 progression/badges, M168 générations/quota et M169 outbox/cleared qui doivent être conservées, remappées ou volontairement exclues. Aucune migration réelle n'est à effectuer dans M170-A.

## 7. Modèle de menace et tests à spécifier

Couvrir au minimum :
- vol/rejeu/expiration/révocation du jeton invité ;
- usurpation d'un autre guest ou d'une famille ;
- réinitialisation des trois crédits par suppression du stockage, réinstallation ou nouveau token ;
- création massive d'identités et concurrence ;
- deux migrations simultanées ;
- perte de réponse et retry idempotent ;
- rattachement à une famille non autorisée ;
- conflit de profil, revision ou session plus récente ;
- quiz/session terminée ressuscitée après migration ;
- fuite des données pédagogiques entre invités/familles ;
- révocation de l'ancien secret après conversion ;
- comportement hors ligne et synchronisation différée après conversion.

Distinguer L1, L2 Chromium, L3 Supabase/Postgres réels et L4 appareils physiques. Pas de tests fournisseur IA réel ni dépense.

## 8. Livrables attendus de M170-A

Sur une branche dédiée créée depuis le HEAD M169 exact :
- ADR comparant A/B/C/D avec décision recommandée et raisons ;
- diagrammes de séquence création invité → génération IA → rattachement → migration → synchronisation ;
- modèle d'identité/principal et frontières Auth/guest/famille/profil ;
- mapping des données et agrégats M160/M164/M165/M168/M169 ;
- modèle de menace et scénarios d'abus ;
- liste précise des décisions produit à faire valider par le propriétaire ;
- plan de tests L1-L4 et découpage M170-B (implémentation) ;
- rapport final listant fichiers, commit, CI documentaire/tests éventuels, risques et limites.

Aucun code applicatif ni migration SQL dans M170-A. Tests de validation documentaire uniquement si disponibles.

## 9. Périmètre interdit

- Ne pas modifier `main`, `preserved/`, `legacy/`, les branches M160-M169 ou la préparation M170 existante basée sur M168.
- Ne pas modifier le runtime/backend applicatif.
- Ne pas créer de table ou migration.
- Ne pas ajouter de service worker, refonte offline ou mécanisme de synchronisation parallèle.
- Aucun secret réel, appel fournisseur IA réel, donnée personnelle, dépense ou service payant.
- Aucun merge, PR, déploiement, publication ou changement d'hébergement.
- Une seule mission Vibe active.

## 10. Critère de sortie

M170-A est terminée lorsque les options sont comparées à partir du code M169 réel, qu'une recommandation est techniquement argumentée, que les questions produit non tranchées sont explicitement isolées et que M170-B peut être développée sans ambiguïté sur les frontières d'identité et le contrat de migration.
