# M199-B — Benchmark élargi sur supports synthétiques

Date : 2 janvier 2027  
Branche : `prep/m199b-synthetic-benchmark-20270102`  
Statut : protocole et corpus à préparer ; aucune génération réelle déclenchée par ce document.

## 1. Décision de méthode

M199-A donne un signal favorable au prompt compact, mais l'échantillon de trois fiches textuelles est trop étroit pour le promouvoir. M199-B doit éprouver la lecture visuelle et la qualité pédagogique sur des supports variés, sans utiliser de documents d'élèves.

Le modèle reste Mistral Small 4 (`mistral-small-2603`) sur l'endpoint EU. Le prompt actuel reste la référence applicative. Le prompt compact reste candidat expérimental.

## 2. Corpus synthétique cible

Créer 24 fiches originales, avec corrigé de référence établi avant les générations et conservé séparément des prompts :

| Famille | Nombre | Contenu |
|---|---:|---|
| Texte imprimé | 6 | Maths, français, histoire, sciences, anglais ; notions et niveaux variés |
| Écriture simulée | 4 | Texte rendu avec polices manuscrites disponibles ; explicitement étiqueté « manuscrit simulé », pas présenté comme vraie écriture d'enfant |
| Tableaux | 4 | Données numériques, tableaux de conjugaison, classement et lecture croisée |
| Schémas | 4 | Cycle de l'eau, chaîne alimentaire, géométrie, frise chronologique |
| Dégradations contrôlées | 6 | Flou léger/fort, éclairage faible, contraste bas, rotation, cadrage partiel ; chaque altération garde un cas de référence lisible |

Chaque fiche contient 2 à 4 notions vérifiables et un niveau scolaire indiqué. Le corrigé attendu liste les faits utilisables, les réponses acceptables, les erreurs interdites et les ambiguïtés éventuelles. Éviter les contenus dépendant de faits contemporains ou de connaissances externes.

Les fichiers sources de référence restent à 1600 px / JPEG 85 % (profil A) lorsqu'ils sont photographiques. Les images synthétiques générées directement conservent leur master PNG. Les variantes 1500 px et 1200 px sont produites depuis le même master, sans remplacer la référence A ni modifier le sanitizer de l'application.

## 3. Étape B1 — comparaison de prompts à vision directe

- 24 supports × 2 variantes = 48 appels maximum.
- Un seul appel par génération ; même image master, même consigne utilisateur, même modèle, température, timeout et contrat de sortie.
- Ordre des variantes alterné et équilibré par fiche.
- Générer exactement 2 questions par fiche afin de garder une charge comparable au test M199-A ; ne pas confondre ce benchmark avec le contrat produit qui peut exiger 8 questions.
- Enregistrer pour chaque tentative : identifiant synthétique, variante, ordre, temps, statut/code d'erreur, tokens entrée/sortie, matière, nombre de questions, validation structurelle et réponse brute normalisée nécessaire à la revue.
- Ne jamais journaliser clé API, image base64, prompt système complet ou donnée personnelle.
- Artefact de résultats avec rétention courte ; corpus et corrigés sans données personnelles.

Critères d'arrêt : interrompre la campagne si plus de 2 timeouts sur les 12 premiers appels, si les métriques de tokens sont absentes pour plus de 2 réponses, si une fuite de secret est détectée ou si le plafond budgétaire préétabli est dépassé.

## 4. Revue pédagogique en aveugle

Masquer la variante aux évaluateurs. Noter chaque question de 0 à 2 sur :
1. fidélité au support ;
2. exactitude de la réponse ;
3. unicité de la bonne réponse (y compris équivalences numériques) ;
4. qualité et plausibilité des distracteurs ;
5. exactitude de l'explication ;
6. exactitude et utilité de l'astuce ;
7. adaptation au niveau annoncé.

Une erreur de réponse, une équivalence avec la bonne réponse, une affirmation absente/contredite par le support ou une astuce trompeuse est un défaut bloquant. Les désaccords sont consignés et arbitrés, pas moyennés silencieusement.

La validation automatique du schéma ne vaut jamais validation pédagogique. La revue interne reste exploratoire tant qu'un évaluateur pédagogique indépendant n'a pas participé.

## 5. Étape B2 — image et OCR, expérimentation séparée

Ne pas mélanger le facteur OCR à la comparaison des prompts B1.

Après B1, sélectionner 8 supports représentatifs : 4 lisibles et 4 difficiles (tableaux, schémas, écriture simulée, dégradations). Comparer :
- vision directe Small 4 ;
- OCR Mistral 3 puis génération Small 4 depuis le texte extrait.

Conserver le même corrigé et le même contrat de quiz. Mesurer coût combiné OCR + génération, latence totale, exactitude de l'extraction, erreurs de génération, refus à tort et informations perdues (mise en page, tableaux, relations spatiales). Ne pas supposer que l'OCR est moins cher ou plus précis. OCR 4.1 n'est pas inclus dans le premier test ; il ne sera envisagé que si OCR 3 échoue sur des cas ciblés.

## 6. Étape B3 — résolution et recadrage

Facteur distinct, après B1 :
- A : master de référence 1600 px / JPEG 85 % pour les photos.
- B : 1500 px, même qualité.
- C : 1200 px, même qualité.
- Recadrage centré sur le contenu, uniquement si les marges inutiles sont identifiées sans couper titres, unités, légendes ou contexte.

Comparer tokens réellement facturés, taille/octet, qualité pédagogique et latence. Le profil B M198.X (1280 px / JPEG 82 %) reste non validé ; aucune modification du sanitizer applicatif n'est autorisée par le benchmark.

## 7. Décision de promotion

Le compact ne peut être promu que si :
- aucune erreur pédagogique bloquante supplémentaire par rapport au prompt actuel ;
- taux de quiz valides au moins égal ;
- baisse de tokens par quiz valide confirmée sur les familles de supports, pas uniquement en moyenne globale ;
- pas de hausse significative des timeouts/refus ;
- latence acceptable ;
- revue pédagogique indépendante favorable.

Si les résultats varient selon le type de support, envisager un routage ciblé seulement après preuve et sans ajouter de complexité prématurée au parcours enfant.

## 8. Coûts et gouvernance

Estimation à confirmer avant exécution à partir de la grille Mistral en vigueur, des tokens observés et des éventuels suppléments régionaux. Ne pas traiter les estimations Claude ou M199-A comme une facture. Aucun PAYG, changement de facturation, de quota, de parcours utilisateur ou de production.

La campagne réelle devra être manuelle, avec un paramètre explicite `allow_real_generation=true`, secret dans l'environnement GitHub `mistral-test`, limite d'appels affichée et artefacts sans secrets. Ne pas lancer automatiquement sur chaque push.

Aucun merge, déploiement, changement de `main` ou de `preserved/`. Aucun document réel d'élève ou donnée personnelle dans le corpus.

## 9. Références internes

- M199-A rapport : https://github.com/Valarkh/flamquiz/blob/feat/m199-prompt-compact-20270102/docs/pilotage/M199-A-RAPPORT-BENCHMARK-APPARIE-20270102.md
- M198.X verdict : profil B non validé, profil A reste référence.
- Diagnostic multi-images : quatre tentatives trois photos ont expiré à 60 s ; le parcours multi-photos doit être évalué séparément et ne doit pas être assimilé à une simple résolution réduite.
