# Revue professionnelle progressive — catalogue pédagogique Flam’Quiz (6e et 5e)

- Version du registre : 31 décembre 2026.
- Objet : permettre aux enseignants et professionnels de relire le catalogue par lots, au fur et à mesure de sa construction.
- Principe : **il n'est pas nécessaire d'attendre la fin de toutes les matières ou de tous les niveaux pour commencer les revues professionnelles.**
- Statut : registre de préparation ; aucune validation professionnelle n'est présumée.

## 1. Circuit de validation retenu

Chaque lot suit deux étapes distinctes :

1. **Validation interne Flam’Quiz** : conformité au programme, exactitude des contenus et calculs, niveau de difficulté, qualité des explications, unicité des réponses, cohérence des corrections, identifiants, provenance et intégration technique.
2. **Revue professionnelle** : lecture par un enseignant ou professionnel compétent, remarques documentées, corrections, puis validation explicite du lot et de sa version.

Statuts à utiliser :
- Rédigé
- Audit interne en cours
- Validé en interne
- En revue professionnelle
- Validé par un professionnel
- Publiable / public

La validation professionnelle doit identifier le lot, les fichiers et le commit examinés. Une validation d'un lot ne valide pas automatiquement les autres lots de la matière.

## 2. Lots immédiatement accessibles à la revue

| Lot | Niveau / domaine | Contenu disponible | État actuel | Revue professionnelle possible |
|---|---|---|---|---|
| M6-MATHS-LOT02 | 6e — nombres et calculs | 4 leçons, 4 ressources correctives, 28 questions candidates | M182 versionné dans la branche applicative ; audit interne initial structure/questions réussi ; brouillon ; droits et bindings en attente | Oui, sur les textes versionnés |
| M5-REL-LOT01 | 5e — nombres relatifs | 4 leçons, 4 ressources correctives, 24 questions candidates | M182 versionné dans la branche applicative ; audit interne initial structure/questions réussi ; brouillon ; droits et bindings en attente | Oui, sur les textes versionnés |
| M5-REL-LOT02 | 5e — nombres relatifs | 7 leçons, 7 ressources correctives, 42 questions candidates | M182 versionné dans la branche applicative ; CI d'import verte ; brouillon ; droits et bindings en attente | Oui, sur les textes versionnés |
| M5-OPS-LOT01 | 5e — opérations et calculs | 10 leçons, 10 ressources correctives, 35 questions de leçon et 10 questions de remédiation ; OPS-06 fusionnée dans NC-03 | Candidat M182 créé ; contrôle structurel effectué ; test d'import dédié exécuté avec succès (53/53 tests backend/runtime) ; 35 bindings correctifs manquants ; droits non confirmés | Oui, sur les textes et le candidat JSON, comme reconstitution à relire |
| M5-GEO-ES-GM | 5e — géométrie, espace, grandeurs et mesures | 26 leçons de travail cartographiées (18 géométrie/espace, 8 grandeurs/mesures) ; 26 IDs calculés mais non encore enregistrés ; GM-01 à GM-08 ont un audit indépendant M169 après corrections, les 18 leçons géométrie/espace restent à auditer | Inventaire et arbitrages anti-doublons effectués ; audit détaillé des questions, canonicalisation finale, lot M182 et médias nécessaires à produire | Oui, comme corpus de reconstitutions éditoriales ; signaler que les corps historiques GEO-01 à GEO-89 ne sont pas récupérés intégralement |
| M5-FRACTIONS-ALG-LOT01 | 5e — fractions, puissances, calcul littéral | 16 leçons, 16 ressources correctives, 134 questions de leçon et 16 questions correctives (150 au total) | Candidat M182 créé ; contrôle structurel local favorable (317 choix uniques, sources et liens résolus) ; catalogue intégré ; test d'import de la version enrichie exécuté avec succès (54/54 tests backend/runtime) ; 134 bindings correctifs manquants ; droits non confirmés | Oui, sur les textes et le candidat JSON comme reconstitution éditoriale |
| M5-PI | 5e — pensée informatique | 8 sections, 30 exercices, 12 automatismes, 20 QCM de révision, évaluation | Corpus enrichi ; audit interne et rapprochement historique en cours | Oui |

Les lots M182 sont des candidats techniques. Ils ne sont ni soumis ni publiés. Les textes sources et les deux lots relatifs M182 peuvent être transmis à des professionnels pour une première lecture ; les candidats techniques restent bloqués tant que les droits et bindings ne sont pas réglés.

## 3. Rapports d'audit interne

