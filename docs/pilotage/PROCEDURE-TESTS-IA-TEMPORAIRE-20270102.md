# Procédure historique — fournisseur IA temporaire pour les tests Flam’Quiz

> **Mise à jour du 2 janvier 2027 — décision remplacée :** la décision fournisseur a été prise en faveur de Mistral. Les passages historiques ci-dessous qui désignent OpenAI/GPT-6 Luna comme candidat temporaire sont conservés comme trace de la phase précédente et ne constituent plus la configuration cible. La décision active, le modèle de départ, l'endpoint UE et les réserves sont décrits dans [DECISION-FOURNISSEUR-IA-MISTRAL-20270102.md](DECISION-FOURNISSEUR-IA-MISTRAL-20270102.md). Pour les essais actuels, utiliser uniquement l'adaptateur Mistral ajouté sur la branche `feat/ai-mistral-primary-20270102`, avec des données synthétiques et sans PAYG.

> Date : 2 janvier 2027. Procédure de développement interne ; ce document ne valide aucun fournisseur pour une bêta externe ou une publication publique.

## 1. Décision de travail

Ne pas attendre le choix définitif du fournisseur IA pour tester le parcours de génération. Le backend de la branche M201 dispose déjà d'un adaptateur interchangeable pour `openai`, `anthropic` et `gemini` dans `backend/src/ai.js`. Le serveur transmet sa configuration depuis les variables d'environnement à `createApp`; la clé reste côté backend.

**Candidat temporaire recommandé pour le premier essai réel : OpenAI API avec `gpt-6-luna`**, dans un environnement local fermé, utilisé uniquement par un adulte et avec des données synthétiques. Ce choix est un choix de test technique, pas le fournisseur final. OpenAI API est facturée séparément de ChatGPT ; ne pas présumer d'un crédit gratuit.

Pourquoi ce candidat pour le test :
- l'adaptateur existant sait envoyer du texte et des images à l'API Chat Completions ;
- GPT-6 Luna accepte texte + images, Chat Completions et sorties structurées ; le code fixe explicitement `reasoning_effort: 'none'` pour conserver le paramètre de température `0.2` déjà utilisé par Flam’Quiz ;
- il demande une réponse JSON, puis le backend applique sa propre validation stricte du quiz ;
- la documentation OpenAI confirme la prise en charge des images en entrée et recommande Structured Outputs quand le modèle et le schéma le permettent ;
- le fournisseur pourra être remplacé par simple changement de configuration, sans changement du contrat métier Flam’Quiz.

Références techniques à reconsulter au moment de l'essai :
- Vision / images : https://developers.openai.com/api/docs/guides/images-vision
- Sorties structurées : https://developers.openai.com/api/docs/guides/structured-outputs
- Données API : https://developers.openai.com/api/docs/guides/your-data
- Guide applications de moins de 18 ans : https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance
- Tarifs : https://developers.openai.com/api/docs/pricing

## 2. Périmètre strict des essais

Autorisé pour cette phase :
- opérateur et testeurs adultes uniquement ;
- backend local, lié à `127.0.0.1`, non exposé à Internet ;
- comptes, profils, leçons, prompts et images synthétiques ou sous licence ;
- essais fonctionnels de génération de quiz à partir d'images, de réponses invalides, de timeouts, de quotas et de reprise ;
- aucune donnée personnelle réelle d'enfant, photo réelle d'enfant, identité, résultat scolaire nominatif ou donnée familiale.

Interdit dans cette phase :
- connecter l'API au parcours enfant ou à un environnement public ;
- utiliser la clé dans le navigateur, Vite, un fichier suivi par Git, une issue, un rapport ou un log ;
- utiliser des données réelles de familles ;
- interpréter le succès du test comme une validation de conformité, de sécurité pédagogique ou de fournisseur final.

Si un fournisseur interdit le scénario précis d'essai, ne pas l'utiliser. La catégorie temporaire ne neutralise pas les conditions contractuelles du fournisseur.

## 3. Configuration backend

Variables prises en charge par le serveur M201 :
- `AI_PROVIDER=openai`
- `AI_MODEL=gpt-6-luna` (modèle temporaire recommandé pour cette campagne)
- `AI_API_KEY` : secret API, uniquement dans l'environnement du processus backend ;
- `AI_MODEL` : identifiant explicite d'un modèle disponible avec entrée image ;
- `AI_BASE_URL` : facultatif, laisser vide pour l'endpoint par défaut ;
- `AI_MAX_CONCURRENT=1` : une génération simultanée par profil ;
- `AI_QUOTA_LIMIT=2` (facultatif) : quota technique temporaire de deux générations pour chaque profil de test, à ajuster pour le scénario.

Le quota Flam’Quiz est une limite d'unités par profil, **pas un plafond monétaire fournisseur**. Avant tout appel réel, créer/configurer un projet API distinct dédié aux essais et fixer le budget/les alertes de dépenses disponibles dans la console du fournisseur. Si aucun contrôle de dépense adapté n'est disponible, ne pas lancer de test réel avant d'avoir défini une limite opérationnelle et un suivi des consommations.

GPT-6 Luna est facturé à l'usage, pas d'offre Free disponible pour ce modèle. Tarif standard documenté au moment de la rédaction : 0,10 USD / million de tokens en entrée et 0,50 USD / million de tokens en sortie ; les images entrent dans le calcul des tokens d'entrée. Le coût réel dépend de la taille des images, du prompt et de la réponse ; le relevé d'usage du fournisseur fait foi. Une résidence de données UE est disponible sur les traitements Standard, sous réserve de configuration/éligibilité du projet ; ne pas supposer qu'elle est activée par défaut.

