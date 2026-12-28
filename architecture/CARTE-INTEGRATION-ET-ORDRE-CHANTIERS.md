# Carte d'intégration et ordre de réalisation des chantiers Flam'Quiz

> Document de coordination non normatif. Il organise les propositions préparatoires sans modifier les décisions déjà adoptées. L'état réel de chaque chantier doit être mis à jour à partir des rapports Vibe et du HEAD GitHub, jamais à partir d'une simple intention.

## 1. Règle de priorité

M163 packaging M136/M138 reste la mission active. Aucun chantier ci-dessous ne doit être lancé en parallèle dans Vibe avant son rapport final. Les documents préparatoires sont des aides de conception, pas des spécifications déjà validées.

Après M163, chaque mission doit :
1. relire le présent document et les décisions canoniques ;
2. vérifier le HEAD et les fichiers réels ;
3. corriger l'architecture préparatoire selon le code existant ;
4. poser seulement les arbitrages indispensables ;
5. développer sur une branche dédiée ;
6. fournir preuves L1/L2/L3 adaptées ;
7. s'arrêter avant merge/déploiement/changement fournisseur ou dépense non autorisés.

## 2. Chantiers et livrables

| Chantier | Objectif principal | Préparation disponible | Dépendances |
|---|---|---|---|
| M163 Packaging M136/M138 | rendre le parcours historique réellement opérationnel dans le runtime indépendant | prompt mission + baseline transférée | mission active |
| Progression serveur | badges, flamme, révisions et leçons fiables multi-appareils | `PROGRESSION-PEDAGOGIQUE-SERVEUR-IDENTITE-LECONS.md` | packaging, identité stable catalogue |
| Import historique | récupérer quiz/progression anciens sans fabriquer de tentatives confirmées | analyse d'import existante | packaging, contrat progression, provenance des données |
| Identité parentale multi-fournisseurs | email/password + Google OAuth sur identité familiale unique | section M164 dans architecture identité/appareils | M149 Identity, runtime Auth, configuration Google |
| Gestion appareils | lister/révoquer appareils et sessions | section M164 identité/appareils | backend auth, UI parent, politique offline |
| Bootstrap offline | retrouver l'état familial local après redémarrage sans réseau | section M164/M165 offline | PIN, sessions/appareils, snapshots et sync |
| Sauvegardes/restauration | copie indépendante, vérifiée et restaurable | architecture M165 préparée | modèle de données stable, tombstones |
| Export/suppression | droits sur les données, suppression sans résurrection | `DONNEES-PERSONNELLES-EXPORT-SUPPRESSION.md` | identité, sauvegardes, tombstones |
| Supervision/résilience | détecter et diagnostiquer les incidents | `SUPERVISION-DIAGNOSTIC-RESILIENCE.md` | API stabilisée, choix d'hébergement ultérieur |
| Validation E2E | preuve de non-régression des parcours intégrés | `STRATEGIE-VALIDATION-E2E-NON-REGRESSION.md` | avance en parallèle de chaque chantier, L4 plus tard |
| Cache/mise à jour | livraison fiable des versions et reprise après mise à jour | analyse M115 et M163 | packaging, sources M115 si récupérables |

## 3. Ordre conseillé — sous réserve des résultats M163

### Vague A — rendre le cœur fiable
1. M163 : packaging et parcours essentiel.
2. Progression serveur + identité stable des leçons : caractériser d'abord les règles legacy, puis étendre projection et métadonnées.
3. Import historique : dry-run, mapping explicite, import idempotent sans convertir les anciens logs en tentatives vérifiées.

### Vague B — accès et continuité
4. Identité parentale Google OAuth + gestion des appareils, en une mission coordonnée si les tests restent gérables ; sinon séparer.
5. Bootstrap offline et reprise après redémarrage, incluant la politique de révocation et les états locaux.
6. Mise à jour/cache, récupération des sources M115 si disponibles, sans reconstruction silencieuse.

### Vague C — protection et exploitation
7. Sauvegardes/restauration avec vérification d'intégrité.
8. Export et suppression familiale/profil, en intégrant tombstones aux sauvegardes.
9. Supervision, diagnostic et reprise des jobs.

### Transversal
10. Validation E2E : chaque chantier ajoute ses tests ciblés ; avant bêta privée, exécuter les parcours P0 complets en L2/L3 et les tests L4 représentatifs.

