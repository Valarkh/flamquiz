# M168 — Protocole de mesure des coûts réels de génération IA

Statut : protocole préparatoire ; aucune dépense fournisseur, aucun secret, aucune mesure réelle effectuée.
Branche : `prep/m168-ai-quality-20261228`.
Référence technique observée : M166 HEAD `608a273d394f72923bbf3b2a1b57ad05e5881a63`. À adapter au HEAD M167 accepté avant toute implémentation ou campagne de mesure.

## 1. But

Obtenir des données reproductibles pour décider ultérieurement :
- des limites gratuites et Premium ;
- du plafond financier global et des seuils d'alerte ;
- du choix de fournisseur/modèle pour le rapport qualité/coût ;
- des limites de taille, durée, concurrence et nombre de générations.

Ne pas fixer les quotas Premium ni un prix d'abonnement à partir d'une estimation isolée ou du seul coût moyen.

## 2. Périmètre produit à préserver

Les règles déjà validées restent le cadre de mesure :
- trois générations gratuites avant rattachement à un compte adulte ;
- quotas par profil et synchronisés côté serveur ;
- seules les nouvelles générations IA consomment le quota ;
- quiz existants, révisions, résultats, exercices et leçons restent accessibles sans quota IA ;
- une erreur technique de génération ne consomme pas le quota ;
- les protections pédagogiques et de sécurité sont identiques en gratuit et Premium.

Les valeurs Premium, la période exacte de renouvellement et les paramètres financiers définitifs restent à décider. Le protocole ne modifie pas ces décisions.

## 3. Règles de sécurité pour les essais

Aucun essai avec un fournisseur réel ne commence avant validation explicite du propriétaire portant sur :
1. le fournisseur et le modèle exacts ;
2. le compte/projet fournisseur et la méthode de facturation ;
3. le plafond absolu de dépense de la campagne ;
4. le nombre maximal d'appels et de retries ;
5. le jeu d'images de test et ses droits d'utilisation ;
6. la personne qui configure et détient les secrets.

Le plafond doit être techniquement imposé autant que possible dans le compte fournisseur ET dans l'application. Si le fournisseur n'offre pas de plafond dur, ne pas considérer une alerte comme une protection suffisante : réduire fortement le nombre d'essais et utiliser une enveloppe prépayée ou une méthode sans risque de dépassement si disponible. À défaut, ne pas lancer le test réel.

Aucun secret fournisseur dans GitHub, le navigateur, les rapports ou les logs. Les appels réels ne sont jamais nécessaires pour valider les tests unitaires et d'intégration simulés.

## 4. Corpus et plan expérimental

Réutiliser le corpus de 24 cas défini dans `M168-CORPUS-EVALUATION-PEDAGOGIQUE.md`. Pour les mesures de coûts, classer chaque cas par :
- type : page nette, plusieurs pages, schéma/tableau/formule, photo dégradée, ambiguïté, source non exploitable ;
- nombre d'images ;
- taille encodée totale et taille décodée ;
- dimensions en pixels ;
- niveau et matière de la leçon de référence ;
- difficulté de lecture estimée avant test.

Ne pas inclure de vraies données personnelles d'enfants. Utiliser des pages synthétiques, des contenus libres de droits ou des supports dont l'autorisation de test est explicite.

### Matrice contrôlée

Pour chaque combinaison fournisseur/modèle autorisée :
- tester séparément les classes de difficulté ;
- répéter chaque cas suffisamment pour observer la variabilité, sans dépasser le plafond de dépense ;
- alterner l'ordre des modèles afin de limiter les biais liés à la charge ou à l'évolution du service ;
- conserver le même corpus, le même prompt, les mêmes paramètres et les mêmes règles de validation ;
- ne modifier qu'un facteur à la fois (modèle, nombre d'images, taille, prompt, limite de sortie).

Ne pas comparer des modèles si les prompts ou les critères de validation diffèrent sans le signaler.

## 5. Données à relever pour chaque génération

Créer un identifiant d'essai aléatoire non signifiant. Enregistrer uniquement les métadonnées nécessaires :

### Entrée
- identifiant d'essai et identifiant du cas du corpus ;
- fournisseur, modèle, version/configuration de prompt ;
- nombre d'images, octets encodés, dimensions et format ;
- longueur du prompt système et utilisateur en caractères ou tokens estimés ;
- horodatages début/fin et durée totale ;
- nombre de tentatives et de retries.

### Consommation fournisseur
- tokens entrée, sortie, image et autres catégories si le fournisseur les expose ;
- coût facturé retourné par le fournisseur, si disponible ;
- devise et unité ;
- statut de la mesure : exact fournisseur, calculé depuis l'usage, estimation tarifaire, ou inconnu ;
- tarif et date d'effet utilisés pour une estimation, conservés dans le jeu de résultats, pas codés en dur dans l'application.

Ne jamais présenter une estimation comme un coût facturé réel. Si le fournisseur ne communique pas un coût exact, calculer une estimation à partir de la consommation mesurée et d'une grille tarifaire officielle datée, en indiquant clairement les hypothèses.

### Sortie et qualité
- résultat : succès publiable, source inutilisable, sortie invalide, erreur fournisseur, timeout, annulation ou échec de publication ;
- nombre de questions validées ;
- score pédagogique selon la grille du corpus ;
- défauts éliminatoires ;
- publication effective ou non ;
- quota utilisateur débité ou non ;
- coût réel/estimé, y compris si le résultat est inutilisable.

Ne pas enregistrer dans ce journal les photos, le prompt complet, les réponses générées, le nom de l'enfant, l'adresse e-mail, les tokens d'accès ou les clés API. Le contenu nécessaire à la notation doit rester dans un environnement de test contrôlé, avec accès limité et durée de conservation définie.

