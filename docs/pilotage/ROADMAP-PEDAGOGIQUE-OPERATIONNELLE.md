# Roadmap pédagogique opérationnelle Flam’Quiz

> **État de référence : 2 janvier 2027.** Objectif : un catalogue progressif, exact, traçable, intégrable et adapté aux programmes, sans bloquer l'opérationnalisation de l'application.

## 1. Règles communes

Chaque contenu suit deux chaînes indépendantes :

- **Éditoriale :** à rédiger → rédigé/contrôle en attente → audit interne → validé en interne → revue professionnelle → validé par un professionnel.
- **Technique/diffusion :** prêt à intégrer → intégré au dépôt applicatif → disponible en environnement de test/bêta → autorisé pour publication publique → public.

La curation M174, les droits, la provenance, les bindings M180, l'import M182 et les autorisations serveur sont encore d'autres états. Aucun de ces états ne peut être déduit d'un simple fichier présent sur GitHub.

Une validation par IA n'est pas une validation indépendante. Une validation interne n'est pas une validation enseignante. Un contenu intégré dans une branche n'est pas automatiquement jouable par un enfant.

## 2. État consolidé par matière et niveau

| Matière / niveau | Existant retrouvé | État réel | Prochaine étape prioritaire |
|---|---|---|---|
| Français 6e | Branche `pedagogy/francais-college-6e-3e` @ `b319d77744e093dd1c7f4a4eefa885e4b4e5e491` ; 29 leçons JSON + 29 pages ; 205 exercices ; lots A (12) et B (17) | Première rédaction contrôlée par IA ; audit indépendant ChatGPT réalisé avec corrections demandées ; relecture post-correction et validation enseignante en attente ; branche séparée, non intégrée à l'application | Terminer les corrections des leçons 06, 09, 19, 22 et les distracteurs ; rejouer `outils/valider.py`, vérifier liens/IDs et demander une contre-vérification indépendante |
| Mathématiques 5e | Corpus étendu réparti entre leçons, problèmes, automatismes, évaluations, audits et lots M182 ; référentiels canoniques nombres/calculs et géométrie en cours | Production avancée, mais consolidation globale non terminée ; identifiants historiques/provisoires, doublons, reconstitutions et contenus intégraux à réconcilier ; lots M182 candidats en brouillon, droits/bindings/revue en attente | Terminer le socle 5e : réconcilier sources et IDs, fusionner doublons, compléter les lacunes du programme, vérifier cours/questions/corrigés/évaluations et établir le registre canonique par domaine |
| Mathématiques 6e | Quatre cours retrouvés dans le lot 02 (nombres, décimaux, fractions, calcul) et 24 questions ; cartographies/parcours ; dossier M175/M177 « Solides et volumes » candidat | Couverture partielle ; lacunes officielles nombreuses ; contenus et questions candidats, pas un corpus complet ni validé | Préserver les sources, rapprocher chaque contenu des attendus BO 2025, compléter les manques et préparer une évaluation transversale après consolidation 5e |
| Autres matières / niveaux | Inventaire partiel dans les sources actuelles | État non consolidé ; ne pas déclarer absent ce qui n'a pas encore été inventorié | Faire un inventaire source par source avant toute rédaction ou estimation de charge |

### Français 6e — détail des lots

| Lot | Prévu | Rédigé | Statut |
|---|---:|---:|---|
| A — socle de la phrase | 12 | 12 | Corrections ciblées post-audit à confirmer ; évaluation de lot absente |
| B — verbe et accords | 17 | 17 | 17 évaluations présentes ; corrections ciblées post-audit à confirmer |
| C — mots et compréhension | 18 | 0 | À produire |
| D — écrire et dire | 14 | 0 | À produire |
| E — entrées littéraires | 5 | 0 | À produire |
| **Total éditorial** | **66** | **29** | **37 à rédiger** |

Les 66 entrées sont un découpage éditorial de travail, pas une obligation réglementaire. Les œuvres complètes, lectures cursives, supports et pratiques d'oral/écriture doivent être traités explicitement : une série de QCM ne remplace ni lecture intégrale, ni écriture longue, ni oral.

Réserves du premier audit indépendant à fermer : règle trop absolue sur le nombre de verbes/propositions (leçon 06) ; analyse du groupe verbal à fonder sur la construction du verbe et des manipulations (09) ; auxiliaires être/avoir selon la construction et non liste présentée comme exhaustive (19) ; ambiguïté « des pots de confiture » (22) ; distracteurs trop faciles dans plusieurs QCM. Le statut reste « rédigé — corrections post-audit en cours » jusqu'à réception du commit et de ses preuves.

### Mathématiques 5e — ordre de consolidation

L'ordre de travail précédemment retenu reste prioritaire : **terminer le socle de mathématiques 5e avant l'audit croisé 6e/5e**. Le suivi doit préserver les sources historiques, signaler les reconstitutions et éviter de créer une deuxième leçon pour une notion déjà couverte.

