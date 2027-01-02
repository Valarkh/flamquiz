# Décision de cadrage — fournisseur IA pour les tests Flam’Quiz

> Date : 2 janvier 2027. Note de pilotage technique et contractuel ; elle ne constitue pas un avis juridique.

## 1. Décision immédiate

**Ne pas activer Gemini Developer API dans le runtime de Flam’Quiz accessible aux enfants, même avec une facturation activée.** Les conditions supplémentaires Gemini API interdisent l'utilisation du service dans un site, une application ou un service dirigé vers des moins de 18 ans ou susceptible d'être consulté par eux. Le passage au palier payant ne lève pas cette restriction.

Le projet conserve l'adaptateur Gemini livré dans le backend comme capacité technique non activée. Aucune clé réelle n'a été saisie dans le dépôt, le frontend, Hostinger ou le chat ; aucun appel externe réel n'a été exécuté.

## 2. Séparer trois usages

| Usage | Position de travail |
|---|---|
| Essais techniques ponctuels, exécutés par un adulte dans AI Studio / environnement isolé, avec données synthétiques | À étudier sous le compte et les quotas applicables ; ne pas connecter le runtime enfant. |
| Préparation de contenus pédagogiques par un adulte, puis contrôle et intégration manuels dans le catalogue statique | Interprétation contractuelle à confirmer auprès de Google avant industrialisation ; ne pas envoyer de données d'enfants. |
| Génération à la demande dans l'application enfant, ou appels serveur déclenchés par un enfant | Non autorisé par les conditions Gemini API consultées ; ne pas activer. |

L'exception éventuelle pour un outil interne d'auteur n'est pas considérée comme acquise pour les contenus qui seraient ensuite livrés dans l'application. Demander une confirmation écrite à Google si cette chaîne de production doit reposer sur Gemini.

## 3. Palier gratuit Gemini : intérêt et limites

- Le palier gratuit existe pour certains modèles et projets éligibles ; il ne constitue pas un quota universel identique pour tous les modèles.
- Les limites sont spécifiques au modèle et peuvent inclure RPM (requêtes/minute), TPM (tokens/minute) et RPD (requêtes/jour). Les valeurs réellement applicables doivent être lues dans AI Studio / la page de limites du projet.
- Ne pas lier de compte de facturation pour les essais actuels. Aucun test de dépassement ne doit provoquer une activation payante implicite.
- Les conditions EEE distinguent l'utilisation interne de la mise à disposition d'un API Client aux utilisateurs de l'EEE, pour laquelle les services payants sont exigés. Cette règle régionale ne neutralise pas l'interdiction relative aux moins de 18 ans.
- Utiliser uniquement des images de test synthétiques ou non personnelles. Aucune photo d'enfant, identité, résultat scolaire nominatif ou donnée familiale ne doit être envoyée.

Sources Google à relire avant tout changement :
- Conditions supplémentaires Gemini API : https://ai.google.dev/gemini-api/terms
- Tarifs et paliers : https://ai.google.dev/gemini-api/docs/pricing
- Limites : https://ai.google.dev/gemini-api/docs/rate-limits
- Régions disponibles : https://ai.google.dev/gemini-api/docs/available-regions

## 4. Alternative fournisseur pour l'application enfant

OpenAI documente un parcours API pour les applications qui servent des mineurs, avec des obligations renforcées : contenus adaptés à l'âge, filtres, mécanismes de surveillance et de signalement, et assurance de l'âge lorsque nécessaire. Ce n'est pas une validation automatique de Flam’Quiz : il faut vérifier les conditions contractuelles, la conformité RGPD et les garanties adaptées à notre architecture avant toute intégration.

