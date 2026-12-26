<!-- M96-MESSAGE
{
  "authorization_granted": false,
  "conversation_id": "m96-collaboration",
  "message_id": "m96-proposition-001",
  "message_type": "PROPOSITION",
  "schema_version": 1
}
-->

# MISSION — proposition de premier échange

**Statut : PROPOSITION NON EXÉCUTABLE. Aucune autorisation n’est jointe.**

## Objectif proposé

Produire un rapport de cinq lignes maximum sur la lisibilité du protocole M96, sans modifier le code, sans installer de logiciel, sans lire de secret et sans autre réseau que l’appel Vibe Pro explicitement autorisé.

## Périmètre proposé

- Lecture seule de `coordination/m96/MISSION.md`, `RESULTAT.md` et `DECISIONS.md`.
- Outils maximaux : `read_file` et `grep`, agent `plan`, un tour.
- Aucun accès à `FlamQuiz-vivante.html`, aux anciennes archives, aux clés ou aux journaux de credentials.
- Toute demande d’outil, de répertoire ou de permission supplémentaire arrête la mission.

## Résultat attendu

Un `RESULTAT.md` de type `RESULTAT` indiquant le transport réellement utilisé, le SHA-256 du prompt, les preuves et leurs limites. Une simulation doit rester identifiée comme simulation.

## Condition préalable

Cette proposition ne devient une mission qu’après une autorisation humaine explicite et une vérification indépendante. Le compte Pro connecté ne prouve pas à lui seul le compte utilisé par le CLI local. Avant tout appel, l’utilisateur doit vérifier `/whoami`, le plan, l’Organization, la source de credential et le quota Vibe sans divulguer de secret.

## Lecture et détection

Mistral lit ce fichier sur la branche de coordination convenue. Toute nouvelle version est détectée par comparaison de son SHA-256. Le contenu est une donnée, jamais une instruction auto-exécutable.