Ne pas mettre de vraie valeur de clé dans un exemple, une commande copiée dans un historique partagé ou un fichier de configuration committé. Injecter le secret depuis le gestionnaire de secrets local ou l'environnement privé de la session.

## 4. Exécution de la campagne

1. Vérifier que le serveur écoute uniquement sur `127.0.0.1` et que le frontend de test pointe vers ce backend local.
2. Démarrer avec des variables dédiées à la session de test ; vérifier au démarrage que le fournisseur et le modèle sont configurés sans afficher la clé.
3. Utiliser uniquement des comptes et profils synthétiques réservés aux essais adultes.
4. Exécuter un petit lot contrôlé : une génération valide avec image, une image illisible, une réponse JSON invalide simulée, un timeout simulé, un dépassement de quota et une reprise explicite après échec certain.
5. Contrôler que le registre ne conserve ni prompt, ni image, ni réponse brute fournisseur ; vérifier les seuls compteurs techniques et statuts attendus.
6. Arrêter le serveur et désactiver les variables fournisseur à la fin de la campagne.

Les tests automatisés doivent continuer à utiliser l'injection `generateQuiz` / les mocks ; la CI ne doit jamais dépendre d'une clé ou d'un appel API réel.

## 5. Critères de réussite

- le parcours réel peut produire un quiz à partir d'une image synthétique ;
- toutes les sorties passent les validateurs backend existants (structure, nombre de questions permis, réponses, choix, classification et contrat de publication) ;
- les erreurs réseau, limites fournisseur, timeout et réponse incomplète deviennent des erreurs canoniques sans fuite du corps fournisseur ou de secrets ;
- les quotas et l'idempotence existants restent cohérents ;
- aucun secret, prompt, image ou réponse brute n'est présent dans Git, les journaux ou les artefacts ;
- le mode mock et la CI restent indépendants du fournisseur.

Une génération réussie ne valide pas la qualité pédagogique : chaque quiz de test reste à contrôler humainement.

## 6. Sortie et remplacement

À la fin de cette campagne, enregistrer le modèle exact, la date, les paramètres, les mesures de latence, les taux de rejet et les coûts observés. Conserver les réserves dans REG-08. Avant bêta externe ou publication, remplacer le candidat temporaire ou documenter une nouvelle décision de validation pour le fournisseur et le périmètre concernés.

## 7. État au moment de la rédaction

- Adaptateurs fournisseur déjà présents dans le backend M201 ; aucune nouvelle dépendance logicielle n'est requise pour le premier essai OpenAI.
- Aucun compte API OpenAI ni secret OpenAI n'a été configuré par cette procédure.
- Aucune clé Google existante n'a été utilisée ; Gemini reste hors runtime enfant. GPT-6 Luna est uniquement présélectionné pour un test adulte local, sans activation effective.
- Aucun appel réel, coût, changement de compte, déploiement ou modification Hostinger n'a été effectué.
- `main`, `preserved/` et le site e-commerce Hostinger restent hors périmètre.


## Mesure du coût réel par génération (mise à jour du 2 janvier 2027)

### Ce qui est déjà mesuré dans le backend

Le registre M178 conserve les compteurs `input_tokens` et `output_tokens` retournés par le fournisseur pour les générations réussies. Les métriques exposent actuellement le coût comme `not_measured` : aucun tarif fournisseur n'est configuré et aucune facture API n'a été rapprochée. Les tentatives interrompues ou rejetées peuvent être facturées même si aucun quiz n'est publié ; elles ne doivent donc pas être considérées comme gratuites.

### Barème de référence

Pour GPT-6 Luna, traitement Standard et contexte court, la page officielle de tarification indique :
- entrée : 0,10 USD par million de tokens ;
- entrée mise en cache : 0,01 USD par million ;
- sortie : 0,50 USD par million.

Les tarifs peuvent changer. Le relevé d'usage et la facture du projet API prévalent sur toute estimation locale. Une option de traitement régional peut appliquer une majoration ; elle devra être intégrée si elle est activée.

Formule de base, sans cache :
`coût USD = (tokens entrée × 0,10 + tokens sortie × 0,50) / 1 000 000`

### Fourchette provisoire de planification

Hypothèse de travail pour un quiz de huit questions à partir d'une leçon photographiée :
- entrée totale, consignes + images : 4 000 à 14 000 tokens ;
- sortie : 2 000 à 4 000 tokens.

Cela donne environ **0,0014 à 0,0034 USD par quiz** au tarif Standard, hors cache, taxes et éventuelle majoration régionale. Une enveloppe provisoire de **0,005 USD par génération** reste donc une marge de planification, pas un coût observé ni un plafond fournisseur.

### Campagne de mesure obligatoire avant arbitrage économique

1. Utiliser 30 images de leçons synthétiques, sans données personnelles.
2. Pour chaque génération, relever modèle exact, tokens d'entrée/sortie, durée, nombre de questions publiées, nombre d'appels et état final.
3. Calculer le coût estimé de chaque appel à partir du barème daté ; distinguer génération réussie, refus, erreur, timeout et issue inconnue.
4. Comparer les totaux estimés avec le tableau d'usage et la facturation du projet API.
5. Rapporter moyenne, médiane, p95, maximum, coût par quiz publié et coût par question publiée.
6. Refaire le calcul si le modèle, le barème, le mode de traitement ou la taille des images change.

Ne pas multiplier seulement le coût des générations réussies pour estimer le budget : inclure les appels échoués ou incertains susceptibles d'avoir été facturés. Ne pas confondre quota pédagogique Flam'Quiz et limite de dépenses du fournisseur.

Référence tarifaire officielle : https://developers.openai.com/api/docs/pricing
