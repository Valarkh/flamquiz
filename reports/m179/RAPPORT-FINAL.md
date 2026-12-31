# M179 — Raccorder les révisions pédagogiques au parcours enfant

## 1. Statut et gouvernance

- Branche uniquement : `integration/progression-hardening-m171-20261229`.
- Base de travail vérifiée : `b01d1304013682bc4e0e82b3628199bfb9fd852d`.
- Rapport établi le `2026-12-31` ; horodatage de consultation : `2026-12-31T11:15:31.542Z`.
- Le SHA final est celui du commit contenant ce rapport ; il est communiqué avec les liens CI dans la livraison Git.
- Aucun merge, aucune PR, aucun déploiement, aucune nouvelle branche.
- `main`, `preserved/`, `docs/ROADMAP.md` et `docs/DECISIONS.md` n’ont pas été modifiés.
- Aucun contenu réel M177 n’a été soumis, approuvé ou publié. Le candidat réel reste soumis aux validations humaines pédagogiques et juridiques M174.

**Conclusion :** le raccordement technique M179 est démontré avec des fixtures synthétiques explicitement marquées, sur de vrais services locaux et dans le vrai moteur enfant. Cela ne vaut ni validation pédagogique des questions générées, ni mesure d’un fournisseur externe, ni publication officielle d’une leçon réelle.

## 2. Parcours livré

1. L’enfant termine une activité dans l’iframe legacy existante.
2. Le parent natif conserve les erreurs initiales dans l’état de session. Une proposition n’est préparée que si au moins une erreur existe et si l’activité n’est pas déjà une révision.
3. Pour une source personnelle, la proposition utilise un document frais du profil courant. Pour une source officielle, l’identité et la version sont revalidées auprès du catalogue avant la proposition.
4. Le panneau « Réviser autrement » explique la raison pédagogique, le caractère séparé de l’activité et l’utilisation du quota IA. L’enfant peut ignorer sans pénalité. Aucun appel IA n’a lieu à ce stade.
5. Après acceptation explicite, `sample.json` transmet `revisionOf` au runtime. Le serveur relit et vérifie la source dans le scope famille/profil :
   - document personnel : scope, identité, version, hash et contrat de quiz ;
   - source officielle : niveau du profil, identité canonique, version exacte, intégrité du payload, validations de chaque question, registrateur, autorisation active et révocation.
6. Une seule passe produit uniquement des questions `SIMPLE`, sans média ni interaction. Les énoncés identiques après normalisation Unicode/casse/espaces sont refusés.
7. Le quiz généré reçoit une identité privée `ai-…`, une version immuable et un document limité au profil demandeur. Sa provenance est conservée sous la forme `revisionOf: { quizId, quizVersion, sourceScope }` et son hash de contenu est ancré dans la génération terminée.
8. L’enfant ouvre la révision dans le même moteur legacy. Les explications, la conservation de la première réponse et la persistance de la tentative utilisent les mécanismes M153/M177 existants.
9. La révision ne modifie pas l’historique de la source, ne compte pas comme un entraînement de la leçon et ne débloque pas de maîtrise certifiée. Les étoiles restent à zéro et un `newRecord` de révision n’est pas créé.

Une activité sans erreur ne reçoit pas de proposition automatique : M179 ne crée pas de planification de répétition espacée ni de pression à maintenir une série.

## 3. Contrats ajoutés

### 3.1 Source de révision

Entrée additive acceptée par la route existante :

```json
{
  "prompt": "Créer des questions nouvelles…",
  "revisionOf": {
    "quizId": "catalogue-… ou identifiant-privé",
    "quizVersion": "version-exacte"
  },
  "generationId": "gen-…"
}
```

Toute image fournie avec `revisionOf` est refusée explicitement. Le runtime omet le champ `images` lorsque la révision est valide et ne contient aucune image. Les appels photo historiques conservent leur empreinte et leur format antérieurs.

Provenance conservée dans le document privé généré :

```json
{
  "quizType": "revision",
  "rev": true,
  "revisionOf": {
    "quizId": "catalogue-…",
    "quizVersion": "v-…",
    "sourceScope": "official"
  }
}
```

