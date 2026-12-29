# P9-R2 — Préparation du correctif de prétraitement photo fail-closed

**Base exacte :** rapport P9-R1 `aa6b62e7e40bf7b90ed32637f6b47b55ae84c336`
**Branche préparatoire :** `prep/p9-r2-photo-sanitization-20261229`
**Nature :** périmètre technique proposé pour une mission Vibe isolée.
**Objectif :** supprimer le seul comportement dangereux identifié dans le prétraitement client : retourner et transmettre le fichier original lorsque le décodage ou la ré-encodage échoue.

## 1. Constat vérifié par P9-R1

Dans `runtime-app/public/legacy/index.html`, la fonction `shrink(file)` :
- décode le fichier avec `createImageBitmap` ;
- dessine l'image dans un canvas avec une dimension maximale de 1600 px ;
- appelle `canvas.toBlob(..., 'image/jpeg', .85)` ;
- retourne `b || file` si le navigateur ne produit pas de Blob ;
- retourne `file` dans le `catch` en cas d'erreur.

Ces deux chemins de repli peuvent donc transmettre l'original, qui peut conserver des métadonnées EXIF/GPS. Le backend valide ensuite le type réel et les dimensions, mais cela ne garantit pas la suppression des métadonnées.

Le chemin est appelé avant `sample.json(...)` dans `create(files, level)`, par `Promise.all(files.map(shrink))`. Il existe déjà une erreur utilisateur `image_rejected` qui peut être réutilisée.

## 2. Périmètre recommandé pour P9-R2

Mission étroite et additive :
1. extraire le prétraitement dans un module testable si cela permet de tester réellement les branches d'échec sans exposer de hook global de production ;
2. décoder l'image ;
3. dessiner et réencoder en JPEG ;
4. retourner uniquement le nouveau Blob JPEG validé ;
5. refuser la photo en cas d'échec à n'importe quelle étape ;
6. fermer le `ImageBitmap` dans un `finally` lorsqu'il a été créé ;
7. propager une erreur structurée `image_rejected` sans inclure le nom du fichier, les métadonnées, le contenu ou les octets dans le message ;
8. faire en sorte que le refus d'une seule photo fasse échouer toute la génération avant `sample.json`, donc avant tout appel backend/fournisseur et avant toute réservation de crédit.

Ne pas changer le flux de génération IA, le contrat M168, le quota M170-B2, les prompts ou les autorisations P9 dans cette mission.

## 3. Contrat de sortie proposé

- sortie : `Blob` neuf, `type === 'image/jpeg'`, taille strictement positive ;
- dimensions décodées : entiers positifs et finis ;
- dimension maximale : 1600 px sur le côté le plus long, sans agrandir les petits originaux ;
- qualité JPEG : conserver 0.85 sauf justification mesurée ;
- vérifier le résultat de `toBlob` : callback appelé avec un Blob non nul ;
- vérifier le type déclaré et la signature JPEG de sortie avant transmission ;
- ne jamais retourner le fichier original, même si le navigateur ne supporte pas une API ;
- aucune tentative de secours vers data URL ou original non assaini ;
- si l'assainissement ne peut pas être démontré, refuser proprement et inviter l'enfant à choisir une autre photo ou demander l'aide d'un adulte.

La conversion canvas doit retirer les métadonnées du nouveau JPEG. Les tests devront le démontrer sur les octets transmis, et non se contenter de vérifier le type MIME.

## 4. Tests obligatoires

### L1 — tests du module
- JPEG synthétique valide → Blob JPEG neuf, non vide, dimension max respectée ;
- PNG synthétique valide → Blob JPEG neuf ;
- image surdimensionnée → réduction à 1600 px maximum ;
- image plus petite → aucune agrandissement ;
- fichier invalide/corrompu → erreur `image_rejected` ;
- `createImageBitmap` indisponible ou rejeté → erreur, jamais original ;
- canvas/context indisponible → erreur, jamais original ;
- `toBlob` callback `null` → erreur, jamais original ;
- Blob de sortie vide, type incorrect ou signature incorrecte → erreur ;
- `ImageBitmap.close()` appelé sur succès et sur échec après création ;
- absence de données originales dans les erreurs et logs.

### L2 — Chromium
- photo synthétique avec segments EXIF GPS connus : après prétraitement, les octets réellement postés ne contiennent plus les marqueurs/valeurs EXIF GPS injectés ;
- forcer `toBlob` à retourner null : aucun POST API, aucun appel fournisseur simulé, aucun crédit réservé ;
- forcer l'échec du décodage : même résultat ;
- plusieurs photos avec une seule invalide : aucun envoi partiel, aucune génération ;
- vérifier que l'interface montre le message compréhensible associé à `image_rejected`, sans détail technique.

### L3 — backend réel local avec provider simulé
- confirmer zéro ligne `ai_generations`, zéro réservation/débit et zéro appel provider quand le navigateur rejette une image ;
- génération valide : comportement M168/M170-B2 inchangé ;
- non-régression des limites de taille, magic bytes, dimensions, idempotence et quotas.

Ne pas confondre ce lot avec la validation complète de la suppression EXIF/GPS sur appareils physiques (L4). Le lot doit toutefois prouver la suppression sur Chromium avec des fixtures contrôlées.

## 5. Hors périmètre strict

- Aucun fournisseur IA réel ou distant.
- Aucun secret réel, aucune dépense.
- Aucune migration SQL.
- Aucun nouveau stockage de photos.
- Aucune collecte de données réelles d'enfants.
- Aucun changement des bases légales, consentements ou parcours d'autorité parentale.
- Aucun changement de `signInAnonymously`, B1/B2, quota ou identité.
- Aucune purge de données.
- Aucun merge, PR ou déploiement.

## 6. Critères d'arrêt

Arrêter et rapporter, sans élargir le périmètre, si :
- le module ne peut pas être testé sans refactor massif de l'iframe historique ;
- un changement de contrat API/backend est nécessaire ;
- la suppression des métadonnées ne peut pas être démontrée par les tests ;
- le flux de génération effectue un appel avant la fin du prétraitement ;
- un test exige un provider réel ou un environnement non jetable.

## 7. Livraison attendue

- Branche Vibe dédiée, parent exact de cette préparation.
- Correctif minimal et tests automatisés L1/L2, L3 si le harnais existant le permet sans élargissement.
- Rapport final indiquant fichiers modifiés, tests exécutés, preuve d'absence de fallback original, octets vérifiés, absence d'appel/quota sur échec et limites L4.
- Vérification explicite que `main`, `preserved/`, `legacy/` hors du fichier strictement ciblé, et les branches M170 restent intacts.

**Raison du choix :** ce correctif réduit un risque concret du flux photo sans préjuger des décisions juridiques encore ouvertes. Il ne lève pas P9 et n'autorise aucun traitement réel.
