# M198.X — Benchmark de compression des photos Mistral

**Résultats automatiques sur vraies générations. La revue pédagogique humaine reste requise avant tout verdict final.**

- SHA candidat : `cde2f144c11fa781eb5a7560daff4ab015f26a02`
- SHA du compresseur de référence A : `99a16cc114b82749b8ae431baf01f40d9df7d790`
- Profil A : 1600 px, JPEG 0,85.
- Profil B : 1280 px, JPEG 0,82.
- Appels réels tentés : 36.
- Taux de validation automatique : 25.00 %.
- Réduction moyenne du poids : 27.72 %.
- Réduction moyenne des tokens d’entrée : 20.51 %.
- Évolution moyenne des tokens totaux : -19.90 %.
- Évolution moyenne de la latence : -39.72 %.
- Pertes automatiques B par rapport à A : 0.

Les moyennes de tokens et de latence sont calculées sur les passages disponibles. Les pourcentages moyens par image ne sont pas des économies monétaires mesurées.

## calcul

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids de l’image | 32308 o | 23284 o | 27.93 % de réduction |
| Dimensions | 1600×1200 | 1280×960 | — |
| Tokens d’entrée moyens | 3032.00 | 2325.00 | 23.32 % de réduction |
| Tokens de sortie moyens | 466.00 | 460.50 | -1.18 % |
| Tokens totaux moyens | 3498.00 | 2785.50 | -20.37 % |
| Latence moyenne | 33392.00 ms | 5167.00 ms | -84.53 % |
| Passages automatiques valides | 0/2 | 1/2 | Revue humaine requise |
| Questions avec réponse/source automatiques valides | 0 | 3 | Maths |
| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |

## fractions-exposants

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids de l’image | 46789 o | 34303 o | 26.69 % de réduction |
| Dimensions | 1600×1200 | 1280×960 | — |
| Tokens d’entrée moyens | 3038.00 | 2331.00 | 23.27 % de réduction |
| Tokens de sortie moyens | 519.00 | 531.00 | +2.31 % |
| Tokens totaux moyens | 3557.00 | 2862.00 | -19.54 % |
| Latence moyenne | 6942.00 ms | 6193.00 ms | -10.79 % |
| Passages automatiques valides | 0/2 | 0/2 | Revue humaine requise |
| Questions avec réponse/source automatiques valides | 4 | 4 | Maths |
| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |

## francais-dense

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids de l’image | 80100 o | 56654 o | 29.27 % de réduction |
| Dimensions | 1600×1200 | 1280×960 | — |
| Tokens d’entrée moyens | 3043.00 | 2336.00 | 23.23 % de réduction |
| Tokens de sortie moyens | 513.00 | 527.50 | +2.83 % |
| Tokens totaux moyens | 3556.00 | 2863.50 | -19.47 % |
| Latence moyenne | 33093.50 ms | 5572.50 ms | -83.16 % |
| Passages automatiques valides | 1/2 | 2/2 | Revue humaine requise |
| Questions avec réponse/source automatiques valides | 3 | 6 | Français |
| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |

## tableaux-schemas

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids de l’image | 61985 o | 46609 o | 24.81 % de réduction |
| Dimensions | 1600×1200 | 1280×960 | — |
| Tokens d’entrée moyens | 3039.00 | 2332.00 | 23.26 % de réduction |
| Tokens de sortie moyens | 429.00 | 404.00 | -5.83 % |
| Tokens totaux moyens | 3468.00 | 2736.00 | -21.11 % |
| Latence moyenne | 4711.50 ms | 4648.00 ms | -1.35 % |
| Passages automatiques valides | 2/2 | 2/2 | Revue humaine requise |
| Questions avec réponse/source automatiques valides | 6 | 6 | Maths |
| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |

## inclinee

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids de l’image | 40696 o | 29548 o | 27.39 % de réduction |
| Dimensions | 1600×1200 | 1280×960 | — |
| Tokens d’entrée moyens | 3034.00 | 2327.00 | 23.30 % de réduction |
| Tokens de sortie moyens | 455.00 | 490.00 | +7.69 % |
| Tokens totaux moyens | 3489.00 | 2817.00 | -19.26 % |
| Latence moyenne | 7826.50 ms | 4924.50 ms | -37.08 % |
| Passages automatiques valides | 0/2 | 0/2 | Revue humaine requise |
| Questions avec réponse/source automatiques valides | 0 | 0 | Maths |
| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |

## floue

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids de l’image | 29241 o | 21202 o | 27.49 % de réduction |
| Dimensions | 1600×1200 | 1280×960 | — |
| Tokens d’entrée moyens | 3035.00 | 2328.00 | 23.29 % de réduction |
| Tokens de sortie moyens | 484.50 | 511.00 | +5.47 % |
| Tokens totaux moyens | 3519.50 | 2839.00 | -19.34 % |
| Latence moyenne | 7517.00 ms | 6657.50 ms | -11.43 % |
| Passages automatiques valides | 0/2 | 0/2 | Revue humaine requise |
| Questions avec réponse/source automatiques valides | 0 | 0 | Maths |
| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |

## faible-contraste

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids de l’image | 26661 o | 18685 o | 29.92 % de réduction |
| Dimensions | 1600×1200 | 1280×960 | — |
| Tokens d’entrée moyens | 3034.00 | 2327.00 | 23.30 % de réduction |
| Tokens de sortie moyens | 467.00 | 482.00 | +3.21 % |
| Tokens totaux moyens | 3501.00 | 2809.00 | -19.77 % |
| Latence moyenne | 32530.50 ms | 4700.00 ms | -85.55 % |
| Passages automatiques valides | 0/2 | 0/2 | Revue humaine requise |
| Questions avec réponse/source automatiques valides | 0 | 0 | Maths |
| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |

## cadre-serre

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids de l’image | 23588 o | 17856 o | 24.30 % de réduction |
| Dimensions | 1600×800 | 1280×640 | — |
| Tokens d’entrée moyens | 2252.00 | 1765.00 | 21.63 % de réduction |
| Tokens de sortie moyens | 518.00 | 442.00 | -14.67 % |
| Tokens totaux moyens | 2770.00 | 2207.00 | -20.32 % |
| Latence moyenne | 57282.00 ms | 32324.50 ms | -43.57 % |
| Passages automatiques valides | 0/2 | 1/2 | Revue humaine requise |
| Questions avec réponse/source automatiques valides | 0 | 3 | Maths |
| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |

## trois-photos

| Mesure | Profil A | Profil B | Écart B/A |
|---|---:|---:|---:|
| Poids de l’image | 113403 o | 77422 o | 31.73 % de réduction |
| Dimensions | 1600×1200 + 1600×1200 + 1600×1200 | 1280×960 + 1280×960 + 1280×960 | — |
| Tokens d’entrée moyens | n/a | n/a | 0.00 % de réduction |
| Tokens de sortie moyens | n/a | n/a | n/a |
| Tokens totaux moyens | n/a | n/a | n/a |
| Latence moyenne | 60003.00 ms | 60001.00 ms | -0.00 % |
| Passages automatiques valides | 0/2 | 0/2 | Revue humaine requise |
| Questions avec réponse/source automatiques valides | 0 | 0 | Maths |
| Qualité pédagogique finale | PENDING | PENDING | Non validée automatiquement |

## Limites

- Les contrôles automatiques ne prouvent pas à eux seuls la pertinence des distracteurs, la cohérence pédagogique ou l’absence de toute invention.
- Les réponses JSON brutes et les images effectivement envoyées sont conservées pour la revue humaine.
- Les erreurs et timeouts sont conservés dans `results.json` et `results.csv`.