`sourceScope` vaut `personal` pour un document personnel. La version technique conserve également `quizType: revision` et le `lessonId` source, sans transformer cette leçon en réussite d’entraînement.

### 3.2 Reprise durable

L’empreinte locale additive inclut le couple `quizId`/`quizVersion` pour une révision. L’enregistrement `flamquiz.ai-pending.<profileId>` conserve alors la demande nécessaire à la reprise : prompt, identité de source, niveau et chapitre. Il ne contient ni image, ni réponses de l’enfant, ni questions sources.

- Même intention : même `generationId`.
- Retour réseau ou ouverture du profil : lecture `GET` du registre scopé, sans `POST` automatique.
- Résultat terminé valide : restitution sans nouvel appel fournisseur.
- Échec réessayable : nouvel essai uniquement après action explicite, avec revalidation de la source.
- Résultat incertain : attente de réconciliation, jamais de seconde génération aveugle.
- Révision altérée, mauvaise provenance ou non-`SIMPLE` : refus et conservation de l’intention.

### 3.3 Progression et récompenses

- Seuls les attempts `training` alimentent `buildLessonProgress()` ; les attempts `revision` restent exclus.
- Les jours de révision restent une donnée historique dans `metrics.rev`, mais ne sont associés à aucun seuil de badge M176.
- `calculateRewardStars()` conserve les seuils existants et met toujours les nouvelles étoiles à zéro. L’indicateur `newRecord` est également supprimé pour les révisions afin de ne pas présenter de record artificiel.
- Les badges et étoiles historiques ne sont ni réécrits ni retirés.
- Hors ligne, la dernière progression certifiée reste distincte des opérations en outbox. Aucune éligibilité locale n’est présentée comme un badge acquis.

## 4. Preuves exécutées

Environnement : stack Supabase native jetable `m179`, PostgreSQL et Auth réels, backend HTTP réel, Chromium/Playwright réel, iframe legacy réelle. Fournisseur IA simulé uniquement à sa frontière HTTP sur `127.0.0.1:43330`. Comptes `@example.test` et contenus portant le marqueur `TEST SYNTHÉTIQUE M179 — NE PAS PUBLIER`. Stack arrêtée et détruite après les tests ; artefacts de lock et runtime config générés retirés.

### 4.1 Suites complètes locales

| Suite | Résultat |
|---|---:|
| Backend L1 | 197/197 |
| Runtime L1, avec suite offline M153 | 163/163 |
| Application L1 | 54/54 |
| Chromium L2 | 88/88 |
| L3 complète du workflow | 115 réussites, 0 échec, 1 skip préexistant M170-B1, 116 tests |
| Intégrations M166, M169, M174, M175, M177, Child Path, M178, M179 | 51/51 |
| Frontières du second workflow | 40/40 |
| Runtime-config du second workflow | 11/11 |
| Runtime du second workflow | 145/145 |
| Build application | 79 modules, succès |

Détail intégré : M166 6/6, M169 6/6, M174 7/7, M175 6/6, M177 9/9, Child Path 5/5, M178 6/6, M179 6/6.

### 4.2 Preuves M179 L3 — 9/9 contrôles

`tests/l3/m179.test.js` démontre :

- publication de la seule fixture synthétique via le processus M174, sans publication automatique ;
- refus d’une source personnelle d’une autre famille ou d’un autre profil avant appel fournisseur ;
- révision personnelle `SIMPLE`, privée, traçable et restituable après suppression de la source ;
- refus d’une source altérée et d’un doublon exact normalisé ;
- refus d’une sortie interactive ;
- vérification d’une source officielle et génération privée avec provenance `official` ;
- deux tentatives de révision sans modification de l’historique source, du meilleur score, des attempts de leçon, des badges ou des étoiles, et sans `newRecord` ;
- révocation bloquant une nouvelle génération tout en préservant la restitution idempotente et l’historique ;
- interruption réelle, état `outcome_unknown`, réconciliation, reprise avec la même clé puis restitution sans double appel.

### 4.3 Preuves M179 Chromium — 6/6 contrôles

