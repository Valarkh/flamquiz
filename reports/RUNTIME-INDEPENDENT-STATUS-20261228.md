# État du runtime indépendant — 28/12/2026

## Branche et garde-fous

- Branche : `feature/runtime-independent-20261228`.
- Commit de validation : `6b253b83985a307fe46e6a53b07656cd64b8670c`.
- `main` : `7c66278daa1d6be77b0b0ef79eaebc4660657147`, toujours inchangée.
- Aucun merge, aucune PR, aucun déploiement, aucun fournisseur IA ou hébergement distant configuré.
- Aucun compte familial réel ni aucune donnée Claude réelle utilisés.

## Travail intégré

- Enveloppe web parent et sélection de profil autour de la copie M136/M138 ; 74 illustrations conservées.
- Pont de compatibilité remplaçant les capacités historiques `sample`, `db` et `user`.
- Quiz photo IA publiés côté serveur avant d'être retournés au navigateur, avec identifiants de quiz/version et identifiants stables de chaque choix.
- Publication directe par le client limitée aux quiz d'entraînement/bonus sans récompense.
- Mise à jour des métadonnées d'un quiz par création d'une nouvelle version copiée depuis la version serveur ; les questions et réponses ne sont pas acceptées du client lors de cette opération.
- Correspondance des identifiants de choix conservée lorsque l'interface mélange l'ordre des réponses.
- Complétion M153 raccordée au backend via un outbox IndexedDB durable, restauration serveur avant envoi, rebase et reçus idempotents.
- Résultat de quiz affiché à partir de l'historique confirmé par le serveur ; en attente hors ligne, aucune récompense n'est accordée localement.
- Politique serveur : une récompense quotidienne par quiz et profil, +1 étoile de base, +1 à partir de 75 %, +1 en cas de nouveau record, aucune étoile pour les quiz bonus.
- Distinction serveur entre nouveau record et bonus d'étoile : un record reste comptabilisé même si le plafond quotidien empêche une étoile supplémentaire.
- Total d'étoiles, meilleur score et journal des tentatives confirmées dérivés des données serveur. Les documents client ne peuvent pas imposer ces valeurs.
- Métadonnées de quiz (titre, matière, classe, type) stockées dans les versions immuables pour reconstruire le journal.
- Limites de stockage alignées sur le modèle historique : 48 Kio par document ordinaire, 200 Kio pour `etoiles`, 256 Kio au total par profil.

## Validation

### Runtime indépendant — run [#52295029283](https://github.com/Valarkh/flamquiz/actions/runs/52295029283)

- Commit testé : `6b253b83985a307fe46e6a53b07656cd64b8670c`.
- Runtime : 21/21.
- Backend : 12/12.
- Build Vite : succès.
- Chromium : 2/2 tests smoke.
- Run : `success`.

### M159 L1/L2/L3 — run [#52295029225](https://github.com/Valarkh/flamquiz/actions/runs/52295029225)

- Commit testé : `6b253b83985a307fe46e6a53b07656cd64b8670c`.
- M153 L1 : 53/53.
- M157 L2 : 15/15 deux fois consécutivement dans Chromium 161.0.8219.4 / Playwright 1.66.1.
- M159 L3 : Supabase Auth local réel et PostgreSQL local réel, 2/2 tests TAP.
- Le test L3 couvre aussi publication IA côté serveur, refus de publication photo arbitraire, mise à jour des métadonnées sans modification des clés de réponse, autorité des étoiles/meilleurs scores/journal.
- Migrations, arrêt de Supabase et upload de l'artefact de preuves : succès.
- Run : `success`.
- Artefact : `m159-l3-evidence-52295029225-1`, ID `18048853502`, 2 872 octets.

## Limites explicites

- Les validations L2/L3 sont locales à Chromium et à l'environnement Supabase/PostgreSQL du runner GitHub Actions ; aucun service distant ni compte réel.
- Aucun fournisseur IA réel n'est configuré ; la publication serveur a été testée avec un générateur de quiz simulé dans L3.
- Les quiz historiques Claude sans version serveur ne peuvent pas encore être publiés depuis le client ; il faut un export vérifié et un flux d'import contrôlé.
- Les anciennes entrées de journal sans identifiant de tentative sont préservées mais restent non vérifiées.
- Les badges, la flamme et certains états d'entraînement restent partiellement dans les documents de compatibilité ; leur projection serveur complète reste à terminer.
- Le PIN enfant et la séparation effective des permissions parent/enfant ne sont pas raccordés.
- Google OAuth reste désactivé conformément au périmètre M159.
- Pas de test multi-appareils réels, appareils physiques, migration de données réelles, sauvegarde/restauration de production, revue sécurité préproduction ni déploiement.

Ce rapport décrit un prototype intégré et testé, pas une version prête pour les familles.
