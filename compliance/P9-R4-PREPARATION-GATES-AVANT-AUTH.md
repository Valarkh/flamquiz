# P9-R4 — Préparation du contrôle préalable aux traitements invités

**Statut :** analyse technique préparatoire, non normative. Aucun parcours n'est modifié et aucune base légale n'est choisie.
**Base code :** P9-R2 final `2414f8f73b02dedd631c3c5920a1691dda0c1c58`.
**Branche :** `prep/p9-r4-pre-auth-gates-20261229`.
**Objet :** préparer la mission qui traitera le constat P9-R1 : l'identité Supabase anonyme est créée avant tout contrôle P9.

## 1. Constat vérifié dans le code

Sur la branche P9-R2 :

1. `runtime-app/src/main.js`, gestionnaire `#guest-start` (autour des lignes 197–207) :
   - écrit une intention de conversion locale ;
   - appelle immédiatement `state.runtime.signInAnonymously()` ;
   - puis marque l'accès comme invité et appelle `loadFamily()`.
2. `runtime/src/supabase-auth.js` :
   - configure `persistSession: true` et `autoRefreshToken: true` ;
   - `signInAnonymously()` appelle directement `client.auth.signInAnonymously()`.
3. `runtime-app/src/main.js`, `boot()` (autour des lignes 1120–1160) :
   - restaure toute session existante ;
   - pour une session restaurée, appelle immédiatement `loadFamily()`.
4. `runtime/src/runtime.js` :
   - `bootstrapGuest()` exige une session, enrôle l'appareil, puis appelle `POST /guest/bootstrap` ;
   - `getFamilySnapshot()` exige une session et un appareil puis appelle `GET /family/snapshot` ;
   - les opérations de quiz, documents et génération IA utilisent également le client authentifié.
5. `backend/src/auth.js` :
   - `authenticate()` valide un JWT Supabase et lit/crée ensuite des états métier selon les routes ;
   - `bootstrap()` autorise le principal invité et crée famille/profil ;
   - le backend n'a pas de registre P9 par finalité démontré dans le code examiné.

**Conséquence technique :** déplacer uniquement le contrôle sur `/guest/bootstrap` ne prévient pas la création préalable de l'identité Supabase anonyme ni la persistance de sa session. Le démarrage et la restauration de session doivent être étudiés ensemble.

## 2. Ce que ce constat ne permet pas de conclure

- Il ne prouve pas qu'une identité anonyme Supabase est juridiquement interdite.
- Il ne détermine pas si la création d'identité, le profil local, le profil serveur, la synchronisation, la génération photo IA ou la conservation relèvent d'une même base légale.
- Il ne permet pas de déduire qu'un simple écran d'information ou bouton « continuer » constitue un consentement valide.
- Il ne justifie ni un consentement parental global, ni une collecte de date de naissance, ni une vérification d'identité.
- Il ne faut pas empêcher par défaut toute démonstration strictement locale si une telle expérience peut être conçue et validée ; cela reste à examiner.

Les bases légales, seuils d'âge applicables, textes d'information, rôle du parent et finalités doivent être validés par le responsable de traitement et son conseil.

## 3. Modèle technique à préparer sans le figer

Étudier un démarrage en étapes clairement séparées :

### Étape A — découverte locale sans identité distante
- Afficher la présentation et les limites du mode invité.
- Permettre, si cela est validé, une découverte locale ne déclenchant aucun traitement serveur ni fournisseur.
- Ne pas créer de session Supabase anonyme, de famille, de profil serveur, d'appareil enrôlé, ni d'appel réseau métier à cette étape.
- Vérifier les effets secondaires indirects : chargement config, télémétrie, logs, service workers, ressources distantes et stockage navigateur.

### Étape B — gate de la finalité nécessaire
- Associer chaque opération à une finalité stable et une version de règle.
- Distinguer état `not_configured` (bloqué) de `not_required` (décision validée).
- N'afficher/recueillir que les informations et choix approuvés pour cette finalité.
- Ne pas fabriquer de statut de consentement depuis un simple clic de navigation.