Points techniques et données à intégrer à l'évaluation :
- Les données envoyées à l'API OpenAI ne sont pas utilisées pour entraîner les modèles par défaut.
- Les journaux de surveillance des abus peuvent être conservés jusqu'à 30 jours par défaut.
- Les contrôles Zero Data Retention / Modified Abuse Monitoring sont soumis à approbation et à l'éligibilité des endpoints ; ils ne sont pas présumés disponibles.
- Les données personnelles d'enfants de moins de 13 ans ou n'ayant pas atteint l'âge applicable de consentement numérique ne doivent pas être traitées via les services OpenAI sans mise en place préalable du Zero Data Retention API exigé par la documentation.
- L'API est facturée séparément de ChatGPT. Ne pas présumer que l'abonnement ChatGPT Free ou la simple création d'une clé fournit un crédit API gratuit.

Sources OpenAI :
- Guide officiel applications de moins de 18 ans : https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance
- Contrôles de données : https://developers.openai.com/api/docs/guides/your-data
- Démarrage et facturation API : https://developers.openai.com/api/docs/quickstart
- Tarifs : https://developers.openai.com/api/docs/pricing

## 5. Option locale / open-weight

Évaluer en parallèle un modèle vision/langage déployé dans un environnement contrôlé. Cela peut éviter une facturation par requête et réduire les transferts à un fournisseur externe, mais ne signifie pas « gratuit » : calcul, stockage, maintenance, disponibilité et qualité coûtent des ressources. La compatibilité avec notre génération de quiz à partir d'images, la sortie JSON stricte et les performances sur le matériel disponible doivent être mesurées avant de retenir cette voie.


## 5.1 Présélection des modèles locaux (recherche documentaire du 2 janvier 2027)

**Candidat principal à benchmarker : Qwen3-VL 4B Instruct via Ollama.** C'est une présélection, pas un choix validé sur Flam’Quiz : le modèle prend des images en entrée, existe en tailles 2B/4B/8B, et la famille met l'accent sur la perception visuelle et l'OCR multilingue. Les poids Qwen3 sont annoncés sous Apache 2.0 dans le dépôt officiel Qwen3 ; vérifier tout de même la licence du checkpoint exact avant toute redistribution ou exploitation commerciale. Sources : https://ollama.com/library/qwen3-vl ; https://github.com/QwenLM/Qwen3

Ordre d'essai :
1. `qwen3-vl:4b-instruct` — compromis initial à tester pour français, compréhension de photo et génération de questions.
2. `qwen3-vl:2b` — témoin léger pour mesurer le compromis qualité/latence/mémoire.
3. `qwen3-vl:8b` — témoin qualité si le matériel le permet.
4. `LFM3-VL-2B` — candidat secondaire edge/on-device, mais sa propre fiche indique qu'il n'est pas recommandé pour le raisonnement complexe ; licence LFM Open License v1.0 à examiner séparément avant usage commercial.

Ollama documente les entrées image et la sortie structurée contrainte par JSON Schema via le champ `format`. Cela permet de tester un contrat strict plutôt que de faire confiance à une réponse JSON libre. Sources : https://docs.ollama.com/capabilities/structured-outputs ; https://docs.ollama.com/api/chat ; fiche modèle : https://huggingface.co/LiquidAI/LFM3-VL-2B

**Limite de la recherche :** aucune performance n'est encore mesurée sur le matériel du projet. Les tailles de paramètres ne suffisent pas à déterminer la RAM/VRAM, la vitesse ou la qualité. Aucun téléchargement ni lancement de modèle n'a été effectué.

## 5.2 Protocole de benchmark Flam’Quiz

Préparer un jeu de 30 images de test non personnelles, avec licence d'utilisation claire : objets/scènes simples, images avec plusieurs éléments, texte lisible/OCR, schémas/illustrations scolaires, image ambiguë ou de mauvaise qualité. Pour chaque image, un référentiel humain décrit les éléments réellement visibles, les notions scolaires possibles et les erreurs interdites.

