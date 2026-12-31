# M177 — Contrat média pédagogique, version 1

Implémentation de référence : `runtime/src/pedagogical-media.js`.
Version : `pedagogicalContractVersion = 1`.

Ce contrat transporte un média dans le payload de quiz lui-même. Il n’introduit ni URL externe arbitraire, ni service de fichiers, ni nouvelle politique de cache officiel.

## 1. Objet et immuabilité

Un média est lié strictement à :

- un `mediaId` unique dans le quiz ;
- un `questionId` ;
- une `questionVersion` ;
- son contenu inline `dataBase64` ;
- son MIME, ses dimensions, sa taille et son SHA-256.

Toute modification du contenu, des dimensions, de la question ou de sa version impose un nouveau média/version et une nouvelle empreinte. Un média ne peut pas être réutilisé silencieusement pour une autre version de question. Les autorisations de catalogue restent immuables côté PostgreSQL ; une altération directe du payload est refusée.

## 2. Champs et limites

| Champ | Règle |
|---|---|
| `mediaId` | Identifiant `[A-Za-z0-9._:-]{1,128}`, unique dans le quiz |
| `questionId`, `questionVersion` | Identiques à ceux de la question porteuse ; identifiants bornés à 128 caractères |
| `mimeType` | `image/svg+xml` ou `image/png` uniquement |
| `width`, `height` | Entiers de 1 à 1600 × 1200 ; cohérence avec le SVG ou l’IHDR PNG |
| `bytes` | Taille réelle décodée, de 1 à **16 384 octets par média** |
| `sha256` | 64 caractères hexadécimaux minuscules ; recalculé sur les octets décodés |
| `dataBase64` | Base64 strict et canonique ; contenu inline obligatoire |
| `alt` | Texte non vide, 500 caractères maximum |
| Nombre | 1 à 2 médias par question si `media` est présent ; **24 576 octets maximum par quiz** |
| `mediaRequired` | Booléen facultatif ; `true` impose la présence d’au moins un média |

Pour une question utilisant le contrat, `sourceRefs` contient 1 à 8 URL HTTPS sans identifiants, et `provenance` est un texte non vide de 1 000 caractères maximum. Ces champs documentent la source ; ils ne prouvent pas les droits.

### SVG

Le validateur partagé impose notamment :

- racine `<svg>` avec namespace SVG, `width`, `height` et `viewBox` cohérents ;
- liste fermée de balises et attributs ;
- absence de script, événement, référence externe, `url(...)`, `data:` ou URL HTTP dans les attributs, hors namespace SVG ;
- décodage UTF-8 strict.

### PNG

Le validateur partagé contrôle la signature PNG et les dimensions de l’IHDR, la taille décodée et le SHA-256. Il ne décode pas toutes les chunks PNG : la limite de taille et le transport immutable bornent l’exposition, mais ce contrôle n’est pas présenté comme un antivirus ou un validateur PNG exhaustif.

## 3. Parcours réel du média

```text
contribution M174
  → revue et validation humaines
  → autorisation/publication M174
  → normalizeDisplayPayload()
  → résolution du quiz autorisé pour le profil
  → createSessionMessage(START ou RESUME)
  → validation isValidQuizForStart()/isValidPedagogicalContract()
  → createChildQuiz() (conserve les médias, retire seulement transferCheck)
  → iframe legacy : <img src="data:…"> dans .qmedia
```

Points d’intégration :

- `backend/src/catalogue-authorizations.js` conserve les champs du contrat sans changer la forme des anciens quiz qui ne les utilisent pas.
- `backend/src/catalogue-curator.js` les conserve dans le détail de contribution pour la revue.
- `runtime-app/src/curator.js` affiche média, empreinte, version, feedback et provenance au curateur.
- `runtime/src/session-protocol.js` valide le contrat au START et au RESUME.
- `runtime-app/src/main.js` conserve le quiz autoritaire pour évaluation et persiste l’état ; l’iframe reçoit une copie assainie.
- `runtime-app/public/legacy/index.html` affiche les médias inline. L’ancien optimiseur `dress()` ne convertit plus les `.qmedia img` en canvas, qui aurait sinon fait perdre leurs métadonnées et leur accès de test.

