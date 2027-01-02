# Pilotage opérationnel Flam’Quiz

> Référentiel de pilotage courant — 2 janvier 2027. Le chantier actif de cette phase est le plan technique ; la roadmap pédagogique reste conservée, sans nouvelles missions pour le moment.

## Documents de pilotage

- [Roadmap technique opérationnelle](ROADMAP-TECHNIQUE-OPERATIONNELLE.md) — candidate, intégration, CI, préproduction, appareils réels et bêta.
- [Revue des branches et workflows techniques](REVUE-INTEGRATION-TECHNIQUE-20270102.md) — état vérifié des PR #87–#91, campagne CI candidate 11/11 et prochaine étape.
- [Tableau de bord technique](TABLEAU-DE-BORD.md) — priorités et résultats attendus.
- [Roadmap pédagogique opérationnelle](ROADMAP-PEDAGOGIQUE-OPERATIONNELLE.md) — conservée comme référence, chantier en pause dans l'exécution immédiate.

## Règles de vérité

1. Un travail n'est **livré** que si son code ou son contenu existe sur une branche identifiée.
2. **Testé** signifie qu'une preuve identifie le SHA réellement exécuté. Une preuve d'un SHA voisin ne suffit pas.
3. **Intégré** signifie présent dans la branche applicative de référence ; une branche ou une PR ouverte ne l'est pas.
4. **Validé en interne** ne signifie pas validé en conditions réelles.
5. **Disponible en bêta** suppose un environnement réellement déployé et un parcours enfant démontré.
6. **Public** suppose les validations professionnelles, droits, conformité et autorisations requises.
7. Livraison, CI, intégration, préproduction, essai réel et production restent des statuts distincts.

## Références Git

| Référence | SHA | Rôle |
|---|---|---|
| `main` | `7c66278daa1d6be77b0b0ef79eaebc4660657147` | Référence historique protégée |
| `integration/progression-hardening-m171-20261229` | `6b1be45a22837bd2140772a947c9cbb13e3f2873` | Ancienne base d'intégration |
| `fix/p9-r3-r5-schema-modernization-20270102` | `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52` | Base P9 consolidée, non fusionnée |
| `integration/candidate-validation-20270102` | `476cdc239bbccac23517c5795df11d69653dafa0` | Candidate validée par CI : 11 workflows / 11 SUCCESS, non fusionnée |
| `integration/consolidation-ready-20270102` | `c9bb922bb1a50e355f1ffe60ff715522a75253de` | Branche propre préparée pour une PR unique ; CI à déclencher sur son SHA, non fusionnée |
| `pedagogy/francais-college-6e-3e` | `b319d77744e093dd1c7f4a4eefa885e4b4e5e491` | Corpus français 6e, hors périmètre actif |

La candidate P9 est en avance de 52 commits sur l'ancienne branche d'intégration et de 7 commits sur M198. La branche de validation dérivée de P9 a passé 11 workflows GitHub Actions sur 11 au SHA exact `476cdc2…`. Cela n'équivaut ni à une fusion ni à une validation en préproduction.

## Préservation

Ne pas modifier `main` ni `preserved/`. Ne pas supprimer de branche ou de fichier. Ne pas fusionner de PR, déployer ou publier sans instruction explicite. Les branches et PR historiques restent traçables.

## Historique

La précédente `docs/ROADMAP.md`, datée du 31 décembre 2026, est conservée à l'identique dans [archives/ROADMAP-20261231.md](../archives/ROADMAP-20261231.md).
- [Architecture cible de préproduction](./ARCHITECTURE-PREPRODUCTION-20270102.md) — cadrage frontend statique, API Node, Supabase UE, OAuth, IA et sauvegardes.
