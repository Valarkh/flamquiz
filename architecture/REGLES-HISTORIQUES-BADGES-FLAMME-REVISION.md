# Règles historiques exactes — badges, progression, révisions et flamme

Statut : PREPARED — extraction documentaire vérifiée, pas une décision produit ni une implémentation.

## Source et périmètre

Source inspectée en lecture seule :
- Branche : `feature/m161-m136-baseline`
- Fichier : `runtime-app/public/legacy/index.html`
- Blob Git : `1cde685f76ac3fca28bd3e0e12777ee6b74be4ee`
- Zones inspectées : définition `BADGES`, `explored()`, `stats()`, `unlock()`, `dayNum()`, `flame()`, `feed()`, `AVATARS`, `COLORS` et traitement de fin de quiz.

Ce document fixe le comportement observé dans cette source historique. Il ne tranche pas les adaptations nécessaires au runtime serveur. Vibe devra comparer les règles au code réellement livré après M163 et confirmer que la baseline M136/M138 est bien la référence retenue.

## Les 19 badges historiques

| ID | Nom | Condition historique | Compteur |
|---|---|---|---|
| q1 | Premier pas | Terminer 1 quiz | quiz ≥ 1 |
| q10 | Bonne habitude | Terminer 10 quiz | quiz ≥ 10 |
| q50 | Grand sommet | Terminer 50 quiz | quiz ≥ 50 |
| j5 | Régularité | Réviser 5 jours différents | days ≥ 5 |
| j30 | Persévérance | Réviser 30 jours différents | days ≥ 30 |
| p1 | Sans faute | Réussir 1 quiz sans erreur | perfect ≥ 1 |
| p10 | Œil de lynx | Réussir 10 quiz sans erreur | perfect ≥ 10 |
| u1 | En progrès | Battre 1 record | up ≥ 1 |
| u10 | Toujours plus haut | Battre 10 records | up ≥ 10 |
| s25 | Collection d’étoiles | Gagner 25 étoiles | stars ≥ 25 |
| s100 | Ciel étoilé | Gagner 100 étoiles | stars ≥ 100 |
| r1 | Mémoire en éveil | Faire 1 révision du jour | rev ≥ 1 |
| r10 | Super mémoire | Faire 10 révisions du jour | rev ≥ 10 |
| r30 | Maître des révisions | Faire 30 révisions du jour | rev ≥ 30 |
| e3 | Curieux | Réussir 3 leçons d’entraînement | explored ≥ 3 |
| em | As des maths | Réussir les 10 leçons de maths | maths ≥ 10 |
| ef | Plume d’or | Réussir les 7 leçons de français | fr ≥ 7 |
| ea | Tour complet | Réussir les 33 leçons | explored ≥ 33 |
| ex | Expert | Avoir 6 sur 8 dans les 33 leçons | mastered ≥ 33 |

Les badges déjà présents dans `stars.badges` restent acquis dans le comportement historique. `unlock()` ajoute les nouveaux IDs dont le seuil est atteint, sans retirer les précédents.

## Définition des compteurs

### Quiz, jours, sans-faute et records

`stats()` utilise les entrées de `stars.log` qui :
- ne sont pas en attente (`pending !== true`) ;
- sont de type photo ou n'ont pas de `quizType` (anciens journaux).

Les entraînements, révisions et bonus explicitement typés ne sont donc pas comptés dans les badges q1/q10/q50, j5/j30, p1/p10 et u1/u10.

- `quiz` : nombre d'entrées de journal retenues.
- `days` : nombre de valeurs distinctes de `new Date(r.t).toDateString()`.
- `perfect` : nombre d'entrées où `ok === n).
- `up` : somme de `u), où la fin de quiz copie le booléen serveur `outcome.newRecord` sous forme de 0 ou 1.
- `stars` : `stars.total`, remplacé par la projection serveur `starsTotal` lorsqu'elle est présente dans le résultat de complétion.
- `rev` : `stars.rev || 0`.

Conséquence : un record est compté comme un événement de nouveau record, pas comme une hausse de score à chaque tentative. Le serveur fournit `newRecord`; le navigateur historique le recopie dans son journal.

### Leçons d'entraînement

La liste `TH()` est la source de référence du catalogue historique, avec 33 leçons :
- 10 en Maths ;
- 7 en Français ;
- 16 dans les autres matières.

`explored()` lit `stars.done[title]` :
- une leçon est « réussie/explorée » à partir de 4 bonnes réponses ;
- une leçon est « maîtrisée » à partir de 6 bonnes réponses ;
- `maths` compte les leçons de matière Maths à au moins 4/8 ;
- `fr` compte les leçons de matière Français à au moins 4/8 ;
- `explored` compte toutes les leçons à au moins 4/8 ;
- `mastered` compte toutes les leçons à au moins 6/8.

À la fin d'un entraînement, la valeur est enregistrée dans `stars.done` sous le titre de la leçon. Pour les leçons de moins de 30 jours selon `age(title)`, le meilleur score est conservé ; pour celles de 30 jours ou plus, le score courant remplace la valeur. Cette particularité doit être comprise et testée avant toute migration, pas corrigée silencieusement.

**Risque d'identité déjà identifié :** le titre sert de clé. Ce n'est pas un identifiant stable garanti si le catalogue, les titres ou les questions changent. La future architecture doit introduire un identifiant de leçon stable et un mapping de migration explicite, sans fusionner deux leçons sur le seul titre.

## Révisions quotidiennes et personnalisation

Une révision du jour est comptée une seule fois par date locale historique : à la fin d'un quiz marqué `rev`, `stars.rev` augmente uniquement si `stars.revLast !== dayNum()`; `stars.revLast` est alors mis à jour.

Seuils de déblocage de personnalisation :
- avatars : 🙂 0, 🐱 1, 🦊 3, 🐸 7, 🐼 14, 🐉 30 révisions ;
- couleurs : Classique 0, Vert 2, Violet 5, Rose 10, Orange 20 révisions.

Le changement d'avatar/couleur est une récompense de personnalisation et non un badge supplémentaire. Le marqueur `stars.news` sert à signaler une nouveauté déverrouillée.

## Flamme : comportement observé

`dayNum()` construit un numéro de jour à partir de l'année, du mois et du jour locaux de l'appareil, puis le convertit via UTC. Ce n'est pas directement le jour métier `Europe/Paris` configuré côté backend.

À partir de `stars.flame = { n, last, lost }` :
- `gap = dayNum() - last` ;
- la série affichée est `max(0, n - max(0, gap - 1))) ;
- les jours perdus calculés sont `lost + n - série` ;
- `done` vaut vrai si `gap === 0`.

