# P9-R6 — Comparaison documentaire OpenAI API / Anthropic API : conservation et garanties

**Consultation :** 29 décembre 2026.  
**Contexte code :** la baseline R4 supporte `POST /v1/chat/completions` OpenAI et `POST /v1/messages` Anthropic ; aucun fournisseur réel n'est activé ou approuvé.
**Statut :** comparaison de documentation publique, pas une validation contractuelle ni une recommandation finale.

## 1. Résumé comparatif des garanties publiées

| Sujet | OpenAI API | Anthropic Claude API |
|---|---|---|
| Entraînement par défaut | Les données API ne sont pas utilisées pour entraîner/améliorer les modèles, sauf opt-in explicite | Les prompts/sorties des clients commerciaux/API ne sont pas utilisés pour l'entraînement sans permission expresse |
| Conservation standard du contenu | Logs de surveillance des abus jusqu'à 30 jours par défaut ; ils peuvent contenir prompts, réponses et métadonnées dérivées | Le contenu prompt/réponse n'est pas conservé par défaut au repos pour les fonctionnalités qui n'en ont pas besoin ; exception des Covered Models et cas de sécurité/légaux |
| ZDR | Soumis à approbation préalable et conditions supplémentaires ; disponibilité et limites par endpoint | ZDR soumis à arrangement/éligibilité de l'organisation ; modèles et fonctionnalités ont des règles distinctes |
| Cas de conservation prolongée | Exceptions légales/sécurité et limites propres à certaines fonctionnalités | Contenus signalés par les systèmes Trust & Safety peuvent être conservés jusqu'à 2 ans selon la documentation actuelle |
| DPA | DPA en vigueur depuis le 1er janvier 2026 ; client EEE contracte en principe avec OpenAI Ireland Ltd. | DPA commercial publié ; version et entité contractante à confirmer dans le contrat réellement accepté |
| Sous-traitants | Liste de sous-traitants et notification des changements ; délai d'objection contractuel à examiner | Liste de sous-traitants et documents contractuels à examiner dans le Trust Center |

Sources officielles :
- OpenAI — API data controls : https://developers.openai.com/api/docs/guides/your-data
- OpenAI — Services Agreement : https://openai.com/policies/services-agreement/
- OpenAI — DPA : https://openai.com/en-GB/policies/data-processing-addendum/
- Anthropic — API and data retention : https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
- Anthropic — Commercial Legal Center : https://www.anthropic.com/legal
- Anthropic — Trust Center : https://trust.anthropic.com/

## 2. Point technique précis dans l'intégration Flam'Quiz

Dans `backend/src/ai.js` :
- OpenAI : `POST /v1/chat/completions`, corps JSON avec `model`, `temperature`, `response_format` et `messages`. Le code n'envoie actuellement pas explicitement `store: false`.
- Anthropic : `POST /v1/messages`, corps avec `model`, `max_tokens`, `system` et `messages`.

### OpenAI

La documentation indique que :
- les journaux d'abus peuvent contenir le contenu des requêtes/réponses et sont conservés jusqu'à 30 jours par défaut ;
- l'exclusion du contenu de ces journaux via Zero Data Retention ou Modified Abuse Monitoring exige une approbation préalable ;
- pour `/v1/chat/completions`, `store` contrôle la sauvegarde de la complétion pour récupération/distillation/évaluations, mais ne modifie pas la rétention des journaux d'abus ;
- omettre `store` laisse le résultat dépendre du réglage d'API call logging du projet ; la documentation recommande de fixer explicitement le comportement attendu ;
- ZDR force `store=false`, mais ne supprime pas toutes les exceptions de sécurité ou les limites des fonctionnalités.

**Correction proposée :** ajouter explicitement `store: false` au corps OpenAI, puis vérifier le réglage de l'organisation/projet et l'éligibilité réelle à ZDR/MAM. Cela réduit le stockage d'état applicatif, mais ne supprime pas les journaux d'abus standard de 30 jours.

### Anthropic

La documentation actuelle distingue les fonctionnalités et modèles :
- pour l'API Messages standard, le contenu des prompts et réponses n'est pas conservé par défaut au repos lorsque la fonctionnalité n'en a pas besoin ;
- certains modèles identifiés comme Covered Models exigent une rétention de 30 jours, sauf éligibilité ZDR spécifique ;
- les données conservées ne sont pas utilisées pour l'entraînement sans autorisation expresse ;
- même sous ZDR, les contenus signalés par les systèmes de sécurité ou conservés pour des raisons légales peuvent faire l'objet d'une rétention pouvant atteindre 2 ans.

