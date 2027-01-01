# M197 — Investigation initiale P9-R2

## 1. Base et gouvernance

- Branche de travail : `vibe/m197-p9-r2-photo-47ef92`.
- Base choisie avec arbitrage utilisateur : M190 `706d16cac0ec87155ecb0871be1529f07fafe049`.
- Cible de PR prévue : `vibe/m190-integration-47ef92`.
- Shell M199 à préserver : `a61c7a500b8f94267ad109f27fe98741adf24749`.
- Les branches M190 et M199 ne sont pas modifiées. `main` et `preserved/` sont hors périmètre.
- Aucun contrat de génération, quota, fallback ou API ne doit être modifié dans M197. La divergence adaptative 1–8 / fallback strict à 8 reste assignée à M198.

### Pourquoi cette base

La branche `integration/progression-hardening-m171-20261229` (`6b1be45`) et M199 affichent seulement « Création par photo — En attente de revue et de l’intégration de P9-R6-D-B ». Elles ne contiennent ni `runtime-app/src/native-photo.js` ni `[data-photo-input]`.

M190 contient déjà le parcours natif M187 : sélection de 1 à 3 photos, aperçus, retrait, validation groupée, génération et récupération. Il contient aussi le contrat natif `expectedQuestionCount: 8`. M197 le conserve comme contrat existant et ne le modifie pas.

## 2. Contrats fonctionnels confirmés sur M190

### Parcours natif

- Point d’entrée : `[data-photo-creation] [data-photo-input]`, dans l’accueil enfant natif, sans iframe de création.
- Sélection : `input[type=file][data-photo-input][multiple]`, JPEG/PNG/WebP, 1 à 3 photos.
- Aperçus : `[data-photo-preview]`, avec image et bouton `[data-photo-remove]`.
- États : `data-photo-state` vaut notamment `idle`, `validating`, `ready`, `invalid`, `generating`, `success` ou `error`.
- Validation : `runtime-app/public/shared/image-sanitizer.js` contrôle Blob, MIME JPEG/PNG/WebP, taille source ≤ 4 Mio, dimensions ≤ 12 000 px, 40 Mpx, décodage, réencodage JPEG ≤ 1600 px et ≤ 4 Mio, signature JPEG et fermeture du bitmap.
- Lot invalide : tous les `sanitized` sont effacés, état `invalid`, bouton `[data-photo-generate]` désactivé ; aucun original n’est transmis.
- Génération : elle n’a lieu qu’après validation de tous les items. Le contrat natif existant demande exactement 8 questions ; M197 ne change ni ce nombre ni sa validation.
- Confidentialité : les messages normalisés ne contiennent ni nom de fichier ni détail interne. Les photos et object URLs ne sont pas persistées.

### Parcours legacy standalone

- URL : `/legacy/index.html` sans `native=1` et hors iframe native.
- Point d’entrée : `label.creerq input[type=file]`, `accept="image/*"`, `multiple=true`.
- Aperçus : `.ph-liste figure`, compteur `Photos choisies : n/3`, boutons `.ph-x` avec nom accessible `Retirer la photo n`.
- Limite : les premières photos sont ajoutées jusqu’à 3 ; un avertissement explique les refus excédentaires.
- Création : `Lancer la création`, puis `Promise.all(files.map(shrink))` avant l’unique appel `sample.json`. Un rejet empêche tout envoi, y compris partiel.
- Le mode `native=1` court-circuite ce formulaire et affiche « Lecteur prêt. Choisis un quiz dans l’accueil natif. » : il ne faut pas utiliser ce mode pour tester le legacy standalone.

### Contrats M168 à préserver

- Types et signatures, dimensions, contenu corrompu, nombre de photos et absence d’original rejeté.
- Choix distincts et réponse cohérente, JSON lisible et structure complète.
- Aucune génération après échec de validation, aucune intention pending et aucun POST partiel.
- Quota et idempotence selon les contrats déjà présents sur M190, sans modification dans M197.
- Aucun fournisseur IA externe réel n’est validé par les fixtures HTTP simulées.

