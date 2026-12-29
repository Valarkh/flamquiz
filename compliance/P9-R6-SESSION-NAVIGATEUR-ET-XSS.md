# P9-R6 — Session navigateur, stockage des jetons et protection contre les scripts injectés

**Baseline :** `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Portée :** lecture statique de `runtime/src/supabase-auth.js`, `runtime/src/runtime.js`, `runtime-app/src/main.js`, `runtime-app/public/legacy/index.html` et `_headers`. Le résidu de token local avait également été observé dans les tests de suppression P9-R3.
**Aucun jeton réel n'a été lu ni reproduit.**

## 1. Session persistante dans le navigateur

Le client Supabase est créé avec :
- `persistSession: true` ;
- `autoRefreshToken: true` ;
- `detectSessionInUrl: true`.

Le runtime appelle `createSupabaseAuth` sans fournir d'adaptateur `storage`. Le SDK choisit donc son stockage navigateur par défaut ; le test P9-R3 a effectivement observé un token/session Auth résiduel dans le stockage local après le scénario d'effacement.

Le client API lit le `access_token` depuis `auth.getSession()` puis l'envoie dans l'en-tête `Authorization: Bearer`. Il ne le place pas dans l'URL et utilise `credentials: omit`, `cache: no-store` et `redirect: error`.

**Conséquence de sécurité :** un script exécuté dans l'origine de l'application peut potentiellement accéder à la session persistée ou agir au nom de l'utilisateur via le runtime. Le stockage navigateur persistant est pratique pour la reprise, mais il n'offre pas l'isolation d'un cookie HttpOnly. Le chiffrement local avec une clé accessible au même JavaScript ne supprimerait pas ce risque XSS.

## 2. Surface de script observée

La page legacy contient un très grand document HTML avec script applicatif inline et des comportements dynamiques. Le fichier racine `_headers` suivi dans le dépôt ne définit pas de CSP. L'hébergeur peut ajouter des en-têtes non visibles dans Git ; leur présence effective n'a pas été vérifiée.

Une CSP stricte peut être difficile à appliquer immédiatement à la page legacy en raison de ses scripts inline et styles inline. Il ne faut pas ajouter `unsafe-inline` comme solution permanente sans plan de réduction de cette surface.

## 3. Mesures recommandées

### Priorité avant exposition réelle
1. Éliminer les sinks DOM dangereux pour les données distantes : conserver `textContent` et les templates échappés ; interdire l'injection HTML à partir des réponses API, noms, contenus de quiz ou données enfant.
2. Auditer les dépendances et la chaîne de build ; verrouiller les versions, scanner les vulnérabilités et limiter les scripts tiers.
3. Définir une CSP adaptée au build réel, d'abord en mode report-only sur préproduction, puis enforcement après correction des violations.
4. Sortir progressivement les scripts inline de la page legacy ou les autoriser par hashes/nonces strictement maîtrisés ; ne pas autoriser globalement `unsafe-eval` ou `unsafe-inline` pour contourner les blocages.
5. Ajouter `frame-ancestors` pour limiter l'intégration dans des sites tiers, en conservant uniquement l'iframe same-origin nécessaire au jeu.
6. Ajouter `Referrer-Policy` et `Permissions-Policy` minimales ; n'autoriser caméra/microphone que si un besoin produit existe et après validation explicite.
7. Vérifier HSTS sur le domaine de préproduction quand tout le domaine et ses sous-domaines sont correctement servis en HTTPS.

### Session et effacement
- Maintenir une liste d'états explicites : session active, session révoquée, effacement demandé/en cours/confirmé.
- À la déconnexion et après confirmation serveur d'effacement, retirer la session et ses caches associés ; ne pas retirer les données d'une autre famille.
- Tester l'effacement avec plusieurs onglets ouverts, un refresh token actif, une session expirée et une réponse réseau perdue.
- Ne pas considérer le simple nettoyage local comme une révocation : le serveur doit invalider la session/appareil et refuser les anciens tokens.
- Vérifier les scénarios de reprise OAuth, car `detectSessionInUrl: true` peut traiter des informations de session présentes dans l'URL de retour. Ne jamais journaliser l'URL complète de callback.

## 4. Tests de sécurité à ajouter

1. Test XSS canari dans pseudonyme, nom de famille d'espace, titre, question, explication, document et message d'erreur : aucune exécution script.
2. Scanner les usages de `innerHTML`, `insertAdjacentHTML`, `document.write`, attributs événementiels et URL `javascript:` ; revue manuelle des usages conservés.
3. Vérifier les en-têtes CSP, frame-ancestors, Referrer-Policy, Permissions-Policy et HSTS réellement servis.
4. Tester CSP report-only sur tous les parcours : découverte, invité, quiz, session, parent, OAuth et mode hors ligne.
5. Vérifier qu'un ancien access token et refresh token ne permettent plus aucune opération après révocation/effacement.
6. Tester les onglets multiples et la fermeture/reconnexion pendant le nettoyage.
7. Vérifier que les URLs de callback OAuth ne sont ni copiées dans des logs ni conservées dans l'historique applicatif au-delà du nécessaire.

## 5. Limites et décisions non prises

- Le choix d'une session SPA persistée versus une architecture BFF avec cookie HttpOnly est une décision d'architecture à instruire, pas un changement à imposer à R5.
- Un cookie HttpOnly/SameSite exige un backend de session et une protection CSRF adaptée ; ce n'est pas une substitution triviale.
- Une CSP finale doit être dérivée des ressources nécessaires réellement mesurées, pas d'une liste permissive de domaines.
- Aucun test de pénétration, audit XSS exhaustif, en-tête effectif d'hébergeur ou configuration OAuth Google réelle n'a été réalisé.

**Statut :** persistance de session et token bearer côté navigateur observés ; protections HTTP client favorables ; stratégie CSP et architecture de stockage de session à décider/valider. Aucun code runtime modifié.


## 6. Revue statique complémentaire des sinks HTML

Une lecture ciblée de `runtime-app/src/main.js` et du script legacy `runtime-app/public/legacy/index.html` a précisé le risque :

- Dans `main.js`, le rendu principal passe par `shell(content)` qui utilise `app.innerHTML`. Les valeurs dynamiques visibles dans les parcours relus (message, pseudonyme, e-mail, identifiant d'intention, titre de quiz) sont interpolées via `escapeText`; les données de profil/progression injectées après rendu passent majoritairement par `textContent` et les API DOM.
- Les deux affectations de texte vide dans les listes de profils utilisent une chaîne HTML statique.
- Dans le script legacy, les occurrences `innerHTML`/ `insertAdjacentHTML` repérées servent principalement à des fragments SVG/HTML constants. Les valeurs dynamiques observées dans ces fragments sont des nombres de combo/étoiles ou des constantes de palette/chemins d'illustrations, pas des contenus de profil ou de quiz.
- Le jeu legacy utilise aussi des fonctions de création DOM et `textContent` pour afficher les noms/questions/réponses dans les zones relues.

**Conclusion prudente :** cette lecture ciblée n'a pas révélé de flux évident où un pseudonyme, titre ou contenu de quiz distant est directement concaténé dans un sink HTML non échappé. Ce n'est pas un audit XSS exhaustif : le fichier legacy est un grand script monolithique, les dépendances transitives et les comportements runtime ne sont pas couverts, et les templates doivent être retestés avec des charges canaris.

Les tests canaris de toutes les propriétés contrôlables (profil, contenu pédagogique, erreur, données restaurées, message parent/iframe) restent obligatoires avant de conclure.