**Condition bloquante :** vérifier le modèle exact, l'organisation, le workspace, les conditions commerciales et les exceptions de rétention avant de conclure que le flux photo Flam'Quiz bénéficie de la conservation minimale. Ne pas extrapoler les règles de Claude for Work ou des comptes grand public à l'API.

## 3. Ce que la comparaison signifie pour des photos de leçons d'enfants

Les deux fournisseurs reçoivent nécessairement :
- les photos réencodées (dans l'état actuel du code, les octets reçus par le backend) ;
- le prompt pédagogique.

Aucun des deux ne doit être considéré comme « sans conservation » sur la seule base de l'absence d'entraînement. En particulier :
- non-entraînement ≠ absence de conservation ;
- ZDR ≠ absence de toute trace technique ou exception de sécurité ;
- absence de prompt brut dans la base Flam'Quiz ≠ absence de traitement chez le fournisseur ;
- suppression du compte enfant dans Flam'Quiz ≠ suppression instantanée de toute copie fournisseur déjà traitée.

La sanitation serveur et le contrôle du prompt libre restent nécessaires quel que soit le fournisseur.

## 4. Grille de qualification à compléter pour le modèle retenu

- [ ] Contrat commercial et DPA exacts, entité contractante et date d'effet.
- [ ] Usage des données pour entraînement explicitement exclu dans les conditions applicables.
- [ ] Durée exacte de conservation du prompt, des images, réponses et logs de sécurité.
- [ ] Conditions de ZDR/MAM, disponibilité réelle pour le compte, le modèle et l'endpoint.
- [ ] Exceptions sécurité/légales, revue humaine, déclencheurs et durées.
- [ ] Régions d'inférence, accès support, sous-traitants et transferts hors EEE.
- [ ] Mécanisme de notification de changement de modèle, région, politique ou sous-traitant.
- [ ] Assistance aux demandes de droits, incidents et effacement.
- [ ] Test réseau synthétique confirmant le payload et les options envoyées.
- [ ] Procédure de désactivation immédiate du fournisseur si les conditions changent.

## 5. Décisions et statut

- **Déjà décidé :** aucun fournisseur distant ni donnée réelle d'enfant avant qualification et validation explicites.
- **Observé dans le code :** OpenAI Chat Completions et Anthropic Messages ; prompt/images envoyés ; aucun identifiant direct famille/profil/génération dans le corps fournisseur.
- **Correction technique recommandée :** OpenAI `store: false` explicite.
- **À vérifier :** rétention effective par organisation, workspace, modèle, endpoint et paramètres contractuels.
- **Non décidé :** OpenAI ou Anthropic comme fournisseur final.
- **Interdit :** activer un modèle ou tester avec des photos réelles sur la base de cette seule comparaison documentaire.

Cette comparaison ne classe pas les fournisseurs et ne vaut pas avis juridique. Elle fournit les points vérifiables à obtenir avant toute sélection.


## 6. Exception importante : images envoyées à OpenAI

La documentation OpenAI précise que les images et fichiers transmis à `/v1/chat/completions` (endpoint actuellement utilisé par Flam'Quiz) sont soumis à une analyse de détection de contenus pédosexuels. Si un classificateur détecte un contenu potentiellement pédosexuel, l'image peut être conservée pour examen humain, y compris lorsque Zero Data Retention, Modified Abuse Monitoring ou Private Retention with Private Safety Processing est activé.

Source officielle : https://developers.openai.com/api/docs/guides/your-data (section « Image and file inputs »).

Conséquence produit et technique : les photos de leçons doivent être cadrées pour ne pas inclure de personnes ; les consignes de prise de photo, le recadrage/contrôle de l'image et le refus d'une photo non pertinente réduisent les risques, mais ne permettent pas de promettre qu'aucune exception de conservation ne s'appliquera. La sanitation EXIF côté serveur ne traite pas cette exception. Il faut l'inclure explicitement dans l'analyse contractuelle et la notice d'information si OpenAI est retenu.

La documentation Anthropic décrit, de son côté, une possibilité de rétention prolongée pour les contenus signalés par les systèmes Trust & Safety, jusqu'à 2 ans dans certains cas, y compris malgré un dispositif ZDR. Les deux fournisseurs ont donc des exceptions de sécurité qui empêchent de présenter « ZDR » comme une absence absolue de conservation.