1. **Nombres et calculs :** terminer le référentiel canonique, résoudre les collisions d'IDs, fusions et reclassements ; rapprocher NC historiques, OPS, fractions, calcul littéral, relatifs, puissances, équations et pensée informatique.
2. **Géométrie / espace :** finaliser les 26 leçons cartographiées, vérifier les figures, propriétés, constructions et fusions GEO.
3. **Grandeurs et mesures :** conserver l'audit indépendant M169 et ses corrections ; compléter la contre-vérification et harmoniser les contenus/IDs.
4. **Données / statistiques / probabilités :** vérifier attendus, exercices, interprétation, automatismes et reclassement des notions de 4e.
5. **Proportionnalité / fonctions :** contrôler coefficient, linéarité, pourcentages simples et frontières de niveau.
6. **Pensée informatique :** vérifier les correspondances NC42–NC45 / PI, les instructions, séquences et répétitions simples.
7. **Problèmes, révisions et évaluations :** vérifier couverture transversale, barèmes, corrections, répartition des difficultés et absence de doublons.

Lots candidats déjà repérés, à ne pas recompter comme validés : relatifs M182 (11 leçons, 11 ressources, 66 questions candidates) ; opérations/calcul M182 (10 leçons autonomes, 10 ressources, 45 questions candidates) ; fractions/calcul littéral (16 leçons, 16 ressources, 150 questions candidates). La géométrie/espace/grandeurs possède une cartographie de 26 leçons et plusieurs audits, mais la canonicalisation/import complet restent à terminer. Les bindings correctifs, droits, revue professionnelle et soumission M174 ne sont pas acquis par le seul statut de brouillon JSON.

### Mathématiques 6e — reprise après consolidation 5e

1. Reprendre les quatre cours et 24 questions du lot 02 ; comparer aux sources de la Library et aux fichiers GitHub, sans duplication.
2. Cartographier tous les attendus du BO 2025 et classer les manques : nombres/décimaux, fractions, calcul, grandeurs/mesures, espace/géométrie, données/probabilités, proportionnalité, pensée informatique.
3. Revoir la candidate « Solides et volumes » M175/M177, toujours soumise à revue humaine, droits et validation.
4. Construire cours, exemples, méthodes, exercices corrigés, problèmes et évaluations manquants.
5. Faire l'audit croisé 6e/5e : progression, notions communes, limites de niveau, doublons et prérequis.
6. Préparer une évaluation transversale par domaine puis une évaluation de niveau.

## 3. Pipeline obligatoire pour chaque lot

1. **Inventorier :** rechercher conversations, Library, GitHub et branches ; distinguer textes intégraux, extraits, résumés, reconstitutions et tests.
2. **Cartographier :** relier chaque contenu à un attendu officiel daté ; préciser niveau, domaine, prérequis et statut (attendu, consolidation, complément).
3. **Canonicaliser :** conserver IDs historiques ; établir alias/fusions ; ne jamais renuméroter silencieusement.
4. **Contrôler :** exactitude disciplinaire, exemples recalculés, réponse unique, distracteurs plausibles, corrigés expliqués, progressivité, langue, doublons et qualité des évaluations.
5. **Contre-vérifier :** seconde revue distincte de l'auteur initial ; toute correction modifie le statut et appelle une nouvelle vérification ciblée.
6. **Préparer l'intégration :** payload M182 valide, sources/provenance, classification et justification, droits attestés, bindings correctifs M180, revue et autorisation M174.
7. **Tester l'application :** import sans IA, navigation, quiz, correction, progression, révocation, isolation famille/profil et fonctionnement hors ligne autorisé.
8. **Revue professionnelle :** dossier par lot, personne qualifiée identifiée, date, périmètre, remarques et version relue.
9. **Publier :** seulement après revue professionnelle, droits, contrôles requis et autorisation explicite du propriétaire.

## 4. Critère de clôture d'une matière/niveau

Une matière n'est pas terminée parce que le nombre de leçons prévu est atteint. Il faut :
- une matrice de couverture complète des attendus du programme applicable ;
- des cours et méthodes cohérents et adaptés ;
- des exercices variés, réponses et corrections exactes ;
- des problèmes, révisions et évaluations couvrant les notions ;
- les doublons, alias et limites de niveau résolus ;
- une contre-vérification indépendante documentée ;
- les statuts de droits, intégration et revue professionnelle clairement affichés.

Une première version interne exploitable peut être mise en environnement de test/bêta avant la validation professionnelle globale, conformément à la décision de diffusion progressive. La publication publique reste bloquée jusqu'aux validations requises.

## 5. Prochaines missions pédagogiques

1. **Français 6e — correction post-audit et contre-vérification :** fermer le lot de corrections A/B déjà demandé, sans commencer C/D/E dans la même branche.
2. **Mathématiques 5e — consolidation du socle :** poursuivre le registre canonique et les contrôles par domaine, en gros lots cohérents, sans recréer les contenus déjà produits.
3. **Mathématiques 6e — inventaire/croisement :** reprendre après la clôture du socle 5e, comme décidé.
4. **Français 6e — lots C, D et E :** poursuivre la rédaction après fermeture propre des lots A/B, avec supports littéraires, oral et écriture longue.
5. **Autres matières et niveaux :** inventaire documentaire préalable, puis priorisation par couverture du programme.

La production pédagogique continue en parallèle des travaux techniques. Elle ne doit pas retarder la préparation d'une application testable ; inversement, le fait que l'application soit prête ne dispense jamais de contrôler les contenus.