## 6. Calculs et indicateurs

Calculer séparément par fournisseur, modèle et classe de difficulté :

- coût moyen par appel ;
- coût médian et percentiles  p90 et p95 ;
- coût par quiz effectivement publié ;
- coût par génération exploitable, en incluant les appels ratés dans le numérateur ;
- coût des sources inutilisables et erreurs facturables ;
- taux de publication valide ;
- taux d'erreurs et taux de retry ;
- durée médiane, p90 et p95 ;
- tokens entrée/sortie et coût par image ;
- coût par point de qualité pédagogique, à utiliser seulement comme indicateur comparatif et jamais comme unique critère.

Formule de base :

`coût par quiz publié = somme des coûts de tous les appels nécessaires / nombre de quiz publiés`

Cette formule inclut les appels échoués et les retries. Si aucun quiz n'est publié, le coût par quiz publié est indéfini ; rapporter le coût total et le taux d'échec plutôt que masquer le résultat.

Distinguer :
- coût marginal fournisseur par génération ;
- coûts fixes (hébergement, base, stockage, observabilité, support) ;
- coûts variables indirects (réseau, logs, images, éventuels services tiers).

## 7. Projection d'usage et dimensionnement des quotas

Construire au moins trois scénarios transparents — faible, central, haut — à partir de données observées ou d'hypothèses explicitement étiquetées :
- nombre de familles actives ;
- nombre moyen de profils par famille ;
- générations par profil et par période ;
- répartition des classes de difficulté ;
- taux d'échec, d'annulation et de retry ;
- modèle utilisé et coût correspondant.

Pour chaque scénario, présenter :
- coût fournisseur total ;
- coût par famille active ;
- coût par profil actif ;
- coût mensuel et coût annualisé ;
- marge de sécurité ;
- sensibilité à une hausse d'usage ou du tarif fournisseur.

Le quota gratuit doit respecter les trois générations initiales déjà décidées. Pour le Premium, proposer des paliers uniquement après mesure du coût et validation de la capacité budgétaire. Éviter les quotas illimités tant que le coût fournisseur est variable et que les limites d'abus ne sont pas éprouvées.

## 8. Définir le plafond global

Le plafond doit être calculé à partir d'une enveloppe financière que le propriétaire aura validée, pas d'un nombre inventé par le développement.

Prévoir :
- seuil d'avertissement ;
- seuil de réduction du débit ;
- seuil de refus des nouvelles générations ;
- réserve pour appels déjà en cours et facturation différée ;
- procédure de réouverture après revue du budget.

La réservation de coût doit être conservatrice : avant appel, réserver le coût maximal plausible selon modèle, taille d'entrée et plafond de sortie ; après appel, remplacer cette réservation par le coût mesuré ou une estimation conservatrice. En état fournisseur incertain, ne pas libérer prématurément la réserve.

En cas de plafond atteint :
- refuser seulement les nouvelles générations IA ;
- expliquer simplement à l'adulte que le service de génération est temporairement indisponible ;
- conserver l'accès aux quiz déjà créés et à toutes les activités pédagogiques ;
- ne pas afficher de message de vente à l'enfant ;
- journaliser le motif sans données personnelles superflues.

## 9. Rapport de campagne attendu

Le rapport doit contenir :
1. date, environnement, fournisseur/modèle et configuration exacte ;
2. plafond autorisé, dépense observée et preuve de fin de campagne ;
3. corpus et nombre d'appels ;
4. méthode de mesure et qualité des données de facturation ;
5. tableaux coûts/durée/qualité par classe de cas ;
6. distribution des erreurs, retries et résultats inutilisables ;
7. coûts fixes et hypothèses de projection séparés ;
8. scénarios faible/central/haut ;
9. recommandations de quotas et plafond, avec marge de sécurité ;
10. limites, biais et éléments qui nécessitent encore une décision.

Une campagne n'est pas considérée comme terminée si les appels en cours ou les factures différées ne sont pas réconciliés.

## 10. Tests préalables sans coût fournisseur

Avant tout appel réel, les tests automatisés doivent vérifier :
- extraction et stockage des mesures d'usage simulées ;
- conversion exacte des unités et devises ;
- distinction coût exact / estimation / inconnu ;
- calcul des percentiles et agrégations ;
- prise en compte des retries et appels échoués ;
- réservation puis réconciliation du plafond ;
- comportement lorsque le coût réel dépasse la réservation ;
- disjoncteur en cas de plafond atteint ;
- reprise après redémarrage avec réservations non réconciliées ;
- absence de données personnelles et de secrets dans les logs ;
- maintien de l'accès aux quiz existants lorsque la génération est bloquée.

## 11. Décisions encore nécessaires, au bon moment

Ne pas interrompre la mission M167 pour demander ces décisions. Avant une campagne réelle, demander uniquement :
- fournisseur/modèle à tester ;
- plafond absolu de dépense autorisé ;
- nombre maximal d'appels ;
- validation du corpus et de la méthode de test.

Avant d'activer les offres commerciales, il faudra ensuite décider :
- période de quota ;
- quotas Premium par profil/famille ;
- règle de renouvellement et traitement des changements d'offre ;
- budget d'exploitation mensuel et marge cible.

## 12. Statut

Document préparatoire uniquement. Aucune campagne réelle n'a été exécutée, aucun prix fournisseur n'a été vérifié ici, aucun quota Premium n'est décidé et aucun code n'est implémenté. Le protocole doit être ajusté au parcours invité et aux contrats réellement livrés dans M167 avant utilisation.