## 3. Résultats avant modification M197

Les runs M199 `53213852316` (`push`) et `53214355486` (`pull_request`) sur `a61c7a5` présentent :

- `shell` : succès, application 70/70 et M199 12/12 ;
- `unit` : succès, Runtime 169/169 et backend 212/212 ;
- `historical-l2` : 94/97, avec les trois échecs P9-R2 `toBlob null`, `createImageBitmap` et lot avec image corrompue ;
- `integrated` : M169 6/6, M180 11/11 et P9-R4 0/1 sur une autre ancienne attente d’iframe.

Sur M199, ces trois tests attendent à tort `iframe.game-frame` puis `input[type=file]` dans l’accueil natif. Sur M190, ils ont déjà été portés sur `[data-photo-input]`, mais la couverture legacy standalone n’est plus présente dans ce fichier et les interactions natives de sélection/aperçu/retrait/limites doivent être complétées.

## 4. Port M199 et conflits arbitrés

Les commits M199 ont été réappliqués dans l’ordre :

1. `1e2d31f` — shell applicatif ;
2. `5246603` — isolation des secrets CI ;
3. `7e8649b` — pepper PIN aléatoire ;
4. `793228e` — rapport et preuves M199 conservés.

Conflits initiaux :

- `runtime-app/src/main.js` : les imports M190 (suppression, famille, photo native) et M199 (`registerOfflineShell`) sont conservés ensemble.
- `runtime-app/vite.config.js` : M190 généralisait `app-sw.js`, M199 généralisait `sw.js`. Les deux enregistrements racine ne doivent pas coexister.
- `runtime-app/test/integrated/m169.e2e.test.js` : la version M190 est conservée car son scénario D est un sur-ensemble du M199 : shell contrôlé, rechargement offline, reprise du quiz, fin hors ligne et synchronisation unique.

### Arbitrage worker retenu

Un seul worker `/sw.js` sera conservé, avec deux caches :

- `flamquiz-shell-<version>` : shell natif M199, sans configuration ni legacy, afin de préserver l’assertion M199 ;
- `flamquiz-app-shell-<version>` : ressources legacy nécessaires à M190 (`/legacy/index.html`, sanitizers, worker de révision et illustrations), afin de préserver la reprise de quiz hors ligne.

La configuration publique normalisée reste dans `flamquiz-public-config-v1` et est mirrorée dans le cache M190 actif pour son contrôle existant. L’activation nettoie les deux anciennes générations sans toucher aux caches non liés. Une installation incomplète supprime seulement les nouveaux caches partiels.

## 5. Plan de tests M197

1. Conserver les trois scénarios fail-closed natifs déjà présents sur M190 et vérifier qu’ils atteignent réellement le sanitizer.
2. Ajouter les interactions natives réelles : accès, sélection multiple, aperçus, retrait, maximum 3, image corrompue, absence de POST/pending et absence de fuite.
3. Créer une suite legacy standalone dédiée avec les mêmes invariants fonctionnels et les trois anciens défauts (`toBlob`, `createImageBitmap`, lot corrompu).
4. Conserver les tests unitaires du sanitizer partagé et du contrôleur natif ; ajouter seulement les cas qui démontrent une lacune réelle.
5. Exécuter séparément les suites natives, legacy, Chromium historiques, M168, M199, le build Vite et les contrôles intégrés applicables.
6. Joindre captures, TAP et manifestes SHA-256. Tout scénario non applicable ou bloqué sera nommé explicitement, jamais skippé pour obtenir un faux vert.

## 6. Livraison finale

Le diagnostic initial est conservé pour traçabilité. Les corrections, les résultats avant/après sur `cfaac56290678561fe14f44904412fb2b7beae45`, les preuves et le verdict sont consignés dans [RAPPORT-FINAL.md](RAPPORT-FINAL.md).
