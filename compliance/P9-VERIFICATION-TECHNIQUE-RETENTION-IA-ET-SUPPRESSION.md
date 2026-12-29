# P9 — Vérification technique ciblée : données pédagogiques, générations IA et suppressions en cascade

**Statut :** lecture statique des migrations et modules M159/M168/M170-B1/B2 ; aucune exécution destructive, aucun test de suppression, aucun changement de code.
**Référence :** branche `vibe/m170b2-guest-quota-634a74` @ `2666946c542a81276b6096ad18841b6eaf27705e`.

## 1. Constat favorable : M168 ne stocke pas les photos ni les prompts bruts

La migration `20261228070000_m168_ai_generations.sql` et le module `backend/src/ai-generations.js` indiquent explicitement que le registre `ai_generations` ne persiste pas :
- prompt ;
- image ou data URL ;
- réponse brute du fournisseur IA.

Il conserve notamment :
- identifiants famille/profil/génération ;
- empreinte SHA-256 de la requête ;
- état canonique et horodatages ;
- référence du quiz publié ;
- code d'erreur fournisseur et indicateurs de reprise ;
- compteurs techniques de tokens et nombre d'images ;
- état de débit du quota.

C'est une bonne mesure de minimisation. L'empreinte est calculée à partir du prompt, du niveau et des images, mais les octets et le texte ne sont pas conservés dans cette table. Le registre n'est pas pour autant anonyme : il reste rattaché à une famille et un profil.

**À vérifier avant production :** le chemin complet du fournisseur réel, ses logs, ses éventuels caches, son support, ses sous-traitants, et les éventuels systèmes d'observabilité autour de la requête. Le constat sur la table M168 ne prouve pas l'absence de conservation chez le fournisseur.

## 2. Constat sur les données pédagogiques

Les migrations montrent que les données suivantes sont rattachées au profil :
- `quiz_versions` : questions et contenu du quiz ;
- `attempts` : résultats de tentative ;
- `reward_events` : récompenses ;
- `operations`, `receipts`, `conflicts` : idempotence, reçus et conflits ;
- `profile_documents` : documents de profil et éléments de progression ;
- `profile_aggregates` : projection de progression ;
- `ai_generations` et `profile_ai_usage` : registre et compteurs IA ;
- `guest_ai_allocations` : allocation de crédits invités.

Les tables de profil référencent `profiles` avec des suppressions en cascade dans plusieurs migrations. `profiles` référence `families` en cascade, et `families.owner_account_id` référence `auth.users` en cascade. L'identité invitée et l'allocation de crédits sont également rattachées à l'identité de compte.

Cela suggère qu'une suppression Auth de l'identité propriétaire peut entraîner une suppression en cascade importante de l'espace invité et de ses données pédagogiques. C'est cohérent avec le principe d'effacement, mais doit être piloté par une procédure contrôlée et testée, pas déclenché accidentellement par une action technique.

## 3. Points à ne pas confondre

- **M168** prouve la minimisation du registre de génération, pas la politique de rétention du fournisseur IA.
- **P4** dit que la perte du stockage local/appareil avant rattachement rend l'espace irrécupérable pour l'utilisateur ; cela ne signifie pas que les données serveur disparaissent automatiquement au même instant.
- **M170-B1/B2** fournit identité, rattachement et quota ; aucun parcours complet de suppression RGPD n'a été démontré dans les rapports examinés.
- Les cascades SQL sont des mécanismes de base, pas une preuve de purge des sauvegardes, caches, logs ou données détenues par les sous-traitants.
- La table de progression `profile_documents` et les tentatives peuvent contenir des éléments personnels ou pseudonymes ; leur présence en base n'en fait pas des données anonymes.

## 4. Conséquences pour le chantier P9

1. Préserver la séparation des finalités et éviter de stocker photos/prompts bruts dans le registre durable M168.
2. Concevoir une commande de suppression explicite, idempotente et auditée, qui révoque les sessions/appareils puis supprime l'espace selon le périmètre validé.
3. Vérifier l'ordre des suppressions et les contraintes FK sur une base Supabase locale jetable.
4. Ajouter des tests de bout en bout couvrant compte adulte, espace invité, profils, quiz, tentatives, récompenses, documents, sessions et quota.
5. Vérifier l'effacement chez le fournisseur IA et la durée de rétention des sauvegardes/logs.
6. Prévoir un traitement distinct des traces anti-abus P1 : elles ne doivent pas être conservées par simple effet de bord d'une cascade, ni survivre sans durée/base légale définie.

## 5. Prochaine vérification technique proposée

Une mission ultérieure pourra construire un scénario de suppression synthétique en Supabase local jetable :
- créer une identité invitée et son profil ;
- créer quiz, tentative, récompense, documents, session et allocation ;
- rattacher le compte adulte dans un cas de test ;
- exécuter la procédure de suppression prévue ;
- vérifier l'absence des données ciblées dans chaque table et le maintien des seules traces explicitement autorisées ;
- rejouer la demande pour prouver l'idempotence ;
- vérifier que les autres familles et profils ne sont jamais affectés.

Cette mission ne doit pas toucher un projet Supabase distant, ne doit pas utiliser de données réelles et ne doit pas être lancée avant définition du périmètre juridique de suppression.
