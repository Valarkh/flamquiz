# P9-R6 — Audit transversal des workflows CI et de leurs sorties

**Baseline :** branche `vibe/p9-r4-pre-auth-gates-634a74`, commit `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Portée :** 16 workflows présents dans l'arbre de cette baseline ; analyse statique des fichiers YAML et du serveur. Aucun artefact réel de run ni réglage GitHub du dépôt n'a été téléchargé/inspecté.

## 1. Résultats transversaux

- Les workflows examinés sont majoritairement déclenchés par push sur une branche dédiée et/ou par `workflow_dispatch`.
- Les workflows M159, M166, M167, M168, M169, M170-B1/B2, P9-R2 et P9-R4 déclarent `permissions: contents: read`. Les autres workflows courts n'affichent pas de bloc permissions dans le fichier examiné : les permissions effectives dépendent alors des réglages par défaut du dépôt/organisation. À vérifier dans les paramètres réels.
- Les workflows qui publient des artefacts n'ont pas tous une durée explicite. M159 fixe `retention-days: 14`; plusieurs workflows plus récents ne déclarent pas `retention-days`.
- M166, M167, M168 et M169 copient explicitement `backend.log` et `vite.log` dans leurs artefacts en plus des sorties TAP. P9-R4 publie TAP et JSON de preuve, mais pas les logs backend/Vite complets.
- Les workflows récents créent un runtime-config temporaire avec URL loopback et clé Supabase publishable, puis le suppriment dans le nettoyage. Le backend de CI utilise des secrets synthétiques et un fournisseur IA local simulé dans les workflows M168/M169/P9-R4.
- Les jobs M166–M169 utilisent `npm install` pour runtime-app tandis que le backend utilise `npm ci`. Si le lockfile runtime-app est présent, préférer `npm ci` pour une installation reproductible.
- Les étapes de nettoyage sont généralement conditionnées par `if: always()`, ce qui est positif. Elles restent toutefois dépendantes du runner qui exécute effectivement le nettoyage.

## 2. Journaux applicatifs explicitement écrits

Dans `backend/src/server.js`, les deux appels `console.log` explicites visibles concernent :
- le nombre de générations IA réconciliées au démarrage ;
- l'adresse loopback et le port d'écoute.

Le gestionnaire HTTP examiné n'écrit pas explicitement chaque requête, le bearer, le corps JSON ou le prompt dans la console. C'est un bon point de départ. Cela ne permet pas de conclure sur les logs du runtime, des dépendances, de l'ingress ou de la plateforme d'hébergement.

## 3. Risque résiduel des artefacts

Même si les tests actuels sont synthétiques, archiver des logs complets crée une surface supplémentaire. Une évolution future pourrait y introduire par erreur :
- un bearer ou une URL signée ;
- un contenu de requête ou un prompt ;
- un identifiant enfant/famille/profil ;
- un dump SQL ou une trace d'erreur contenant des paramètres ;
- des variables d'environnement ou une configuration générée.

Le nettoyage des fichiers temporaires du runner ne supprime pas l'artefact déjà téléversé sur GitHub Actions.

## 4. Mesures recommandées

1. Définir explicitement `permissions: contents: read` sur chaque workflow qui n'a besoin que de lire le dépôt ; auditer les exceptions.
2. Définir `retention-days` sur chaque `upload-artifact`, selon la finalité de la preuve et la politique à décider.
3. Ne plus archiver les logs backend/Vite complets par défaut ; préférer les résumés structurés, ou les assainir avant upload.
4. Mettre une fonction de sanitation commune et un scan canari sur tous les artefacts, y compris les fichiers JSON d'évidence et les sorties TAP.
5. Contrôler les artefacts réels des runs M166/M167/M168/M169/P9-R2/P9-R4, et pas seulement le workflow YAML.
6. Harmoniser l'installation runtime-app sur `npm ci` lorsque le lockfile est commité.
7. Vérifier la rétention, les accès et la suppression effective des artefacts dans les réglages GitHub du dépôt.
8. Conserver les données de test synthétiques et interdire l'injection de données réelles de familles dans les workflows CI.

## 5. Classement

- **Bonnes pratiques observées :** permissions minimales dans plusieurs workflows, stacks locales jetables, fournisseur IA simulé, secrets factices, nettoyage garanti, suppression du runtime-config temporaire.
- **À corriger dans la CI :** rétention non explicite sur plusieurs workflows, archivage de logs complets, permissions non déclarées sur certains workflows, installation runtime-app parfois non verrouillée.
- **À vérifier hors code :** artefacts historiques réels, réglages d'accès/rétention, secrets du dépôt, journaux de plateforme et éventuels exports de données.

Ce constat n'indique pas qu'un secret ou une donnée enfant a effectivement fui. Il identifie des surfaces à contrôler et à réduire avant que des données réelles soient utilisées.
