# P9 — Grille de qualification des prestataires et flux IA

**Statut :** grille de collecte de preuves avant choix/activation d'un fournisseur. Aucun fournisseur n'est ici approuvé.
**Interdiction maintenue :** ne pas activer de fournisseur distant, ne pas transmettre de données réelles d'enfant, ne pas créer de dépense sans autorisation explicite.

## 1. Objectif

Avant de sélectionner ou d'activer le fournisseur IA de Flam'Quiz, documenter le trajet réel des données et obtenir des réponses contractuelles vérifiables. Une page marketing ou une promesse « conforme RGPD » ne suffit pas.

Le responsable de traitement doit qualifier les rôles réels du fournisseur et de chaque prestataire : sous-traitant pour certaines opérations, responsable distinct pour d'autres éventuelles finalités. La qualification dépend des faits et des finalités réellement déterminées, pas du nom donné au contrat.

## 2. Données à inventorier pour chaque requête

| Élément | Nécessité attendue | Preuve à demander |
|---|---|---|
| Image source | Nécessaire à la génération photo ; réduire résolution/taille et supprimer EXIF/GPS | Description du flux, limites, lieux temporaires, suppression |
| Prompt/instructions | Strictement nécessaire à la génération | Champs exacts transmis et journaux éventuels |
| Niveau scolaire | Seulement si nécessaire à l'adaptation pédagogique | Justification et valeur exacte transmise |
| Identifiant de génération | Nécessaire à l'idempotence interne ; ne pas envoyer un identifiant directement identifiant l'enfant | Schéma de requête et corrélation côté fournisseur |
| Identifiants compte/profil/famille | Ne devraient pas être transmis au modèle si non nécessaires | Inspection requête réelle et SDK |
| Adresse IP / données réseau | Peut être visible techniquement par le prestataire | Politique de logs, masquage, durée, pays d'accès |
| Réponse générée | Nécessaire pour publier le quiz | Durée, réutilisation, cache, accès support |
| Métadonnées techniques | Réduire au minimum | Inventaire télémétrie, erreurs, identifiants, horodatages |

Ne jamais envoyer au fournisseur un nom complet, e-mail, identifiant Auth, PIN, token d'accès ou identifiant direct de profil si cela n'est pas indispensable. L'architecture actuelle doit être vérifiée pour confirmer le payload réellement émis.

## 3. Questions contractuelles bloquantes

1. Le fournisseur agit-il uniquement sur instruction pour la génération, ou réutilise-t-il certaines données pour ses propres finalités ?
2. Les images, prompts et sorties sont-ils utilisés pour entraîner, améliorer ou évaluer les modèles ? Peut-on désactiver contractuellement et techniquement toute réutilisation ?
3. Quelles données sont conservées dans les journaux, filtres de sécurité, caches, sauvegardes, outils de support et systèmes anti-abus ?
4. Quelle est la durée exacte de chaque catégorie et le point de départ du délai ?
5. Les données sont-elles examinées par des humains ? Dans quelles circonstances, avec quelles habilitations et quels journaux d'accès ?
6. Où sont hébergés les traitements ? Quels pays peuvent accéder aux données pour support, maintenance, sécurité ou administration ?
7. Quels sous-traitants ultérieurs interviennent, pour quelles finalités, dans quels pays, avec quelles durées ?
8. Quels mécanismes encadrent les transferts hors EEE et quelles mesures supplémentaires sont en place si nécessaire ?
9. Comment demander la suppression d'une image, d'un prompt, d'une sortie et de toutes leurs copies ? Quel délai et quelle preuve de réalisation sont fournis ?
10. Comment le fournisseur assiste-t-il le responsable pour les demandes d'accès, d'effacement, de limitation et les violations de données ?
11. Quel est le processus de notification d'incident, avec quel délai contractuel et quel contenu minimal ?
12. Les conditions, régions, sous-traitants ou politiques peuvent-ils changer unilatéralement ? Comment le responsable est-il averti et peut-il s'opposer ou arrêter le service ?

## 4. Critères éliminatoires proposés

Ne pas sélectionner un fournisseur pour les données réelles d'enfants si :
- l'usage des photos/prompts pour entraîner les modèles ne peut pas être désactivé ou exclu contractuellement ;
- la rétention des images/prompts et les logs ne sont pas documentés ;
- les pays d'hébergement et d'accès support sont inconnus ;
- la liste des sous-traitants ultérieurs et leurs rôles ne sont pas accessibles ;
- il n'existe pas de mécanisme fiable de suppression et d'assistance aux droits ;
- les transferts éventuels ne peuvent pas être juridiquement encadrés ;
- le fournisseur refuse les clauses de traitement nécessaires ou peut réutiliser les données pour ses propres finalités sans base et information distinctes ;
- le test de suppression ne peut pas être démontré.

## 5. Protocole d'évaluation sans données personnelles

Avant activation :
1. examiner les documents contractuels et techniques ;
2. utiliser uniquement des images synthétiques créées pour le test, sans personnes ni informations réelles ;
3. inspecter la requête réseau exacte et les données envoyées ;
4. tester les paramètres de non-entraînement / rétention minimale ;
5. mesurer les sorties, erreurs, journaux et mécanismes de suppression ;
6. obtenir confirmation des délais de purge et des sous-traitants ;
7. compléter la cartographie des transferts et l'analyse de risque ;
8. faire valider le fournisseur et le flux par le responsable de traitement avant toute donnée réelle.

## 6. Sources de référence

- RGPD, article 28 et responsabilités du sous-traitant : https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre4
- CNIL, responsable de traitement et sous-traitant : https://www.cnil.fr/fr/responsable-de-traitement-et-sous-traitant-6-bonnes-pratiques-pour-respecter-les-donnees
- CNIL, réutilisation de données confiées à un sous-traitant : https://www.cnil.fr/fr/sous-traitants-la-reutilisation-de-donnees-confiees-par-un-responsable-de-traitement
- CNIL, transferts de données hors UE : https://www.cnil.fr/fr/les-transferts-de-donnees-hors-ue
- CNIL, IA générative : https://www.cnil.fr/fr/les-questions-reponses-de-la-cnil-sur-lutilisation-dun-systeme-dia-generative

## 7. Conclusion

Aucun fournisseur IA ne peut être considéré comme approuvé tant que les réponses et preuves ci-dessus ne sont pas réunies. Le fait que M168 ne stocke pas localement les photos/prompts bruts est favorable, mais ne répond pas à la rétention et à la réutilisation chez le fournisseur.
