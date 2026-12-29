# P9-R6 — Minimisation des champs libres de profil et risque de saisie d'informations personnelles

**Référence :** baseline R4 @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.  
**Portée :** parcours runtime invité/famille et validations backend ; aucune donnée réelle consultée.

## 1. Champs libres réellement présents

Les parcours exposent :
- `displayName` du profil enfant, libellé « Prénom ou pseudonyme » ;
- `familyName` pour l'espace familial ;
- adresse e-mail du compte adulte et du rattachement ;
- mot de passe du compte adulte.

Le profil enfant n'a pas de champs dédiés date de naissance, nom de famille, adresse, téléphone, école ou e-mail. C'est cohérent avec le principe de minimisation.

Cependant, le champ `displayName` est une chaîne libre :
- invité : valeur par défaut « Mon profil », saisie libre jusqu'à 80 caractères ;
- profil créé par le parent : champ « Prénom ou pseudonyme », jusqu'à 80 caractères ;
- backend : validation de type, longueur et trim, sans contrôle sémantique du contenu.

Un utilisateur pourrait donc saisir un nom complet, une adresse e-mail, un nom d'établissement ou une information sensible dans ce champ malgré le libellé.

Le champ `familyName` de l'espace est également libre et limité en longueur ; il ne doit pas devenir un champ de collecte du nom de famille de l'enfant.

## 2. Risque et limites des contrôles

Une expression régulière ou un détecteur automatique ne peut pas garantir qu'un prénom est un prénom, qu'un pseudonyme ne révèle rien ou qu'une chaîne ne contient pas une donnée personnelle. Des règles trop agressives bloqueraient des prénoms composés, accents, apostrophes ou pseudonymes légitimes.

Le contrôle technique doit donc être proportionné :
- conserver le champ minimal nécessaire à l'identification du profil dans la famille ;
- maintenir une longueur maximale raisonnable, sans augmenter la limite ;
- accepter les caractères français utiles (accents, espaces, apostrophes, traits d'union) ;
- refuser caractères de contrôle et balisage ;
- normaliser Unicode et espaces ;
- éviter toute collecte additionnelle pour « vérifier » l'identité de l'enfant ;
- ne pas réutiliser ce champ dans les prompts IA, analytics, URL ou logs.

## 3. Améliorations produit proposées

1. Ajouter sous le champ une consigne courte : « Utilise un prénom ou un pseudo. N’ajoute pas de nom de famille, d’école, d’adresse ou de coordonnées. »
2. Faire apparaître cette consigne dans les parcours invité et parent, sans demander d'information supplémentaire.
3. Étudier une limite plus courte pour `displayName` (par exemple 30 caractères) avant de la valider comme décision ; ne pas la réduire silencieusement car cela peut affecter les profils existants.
4. Appliquer la même normalisation côté serveur et client, tout en préservant les prénoms composés et caractères français.
5. Contrôler que le nom de profil n'est jamais inclus dans les requêtes fournisseur IA ou les journaux.
6. Prévoir une modification simple du pseudonyme par le parent et, si retenu, par l'enfant dans un cadre limité.

## 4. Tests

- Prénoms avec accents, apostrophes, traits d'union et espaces acceptés.
- Chaînes vides, espaces seuls, caractères de contrôle et HTML refusés.
- Longueur maximale respectée côté client et backend.
- Pseudonyme contenant une adresse e-mail ou une URL : avertissement/contrôle proportionné sans promettre une détection parfaite.
- Vérifier que displayName/familyName ne sont pas transmis au fournisseur IA.
- Vérifier l'absence de noms dans les logs applicatifs et les métriques.
- Test de rendu XSS avec des valeurs canaris.

## 5. Statut

- **Déjà décidé :** ne pas collecter date de naissance, nom de famille, adresse, téléphone, e-mail ou école de l'enfant ; utiliser prénom/pseudonyme, avatar, classe/niveau et cosmétiques.
- **Observé :** le champ de profil est libre et limité à 80 caractères ; validation backend de forme/longueur seulement.
- **À améliorer :** consigne de minimisation visible et validation caractères/normalisation cohérente.
- **À décider :** limite plus courte éventuelle et règles précises de caractères.
- **À vérifier :** aucune transmission du displayName/familyName aux fournisseurs, logs et télémétrie réels.

Ne pas prétendre qu'un contrôle automatique garantit l'absence de données personnelles dans un champ libre.