À chaque fin de quiz, `feed(recover)` est appelé :
- si un quiz a déjà été terminé le jour même, la série ne gagne pas un point supplémentaire ;
- sinon, elle gagne un point ;
- une récupération ajoute les jours perdus au compteur de série et remet `lost` à zéro ;
- sans récupération, les jours perdus restent mémorisés.

La récupération est déclenchée uniquement lorsque le quiz est un bonus, ni révision ni entraînement, et que le score atteint au moins la moitié des questions (`score * 2 >= questions.length`). La fonction `feed` est toutefois appelée pour toutes les fins de quiz : un quiz photo, une révision ou un entraînement peut donc alimenter la série quotidienne, même si seul le bonus qualifié récupère les jours perdus.

Les niveaux graphiques de flamme utilisent les seuils 1, 3, 7, 14 et 30 jours. Ce sont des paliers visuels, distincts des badges.

## Points de vigilance pour le passage au serveur

1. **Ne pas confondre journal et événements certifiés.** Les anciens journaux sans tentative serveur vérifiable peuvent servir à afficher l'historique, mais ne doivent pas devenir rétroactivement des tentatives certifiées ni générer des récompenses serveur.
2. **Conserver les conditions historiques.** Les seuils et catégories des 19 badges sont explicités ci-dessus ; toute modification est une décision produit, pas un simple refactoring.
3. **Séparer les événements.** Quiz photo, entraînement, révision du jour et bonus n'alimentent pas les mêmes compteurs de badges, même si tous peuvent alimenter la flamme historique.
4. **Identité stable des leçons.** Le titre historique ne suffit pas pour garantir la continuité d'une leçon.
5. **Dates et fuseaux.** Le calcul historique s'appuie sur le fuseau local du navigateur ; le backend utilise `REWARD_TIME_ZONE` (Europe/Paris par défaut). Il faut définir une règle unique avant migration, y compris pour les complétions hors ligne.
6. **Flamme et tentatives offline.** Le serveur ne doit pas accepter une date fournie librement par le client. Il faut arbitrer entre date de synchronisation et mécanisme de preuve temporelle offline ; ne pas inventer une date fiable.
7. **Idempotence.** Une même tentative rejouée ou resynchronisée ne doit compter qu'une fois pour badge, révision, flamme ou record.
8. **Récompenses transactionnelles.** La projection des compteurs et les événements qui la fondent doivent être mis à jour atomiquement avec la complétion confirmée.
9. **Historique déjà acquis.** Prévoir une migration contrôlée des badges et compteurs historiques avec provenance ; ne pas transformer une donnée locale falsifiable en vérité serveur sans politique explicite.
10. **Compatibilité UI.** L'interface peut continuer à lire une projection compatible, mais ne doit plus pouvoir attribuer elle-même des badges ou récompenses faisant autorité.

## Tests d'acceptation à faire par Vibe

- Vérifier les 19 seuils à la valeur exacte, juste en dessous et juste au-dessus.
- Vérifier qu'un quiz photo confirmé compte une fois et qu'un retry idempotent ne recompte rien.
- Vérifier qu'un quiz pending, un conflit non confirmé ou une donnée legacy non vérifiée ne donne pas de récompense certifiée.
- Vérifier que training/revision/bonus n'augmentent pas les compteurs photo des badges.
- Vérifier le sans-faute, le record serveur et le total d'étoiles.
- Vérifier les 33 leçons, 10 Maths, 7 Français, seuils 4/8 et 6/8, et l'identité stable de leçon.
- Vérifier une révision répétée le même jour, puis le lendemain.
- Vérifier flamme : même jour, jour suivant, un jour manqué, plusieurs jours manqués, bonus récupérateur sous et au-dessus du seuil, retry idempotent.
- Vérifier les changements de jour autour de minuit et les fuseaux, selon la règle métier qui sera approuvée.
- Vérifier deux appareils et synchronisation hors ligne sans double comptage.

## Décisions encore ouvertes

Ce document n'impose pas de politique nouvelle. Vibe doit signaler les points qui nécessitent un arbitrage propriétaire, notamment :
- créditer une complétion offline à la date de synchronisation ou développer une preuve temporelle acceptable ;
- traiter les anciennes données de progression/badges locales : conserver comme historique non vérifié, importer certaines valeurs, ou demander une validation ;
- confirmer le traitement du seuil `age(title) >= 30` pour le score de leçon ;
- décider si les changements de fuseau/heure locale doivent suivre strictement `Europe/Paris` ou un autre calendrier produit.

Aucun code applicatif, branche runtime, donnée utilisateur ou déploiement n'est modifié par ce document.
