# M167 — Harmonisation visuelle et intégration de l'identité Flam’Quiz — Rapport final

Date : 2026-12-28. Mission unique. Aucun merge, aucune PR, aucun déploiement.
Document préparatoire consulté : `architecture/PREPARATION-M167-INTEGRATION-VISUELLE.md`
(branche `prep/m167-visual-integration-20261228`).

## 1. Identification

- **Branche** : `feature/m167-visual-integration-20261228`.
- **Parent exact** : `608a273d394f72923bbf3b2a1b57ad05e5881a63` (HEAD final M166, CI verte).
- **HEAD final code/tests/captures** : `4eb0ef1`, puis le présent rapport commité séparément.
- **Preuve CI** : workflow `M167 harmonisation visuelle` run `52382965889` — **conclusion
  `success`, jobs `l1-l2` et `l3-e2e` tous deux `success`**.
- `main` intact, `preserved/M136-M138/` intact, `runtime-app/public/legacy/` intact
  (0 diff entre le parent M166 et le HEAD de livraison sur ces chemins).

## 2. Fichiers modifiés / ajoutés

| Fichier | Nature |
|---|---|
| `runtime-app/src/styles.css` | **Réécrit** : système visuel partagé (tokens, fond nuit étoilée, boutons, panneaux, espace enfant). Seul fichier applicatif modifié. |
| `runtime-app/test/m164-session.e2e.test.js` | **Correctif de déterminisme** (test existant) : fermeture de l'astuce du jour déplacée après « Mes derniers quiz » — voir §7. Aucune assertion affaiblie. |
| `runtime-app/test/m167-visual.e2e.test.js` | Nouveau : 4 tests L2 visuels/responsive par propriétés (non fragiles). |
| `.github/workflows/m167-visual.yml` | Nouveau : CI L1 + L2 complets + L3 M160→M165.1.1 + parcours intégré M166 rejoué. |
| `reports/m167/captures/*.jpg` | 12 captures avant/après (6 écrans × 2, 360×640). |
| `reports/M167-RAPPORT-FINAL-20261228.md` | Présent rapport. |

**Aucun changement de DOM, de JavaScript ni de contrat** : tous les hooks utilisés par les
parcours et tests M160→M166 (`#auth-form`, `#family-form`, `#profile-form`, `#child-picker`,
`[data-profile-choice]`, `[data-screen=*]`, `#pin-form`, `[data-pin-input]`, `#parent-gate`,
`#switch-profile`, `#pin-settings`, `#resume-quiz`, `[data-paused-quiz]`,
`[data-progression-certified]` et ses enfants, `[data-level-select]`, `iframe.game-frame`, …)
sont strictement préservés. La projection certifiée reste alimentée exclusivement par le
snapshot serveur (`getProfileSnapshot format m153`) ; seul son habillage CSS change.

## 3. Étape 1 — Audit visuel : écarts constatés (captures réelles Chromium)

Captures réalisées sur **360×640, 412×800 et 1280×800** (15 écrans × 3 tailles, harnais L2 à
rendu réel) : connexion, inscription, récupération, espace familial, sélecteur de profils,
saisie PIN, barrière parentale, accueil enfant, question de quiz, feedback, résultat,
révisions, progression, profil, réglages PIN.

| # | Écart constaté | Gravité |
|---|---|---|
| 1 | **Débordement horizontal sur 360px** : `scrollWidth = 708px` pour un viewport de 360px (textes tronqués « devienn… », cartes profils débordantes). Cause : piste grid `.app` dimensionnée au contenu + `.profile-item`/`.topline` flex non wrappables. | **Majeure** (défaut réel) |
| 2 | **Rupture shell/jeu dans l'espace enfant** : toolbar blanche cassée + iframe fond blanc au-dessus du jeu bleu nuit étoilé. | Haute |
| 3 | Bouton « ← Changer de profil » **peu lisible** (texte clair sur fond clair translucide). | Haute (accessibilité) |
| 4 | Panneau de progression certifiée : carte technique bleu ardoise discordante au-dessus de l'univers du jeu. | Moyenne |
| 5 | Sélecteur de profils austère, monochrome, sans rappel de l'univers (alors que le jeu est riche). | Moyenne |
| 6 | Espace familial dense sur mobile (statut + PIN + niveau + sélecteur + boutons sur une ligne). | Moyenne (lié au n°1) |
| 7 | Double navigation shell/jeu : à clarifier sans duplication. | Faible (tranché sobrement, voir §5) |

