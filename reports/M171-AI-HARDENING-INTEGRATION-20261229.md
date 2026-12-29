# Intégration du lot IA préparatoire — M171

Date de référence : 2026-12-29
Dépôt : `Valarkh/flamquiz`
Branche : `vibe/integration-ai-hardening-m171-20261229-634a74`

## 1. Statut et base

Intégration technique réalisée sans fusion des branches préparatoires. Les six contributions ont été reprises manuellement après revue de leurs commits, rapports, diffs et CI. Aucune n’a été refusée.

- Base obligatoire : `vibe/m171-adaptive-quiz-634a74`.
- HEAD de base vérifié : `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`.
- Commit applicatif : `3546f0dcd2696cfcd39337c5d9be5aa433195fa4`.
- Parent du commit applicatif : `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`.
- Diff applicatif : 7 fichiers, 827 insertions, 10 suppressions.

Cette livraison ne vaut ni validation pédagogique d’un modèle réel, ni conformité P9, ni autorisation de fusion. Aucun fournisseur réel, secret réel ou dépense n’a été utilisé.

## 2. Sortie des six contributions

Les runs ci-dessous sont ceux des HEAD sources exacts, et non seulement des runs intermédiaires cités dans certains rapports historiques.

| Contribution | HEAD et CI de tête | Décision et adaptation |
|---|---|---|
| Base64 image strict | `3e9fc00ad55efc78461748a1f2a792fd0d0fec77` — [run 52550056983](https://github.com/Valarkh/flamquiz/actions/runs/52550056983), succès | Intégrée : borne avant décodage et égalité avec le base64 canonique. Test ajouté à la limite binaire exacte de 4 Mio. |
| Longueurs de sortie | `48240030dc7e2245fe468f43a7f69f37571e54de` — [run 52549376909](https://github.com/Valarkh/flamquiz/actions/runs/52549376909), succès | Intégrée : suppression des `slice()` silencieux, limites exactes conservées et refus des fins `length`, `content_filter`, `max_tokens`, `refusal`. Lecture du motif de fin rendue compatible avec les enveloppes nulles ou malformées. |
| Erreurs fournisseur | `7fa28217847a74932b8fb15c5a433a2d99654a40` — [run 52547735785](https://github.com/Valarkh/flamquiz/actions/runs/52547735785), succès | Intégrée : tests seuls, sans changement de contrat. Vérification renforcée sur propriétés propres, stack, détails et forme `errorResponse`, pas seulement `JSON.stringify(error)`. |
| Formes de réponse | `16633e540534d4f7f54bcac3f72b0b88d43a3942` — [run 52547165526](https://github.com/Valarkh/flamquiz/actions/runs/52547165526), succès | Intégrée : extraction OpenAI/Anthropic sûre et classement `AI_RESPONSE_INVALID`, y compris avec flux borné et métadonnées de fin. |
| Taille des réponses | `58c2a61286e1d81badaff1d0f8cd97ccbb772262` — [run 52551186003](https://github.com/Valarkh/flamquiz/actions/runs/52551186003), succès | Intégrée : plafond de 1 Mio, comptage des octets, annulation et UTF-8 strict. Une erreur d’annulation ne masque plus le refus canonique et ne divulgue pas son message. |
| Normalisation M171 | `a6f5e606e88e3294f4938b4149431362348ce335` — [run 52544539489](https://github.com/Valarkh/flamquiz/actions/runs/52544539489), succès | Intégrée : tests de casse, espaces, NFC, choix équivalents et comptes 3/4/6, sans changement du moteur. |

Les six workflows isolés ne sont pas empilés. Un workflow unique exécute la suite backend complète et toute la chaîne de non-régression M171.

## 3. Fichiers livrés

- `.github/workflows/ai-hardening-m171-integration.yml`
- `backend/src/ai.js`
- `backend/test/ai-hardening.test.js`
- `backend/test/ai-provider-error-boundaries.test.js`
- `backend/test/ai-provider-response-shapes.test.js`
- `backend/test/m171-ai-normalization-boundaries.test.js`
- `tests/l3/m168.test.js`
- présent rapport : `reports/M171-AI-HARDENING-INTEGRATION-20261229.md`

Les ajouts autrefois prévus dans `backend/test/ai.test.js` sont consolidés dans `ai-hardening.test.js` pour éviter les chevauchements entre branches. Le harnais L3 existant est seulement étendu par un `handler` simulé et un nouveau scénario ; ses scénarios antérieurs sont conservés.

## 4. Comparaison exacte avec M171 et M168

- Seul `backend/src/ai.js` change côté application.
- La ligne `const system = ...` est byte-identique à M171 ; les consignes adaptatives et de justification par la source sont inchangées.
- La plage de 1 à 8 questions, `questions: []`, le refus de 9 questions, les doublons, choix équivalents et champs obligatoires sont conservés.
- Les différences intentionnelles sont uniquement les nouveaux refus : base64 non canonique ou démesuré, texte au-delà des limites au lieu de sa troncature, fin fournisseur inacceptable, enveloppe malformée, réponse de plus de 1 Mio ou UTF-8 invalide.
- Les protections M168 sur magic bytes, dimensions, pixels, timeout, annulation, absence de retry et erreurs canoniques restent en place.
- Aucun changement dans `ai-generations.js`, publication, complétion, score, runtime, jeu legacy, Auth, synchronisation, outbox, quota, schéma ou migrations.

## 5. Preuves locales

| Vérification | Résultat |
|---|---:|
| Backend M171 avant changement | 71 tests de premier niveau ; 76/76 contrôles TAP |
| Tests ciblés finaux, anciens et nouveaux | 67 tests de premier niveau ; 94/94 TAP, 0 échec, 0 skip |
| Suite backend complète et `npm run check` | 112 tests de premier niveau ; 139/139 TAP, 0 échec, 0 skip |
| Runtime L1 | 88/88 TAP, 0 échec, 0 skip |
| L3 réel `tests/l3/m168.test.js` | 3 tests de premier niveau ; 26/26 TAP, 0 échec, 0 skip |

Le nouveau scénario L3 comporte 7 contrôles : image non canonique avant registre/provider, champ trop long, sortie tronquée, enveloppe nulle, réponse de plus de 1 Mio, erreur HTTP assainie, puis quiz valide de trois questions et rejeu idempotent.

Pour chaque refus après réservation : `quota_debited = false`, `debited_units = 0`, `reserved_units = 0` et aucune version publiée. L’image invalide ne crée ni registre ni appel provider. Le quiz valide de trois questions conserve ce nombre dans la réponse, le document et la version ; son rejeu ne rappelle pas le provider et laisse `debited_units = 1`, `reserved_units = 0`.

Les erreurs HTTP, réseau, JSON d’enveloppe, JSON de quiz, champ invalide et échec d’annulation sont testées contre la divulgation de secrets synthétiques et de corps fournisseur.

## 6. CI applicative et artefacts

Run applicatif : [52558307043](https://github.com/Valarkh/flamquiz/actions/runs/52558307043), HEAD `3546f0dcd2696cfcd39337c5d9be5aa433195fa4`, **succès en 3 min 14 s**.

| Artefact inspecté | Résultat TAP |
|---|---:|
| Backend L1 | 112 tests de premier niveau ; 139/139 |
| Runtime L1 | 88/88 |
| Application/photo L1 | 19 tests de premier niveau ; 23/23 |
| L2 Chromium complet | 28 tests de premier niveau ; 33/33 |
| L3 backend groupé | 21 tests de premier niveau ; 56 réussites, 0 échec, 1 skip |
| Parcours intégrés groupés | 16 tests de premier niveau ; 27 réussites, 0 échec, 1 skip |

Le skip est le scénario M170-B1 préexistant « autoconfirmation sans preuve OTP reste invitée ». Il n’est ni masqué ni compté comme une réussite. Les artefacts contiennent uniquement des TAP et six fichiers JSON de preuves synthétiques P9 ; aucun log de démarrage, fichier d’environnement ou image n’est uploadé.

Le SHA du commit documentaire et le run CI du HEAD final sont consignés dans le message de livraison, afin de ne pas créer d’auto-référence impossible dans ce fichier.

## 7. Limites restantes

1. Provider simulé uniquement : aucune disponibilité, qualité pédagogique ou justesse réelle d’OpenAI/Anthropic n’est validée.
2. Le plafond de 1 Mio est un garde-fou technique. Les vrais flux Fetch sont bornés pendant la lecture ; les doubles exposant seulement `json()` sont contrôlés après parsing et ne prouvent pas une borne mémoire équivalente.
3. Les longueurs de champs utilisent les unités UTF-16 JavaScript après `trim()`, comme les anciens `slice()`. La limite séparée de 48 Kio du document affichable reste applicable lors de la publication.
4. La canonicalisation base64 ne remplace ni un décodage complet de l’image ni une suppression EXIF.
5. Aucun raccourcissement ou régénération automatique n’est ajouté. Le coût externe éventuel d’une requête déjà acceptée par un provider et son budget ne sont pas couverts ; aucun provider payant n’a été appelé.
6. L4, appareils physiques et autres navigateurs ne sont pas exécutés. Les preuves navigateur sont Chromium headless local/CI.
7. Le skip M170-B1 préexistant demeure une limite de couverture.

## 8. Périmètre et clôture

Aucun changement sur `main`, `preserved/`, les branches M171 ou préparatoires sources, P9, Auth, sessions, synchronisation, outbox, schémas ou migrations. Aucune branche source n’est supprimée. Aucune PR, fusion ou déploiement n’est réalisé.

La stack L3 locale a été arrêtée et détruite, ses fichiers temporaires supprimés. Les ports de test vérifiés sont fermés et aucun processus de test correspondant n’est résiduel. L’arbre et l’égalité HEAD local/distant du HEAD final sont revérifiés après le commit documentaire.