- [Audit interne initial opérations et calculs 5e](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/AUDIT-INTERNE-OPERATIONS-CALCULS-5E.md) — contrôle arithmétique initial et arbitrages anti-doublons OPS-06/NC-03/NC33/NC34 ; le premier contrôle est favorable, mais ne vaut pas validation pédagogique exhaustive.
- [Audit interne fractions et calcul littéral 5e](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/AUDIT-INTERNE-FRACTIONS-CALCUL-LITTERAL-5E.md) — consolidations F-12/F-13/F-PCT/NC-C05 à NC-C08 et lot M182 de 16 leçons ; revue pédagogique exhaustive encore en attente.

## 3 bis. Rapport d'audit interne initial

- [Audit interne initial des trois lots M182 6e/5e](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/AUDIT-INTERNE-M182-LOTS-6E-5E-RELATIFS.md) — contrôle de structure, traçabilité, unicité des IDs, liens de remédiation et 79 questions candidates. Ce rapport ne remplace pas la revue pédagogique professionnelle.

## 4. Liens vers les dossiers de revue

### 6e — mathématiques, lot 02
- [Cours M6-NUM-01 — grands nombres](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-6e/M6-NUM-01.md)
- [Cours M6-DEC-01 — nombres décimaux](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-6e/M6-DEC-01.md)
- [Cours M6-FRA-01 — fractions](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-6e/M6-FRA-01.md)
- [Cours M6-CAL-01 — calcul décimal](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-6e/M6-CAL-01.md)
- [Banque de questions du lot 02](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-6e/BANQUE-QUESTIONS-LOT02.md)
- [Candidat M182 du lot 02](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/editorial/batches/MATHS-6E-LOT02.json)

### 5e — nombres relatifs, lot 01
- [Leçons NC11, NC16 et NC17](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/MATHEMATIQUES-5E-NOMBRES-RELATIFS-LECONS.md)
- [Placement sur une droite graduée](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/COMPLEMENTS-NOMBRES-CALCULS-5E-GAPS-PRIORITAIRES.md)
- [Référentiel canonique nombres et calculs 5e](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/REFERENTIEL-CANONIQUE-NOMBRES-CALCULS-5E.md)
- [Candidat M182 du lot relatif 01](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/editorial/batches/MATHS-5E-RELATIFS-LOT01.json)
- [Candidat M182 du lot relatif 02](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/editorial/batches/MATHS-5E-RELATIFS-LOT02.json)

