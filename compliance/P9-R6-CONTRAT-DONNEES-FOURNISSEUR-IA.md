# P9-R6 — Contrat réel des données transmises au fournisseur IA

**Baseline examinée :** `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Portée :** lecture statique du parcours navigateur, du runtime, de l'orchestrateur M168 et du client fournisseur. Aucun appel à un fournisseur réel, aucune donnée réelle, aucun secret réel.
**Statut :** cartographie technique ; aucun prestataire n'est approuvé.

## 1. Parcours observé

Le parcours de création du quiz dans `runtime-app/public/legacy/index.html` :
1. reçoit une ou plusieurs photos choisies par l'utilisateur ;
2. appelle `sanitizeImage(file)` dans le navigateur, qui réencode la photo en JPEG ;
3. construit un prompt en français qui inclut le niveau scolaire choisi ;
4. transmet prompt, images et niveau au runtime ;
5. le runtime ajoute le jeton de session et l'identifiant d'appareil à la requête vers le backend ;
6. le backend vérifie le profil, valide les images, réserve l'opération et appelle le fournisseur configuré.

Le prompt actuellement construit par l'interface demande explicitement « une leçon d'un élève de [niveau] » et « 8 questions ». Le nombre de questions devra suivre la décision produit plus récente : huit n'est pas une règle absolue ; la quantité doit dépendre du contenu exploitable et de la fiabilité des questions.

## 2. Données effectivement envoyées au fournisseur

Dans `backend/src/ai.js`, le corps fournisseur contient :

| Élément | Anthropic | OpenAI | Observation |
|---|---|---|---|
| Prompt utilisateur | Oui | Oui | Texte reçu du client, limite 12 000 caractères |
| Images | Oui, base64 | Oui, data URL base64 | Jusqu'à 3 images ; jusqu'à 4 MiB chacune dans le parseur |
| Instruction système | Oui | Oui | Instruction pédagogique statique en français |
| Identifiant de génération | Non | Non | Conservé côté Flam'Quiz pour idempotence |
| Identifiant famille/profil | Non | Non | Pas dans le corps construit par ce module |
| Adresse e-mail / identité Auth | Non | Non | Pas dans le corps construit par ce module |
| Niveau scolaire séparé | Non | Non | Présent dans le prompt courant ; niveau autoritaire conservé côté serveur |
| Chapitre | Non | Non | Utilisé après génération pour publier le quiz |
| Jeton fournisseur | En-tête API key | En-tête Bearer | Secret backend, jamais à exposer au client |
| Compteurs d'usage | Réponse fournisseur lue | Réponse fournisseur lue | Les compteurs de tokens peuvent être persistés dans M168 |

Le fournisseur reçoit donc nécessairement les photos et le texte du prompt. Il voit également les métadonnées réseau de la connexion, selon son infrastructure. Les données de réseau, journaux, filtres de sécurité, caches et accès support ne peuvent pas être déduits du seul code client.

## 3. Risque identifié : prompt libre fourni par le client

La route accepte `body.prompt` comme chaîne libre jusqu'à 12 000 caractères. Elle le valide en longueur et le transmet au fournisseur après validation de session et de profil, mais ne reconstruit pas le prompt depuis un modèle serveur fermé.

Le parcours normal écrit un prompt standard. Un client modifié ou un appel API direct peut toutefois soumettre un autre texte, qui sera transmis au fournisseur. Il pourrait contenir par accident un prénom, une adresse e-mail, des informations de santé, des éléments familiaux ou toute autre donnée que l'interface normale ne demande pas.

**Exigence proposée :**
- ne pas accepter de prompt arbitraire pour la génération photo en production ;
- construire côté serveur les instructions système et le prompt utilisateur à partir de paramètres autorisés et bornés ;
- transmettre seulement le niveau autoritaire, la langue et les paramètres pédagogiques strictement nécessaires ;
- ne pas ajouter de prénom, identifiant de profil, classe libre, historique, réponse précédente ou contenu de compte ;
- si une instruction pédagogique libre est un jour souhaitée, définir une fonctionnalité distincte, facultative, avec une limite et un contrôle de données personnelles ;
- conserver le prompt final uniquement en mémoire le temps de l'appel ; ne pas le journaliser ni le persister.

Le prompt actuel contient aussi une consigne « exactement 8 questions » : la future version doit être alignée sur la génération adaptative validée, sans compléter artificiellement un quiz.

## 4. Configuration et destination fournisseur

`backend/src/server.js` lit `AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL` et les identifiants fournisseur dans l'environnement backend. `backend/src/ai.js` utilise les URL Anthropic/OpenAI par défaut, mais accepte une `baseUrl` configurée.

La configuration réelle d'hébergement n'a pas été inspectée. Avant activation :
- imposer HTTPS pour toute destination distante ;
- valider strictement le fournisseur et le hostname autorisé, plutôt que faire confiance à une URL arbitraire ;
- refuser redirections ou destinations inattendues ;
- empêcher qu'une configuration erronée envoie photos et prompts vers un endpoint tiers non approuvé ;
- séparer les clés par environnement et garder les secrets exclusivement côté backend ;
- journaliser le fournisseur et la version de configuration sans enregistrer le contenu transmis.

Cette validation doit être faite au démarrage et testée avec des destinations invalides ; elle ne doit pas reposer sur une valeur contrôlée par le navigateur.

## 5. Données conservées par Flam'Quiz après l'appel

Le registre M168 `ai_generations` conserve une empreinte de requête, des états, des horodatages, des références au quiz, des compteurs de tokens et des métadonnées techniques. Il ne conserve pas le prompt brut, les images ou la réponse brute fournisseur.

L'empreinte SHA-256 est calculée à partir du prompt, du niveau autoritaire et des empreintes des images. Elle reste liée à la famille et au profil ; ce n'est pas une anonymisation.

Le quiz validé et publié est ensuite conservé comme contenu pédagogique dans les tables/documents du profil. C'est une finalité distincte de la transmission temporaire des images au fournisseur.

## 6. Contrôles et tests à ajouter

1. Test du corps HTTP sortant vers un fournisseur simulé : seuls prompt serveur autorisé, images canoniques et paramètres techniques attendus.
2. Test avec prompt contenant des marqueurs de données personnelles : l'API refuse ou les retire avant tout appel fournisseur.
3. Test d'appel direct backend avec prompt libre et niveau incohérent : aucun contenu non autorisé ne doit partir au fournisseur.
4. Test canari : aucun identifiant famille/profil, e-mail, JWT, PIN ou génération dans les en-têtes/corps fournisseur.
5. Test de destination : URL non HTTPS, hostname non autorisé, redirection et URL malformée refusés avant tout transfert.
6. Test d'échec de validation : aucun débit de quota, aucun appel fournisseur et aucun stockage du prompt/image.
7. Test d'annulation/timeout : l'état `outcome_unknown` ne provoque pas de nouvel envoi aveugle ; pas de double génération.
8. Test des formats photo : le fournisseur simulé ne reçoit que les octets canonisés après sanitation serveur, selon le lot dédié.
9. Inspection contractuelle du fournisseur choisi : réutilisation, entraînement, logs, filtres, support, pays, sous-traitants, suppression, sauvegardes et notification d'incident.

## 7. Décisions et statuts

- **Déjà implémenté :** absence d'identifiants de profil/famille/génération dans le corps fournisseur construit par M168 ; secret fournisseur conservé côté backend ; prompt et images non persistés dans le registre IA.
- **Déjà démontré :** le code transmet le prompt client et les images reçues au fournisseur configuré ; le corps contient les champs indiqués dans la matrice.
- **À corriger avant données réelles :** prompt libre contrôlé côté serveur, validation stricte de destination, sanitation photo côté serveur.
- **À vérifier contractuellement :** rétention fournisseur, entraînement, journaux, accès humains, sous-traitants, transferts, sauvegardes et effacement.
- **Non décidé :** fournisseur final, modèle, région, contrat, durées et paramètres de rétention.
- **Interdit à ce stade :** données réelles d'enfants, activation fournisseur distant, dépenses ou secrets réels sans validation explicite.

Ce document complète `P9-GRILLE-QUALIFICATION-PRESTATAIRE-IA.md` et ne l'approuve ni ne le remplace.
