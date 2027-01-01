# Addendum — contre-lecture ciblée de M169 après corrections

- Date : 01/01/2027.
- Document d'audit initial : `AUDIT-INDEPENDANT-GRANDEURS-MESURES-5E-M169.md`.
- Document pédagogique relu : `GRANDEURS-MESURES-VOLUMES-LECONS-EXERCICES.md`, sur la branche `docs/maths-5e-consolidation-20270101`.
- Nature : contrôle ciblé de présence des corrections signalées, pas une répétition intégrale de l'audit M169.
- Statut : **plusieurs anomalies initiales corrigées dans le document courant ; lot non déclaré validé**.

## 1. Résultat de la contre-lecture

Les corrections ci-dessous sont visibles dans la version consolidée consultée le 1er janvier 2027 :

| Anomalie du rapport M169 | État observé après correction | Réserve restante |
|---|---|---|
| IMP-01 — provenance de GM-04 Q1 | **Corrigée** : la provenance est décrite comme une reconstitution à partir de données/résultat historiques partiels ; formulation et choix ne sont plus présentés comme une question historique intégralement conservée. | Conserver cette qualification dans toute extraction ultérieure. |
| IMP-02 — arrondi GM-06 | **Corrigée** : distinction explicite entre le calcul avec `π = 3,14` donnant 28,26 m² et l'arrondi au centième de `9π` donnant 28,27 m². | Harmoniser cette convention avec les autres exercices utilisant π. |
| IMP-03 — dimensions intérieures GM-07 | **Corrigée** : l'énoncé utilise les dimensions intérieures pour calculer le volume intérieur ; aucune soustraction supplémentaire d'épaisseur de paroi n'est appliquée. | La formulation doit rester explicite dans les réutilisations. |
| IMP-04 — volume extérieur / contenance | **Corrigée dans les exemples contrôlés** : GM-03/PS-GM-09 distinguent le volume géométrique extérieur de la contenance théorique intérieure ; PS-GM-09 précise le sens des dimensions. | Ne pas généraliser cette correction à d'autres problèmes sans relire leurs énoncés. |
| IMP-05 — représentation d'empilements GM-02 | **Partiellement traité** : les descriptions et tableaux de hauteurs clarifient le comptage. | Le fichier relu ne fournit toujours pas, à lui seul, un schéma visuel complet avec cubes visibles/cachés et vue associée. La couverture pratique de l'attendu visuel dépend donc d'un support externe effectivement livré et contrôlé (notamment ES-02). |
| IMP-06 — compétence de conversion annoncée | **Corrigée** : le libellé de compétence a été resserré sur les conversions réellement évaluées. | Aucun ajout de conversion de longueur n'est revendiqué dans cette évaluation. |
| IMP-07 — barème analytique | **Corrigée** : des critères détaillés et une répartition par étapes sont présents. | Faire vérifier l'équité du barème sur copies réelles par un enseignant. |
| IMP-08 — couverture de l'évaluation | **Corrigée par clarification et différenciation** : l'évaluation ne prétend plus couvrir des compétences qui n'y sont pas interrogées ; les évaluations spécialisées restent distinctes. | Les compétences d'empilement et de volumes composés doivent être évaluées dans les supports/épreuves appropriés. |
| IMP-09 — répétition du pavé 12 × 5 × 4 | **Corrigée** : l'item d'évaluation concerné utilise des données différentes de l'exemple/transfert précédents. | Refaire un contrôle anti-doublon si les données changent dans les prochaines versions. |

## 2. Contrôles ponctuels complémentaires

### GM-06 — aire du disque

Pour un rayon de 3 m :
- avec `π = 3,14`, `A = 9 × 3,14 = 28,26 m²` ;
- avec π exact, `9π ≈ 28,2743 m²`, soit **28,27 m² au centième**.

Les deux résultats sont cohérents avec les deux conventions respectives ; ils ne doivent pas être mélangés dans une même correction sans annoncer la convention.

### GM-07 — volume du cylindre

Pour un cylindre de rayon intérieur 4 cm et de hauteur intérieure 12 cm :
- `V = π × 4² × 12 = 192π cm³` ;
- avec `π = 3,14`, `V = 602,88 cm³`, soit environ 603 mL.

Pour l'exemple de rayon 3 dm et hauteur 8 dm :
- `V = 72π dm³` ;
- avec `π = 3,14`, `V = 226,08 dm³ = 226,08 L` ;
- avec π plus précis, le résultat est environ 226,19 L, soit 226,2 L au dixième.

Une coquille de ponctuation subsiste dans le texte autour de « 226,2 L au dixième.. » et doit être nettoyée lors de la prochaine correction éditoriale.

### GM-08 — volumes composés

Les exemples contrôlés sont cohérents :
- somme des deux pavés `8 × 4 × 3 + 5 × 4 × 2 = 136 cm³` ;
- volume avec cavité `10 × 8 × 6 − 2 × 2 × 6 = 456 cm³` ;
- transfert avec pavé `12 × 5 × 4` et cube de côté 3 : `240 + 27 = 267 cm³`.

Le transfert précise désormais qu'il s'agit d'une somme de volumes sans chevauchement. La représentation visuelle du solide composé reste à produire et à vérifier.

## 3. Verdict limité de cette contre-lecture

- 8 anomalies initiales sur 9 sont observées corrigées dans la version consultée.
- 1 anomalie (IMP-05) reste partiellement traitée, car le besoin d'une véritable représentation d'empilement n'est pas satisfait par le texte seul.
- Une coquille typographique subsiste dans GM-07.
- Les calculs ponctuels ci-dessus ont été recalculés indépendamment.
- **Les 169 assertions de l'audit initial n'ont pas été rejouées sur la version corrigée.** Le présent addendum ne doit donc pas être présenté comme une revalidation complète des huit leçons, des 24 QCM, des 15 problèmes, des automatismes, des révisions et de l'évaluation.

## 4. Actions restantes

1. Ajouter un visuel contrôlé à GM-02 ou documenter explicitement le renvoi vers un ES-02 effectivement illustré.
2. Ajouter un visuel contrôlé à GM-08 pour les volumes composés.
3. Corriger la double ponctuation dans GM-07.
4. Rejouer les assertions numériques et reprendre les items modifiés sur la version exacte du document retenue pour intégration.
5. Conserver les statuts « contrôle interne » et « revue indépendante » distincts de la validation enseignant.

## 5. Traçabilité

Ce fichier est un addendum de suivi. Il ne modifie pas le rapport M169 initial et ne remplace pas son historique. Il ne revendique aucune validation professionnelle et n'autorise pas la publication du lot.