Pour chaque modèle, utiliser exactement le même prompt, la même image, le même niveau scolaire, les mêmes paramètres et le même JSON Schema. Mesurer :
- fidélité visuelle : questions fondées sur ce qui est réellement visible, absence d'objets inventés ;
- exactitude disciplinaire et correction des réponses ;
- adéquation au niveau et au programme ;
- qualité des distracteurs et unicité de la bonne réponse ;
- conformité structurelle : exactement 8 questions, identifiants/champs/types attendus, validation Zod côté backend ;
- français, clarté, absence d'ambiguïté et répétitions ;
- latence médiane et p95, mémoire/RAM/VRAM maximale, taille téléchargée ;
- taux de rejet, de réparation et de génération réussie.

Seuils de présélection proposés, à valider avec les premiers résultats : 100 % de réponses conformes au schéma après validation backend ; zéro erreur factuelle ou correction erronée tolérée dans le corpus final ; au moins 90 % des propositions jugées exploitables avant retouche ; zéro hallucination visuelle majeure. Ces seuils ne remplacent jamais la validation humaine pédagogique.

Architecture d'essai : poste local adulte → Ollama lié à localhost uniquement → petit runner de benchmark isolé → validateur de schéma et règles Flam’Quiz → rapport JSON/Markdown. Ne pas exposer Ollama sur Internet, ne pas intégrer le modèle au frontend, ne pas utiliser de données d'enfants. L'inférence locale n'est pas gratuite au sens économique : électricité, matériel, temps, stockage et maintenance doivent être comptés.

## 5.3 Information matérielle requise avant exécution

Avant de télécharger un modèle, demander uniquement la configuration du PC qui servira aux essais : système d'exploitation, processeur, RAM installée, carte graphique et VRAM (ou absence de GPU dédié), espace disque libre. Ne pas lancer un modèle lourd à l'aveugle.

## 6. Garde-fous Flam’Quiz

1. Aucun secret fournisseur dans le navigateur, le dépôt, les artefacts de build frontend ou les journaux.
2. Aucune clé réelle dans GitHub ou le chat ; la clé Google déjà créée reste chez l'utilisateur jusqu'à une configuration backend explicitement approuvée.
3. Ne pas activer `AI_PROVIDER=gemini` sur un environnement accessible aux enfants.
4. Le pipeline d'auteur, s'il est autorisé, est réservé à un adulte et utilise des données synthétiques ; toute production est vérifiée (exactitude disciplinaire, niveau, huit questions, distracteurs, correction, conformité programme) puis validée humainement avant intégration.
5. Conserver un fournisseur interchangeable ; ne pas coder une dépendance Gemini dans le frontend ou le format pédagogique.
6. Mesurer les coûts/quota par génération réussie et appliquer des plafonds côté backend avant tout test fournisseur réel.
7. Toute activation en préproduction ou production exige un arbitrage séparé sur les conditions du fournisseur, le traitement des données, les coûts et le consentement.

## 7. Prochaines étapes

- [x] Confirmer la CI de l'adaptateur Gemini : run 53308735084, SUCCESS sur le SHA exact `1a86859c7dbf87d7b7ee943cc7555f204bca16e5`. Cette CI valide le code et les tests, pas un appel réel à Google.
- [x] Documenter la séparation entre essai interne et runtime enfant.
- [ ] Demander à Google une confirmation écrite sur l'utilisation interne de l'API pour préparer des contenus qui pourraient ensuite être distribués dans une application enfant.
- [ ] Compléter la comparaison technique d'un fournisseur autorisé pour le runtime enfant, avec conformité mineurs, traitement UE, rétention, prix et qualité vision/JSON.
- [ ] Relever la configuration matérielle du poste de benchmark, puis tester Qwen3-VL 4B Instruct en premier ; comparer 2B/8B et LFM3-VL-2B si les ressources le permettent, sur le protocole défini en sections 5.1–5.3.
- [ ] N'activer aucune clé ni facturation sans décision explicite et sans levée des points contractuels.

## 8. État des opérations

Aucune modification de compte Google, aucune activation de facturation, aucun secret configuré, aucun appel Gemini réel, aucun site Hostinger créé et aucun déploiement. La boutique e-commerce existante, `main` et `preserved/` restent hors périmètre et intacts.
