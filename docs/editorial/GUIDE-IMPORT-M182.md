# Guide d’utilisation de l’import éditorial M182

## 1. Périmètre

L’outil lit un lot préproduit, le valide et produit des candidats pour le processus M174 existant. Il ne contacte aucun service, ne consomme aucun quota IA, ne soumet rien et ne publie rien. Le format SIMPLE est le défaut ; aucun média n’est généré.

La fixture `tests/fixtures/m182/synthetic-batch.js` est exclusivement technique et porte le marqueur `TEST SYNTHÉTIQUE M182 — NE PAS PUBLIER`. Elle ne doit jamais être copiée dans un catalogue réel.

## 2. Première passe : valider et compiler

Depuis la racine du dépôt :

```bash
node backend/scripts/import-editorial.mjs chemin/lot.json \
  --output chemin/rapport-m182.json
```

Arguments facultatifs :

- `--bindings bindings.json` : tableau JSON d’identités M174 déjà publiées pour des ressources ;
- `--previous lot-precedent.json` : contrôle de lignée et conservation des versions ;
- `--require-submission-ready` : échec si au moins un candidat reste bloqué ;
- `--output rapport.json` : écrit le rapport au lieu de le reproduire sur stdout.

Le chemin de sortie doit être différent de tous les chemins d’entrée. Le code de sortie est `0` pour un lot valide, même si des candidats sont bloqués, sauf avec `--require-submission-ready`. Il vaut `1` pour un lot invalide, des blocages avec cette option, du JSON illisible ou des arguments ambigus.

Chaque candidat contient :

- `payload` : le quiz additif destiné à M174 ;
- `submission` : l’enveloppe M174 uniquement si `submissionReady: true`, sinon `null` ;
- `blockingReasons` : droits, statut, binding ou taille qui empêchent la soumission ;
- `reviewSources`, `rightsEvidence` et `sourceQuestionMap` : éléments de revue, sans valeur de validation automatique ;
- `submissionBytes` : taille réelle de l’enveloppe JSON.

Le rapport conserve `defaultsApplied`, `missingBindings`, `preservedPreviousVersions` et `publication: { submitted: false, published: false, aiCalls: 0 }`.

## 3. Deuxième passe : binding après publication manuelle de la ressource

Une question source ne peut pas connaître à l’avance le `quizId` et le `quizVersion` de sa ressource. Le processus est donc :

1. compiler le lot et vérifier que la ressource est soumissible ;
2. faire examiner puis soumettre la ressource par le contributeur autorisé dans M174 ;
3. faire relire chaque question par un validateur indépendant ;
4. ne publier la ressource que par l’action humaine explicite M174 `PUBLIER` avec la permission `administer` ;
5. copier les identités **réellement retournées** par M174 dans un fichier de bindings :

```json
[
  {
    "contentId": "resource-content-id",
    "contentVersion": "resource-version-1",
    "quizId": "catalogue-identite-reellement-retournee",
    "quizVersion": "v-version-reellement-retournee"
  }
]
```

6. recompiler la source :

```bash
node backend/scripts/import-editorial.mjs chemin/lot.json \
  --bindings chemin/bindings.json \
  --require-submission-ready \
  --output chemin/rapport-avec-bindings.json
```

7. faire suivre à la source le même processus M174 manuel et indépendant.

L’outil ne vérifie pas en ligne le binding déclaré. M180 revérifie la source, la ressource, leurs versions, leurs autorisations et leurs révocations à chaque résolution. Un binding fictif ne peut donc pas rendre une révision disponible.

## 4. Nouvelle version

```bash
node backend/scripts/import-editorial.mjs chemin/lot-v2.json \
  --previous chemin/lot-v1.json \
  --bindings chemin/bindings.json \
  --output chemin/rapport-v2.json
```

Le `contentId` et l’`editorialKey` restent stables. `previousVersion` doit désigner la version précédente. Toute modification d’une question existante exige une nouvelle `questionVersion`. Une même `contentVersion` avec un contenu différent est refusée. Le rapport marque les anciennes versions conservées ; l’outil ne modifie ni l’ancien lot ni les tentatives.

## 5. Taille, découpage et échecs

Une enveloppe M174 de plus de 65 536 octets porte `SUBMISSION_TOO_LARGE` et n’a pas de `submission` sérialisée. Il faut découper le lot par leçon ou ressource et recompiler. L’outil ne tronque aucun cours et n’augmente pas la limite HTTP.

Les erreurs ont toutes la forme :

```json
{
  "code": "STABLE_ERROR_CODE",
  "contentId": "contenu-ou-lot",
  "field": "chemin.du.champ",
  "message": "Explication exploitable"
}
```

Il faut corriger la source éditoriale puis relancer l’outil. Aucune correction silencieuse n’est appliquée, hormis le défaut SIMPLE explicitement journalisé dans `defaultsApplied`.

## 6. Consultation, hors ligne et coûts

- L’import et la consultation d’un contenu déjà préparé n’appellent pas l’IA.
- M180 matérialise une révision privée au profil demandeur et M181 signe son autorisation hors ligne avec le trousseau versionné existant.
- Les règles de cache, de rotation, d’expiration maximale de 24 h et de révocation M180/M181 sont inchangées.
- Une révocation en ligne bloque les nouvelles résolutions. Un grant déjà signé reste vérifiable selon son expiration et l’état de sa clé ; M182 ne prétend pas le révoquer rétroactivement.
- Les coûts de préparation éditoriale et de revue sont distincts des coûts d’utilisation. M182 ne génère ni estimation de coût ni mesure de performance non observée.

## 7. Dépendances pour la 5e — état corrigé au 2027-01-01

Le registre de consolidation `docs/editorial/MATHS-5E-REGISTRE-CONSOLIDATION.md` relève **37 entrées de mathématiques 5e** dans `LESSON_CATALOGUE`, toutes classées dans `Nombres et calculs`. Le précédent énoncé selon lequel le catalogue ne contenait aucune leçon canonique de 5e est obsolète.

Conséquences :
- un contenu 5e dont le `identity.lessonId` correspond exactement à l'une de ces 37 entrées peut satisfaire la vérification d'existence de leçon de M182 ;
- les champs `subjectId`, `level` et `chapterId` doivent correspondre exactement à l'entrée canonique ;
- un identifiant 5e non présent dans le catalogue reste bloqué avec `CANONICAL_LESSON_NOT_FOUND` ;
- la présence d'une entrée de catalogue ne prouve pas que le cours, les exercices, les corrections ou l'évaluation sont complets et validés ;
- l'ouverture effective du niveau 5e dans les parcours/profils doit être vérifiée séparément dans le runtime ; elle ne se déduit pas de la seule présence des identifiants.

M182 ne crée ni le contenu pédagogique ni les identités canoniques. Toute modification du catalogue ou activation du niveau doit suivre une tâche dédiée, testée et versionnée.
