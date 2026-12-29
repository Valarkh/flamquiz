# P9 — Matrice préparatoire des durées de conservation et de suppression

**Statut :** proposition de conception à faire valider par le responsable de traitement / conseil compétent. Aucune durée ci-dessous n'est une validation juridique.
**Décisions produit déjà acquises :** espace invité sans expiration automatique courte ; progression conservée indépendamment d'un abonnement ; perte de l'appareil/données locales avant rattachement irrécupérable (P4).
**Aucun code, purge, migration ou changement de fournisseur n'est autorisé par ce document.**

## 1. Règle de lecture

Le RGPD n'impose pas une durée universelle pour toutes les données d'une application. Il faut fixer une durée ou des critères précis, justifiés par finalité. La CNIL distingue l'utilisation courante, l'archivage intermédiaire et l'effacement ; l'archivage n'est ni automatique ni une façon de garder toutes les données accessibles sans limite.

La CNIL a indiqué, dans un contexte de comptes commerciaux en ligne, qu'une inactivité de deux ans peut constituer un délai proportionné pour supprimer des comptes, et recommande d'avertir avant échéance. Elle a aussi prévu un traitement particulier pour certains contenus numériques achetés, afin de préserver l'accès aux contenus acquis. Ce repère de deux ans n'est **pas une règle automatiquement applicable** à Flam'Quiz : l'application est ici un service éducatif destiné aux enfants, le modèle commercial et les finalités doivent être qualifiés.

## 2. Matrice proposée

| Catégorie | Finalité | Proposition de cycle de vie | Point à valider |
|---|---|---|---|
| Identifiant invité / compte Auth | Authentifier l'espace et permettre le rattachement | Tant que l'espace invité est actif ; pas d'expiration courte. Après longue inactivité, procédure de revue conforme à la durée maximale retenue ; suppression ou archivage limité si justifié. | Politique d'inactivité, paramètres Auth, moyen d'avertir un invité sans e-mail. |
| Profil enfant | Afficher le profil et personnaliser le parcours | Tant que le profil/espace est utilisé ; pas de purge après quelques semaines. À la suppression de l'espace, effacement ou anonymisation selon les obligations restantes. | Données minimales : pseudonyme, niveau, avatar/couleur ; éviter nom complet/date de naissance. |
| Progression, quiz, résultats, badges, historique | Fournir le service éducatif et restituer les acquis | Tant que l'espace est actif et que cette conservation reste nécessaire au service ; rattachement adulte sans remise à zéro. Définir un seuil de longue inactivité et une procédure avant suppression. | Durée maximale justifiée, information parent/enfant, sort d'un espace invité très ancien. |
| Photos sources des leçons | Générer un quiz à partir d'un support scolaire | Par défaut, traitement transitoire : supprimer l'image source dès que la génération est terminée et que les éventuelles reprises techniques ne la nécessitent plus. Ne pas conserver une galerie serveur par défaut. | Vérifier le comportement réel du fournisseur IA, des logs, caches et sauvegardes. |
| Prompts et contenus temporaires transmis à l'IA | Exécuter et diagnostiquer la génération | Ne conserver que le minimum nécessaire à la génération, à sa reprise idempotente et au support ; supprimer ou réduire/pseudonymiser ensuite. | M168 conserve un registre de génération : séparer statut/idempotence des contenus bruts. |
| Quiz généré et contenu pédagogique sauvegardé | Permettre à l'enfant de rejouer et réviser | Tant que l'espace/profil reste actif et selon la durée validée pour la progression. | Contrôler que les quiz ne contiennent pas de données personnelles inutiles copiées depuis les photos. |
| Intentions de rattachement / preuves de confirmation | Finaliser ou diagnostiquer le rattachement adulte | Conserver pendant le parcours et une courte fenêtre de résolution des incidents ; supprimer les données devenues inutiles après finalisation/expiration de l'intention. | Définir précisément la fenêtre, les preuves minimales et les traces à conserver en cas de litige. |
| Journaux de sécurité et incidents | Détecter accès frauduleux, anomalies et traiter incidents | Base de départ proposée : période glissante de 6 à 12 mois, accès restreint ; prolongation seulement pour incident/contentieux documenté. | La CNIL recommande généralement 6 à 12 mois pour les traces de sécurité, avec exceptions justifiées. Ne pas y copier de photos, réponses ou tokens. |
| Traces anti-abus invitées (P1) | Limiter abus de crédits sans pénaliser les familles derrière une IP partagée | Stockage séparé des données pédagogiques, pseudonymisé/minimisé, durée bornée et documentée ; ne pas conserver indéfiniment. | Toujours bloqué jusqu'à définition base légale, signaux, seuils, durée, accès, contestation et purge. |
| Données de facturation futures | Obligations comptables et gestion de l'abonnement | Cycle distinct des données enfant ; conservation selon les obligations comptables/fiscales applicables, en accès restreint. | À concevoir seulement quand le paiement sera décidé et juridiquement cadré. |
| Sauvegardes techniques | Continuité et reprise après incident | Rétention circulaire courte et documentée ; une suppression doit sortir des sauvegardes selon un délai maximal annoncé et techniquement vérifié. | Délais réels Supabase/hébergeur/fournisseur et propagation de l'effacement. |

## 3. Recommandations de conception

### 3.1 Ne pas confondre inactivité courte et fin de finalité

La règle validée par le propriétaire du produit interdit de supprimer un espace invité parce que l'enfant ne s'est pas connecté pendant quelques jours ou semaines. Elle n'autorise pas une conservation illimitée de toutes les données personnelles.

