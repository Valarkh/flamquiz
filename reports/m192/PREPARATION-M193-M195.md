# Préparation des missions M193, M194 et M195

Ce document prépare uniquement les protocoles. **Aucune de ces trois missions n’est lancée**, aucun fournisseur externe n’est appelé, aucun appareil physique n’est réservé et aucun corpus pédagogique n’est modifié.

## M193 — Fournisseur IA réel

### Prérequis sécurisés

- Un administrateur configure `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` et, si nécessaire, `AI_BASE_URL` dans un magasin de secrets serveur.
- Le navigateur ne reçoit aucune clé fournisseur ; seulement une configuration publique `ai.provider=server`.
- Les limites de coût, quota, timeout et nombre maximal de générations de test sont approuvés avant exécution.
- Aucun achat, abonnement, facturation ou consommation payante sans autorisation explicite.

### Protocole proposé

1. Vérifier la configuration sans journaliser les secrets.
2. Générer un quiz réel de huit questions à partir d’une fixture synthétique non personnelle.
3. Valider titre, sujet, huit questions, choix distincts, une seule bonne réponse et explications.
4. Tester erreur d’authentification, format invalide, timeout et réponse tronquée.
5. Vérifier qu’un échec ne publie aucun quiz et ne débite aucun crédit.
6. Rejouer la même intention et mesurer l’idempotence, le nombre d’appels et le quota.
7. Contrôler logs, captures et artefacts pour détecter toute clé ou donnée personnelle.
8. Documenter séparément résultat réel, simulation et validation non exécutée.

### Mécanismes de repli à préparer

- `unconfigured` côté navigateur si le serveur n’est pas configuré ;
- erreur retryable bornée avec conservation de l’intention ;
- récupération par GET sans nouveau POST automatique ;
- absence de publication partielle et absence de double débit ;
- message utilisateur explicite sans exposer la réponse brute du fournisseur.

## M194 — Parcours enfant sur appareil réel

### Appareils et prérequis

- Au moins un téléphone et une tablette représentatifs, avec versions OS/navigateur consignées.
- Comptes et contenu synthétiques, aucune donnée réelle d’enfant.
- Build identifié par SHA, installation documentée et retour arrière possible.
- Autorisation du responsable pour les tests physiques et les captures.

### Matrice proposée

| Parcours | Automatisation existante | Validation physique requise |
|---|---|---|
| Connexion parent et création familiale | E2E Chromium | Clavier mobile, gestionnaire de mots de passe, rotation et retour arrière. |
| Sélection enfant et PIN | E2E Chromium | Saisie tactile, verrouillage, persistance après redémarrage. |
| Changement de profil | Multi-contextes | Deux utilisateurs/appareils et absence de fuite visible. |
| Quiz et fin de quiz | E2E réel | Tactile, focus, lecteur iframe et lisibilité. |
| Coupure réseau | Contextes offline Chromium | Mode avion, perte Wi-Fi, reprise et absence d’écriture pendant la coupure. |
| Rechargement hors-ligne | Service worker Chromium | Fermeture complète de l’app, relance et restauration du shell. |
| Reconnexion/synchronisation | Backend/Auth/PostgreSQL réels | Retry, absence de doublon et cohérence multi-appareils. |
| Suppression parentale | Scénario M184/M190 | Purge sur l’appareil enfant et conservation du profil frère. |

Chaque étape consigne SHA, appareil, OS, navigateur, horodatage, résultat observé, capture et limite. Un échec automatisé n’est pas converti en réussite physique sans observation.

## M195 — Recherche pédagogique et expérience élève

### État de l’art à étudier

- Applications de révision scolaire avec progression visible et récompenses non culpabilisantes.
- Exercices adaptatifs, répétition espacée et feedback explicatif.
- Motivation intrinsèque, autonomie, accessibilité et charge cognitive sur téléphone.
- Mécanismes de série/streak : bénéfices et effets négatifs sur la pression et l’abandon.

### Principes directeurs pour Flam’Quiz

- Progression compréhensible sans jargon ni surveillance excessive.
- Explications exploitables après chaque réponse.
- Récompenses naturelles, sans pression artificielle ni mécanismes complexes ajoutés gratuitement.
- Accessibilité clavier/tactile, contraste, réduction des animations et langage adapté.
- Possibilité de reprendre sans perdre le fil pédagogique.

### Méthode proposée

1. Constituer une grille comparative sourcée des applications étudiées.
2. Distinguer preuves de recherche, opinions et hypothèses de travail.
3. Proposer de petites expériences mesurables avec critères de réussite et effets indésirables.
4. Faire relire toute évolution par les responsables produit/pédagogie.
5. Ne modifier aucun corpus existant sans audit, traçabilité, sources et autorisation explicite.

## Statut

- M193 : **PRÉPARATION DOCUMENTAIRE**, validation réelle non exécutée.
- M194 : **PRÉPARATION DOCUMENTAIRE**, aucun appareil testé.
- M195 : **PRÉPARATION DOCUMENTAIRE**, aucune recherche terrain ni modification de corpus.