`runtime-app/test/integrated/m179.e2e.test.js` démontre dans le parcours réel :

- proposition ignorée sans appel IA et sans nouvelle tentative ;
- acceptation hors ligne avec intention durable, retour réseau sans génération silencieuse, puis retry explicite avec exactement un appel fournisseur ;
- ouverture de la révision dans la vraie iframe, contrat `SIMPLE` et provenance dans `START`, erreur expliquée et premier score `1 / 2` persisté ;
- historique source et progression de leçon strictement inchangés, aucune maîtrise ou récompense induite, aucune proposition de révision de révision ;
- absence du quiz généré chez une autre famille et dans un second profil de la même famille ;
- révocation de la source officielle sans effacer les tentatives et sans soumission du candidat réel M177 ;
- aucune requête externe et aucune erreur applicative.

### 4.4 Preuves runtime unitaires

`runtime/test/m179-revision.test.js` et le cas additif de `runtime/test/runtime.test.js` couvrent la transmission de `revisionOf`, la conservation de l’intention après erreur, la réutilisation de la clé, le refus d’une révision altérée, le refus explicite des images et l’omission du champ `images` vide.

## 5. Fichiers modifiés ou ajoutés

- `.github/workflows/home-native-v1.yml` : ajoute M179 aux suites L3/intégrées et configure le fournisseur simulé loopback du test intégré.
- `backend/src/ai-generations.js` : source officielle `revisionOf`, scope et provenance.
- `backend/src/completions.js` : exclusion du `newRecord` pour les révisions.
- `runtime/src/runtime.js` : transmission sans images et refus explicite des images de révision.
- `runtime/src/claude-compat.js` : empreinte additive, demande durable, validation de provenance/`SIMPLE`, lecture pending.
- `runtime-app/src/main.js` : proposition enfant, acceptation/ignorance, récupération et ouverture dans le moteur existant.
- `runtime/test/runtime.test.js` et `runtime/test/m179-revision.test.js`.
- `tests/fixtures/m179/synthetic-quiz.js`.
- `tests/l3/m179.test.js`.
- `runtime-app/test/integrated/m179.e2e.test.js`.
- `reports/m179/RAPPORT-FINAL.md`.

## 6. Non réalisé, limites et risques résiduels

- **Contenu réel :** aucune leçon réelle n’a été validée ou publiée. Les questions réellement générées à partir de contenus autorisés ne sont pas pédagogiquement validées par le seul succès technique ; une revue humaine reste nécessaire avant toute publication officielle.
- **Fournisseur :** les mesures proviennent d’un fournisseur HTTP simulé. Elles ne démontrent ni latence, ni coût, ni qualité pédagogique d’un fournisseur externe. Aucun coût n’est inventé.
- **Doublons :** la détection couvre les énoncés identiques après normalisation NFC, casse et espaces. Elle ne détecte pas toutes les paraphrases sémantiques ; une revue humaine reste indispensable.
- **Révocation :** elle bloque les nouvelles tentatives et ne réécrit pas une révision privée déjà terminée, dont la restitution idempotente est volontairement préservée. Le cas d’une révocation survenant pendant l’appel fournisseur n’a pas été testé en Chromium.
- **Hors ligne :** la reprise de génération a été prouvée dans une session applicative ouverte et l’interruption/réconciliation en L3. Le rechargement complet du shell sans réseau demeure la limite M169 existante ; M179 ne prétend pas la résoudre.
- **Proposition :** elle est déclenchée uniquement après une activité terminée avec erreur. Aucun mécanisme de révision planifiée, de série ou de relance punitive n’a été ajouté.
- **CI :** les liens et résultats des deux workflows sur le SHA final sont rapportés dans la livraison Git, distinctement des résultats locaux ci-dessus.

## 7. Validations humaines encore nécessaires

Avant toute utilisation officielle de contenu réel : exactitude et adaptation 6e, ambiguïté et distracteurs, qualité des explications, sources et droits, indépendance contributeur/curateur, revue des questions générées et autorisation explicite M174. Aucun relecteur, aucune date de validation et aucune autorisation juridique n’ont été inventés dans M179.