### 5e — corpus complémentaire
- [Candidat M182 — opérations 5e, lot 01](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/editorial/batches/MATHS-5E-OPERATIONS-LOT01.json)
- [Candidat M182 — fractions et calcul littéral 5e, lot 01](https://github.com/Valarkh/flamquiz/blob/docs/methode-production-pedagogique/docs/editorial/batches/MATHS-5E-FRACTIONS-LITTERAL-LOT01.json)
- [Audit interne — fractions et calcul littéral 5e](https://github.com/Valarkh/flamquiz/blob/docs/methode-production-pedagogique/docs/pedagogie/mathematiques-5e/AUDIT-INTERNE-FRACTIONS-CALCUL-LITTERAL-5E.md)
- [Audit interne opérations et calculs 5e](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/AUDIT-INTERNE-OPERATIONS-CALCULS-5E.md)
- [Audit interne opérations et calculs 5e](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/AUDIT-INTERNE-OPERATIONS-CALCULS-5E.md)
- [Leçons relatives reconstituées](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/LECONS-RELATIFS-RECONSTITUEES-SANS-ID-CANONIQUE.md)
- [Soustraction, parenthèses, enchaînements et problèmes](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/NOMBRES-RELATIFS-SOUSTRACTION-ENCHAINEMENTS-PROBLEMES.md)
- [Opérations, calculs, divisibilité et divisions décimales](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/OPERATIONS-CALCULS-DIVISIBILITE-DIVISIONS-DECIMALES.md)
- [Fractions, calcul littéral et exercices](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/FRACTIONS-CALCUL-LITTERAL-COURS-EXERCICES.md)
- [Compléments fractions et puissances](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/COMPLEMENTS-FRACTIONS-PUISSANCES-RAISONNEMENT.md)
- [Compléments prioritaires pour fermer les gaps officiels](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/COMPLEMENTS-NOMBRES-CALCULS-5E-GAPS-PRIORITAIRES.md)
- [Pensée informatique et algorithmes](https://github.com/Valarkh/flamquiz/blob/integration/progression-hardening-m171-20261229/docs/pedagogie/mathematiques-5e/PENSEE-INFORMATIQUE-ALGORITHMES-COURS-EXERCICES.md)

## 5. Grille de relecture professionnelle

Pour chaque leçon ou lot, le professionnel peut consigner :

| Critère | Questions de contrôle | Décision |
|---|---|---|
| Programme | Les attendus sont-ils conformes au niveau et à la version du programme ? | À compléter par le relecteur |
| Exactitude | Définitions, méthodes, exemples et calculs sont-ils exacts ? | À compléter |
| Progression | Les prérequis sont-ils maîtrisés et l'ordre des notions adapté ? | À compléter |
| Niveau | Le vocabulaire et la difficulté conviennent-ils à des élèves du niveau annoncé ? | À compléter |
| Compréhension | Les explications permettent-elles à un élève d'apprendre sans aide extérieure ? | À compléter |
| Exercices | Les questions couvrent-elles les objectifs et évitent-elles les pièges ambigus ? | À compléter |
| Corrections | Chaque bonne réponse est-elle unique et chaque explication correcte ? | À compléter |
| Évaluation | Le barème, les critères et les compétences évaluées sont-ils cohérents ? | À compléter |
| Accessibilité | Les formulations sont-elles claires, inclusives et lisibles ? | À compléter |
| Réutilisation | Le contenu peut-il être utilisé en autonomie, en révision et en remédiation ? | À compléter |

## 6. Fiche de décision à remplir pour chaque lot

- Lot et niveau :
- Fichiers et commit exacts examinés :
- Nom du professionnel :
- Fonction / domaine d'expertise :
- Date de relecture :
- Décision : accepté / accepté sous réserve / à corriger / refusé
- Corrections obligatoires :
- Améliorations recommandées :
- Version à relire après corrections :
- Validation finale explicite :
- Date de validation finale :

## 7. Règles de traçabilité

- Ne jamais écraser une source historique par une reconstitution.
- Conserver les codes historiques dans la provenance et utiliser les IDs applicatifs canoniques pour l'application.
- Toute correction doit produire une nouvelle version identifiable.
- Une remarque professionnelle doit être rattachée à un fichier, un passage, une question ou un identifiant précis.
- Une validation doit être datée et attribuée à un professionnel ; à défaut, le statut reste « revue professionnelle en attente ».
- La publication publique demeure bloquée tant que les validations internes, professionnelles, les droits et les contrôles techniques requis ne sont pas réunis.



## 7. Preuves de versionnement applicatif — 31 décembre 2026

Les cinq candidats M182 (6e lot 02, 5e relatifs lots 01/02, 5e opérations lot 01, 5e fractions/calcul littéral lot 01) et leurs tests sont versionnés dans `integration/progression-hardening-m171-20261229`. Le code et les lots ont passé le workflow HOME-NATIVE-V1 run `53045101755` au commit `66e448efe17fdb8afffa82446259c5627bc8cbe8` : backend/runtime 54/54, application L1, Chromium L2, L3 réels, backend/application intégrés et suites M166/M169/M174/M175/M177/M178/M180. Le commit de synchronisation documentaire `4e8858c6dbd0ce51ee0fc38ea5316126d169f003` actualise ensuite les registres et la roadmap ; les workflows de ce commit documentaire sont à relancer/consigner séparément. Cela établit le versionnement et la réussite des contrôles automatisés du code examiné, pas une validation pédagogique professionnelle, une confirmation de droits ou une autorisation de publication publique.

La revue peut donc commencer dès maintenant sur les cinq lots, sans attendre la fin du corpus 5e. La fiche de décision doit citer le fichier et le commit exacts examinés.

### Correction de provenance M182 — 31/12/2026

L'audit structurel des trois lots M182 a détecté des champs de provenance contenant littéralement « undefined » dans les lots relatifs 01 et 02 (8 objets du lot 01, 14 du lot 02). Les identifiants de source existaient, mais le libellé généré était défectueux. Les 22 champs ont été reconstruits à partir des sourceIds réellement attachés aux leçons/ressources, avec les titres exacts des sources ; les deux tests d'import vérifient désormais l'absence de « undefined » et la présence de « Sources de provenance ». Le lot 6e n'avait pas ce défaut. Cela corrige la traçabilité affichée, sans modifier les contenus mathématiques.

### Lot M182 opérations 5e — entrée de revue professionnelle

- Rapport : `mathematiques-5e/AUDIT-INTERNE-LOT-OPERATIONS-M182-5E.md`.
- Lot structuré : 10 leçons, 10 remédiations, 35 questions de leçon et 10 questions correctives.
- Premier contrôle interne des 45 questions favorable ; ne vaut pas validation pédagogique indépendante.
- Statut : `draft`, à examiner par un professionnel ; droits et bindings non confirmés ; aucune soumission/publication.