Proposition de travail : définir un seuil de **longue inactivité (repère de discussion : 24 mois)** qui déclenche une revue de conservation et une procédure d'information/réactivation adaptée, pas une suppression silencieuse immédiate. Le délai définitif et le traitement des invités sans e-mail doivent être validés juridiquement avant toute mise en production.

Le repère CNIL de deux ans est un point de comparaison issu notamment de la gestion des comptes commerciaux en ligne ; il ne constitue pas un délai légal général ni une validation spécifique de Flam'Quiz.

### 3.2 Séparer les couches de données

- Données pédagogiques : profil, quiz, tentatives, progression, badges.
- Données de compte : identifiants Auth, état invité/adulte, e-mail adulte et preuve de confirmation.
- Données de génération : identifiant idempotent, état, dates et résultat publié ; distinguer des photos/prompts bruts.
- Données de sécurité : événements d'accès et d'incident, sans contenu scolaire.
- Données anti-abus : signaux minimaux séparés, accès restreint, durée propre.
- Données de facturation : aucune actuellement dans M170 ; à isoler si un abonnement est créé.

Une demande de suppression de progression ne doit pas supprimer automatiquement les traces de sécurité encore nécessaires, mais toute exception doit être minimale, justifiée, séparée et limitée dans le temps.

### 3.3 Photos et IA

Par défaut, ne pas créer d'archive des photos de cahiers. Le parcours doit expliquer avant l'envoi que la photo est transmise au fournisseur IA. Vérifier techniquement :
- absence de persistance involontaire dans le navigateur, backend, logs ou observabilité ;
- suppression côté fournisseur et sous-traitants, y compris caches et sauvegardes, selon contrat ;
- absence de réutilisation pour entraîner des modèles, sauf décision séparée et base juridique valable (recommandation produit : aucune réutilisation) ;
- suppression des métadonnées EXIF/GPS et avertissement de masquer noms/visages/informations de tiers.

Le registre M168 peut conserver les éléments nécessaires à l'idempotence et au statut de génération sans conserver durablement les images sources.

## 4. Parcours de suppression à spécifier avant développement

1. Demande reçue via un canal clairement présenté à l'enfant et au parent.
2. Vérification proportionnée de l'identité et du pouvoir d'agir, sans collecter davantage de données que nécessaire.
3. Détermination du périmètre : compte adulte, espace invité, profil enfant, progression, photos/prompts, génération IA, données chez prestataires, anti-abus, logs.
4. Présentation claire des conséquences : suppression de progression et impossibilité de récupération ; distinction avec les éventuelles traces légalement conservées.
5. Suppression transactionnelle des données actives et révocation des sessions/appareils concernés.
6. Propagation aux sous-traitants et traitement des files, caches et sauvegardes selon délais documentés.
7. Conservation séparée de la seule preuve minimale de la demande/suppression si nécessaire.
8. Confirmation à la personne, et journalisation de l'opération sans réintroduire les données supprimées.

À concevoir : suppression d'un profil enfant seul, suppression de tout l'espace invité, suppression d'un compte adulte avec profils enfants, et traitement d'un compte adulte après rattachement d'un espace invité.

## 5. Questions techniques à faire vérifier sur le code actuel

- Configuration de production Supabase Auth : durée JWT, politique de refresh, révocation, suppression de comptes inactifs et cascades.
- Schéma complet : FK `ON DELETE CASCADE`, tables de quiz/tentatives/récompenses/documents/sessions/générations et éventuelles tables orphelines.
- Photos : aucun stockage persistant ou, s'il existe, bucket, lifecycle, chiffrement et suppression.
- M168 : quelles colonnes de `ai_generations` contiennent prompt, image, sortie brute, erreurs ou métadonnées ; durée distincte par colonne.
- Fournisseur IA réel : rétention, entraînement, support humain, régions, sous-traitants et suppression.
- Sauvegardes et journaux : durée réelle, accès, propagation des demandes d'effacement.
- Anti-abus : aucune collecte nouvelle avant validation P1/P9.

Ces vérifications doivent être ciblées et s'appuyer sur le code, la configuration et les contrats réels ; ce document n'affirme pas que ces mécanismes sont déjà implémentés.

## 6. Sources officielles

- CNIL, comptes inactifs et contenus numériques, 18 septembre 2025 : https://www.cnil.fr/fr/achat-de-contenus-numeriques-quelle-duree-de-conservation-des-comptes-inactifs
- CNIL, guide pratique des durées de conservation : https://www.cnil.fr/sites/cnil/files/atoms/files/guide_durees_de_conservation.pdf
- CNIL, recommandation applications mobiles modifiée le 8 avril 2025 : https://www.cnil.fr/sites/default/files/2025-04/recommandation-applications-mobiles-modifiee.pdf
- CNIL, minimisation des données : https://www.cnil.fr/fr/minimiser-les-donnees-collectees
- CNIL, journalisation et sécurité : https://www.cnil.fr/fr/securite-tracer-les-operations

## 7. Conclusion et statut

**Proposition recommandée :** pas d'expiration courte de l'espace invité ; conserver la progression tant que le service est actif et que cette conservation reste nécessaire ; déclencher une revue à longue inactivité (24 mois comme repère à valider, pas comme règle déjà adoptée) ; supprimer les photos sources et contenus IA temporaires dès qu'ils ne sont plus nécessaires ; séparer et limiter les journaux, intentions et signaux anti-abus.

**À ne pas faire :** annoncer une conservation illimitée, appliquer automatiquement une durée de deux ans comme si la loi l'imposait, ou lancer une purge sans politique validée et tests de suppression de bout en bout.

P9 reste bloquante avant toute mise à disposition réelle aux familles. Les tests synthétiques locaux peuvent continuer.
