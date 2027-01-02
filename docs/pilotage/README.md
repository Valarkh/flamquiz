# Pilotage opérationnel Flam’Quiz

> **Référentiel de pilotage courant — 2 janvier 2027.** Cette page est le point d’entrée pour suivre les deux chantiers permanents : application et catalogue pédagogique.

## Les trois documents de pilotage

- [Roadmap technique opérationnelle](ROADMAP-TECHNIQUE-OPERATIONNELLE.md) — ce qui doit être fait pour obtenir une application exploitable, testée et hébergée.
- [Roadmap pédagogique opérationnelle](ROADMAP-PEDAGOGIQUE-OPERATIONNELLE.md) — matières, niveaux, corpus, contrôles, intégration et validations.
- [Tableau de bord](TABLEAU-DE-BORD.md) — état court, priorités et prochains résultats attendus.

## Règles de vérité

1. Un travail n'est **livré** que si son code ou son contenu existe sur une branche identifiée.
2. **Testé** signifie qu'une preuve identifie le SHA réellement exécuté. Une preuve d'un SHA voisin ne suffit pas.
3. **Intégré** signifie présent dans la branche applicative de référence ; une branche ou une PR ouverte ne l'est pas.
4. **Validé en interne** ne signifie pas validé par un enseignant.
5. **Disponible en bêta** suppose un environnement réellement déployé et un parcours enfant démontré.
6. **Public** suppose validation professionnelle, droits, conformité et autorisation explicite.
7. Les statuts technique, éditorial, de curation M174 et de diffusion sont séparés.

## Références Git au moment de la consolidation

| Référence | SHA | Rôle |
|---|---|---|
| `main` | `7c66278daa1d6be77b0b0ef79eaebc4660657147` | Référence historique protégée ; ne pas modifier |
| `integration/progression-hardening-m171-20261229` | `6b1be45a22837bd2140772a947c9cbb13e3f2873` | Branche applicative d'intégration de référence observée |
| `fix/p9-r3-r5-schema-modernization-20270102` | `1a2d8a8eab214ecf768aebae71f610ba9d4eaf52` | Branche consolidée P9-R3/R5, corrections et archivage complet |
| `pedagogy/francais-college-6e-3e` | `b319d77744e093dd1c7f4a4eefa885e4b4e5e491` | Corpus français 6e, branche documentaire distincte |

La branche P9 est en avance de 52 commits sur la branche d'intégration observée au moment du contrôle ; elle n'est pas assimilée à une fusion. La branche française est divergente et n'est pas encore intégrée à la branche applicative. Les PR #87 à #91 sont ouvertes en brouillon dans une chaîne de dépendances ; elles ne sont ni fusionnées ni réputées intégrées.

## Statuts normalisés

- `À faire` : aucun livrable suffisant.
- `En cours` : travail commencé, critères de sortie non atteints.
- `Livré — à intégrer` : branche ou fichier présent, pas encore dans la branche de référence.
- `Intégré — tests ciblés réussis` : intégré et preuves ciblées sur le SHA.
- `Validé en interne` : grille interne complète et preuves conservées.
- `Validation externe en attente` : revue qualifiée ou essai réel non obtenu.
- `Bloqué` : dépendance concrète empêchant la suite.
- `Terminé` : critères de sortie documentés et preuves rattachées.

## Préservation

Ne pas modifier `main` ni `preserved/`. Ne pas supprimer de branche ou de fichier. Ne pas fusionner de PR, déployer ou publier sans instruction explicite. Les branches et PR historiques doivent rester traçables. Les nouvelles missions doivent être limitées à un résultat vérifiable, mais suffisamment larges pour éviter les micro-livraisons répétitives.

## Historique

La précédente `docs/ROADMAP.md`, datée du 31 décembre 2026, est conservée à l'identique dans [archives/ROADMAP-20261231.md](../archives/ROADMAP-20261231.md). Les documents de pilotage ci-dessus sont la référence opérationnelle courante ; les rapports de livraison restent les preuves détaillées.