### Étape C — création ou restauration de l'identité
- Après validation des prérequis de la finalité concernée seulement, créer ou restaurer l'identité nécessaire.
- Lors d'une session anonyme persistée, revérifier côté serveur les règles et versions applicables avant chaque opération protégée ; ne pas supposer que la présence d'un JWT vaut autorisation P9.
- Les contrôles backend doivent être autoritaires et refuser par défaut une finalité non configurée.
- Préserver l'idempotence M170-B1/B2, le mono-appareil invité et la conversion stable d'identité sauf décision explicite contraire.

### Étape D — finalités distinctes
Établir au minimum une carte séparée pour :
- création/maintien de l'identité invitée ;
- création et conservation du profil enfant ;
- synchronisation de la progression ;
- enrôlement appareil ;
- génération photo et transmission au prestataire IA ;
- mesure d'audience/diagnostic, si un tel traitement existe ;
- rattachement au compte adulte.

Ne pas appliquer automatiquement le même gate à toutes les opérations. La configuration juridique par finalité détermine le résultat.

## 4. Questions d'architecture à résoudre dans la mission suivante

1. Quels appels réseau sont déclenchés avant, pendant et après `boot()`, y compris config, Auth et chargement famille ?
2. Comment empêcher toute opération métier protégée lorsqu'une session invitée restaurée n'a pas de preuve de gate valable pour la finalité/version attendue ?
3. Où stocker une preuve minimale et versionnée, sans transformer localStorage en autorité ni faire confiance à un booléen client ?
4. Comment gérer une règle modifiée, un refus, un retrait, un appareil hors ligne et une session Auth persistée ?
5. Peut-on isoler une découverte locale sans identité distante tout en gardant la promesse produit d'un espace invité conservé plusieurs semaines sur le même appareil ?
6. Comment garantir qu'un appel direct backend ne contourne pas le contrôle UI ?
7. Quelles opérations exigent un contrôle backend, un contrôle client préalable, ou les deux ?

## 5. Tests à prévoir

- Aucun appel Auth anonyme avant l'étape explicitement autorisée.
- Aucun bootstrap, enrôlement appareil, snapshot, synchronisation ou appel IA avant le gate requis.
- Session anonyme restaurée avec règle absente/ancienne : refus backend et aucune mutation.
- Finalité A autorisée mais finalité B non configurée : A fonctionne seulement si sa règle est validée, B reste bloquée.
- Refus ou retrait : aucune nouvelle opération protégée, aucune réactivation silencieuse.
- Mode hors ligne : ne jamais transformer une absence de réponse serveur en autorisation ; n'autoriser que les comportements locaux préalablement approuvés.
- Auth parent existante : ne pas considérer le login parent comme consentement global aux traitements enfant.
- Non-régression M166, M168, M169, M170-B1/B2 et P9-R2, sans affaiblissement des tests.

## 6. Périmètre et interdictions pour une future mission Vibe

Mission d'abord en analyse et tests synthétiques sur Supabase local :
- aucun projet distant, secret réel, fournisseur IA réel ou dépense ;
- aucune donnée réelle d'enfant ;
- aucune modification de texte juridique sans validation ;
- aucune base légale ou règle d'âge inventée ;
- aucune collecte d'identité, pièce, biométrie ou date de naissance complète ;
- aucun changement de modèle d'identité, de transfert de quota ou de conversion sans décision ;
- aucune fusion, PR, déploiement, modification de `main` ou `preserved/`.

Ne pas développer un gate de production avant que chaque finalité et son fondement aient été validés. Une implémentation avec toutes les finalités `not_configured` doit rester fermée, sans créer un faux parcours fonctionnel.

## 7. Livrable attendu

Une carte complète du graphe d'appels réseau au démarrage et des opérations par finalité, une proposition de points de contrôle client/backend, les scénarios de test, les dépendances juridiques explicites et une recommandation de découpage en lots. Séparer vérifié, proposé et non démontré.

## 8. Ordre des missions

P9-R3 (preuve d'effacement invité synthétique) reste le lot immédiatement précédent et ne doit pas être chevauché.
P9-R4 (contrôle préalable aux traitements invités) est une préparation pour la mission suivante, à lancer seulement après clôture de R3 et validation des dépendances nécessaires.
