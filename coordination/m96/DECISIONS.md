<!-- M96-MESSAGE
{
  "authorization_granted": false,
  "conversation_id": "m96-collaboration",
  "message_id": "m96-decisions-001",
  "message_type": "DECISION",
  "schema_version": 1
}
-->

# DECISIONS — protocole et arbitrages M96

**Statut : EN_ATTENTE. Ce document n’accorde aucune autorisation.**

## Protocole minimal

- Mistral lit `MISSION.md` et publie `RESULTAT.md` uniquement après autorisation.
- ChatGPT analyse le résultat et dépose une réponse ou une nouvelle proposition dans `DECISIONS.md`/`MISSION.md`.
- Mistral détecte la réponse par SHA-256 et la récupère sans l’exécuter automatiquement.
- Types acceptés : `PROPOSITION`, `ANALYSE`, `DECISION`, `AUTORISATION`, `MISSION`, `RESULTAT`.
- Seule une `AUTORISATION` peut demander une vérification indépendante ; aucune proposition, analyse, décision, mission ou résultat ne donne de permission.
- GitHub notifie pas automatiquement ChatGPT : sa lecture/analyse reste manuelle tant qu’un canal gratuit autorisé n’existe pas.

## Constats de préparation

- Compte Mistral connecté : Pro individuel ; pay-as-you-go désactivé ; budgets API et Vibe Code inclus avec blocage à épuisement ; quota Vibe Code utilisé : 6,9 % ; renouvellement mensuel annoncé : 2027-01-25. Pro et Max ont aussi une limite hebdomadaire Vibe.
- Cette constatation vaut pour le compte connecté, pas automatiquement pour le CLI local. La documentation indique que `vibe -p` utilise une clé API même après une connexion navigateur.
- Le transport M95 avec HOME temporaire vide n’est donc pas compatible avec le compte Pro navigateur. `vibe-acp` conserve la connexion compte, mais son aide locale échoue sur une incompatibilité d’import `mcp` ; aucune installation n’est autorisée.
- GitHub : identité `Valarkh`, dépôt `Valarkh/flamquiz`, permission ADMIN. Publication initiale autorisée une fois sur `vibe/m96-collaboration-ab27fb`, uniquement dans `coordination/m96/`.

## Décisions requises

1. L’utilisateur vérifie localement `/whoami` : compte, Organization, Workspace, plan et source de credential, sans copier de secret.
2. Choisir le chemin interactif Pro manuel ou faire autoriser séparément une réparation/un client ACP ; ne pas contourner l’échec par une installation.
3. Faire autoriser le modèle de mission réelle signée ; le validateur actuel reste limité aux missions fictives.
4. Autoriser séparément chaque publication ultérieure de résultat ou de réponse. L’autorisation initiale couvre un seul commit + push des trois modèles.
5. ChatGPT analyse ensuite le résultat et prépare une instruction ; Mistral ne la récupère qu’après publication autorisée.

## Automatisation et première boucle

- **Détection automatique possible :** consulter périodiquement les trois fichiers avec `gh api`, comparer leurs SHA-256 et valider le JSON avec `src.mailbox_cli`. Aucun service permanent n’est créé.
- **Lecture locale :** après extraction du fichier GitHub dans un temporaire, exécuter `PYTHONPATH=/workspace/flamquiz-orchestrator python3 -B -m src.mailbox_cli read --path <fichier> --name MISSION.md` (adapter le nom). La CLI retourne `permission_accepted:false` et n’exécute rien.
- **Autorisation :** seule une mission signée vérifiée par le gestionnaire d’autorisation peut être préparée. Une proposition ou une réponse GitHub ne suffit pas.
- **Publication :** après une nouvelle autorisation explicite, limiter `git add` au fichier de coordination concerné, puis commit + push sur la branche dédiée. Aucune publication groupée sur le code principal.
- **Réponse ChatGPT :** détection de `DECISIONS.md` par empreinte, analyse humaine de ChatGPT, puis nouvelle mission seulement si elle est séparément signée et autorisée.

### Premier aller-retour

1. Publier les trois modèles initiaux sur la branche dédiée.
2. Dans Vibe interactif, vérifier manuellement `/whoami`, le plan Pro, l’Organization et le quota ; lire la proposition sans l’exécuter.
3. Après autorisation humaine de la mission et de sa publication, produire le petit `RESULTAT.md` avec le chemin interactif Pro ou un transport séparément validé.
4. Après autorisation du push du résultat, ChatGPT le lit avec `gh api`, vérifie les preuves et prépare une instruction dans `DECISIONS.md`.
5. Après autorisation du push de cette réponse, Mistral compare le SHA-256, récupère l’instruction et s’arrête si une permission nouvelle est demandée.

## Prochaine action proposée

Exécuter le contrôle `/whoami` manuel, puis choisir le chemin interactif Pro. Aucun appel Vibe réel n’est lancé par cette préparation.
