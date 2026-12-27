# Règles communes de travail — Flam’Quiz

Ces règles s'appliquent à ChatGPT, Mistral et à tout autre intervenant.

## Avant toute mission

Appliquer également `project/PROTOCOLE-DEMARRAGE.md` et consulter `missions/INDEX.md` ainsi que `missions/ETAT-ACTUEL.md`. Toute nouvelle mission doit utiliser `missions/TEMPLATE.md`.
1. Lire `project/ETAT-PROJET.md`, `project/DECISIONS.md`, `project/ROADMAP.md` et le registre des anomalies.
2. Lire la fiche de la mission précédente et vérifier qu'elle est terminée.
3. Identifier la branche, le commit de départ et les fichiers concernés.
4. Vérifier qu'aucun autre intervenant ne travaille sur les mêmes fichiers.
5. Annoncer le périmètre, les exclusions et les critères de réussite.

## Pendant le travail
- Une seule mission Mistral active à la fois, sauf demande explicite de l'utilisateur.
- Ne jamais écraser, réinitialiser, nettoyer ou synchroniser de force un working tree non maîtrisé.
- Travailler sur une branche dédiée et nommée.
- Ne pas modifier des fichiers hors périmètre.
- Ne pas fusionner, publier, déployer, supprimer des données ou engager des dépenses sans autorisation explicite.
- Distinguer clairement ce qui est fait, simulé, seulement inspecté ou non exécuté.
- Pour les opérations lourdes, surveiller zombies et `pids.current/pids.max`; à 95 % de saturation PID, ne pas lancer de travail intensif.
- Ne pas tuer de processus ni intervenir sur PID 1 pour masquer une saturation.

## À la fin de chaque mission
Le rapport final doit fournir :
- Objectif et résultat.
- Branche et commit(s).
- Fichiers créés/modifiés.
- Tests réussis, échoués et non exécutés.
- Environnement exact et distinction mock/local/réel.
- Anomalies nouvelles, corrigées ou encore ouvertes.
- Limites, risques et décisions attendues.
- Confirmation de l'état du working tree.
- Confirmation de l'absence d'action non autorisée.

## Transmission obligatoire
Un travail n'est pas transmis tant que :
- ses changements utiles ne sont pas sauvegardés dans GitHub, ou qu'un blocage est explicitement déclaré ;
- son rapport final n'est pas enregistré dans `missions/` ;
- l'état du projet, la roadmap et le registre ne sont pas actualisés si nécessaire.

Ne jamais présenter une mémoire personnelle, un historique de conversation ou un fichier local comme une mémoire partagée.
