# P9-R6 — Observabilité minimale et protection des données en transit

**Baseline examinée :** `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Nature :** analyse statique ciblée ; aucune infrastructure hébergée ni aucun journal de production inspecté.  
**Dépendance :** recommandations à revalider après intégration de R5.

## 1. Constat précis : route de génération IA

Dans `backend/src/app.js`, la route `POST /profiles/:id/ai/quiz` effectue actuellement :

1. `readJson(req, 18 * 1024 * 1024)` ;
2. puis `authenticator.authorize(req, profileId)` ;
3. puis l'orchestration de génération.

Le lecteur `readJson` accumule les chunks dans un tableau, concatène le corps et parse le JSON. La limite 18 MiB est donc appliquée pendant la lecture, mais **l'identité, la session, l'appareil et l'accès au profil ne sont vérifiés qu'après réception et parsing du corps complet**.

C'est une faiblesse de minimisation et de résistance aux abus, même si aucune écriture métier ni aucun appel fournisseur n'a lieu avant l'autorisation. Un client non autorisé peut forcer le serveur à recevoir et bufferiser un gros payload avant d'être refusé.

### Exigence de correction proposée

- Vérifier d'abord les en-têtes minimaux et la taille annoncée lorsqu'elle est présente ; refuser tôt les types de contenu non attendus.
- Authentifier et autoriser la session/appareil/profil avant de consommer le corps volumineux.
- Lire ensuite le corps avec une limite stricte sur les octets réellement reçus, indépendamment de `Content-Length`.
- Garder le contrôle de session/appareil dans la transaction de réservation et de mutation : une autorisation préliminaire ne doit pas devenir un ticket durable si la session est révoquée pendant la lecture.
- Configurer aussi une limite et un timeout au niveau ingress/reverse proxy/hébergeur. La limite du handler Node ne protège pas les couches en amont.
- Éviter la décompression automatique non bornée ; si compression acceptée, borner le corps décompressé et le ratio.
- Tester transfert lent, corps tronqué, taille annoncée mensongère, chunked, abandon client, JSON invalide, session révoquée pendant lecture et profil supprimé pendant lecture.

Cette modification doit rester compatible avec l'annulation M168 : le signal client n'est pertinent qu'après l'autorisation et au moment de l'appel fournisseur ; une génération déjà expédiée ne peut pas être réputée annulée par le simple abandon HTTP.

## 2. Contrôles HTTP déjà présents

Dans `backend/src/http.js` :
- réponses JSON avec `Cache-Control: no-store` ;
- `X-Content-Type-Options: nosniff` ;
- erreurs internes renvoyées avec un message générique ;
- erreurs métier normalisées, sans corps brut fournisseur dans la réponse.

Dans `runtime/src/api-client.js` :
- `credentials: omit`, `cache: no-store`, `redirect: error` ;
- token bearer et identifiant appareil envoyés dans les en-têtes ;
- pas de token dans l'URL de l'API dans le code examiné.

Ces protections sont positives mais ne décrivent pas les logs produits par le reverse proxy, le serveur d'hébergement, la plateforme, Supabase ou le fournisseur IA.

## 3. Observabilité observée

Dans `backend/src/app.js` :
- compteurs en mémoire `requests`, `completions`, `errors` ;
- route `GET /health` renvoie ces compteurs.

Dans le périmètre examiné, aucun logger applicatif structuré n'a été identifié. Il serait incorrect d'en déduire qu'aucun log n'existe en production : la plateforme d'exécution et les proxies peuvent journaliser les requêtes indépendamment du code.

Le endpoint de santé expose actuellement des compteurs globaux à tout appelant qui atteint la route. Ils ne contiennent pas de données enfant, mais révèlent une activité opérationnelle. À arbitrer : séparer un health check public minimal (vivacité) d'une métrique interne protégée, ou supprimer les compteurs de la réponse publique.

## 4. Contrat de journalisation recommandé

### Autorisé au strict nécessaire
- identifiant de requête aléatoire non dérivé d'un compte ;
- horodatage, durée, route normalisée (sans identifiant de profil dans le chemin), méthode ;
- code HTTP et code d'erreur canonique ;
- taille du corps en tranche, jamais le contenu ;
- résultat technique agrégé (succès/échec/timeout) ;
- version applicative et environnement.

### Interdit dans les logs ordinaires
- bearer/JWT, cookies, clés, secrets, URL signées ;
- photo, data URL, octets ou empreinte réutilisable de photo ;
- prompt, réponse IA brute, contenu de quiz, choix, réponses ou explications ;
- pseudonyme/prénom, e-mail, nom de famille, classe ;
- payload complet d'outbox, snapshot ou document de profil ;
- identifiants stables de compte, famille, profil ou appareil, sauf nécessité de sécurité explicitement cadrée et avec accès restreint.

Un hash de photo n'est pas automatiquement anonyme : il peut permettre la corrélation ou la reconnaissance d'un même fichier. Ne pas le journaliser par défaut. Les traces de sécurité anti-abus doivent avoir un but, un accès et une politique de conservation distincts des métriques pédagogiques.

## 5. Contrôles à automatiser

1. Tests unitaires de sanitisation des champs et de normalisation des routes.
2. Tests canaris : envoyer des marqueurs distinctifs dans prompt, image, token, e-mail et pseudo ; vérifier qu'ils n'apparaissent dans aucune sortie de logs applicatifs ou de diagnostic contrôlée.
3. Vérifier qu'une requête non autorisée de génération est refusée avant lecture du corps et avant appel fournisseur.
4. Vérifier les limites de corps en streaming et la fermeture propre de la connexion.
5. Vérifier que `/health` ne révèle aucune donnée de compte ou d'activité individuelle ; tester le comportement choisi pour les métriques globales.
6. Tester qu'aucun corps de réponse fournisseur, en-tête d'autorisation ou URL contenant un secret ne remonte dans les erreurs.
7. Vérifier les logs réels de l'ingress et de la plateforme dans l'environnement de préproduction : l'analyse du seul code applicatif ne suffit pas.

## 6. Priorité et statut

- **P0 avant génération réelle/public :** autoriser avant buffering du corps IA ; limiter ingress ; vérifier les journaux de plateforme et les réglages de logs fournisseurs.
- **P1 avant tests externes avec données réelles :** tests canaris de non-fuite, health minimal, politique documentée des traces sécurité.
- **P2 exploitation :** métriques agrégées, alertes disponibilité/coût, procédures d'incident et revue périodique des accès.

Aucune durée de conservation n'est proposée ici : elle dépend des finalités, du cadre juridique et des contrats réels. Aucun changement de code applicatif n'est effectué dans cette étude.