## 4. Rejets et comportement d’erreur

Sont refusés avant démarrage ou reprise :

- média obligatoire absent ;
- base64 invalide, taille déclarée différente de la taille réelle ;
- SHA-256 absent ou différent ;
- MIME non autorisé ;
- dimensions invalides ou incohérentes ;
- média lié à une autre `questionId`/`questionVersion` ;
- identifiant dupliqué ou budget du quiz dépassé ;
- SVG avec contenu/attribut hors liste ;
- marqueurs enfant `hasTransferCheck`/`transferCheckId` injectés dans une question auteur côté backend.

Le quiz est alors non démarrable avec un message d’erreur ; aucun média partiel n’est affiché comme contenu valide. Les tests couvrent média valide, absent, altéré, mauvais MIME, mauvaises dimensions/taille, mauvaise version, cache altéré et isolation de profil.

### Frontière de confiance de l’iframe

Le validateur inline de l’iframe contrôle la structure, les limites et les liens de version, mais **ne recalcule pas indépendamment le SHA-256**. Le recalcul cryptographique est effectué par le validateur partagé côté parent/serveur dans `postNativeCommand()` avant START/RESUME, sur le canal same-origin déjà authentifié par source, origine et profil. L’iframe n’est donc pas une frontière de validation cryptographique autonome. Toute évolution visant à accepter des messages d’une origine ou d’un parent non fiables devrait d’abord ajouter cette vérification inline.

## 5. Hors ligne, révocation et familles

- Le média est inline : son affichage ne déclenche aucune requête vers `sourceRefs` et aucune URL externe.
- Un quiz officiel du catalogue ne démarre toujours pas hors ligne sans autorisation serveur fraîche, conformément à M173/M174/M175. Le cache de catalogue peut être montré comme cache, mais pas comme autorisation.
- Les quiz personnels et reprises hors ligne conservent leurs règles M169 existantes, dans un cache scopé par profil. Un média y est transporté avec le quiz, sans cache public partagé.
- La résolution officielle remplace le quiz par la version actuellement autorisée ; une révocation retire toute la variante et donc ses médias, sans effacer les tentatives ou progressions historiques.
- Les clés de cache et autorisations restent liées au profil/famille. Les tests vérifient l’absence de fuite entre deux familles et le refus d’un cache altéré.

## 6. Distribution de la candidate réelle M177

| Élément | Transport prévu après validation humaine | Raison |
|---|---|---|
| SVG Q02, Q03, Q04, Q05, Q06-vues | Inline dans `m174Payload` | Tailles 1 847 à 4 554 octets, dimensions et hashes contrôlés |
| PNG 960 × 540 Q02 à Q06 | Dossier de revue uniquement | 22 290 à 34 006 octets, au-dessus de la limite inline de 16 384 |
| Q06-assemblage-solution SVG/PNG | Revue uniquement | Ne jamais dévoiler la solution dans le payload enfant |
| Q01/Q08 | Aucun média | Énoncés texte autonomes |

Le payload candidat généré fait 34 325 octets. La limite HTTP de contribution est 65 536 octets ; toute modification doit recalculer cette taille et les empreintes. Les limites actuelles ne doivent pas être augmentées pour faire entrer les PNG sans analyse séparée.

## 7. Compatibilité

Un quiz sans `pedagogicalContractVersion` et sans champs du contrat conserve le protocole START version 1 et son ancienne normalisation. Un quiz du contrat utilise START/RESUME version 2. Les contenus legacy sans média ou sans `feedbackByChoice` restent acceptés. Aucun changement de seuils de progression, de récompenses ou de règles de révocation n’est introduit par ce contrat.