Le jeu historique lui-même (accueil, quiz, feedback, résultats, progression, badges) est
**riche et cohérent** : il est préservé tel quel, conformément au périmètre.

## 4. Étapes 2→5 — Décisions visuelles prises

1. **Tokens partagés alignés sur l'historique** (miroir des variables du jeu legacy, thème
   nuit) : `--fq-night:#0c1731`, `--fq-card:#17264a`, `--fq-ink:#f2f6ff`, `--fq-line:#2d4272`,
   `--fq-blue:#2f9bff`, dorés `#ffd23f/#f0b429`, vert `#58cc02`, rayons 22/18/14px, Nunito
   600/800/900. **Un seul système CSS** (pas de second système concurrent).
2. **Fond nuit étoilée sobre et statique** en CSS pur (dégradé + étoiles discrètes en
   radial-gradients). **Aucune animation de flottement/respiration de mascotte, aucune
   particule** (décisions utilisateur respectées). `prefers-reduced-motion` conservé et étendu.
3. **Boutons** : relief historique (bordure inférieure épaisse) plutôt qu'ombre flottante ;
   primaire doré conservé ; focus visible `outline 3px` (exigence historique).
4. **Correctif responsive réel** : `.app { grid-template-columns: minmax(0,1fr) }`,
   `min-width:0` sur les enfants, `flex-wrap` sur `.profile-item`/`.topline`/`.game-toolbar`,
   `img/select { max-width:100% }`. **Mesuré après correction : scrollWidth 360 = viewport 360,
   zéro élément débordant** (avant : 708px).
5. **Espace enfant harmonisé** : `.game-shell`, `.game-toolbar`, `.game-frame` passent au fond
   nuit ; bouton de session à **fond opaque** `var(--fq-card-2)` (contraste WCAG AA garanti,
   mesuré par test) ; panneau de progression certifiée en carte nuit avec accents doré
   (étoiles), cyan (badges) et flamme — **données et logique inchangées** ; panneau de reprise
   de quiz bordé doré.
6. **Sélecteur de profils** : pastilles décoratives colorées de l'univers (doré/cyan/vert,
   déterministes par position CSS `:nth-child`, **aucune donnée inventée**, aucun nouvel asset).
7. **Navigation** : la toolbar shell ne porte que les fonctions de **session** (changer de
   profil, code PIN) ; la navigation **pédagogique** reste celle du jeu. Pas de duplication
   ajoutée, pas de seconde expérience.
8. **Mascotte et illustrations** : les **74 WebP existantes sont réutilisées telles quelles**
   (logo, mascotte, matières, navigation) — aucune régénération, aucune substitution. Test
   dédié : 74/74 présents et identiques entre `public/illustrations/` et
   `public/legacy/illustrations/`, chargements HTTP 200 vérifiés.
9. **Desktop** : la colonne centrée est conservée (le jeu historique est lui-même en
   `max-width:34rem`) — choix sobre, pas de refonte de layout.

## 5. Captures avant/après

Dans `reports/m167/captures/` (360×640, JPEG) : `avant-*` / `apres-*` pour
`01-login`, `04-family`, `05-picker`, `08-child-home`, `09-quiz-question`, `11-quiz-result`.
Constats après harmonisation (inspection des captures) : plus aucune troncature ni débordement
sur l'espace familial ; toolbar nuit avec bouton de session lisible ; panneau certifié en
carte nuit à valeurs dorées ; sélecteur à pastilles colorées ; connexion sur fond nuit étoilée
avec bouton doré en relief. L'univers historique reste reconnaissable et dominant.

## 6. Tests exécutés et résultats

| Suite | Résultat | Preuve |
|---|---|---|
| L1 runtime | **58/58** | CI job `l1-l2` + local |
| L1 backend | **33/33** | CI job `l1-l2` + local |
| L2 Chromium complet (M160→M166 + 4 nouveaux M167) | **24/24** | CI job `l1-l2` ; local 24/24 sur 2 exécutions consécutives |
| L3 réels M160/M163/M164/M165/M165.1/M165.1.1 | **7/7** | CI job `l3-e2e` (Supabase/PostgreSQL réels) |
| Parcours E2E intégré M166 rejoué sur M167 | **6/6** | CI job `l3-e2e` (Chromium + backend + Auth + PostgreSQL réels) |
| Nouveaux tests visuels M167 | **4/4** | débordement horizontal (360/412, 7 écrans), continuité nuit + contraste WCAG + focus clavier réel, 74 illustrations + chargements, `prefers-reduced-motion` |