Cet ordre peut changer si M163 révèle un blocage de fond, si des sources originales M115 réapparaissent, ou si un risque de sécurité nécessite de remonter une priorité.

## 4. Graphe de dépendances simplifié

```text
M163 Packaging
    ├── Progression serveur + catalogue stable
    │      └── Import historique contrôlé
    ├── Identité parentale + appareils
    │      └── Bootstrap offline / reprise après redémarrage
    ├── Cache / mise à jour + récupération M115
    └── Modèle de données stable
           ├── Sauvegardes / restauration
           │      └── Export / suppression + tombstones
           └── Supervision / diagnostic

Validation E2E traverse tous les chantiers :
L1 → L2 → L3 → L4 selon les preuves réellement disponibles.
```

Le graphe est indicatif : certaines interfaces peuvent être préparées plus tôt, mais ne doivent pas devenir des implémentations concurrentes.

## 5. Contrats transversaux à préserver

- Famille et profil : toutes les données d'un enfant sont isolées ; le serveur contrôle le scope.
- Révision : entier sûr, non négatif, server-owned, monotone par agrégat famille/profil, CAS atomique (DEC-035).
- PIN : DEC-032 prévaut sur les anciens documents de proposition.
- Tentative : score, récompense et date de crédit sont calculés/confirmés côté serveur ; aucun replay ne double une récompense.
- Offline : données pending séparées des données confirmées ; ne pas faire confiance à l'horloge client.
- Historique : provenance conservée ; ancien log non vérifiable n'est pas promu en événement certifié.
- Quiz : versions publiées immuables ; identité de leçon indépendante du contenu généré.
- Suppression : tombstone empêche la résurrection par sync/restauration.
- Sauvegarde : indépendante des tables opérationnelles et vérifiée avant d'être qualifiée de valide.
- Secrets : aucune clé serveur/service_role/IA dans le navigateur ou dépôt.
- Fournisseurs : IA, OAuth, hébergement, stockage et monitoring configurables tant que l'arbitrage et les autorisations ne sont pas donnés.
- Gouvernance : une seule mission Vibe active ; branche dédiée ; main préservée ; pas de merge/déploiement sans validation.

## 6. Définition d'état de chantier

Utiliser une seule des valeurs suivantes :
- `PREPARED` : architecture ou prompt rédigé, pas encore relu/validé par Vibe ;
- `REVIEWED` : Vibe a confronté le document au code et signalé les corrections ;
- `APPROVED` : décisions produit/techniques nécessaires validées ;
- `IMPLEMENTED` : code livré sur branche ;
- `TESTED-Lx` : niveau de preuve explicite obtenu ;
- `ACCEPTED` : rapport final validé par le propriétaire ;
- `MERGED` / `DEPLOYED` : uniquement après autorisation et preuve effective.

Ne jamais passer automatiquement de PREPARED à IMPLEMENTED ou ACCEPTED.

## 7. Tableau de suivi initial

| Chantier | État au 28/12/2026 | Prochaine action |
|---|---|---|
| M163 packaging | ACTIVE côté Vibe, rapport non reçu ici | attendre rapport final |
| Progression serveur | PREPARED | Vibe revalide après M163 |
| Import historique | ANALYSED, pas développé | formaliser mapping après progression |
| Identité/appareils | PREPARED | revoir OAuth linking et listing appareils |
| Bootstrap offline | ANALYSED / PREPARED | valider parcours de démarrage local |
| Sauvegardes/restauration | PREPARED | vérifier schéma et port de stockage |
| Export/suppression | PREPARED | revoir contraintes FK/RLS/rétention |
| Supervision | PREPARED | commencer requestId/redaction après stabilisation |
| Validation E2E | PREPARED | convertir P0 en suite exécutable |
| Cache/M115 | ANALYSED | continuer récupération originale sans reconstruction |

## 8. Règles d'usage du document

- C'est une carte de navigation, pas une autorisation de lancer plusieurs missions.
- Ne pas recopier des architectures entières dans chaque prompt : fournir le lien du document pertinent et les décisions canoniques.
- Vibe doit corriger les hypothèses dépassées plutôt que préserver artificiellement ce texte.
- Après chaque mission acceptée, mettre à jour l'état, commit, preuves et dépendances.
- Les documents préparatoires restent sur leur branche documentaire tant qu'une intégration n'a pas été revue et autorisée.
