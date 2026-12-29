# P9-R6 — Audit statique de la chaîne d'approvisionnement logicielle et de la reproductibilité CI

**Baseline examinée :** `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Méthode :** inspection des manifestes, lockfiles, workflows CI et documentation officielle npm/GitHub. Aucun `npm install`, `npm audit fix`, mise à jour de dépendance, scan réseau ou exécution de code tiers n'a été lancé.
**Statut :** constats statiques ; pas un audit de vulnérabilités exécuté.

## 1. État réel des lockfiles

| Répertoire | Manifest | Lockfile commité | Installation CI observée |
|---|---|---|---|
| `backend/` | oui | `package-lock.json` v3 | `npm ci` |
| `runtime/` | oui | absent | aucun paquet direct déclaré ; scripts Node natifs |
| `runtime-app/` | oui | absent | `npm install` |

Le backend a un lockfile cohérent avec ses dépendances directes : `@supabase/supabase-js 2.121.0`, `postgres 4.4.0`, CLI Supabase `3.8.0`. La CI exécute `npm ci`, ce qui installe l'arbre verrouillé et échoue si le manifeste et le lockfile divergent.

Le runtime-app déclare des versions directes exactes (`@noble/hashes 1.8.0`, `@supabase/supabase-js 2.121.0`, `playwright 1.66.1`, `vite 7.2.2`) mais aucun `package-lock.json` n'est suivi. La CI utilise `npm install`. Les dépendances directes sont épinglées, mais les résolutions transitives ne sont pas figées dans Git ; deux installations ultérieures peuvent donc produire un arbre différent.

Le runtime ne déclare pas de dépendance directe et s'appuie sur les modules Node natifs et les sources du dépôt. Son absence de lockfile est cohérente avec ce manifeste à l'état examiné.

## 2. Installation CI : dérive identifiée

Les workflows M166, M168, M169, P9-R4 et runtime-validation utilisent `npm install` dans `runtime-app/`. Le backend utilise `npm ci`.

Conséquences :
- les tests Chromium et les builds de l'application peuvent être exécutés avec des versions transitives différentes selon la date ;
- un résultat CI ancien ne garantit pas que le même arbre sera résolu à la prochaine exécution ;
- le code et les preuves de test sont donc moins reproductibles que pour le backend.

**Correction prioritaire :** générer et commiter un `runtime-app/package-lock.json` depuis une installation contrôlée, vérifier les diffs et les tests, puis remplacer les `npm install` CI par `npm ci`. Ne pas faire un `npm audit fix` automatique dans la même opération.

## 3. Actions GitHub et environnement de build

Les workflows examinés utilisent principalement :
- `actions/checkout@v4`
- `actions/setup-node@v4`
- `actions/upload-artifact@v4`

Les références sont des tags majeurs, pas des SHA complets. Elles sont pratiques et communes, mais ne fixent pas cryptographiquement le commit exécuté. GitHub recommande de préférence un SHA complet vérifié ou un lockfile de dépendances de workflow qui couvre aussi les dépendances transitives des actions.

Aucun `.github/workflows/actions.lock` ni `.github/dependabot.yml` n'a été trouvé dans l'arbre examiné.

Autres entrées mutables :
- `ubuntu-latest` désigne une image runner mise à jour par GitHub ;
- `node-version: '22'` sélectionne la ligne majeure, pas un patch exact ;
- les installations Chromium via Playwright dépendent de la version Playwright, d'images et bibliothèques système du runner.

Ces choix ne sont pas nécessairement incorrects pour une CI de développement, mais doivent être distingués d'une chaîne de build strictement reproductible.

## 4. Contrôles de sécurité npm disponibles

La documentation officielle npm décrit :
- `npm audit` pour interroger le registre sur les vulnérabilités connues de l'arbre de dépendances ;
- `npm audit signatures` pour vérifier les signatures de registre et les attestations de provenance disponibles ;
- les attestations de provenance comme moyen de relier un paquet à son dépôt, son commit et son environnement de build, sans garantir que le code est exempt de comportement malveillant.

Sources officielles :
- https://docs.npmjs.com/cli/audit.html
- https://docs.npmjs.com/viewing-package-provenance/
- https://docs.npmjs.com/generating-provenance-statements/

Point de prudence : `npm audit` transmet au registre une description de l'arbre de dépendances. Dans ce dépôt public, cela ne révèle pas à lui seul un secret, mais il faut le savoir avant d'activer des scans sur des dépôts ou workspaces contenant des noms de paquets privés.

## 5. Contrôles GitHub Actions disponibles

La documentation GitHub indique :
- les tags et branches peuvent être déplacés ; un SHA complet est une référence immuable ;
- un lockfile d'actions peut figer les commits de chaque action et de ses dépendances transitives ;
- les actions doivent être auditées pour vérifier le traitement du contenu du dépôt et des secrets.

Sources officielles :
- https://docs.github.com/en/actions/reference/security/secure-use
- https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles

Un lockfile de workflow est préférable si le dépôt peut utiliser l'extension GitHub CLI correspondante ; sinon, les SHA complets vérifiés constituent l'alternative. Les SHA doivent être vérifiés depuis le dépôt source officiel, jamais copiés depuis une fork inconnue.

## 6. Plan de durcissement progressif

### Priorité 1 — reproductibilité sans changement de versions
1. Créer `runtime-app/package-lock.json` à partir des versions directes actuelles.
2. Examiner les versions transitives et les licences ; ne pas accepter de mise à jour majeure ou de changement fonctionnel non justifié.
3. Faire tourner les tests L1/L2/L3 sur le lockfile.
4. Remplacer `npm install` par `npm ci` dans tous les workflows concernés.
5. Conserver le backend lockfile et `npm ci`.

### Priorité 2 — intégrité CI
1. Introduire `.github/workflows/actions.lock` via l'outil officiel, ou épingler chaque action à un SHA complet vérifié.
2. Ajouter un suivi automatisé des dépendances npm et GitHub Actions avec revue humaine des PR.
3. Fixer la version exacte de Node pour les builds de référence, tout en conservant éventuellement une matrice de compatibilité séparée.
4. Envisager une image runner ou un environnement de build contrôlé pour les builds de release.

### Priorité 3 — surveillance
1. Exécuter périodiquement `npm audit --audit-level=high` sur les arbres verrouillés et traiter manuellement les avis.
2. Vérifier `npm audit signatures` quand les versions de npm et les registres utilisés le permettent ; traiter les paquets sans attestation comme « provenance non vérifiée », pas automatiquement comme malveillants.
3. Produire un SBOM à chaque build candidate et conserver le lien commit → lockfiles → workflow → artefact.
4. Ne jamais lancer automatiquement `npm audit fix` ou `npm update` sur les branches de référence.

## 7. Limites de l'analyse

- Aucun audit de vulnérabilités n'a été exécuté ; aucune affirmation « zéro vulnérabilité ».
- Aucune version transitive runtime-app n'a été résolue dans cet examen.
- Les images runner, versions exactes de Node, paquets système et navigateurs installés dans chaque run historique n'ont pas été reconstruits.
- La présence d'un lockfile ne prouve pas qu'un paquet est sûr ; elle améliore surtout la reproductibilité et la traçabilité.
- Aucune modification applicative ou workflow n'a été faite dans ce document.

## 8. Conclusion

**Écart concret confirmé :** le backend est verrouillé et installé avec `npm ci`, mais l'application runtime n'a pas de lockfile commité et est installée par `npm install` dans plusieurs workflows. C'est le premier correctif de chaîne d'approvisionnement à traiter, avant de chercher à mettre à jour des bibliothèques.

**Statut :** constat documenté ; correctifs à planifier dans une mission dédiée, sans toucher à la mission R5 en cours.