Les tests visuels assertion des **propriétés** (scrollWidth, luminance de fond, ratio de
contraste calculé, outline au focus clavier réel, codes HTTP des illustrations), **jamais des
comparaisons de pixels** : ils ne sont pas fragiles aux différences mineures de rendu. Vérification
croisée : sans le nouveau CSS, les tests M167 échouent bien (22/24) — ils détectent donc
réellement l'harmonisation.

**Note d'honnêteté** : une exécution locale puis un run CI ont montré un échec du test M164
« abandon d'un quiz » (timeout 5 s sur le heading « Pause »). L'analyse a établi une **course
temporelle préexistante dans le test** (astuce du jour affichée au premier snapshot, après le
`count()` instantané du test) et non une régression du CSS — le veil de pause vit dans l'iframe
legacy, que ce CSS ne touche pas. Correctif de déterminisme documenté en §7 ; suites revalidées
plusieurs fois puis CI verte.

## 7. Défauts corrigés

1. **Débordement horizontal 360px** (défaut réel préexistant, mesuré 708px → 360px).
2. **Rupture visuelle shell/jeu** dans l'espace enfant (toolbar/iframe blancs → nuit).
3. **Contraste insuffisant du bouton de session** (fond translucide → opaque, ratio mesuré ≥ 4.5).
4. **Panneau certifié discordant** → carte de l'univers (présentation seule).
5. **Sélecteur de profils austère** → pastilles de l'univers.
6. **Focus clavier** explicite `outline 3px` sur tous les contrôles.
7. **Flaky préexistant du test M164 « abandon d'un quiz »** (révélé par la nouvelle CI, qui
   exécute pour la première fois les tests L2 sur cette lignée de branches) : le test fermait
   l'astuce du jour sur un `count()` instantané, alors que le jeu ne l'affiche qu'au **premier
   snapshot appliqué** (`loaded=true` → `home()` rappelée → `showTip()`) ; si l'overlay `.tip`
   apparaissait avant le clic Pause, `pause()` l'ignore volontairement (`if(.tip) return`) et le
   test expirait. Correctif : fermeture de l'astuce **après** « Mes derniers quiz » (qui garantit
   le premier snapshot, dans le même task que `showTip()`), comme le ferait l'enfant. **Aucune
   assertion supprimée ni assouplie** : pause, abandon, statut `cleared` et absence de
   résurrection sont toujours vérifiés. Stabilité validée : 3 exécutions isolées + 2 suites
   complètes vertes, puis CI verte.

**Aucun défaut fonctionnel ou de sécurité introduit** : aucun changement de logique, de DOM ou
de contrat ; les protections parentales, le PIN, les snapshots, les sessions M164 et la
projection certifiée sont strictement inchangés (prouvé par la rejouabilité de toutes les
suites M160→M166, y compris le parcours intégré réel).

## 8. Limites restantes

- L'harmonisation porte sur le **shell** ; les écrans du jeu historique n'ont pas été modifiés
  (périmètre respecté). Si une retouche du jeu lui-même est un jour souhaitée, elle fera
  l'objet d'une mission dédiée avec arbitrage.
- Le layout desktop reste une colonne centrée (cohérent avec le `max-width:34rem` du jeu) ;
  une version « grande largeur » n'a pas été conçue (pas de demande, pas de refonte parallèle).
- Les pastilles de profils sont décoratives et positionnelles : elles ne représentent pas un
  avatar choisi par l'enfant (les avatars historiques sont des emoji canvas propres au jeu,
  non exposés dans le snapshot famille — ne pas en inventer sans arbitrage produit).
- Les captures livrées sont en 360×640 ; les séries complètes 412×800 et 1280×800 ont été
  inspectées pendant l'audit mais ne sont pas commitées (volume).
- La police Nunito reste chargée depuis Google Fonts (comportement existant ; le blocage
  fonts dans les tests est inchangé). L'auto-hébergement de la police reste une décision
  d'hébergement hors périmètre.

## 9. Confirmation de gouvernance

- `main` distant intact : `7c66278daa1d6be77b0b0ef79eaebc4660657147`.
- `preserved/M136-M138/core/FlamQuiz-vivante.html` : intact (0 diff).
- `runtime-app/public/legacy/index.html` : intact (0 diff) — non remplacée par la source brute.
- Seule la branche `feature/m167-visual-integration-20261228` a été poussée. Aucun merge,
  aucune PR, aucun déploiement, aucun secret ni service distant modifié.
