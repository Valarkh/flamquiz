# M170-B — décisions produit et cadrage B0

Date : 2026-12-29  
Statut : décisions P1–P10 validées ; préparation technique non normative. Aucun code applicatif ni migration SQL.  
Baseline : M170-A.2 `135766c14ea04469a1d9b6587bc165b6b7810a43`.

## 1. Autorité et limites

Ce document consolide les arbitrages du propriétaire après M170-A.2. En cas de divergence avec une formulation antérieure de l'ADR, les décisions ci-dessous font foi pour la conception future. Elles n'autorisent ni implémentation B1, ni activation du provider anonyme distant, ni déploiement, ni test réel avec des familles.

## 2. Décisions produit finales

| ID | Décision validée | Conséquence technique |
|---|---|---|
| P1 | Trois générations gratuites par espace invité. Les erreurs techniques ne sont pas débitées. Le solde restant est conservé au rattachement. | Quota serveur, idempotent par generationId, sans reset à la conversion. |
| P2 | Un seul profil enfant par espace invité. | Bootstrap atomique/idempotent d'une famille et d'un profil uniques. |
| P3 | Un seul appareil avant rattachement. Multi-appareil après compte adulte. | Device/session invités contrôlés côté serveur. |
| P4 | Perte définitive de l'espace invité acceptable : mode découverte. | Pas de récupération dédiée. Avertissement clair avant usage/génération. |
| P5 | Adresse déjà associée à un compte : rattachement refusé, sans fusion. | Espace invité préservé intact ; connexion au compte existant séparément. |
| P6 | Solde restant conservé au rattachement ; crédits consommés non rendus. | Historique et compteur transférés sans reset. |
| P7 | Niveau scolaire modifiable à tout moment, y compris en invité ; PIN parental désactivé en invité. | Mutation niveau autorisée pour le profil invité unique, avec CAS/révisions et historique cohérent ; aucune route PIN invitée. |
| P8 | Tests Supabase sur stack locale jetable uniquement. Provider distant non activé sans autorisation explicite ultérieure. | B0 isolé, sans secret réel, appel IA réel, coût ou changement distant. |
| P9 | Conformité mineurs obligatoire avant toute mise à disposition réelle aux familles, même test externe. | Bloque l'ouverture familiale ; cadrer information parentale, base légale/consentement, minimisation, photos, sous-traitants, rétention/suppression et droits. |
| P10 | Confirmation e-mail obligatoire avant attribution de droits parentaux. | Preuve serveur d'email confirmé ; saisie ou envoi du lien insuffisants. |

## 3. Anti-abus durable — exigence transversale

Le propriétaire valide que la suppression des données pédagogiques d'un espace invité ne supprime pas les traces anti-abus nécessaires à la protection des quotas et des coûts IA.

### Événements à tracer côté serveur

Prévoir un registre séparé des données pédagogiques pour compter/corréler, sur une durée définie :
- création et bootstrap d'identités invitées ;
- rattachement, refus, révocation, suppression ou expiration d'un espace ;
- réservations, publications, échecs techniques et retries de génération, en distinguant tentative, débit et résultat ;
- signaux techniques d'appareil/session nécessaires ;
- signaux réseau et limites de débit nécessaires à la détection d'automatisation ;
- décisions de limitation, motif et fenêtre temporelle.

La suppression des quiz/progression ne purge pas automatiquement les agrégats anti-abus encore nécessaires.

### Garde-fous de confidentialité

- Ne pas présenter une empreinte navigateur persistante/invasive comme une identification fiable d'une personne.
- Ne pas faire du fingerprinting probabiliste intrusif une condition normale d'accès.
- L'IP est un signal anti-automatisation, pas une personne ni une famille ; prudence pour foyers, écoles et réseaux partagés.
- Privilégier compteurs pseudonymisés, fenêtres temporelles, seuils progressifs, accès restreint et rétention documentée.
- Ne pas conserver durablement des IP brutes sans nécessité démontrée et validation conformité.
- Ne pas bloquer automatiquement une famille sur la seule base d'une IP partagée.
- Définir finalités, durées, accès, purge et information dans le cadrage P9.

Limite à reconnaître : supprimer le stockage local peut permettre de créer une nouvelle identité anonyme. Les traces et limites serveur rendent l'abus plus difficile et détectable, mais ne garantissent pas « trois générations par personne ». Ne pas promettre une prévention absolue.

## 4. Corrections à répercuter dans M170-A

1. **P7** : corriger la matrice F3 qui indique actuellement « niveau fixé au bootstrap ». Un invité bootstrappé peut modifier le niveau de son profil unique. La mutation doit préserver CAS/révisions profil et famille, snapshot cohérent et historique de niveaux ; le PIN reste interdit.
2. **P1/P6** : quota de trois attaché à l'espace/identité invitée côté serveur ; solde et historique conservés au rattachement. Séparer quota pédagogique et signaux anti-abus.
3. **P4** : aucune récupération à construire ; avertissement obligatoire. Perte des données pédagogiques ne purge pas le registre anti-abus.
4. **P5** : email déjà existant = refus non destructif, aucune fusion.
5. **P8/P10** : B0 teste localement les deux configurations de confirmation email, mais la configuration cible de production doit exiger la confirmation. Aucune modification distante.
6. **P9** : bloque toute ouverture à des familles ; ne bloque pas les tests techniques isolés sur stack locale avec données synthétiques.

## 5. B0 — vérification empirique seulement

### Préconditions

- Supabase CLI/stack locale jetable et isolée.
- Aucun secret réel ou distant, aucun changement de configuration distante.
- Fixtures synthétiques ; aucun contenu/photo d'enfant.
- Aucun appel au fournisseur IA, aucun coût.
- Instance jetable supprimée après collecte ; aucun environnement partagé touché.

### Scénarios minimums

**Identité/bootstrap**
1. `signInAnonymously` crée un principal anonyme identifiable côté serveur par `getUser()`.
2. Claim `session_id` présent et utilisable par le mécanisme M159 ; enrôlement appareil.
3. `is_anonymous` est une preuve serveur, jamais une valeur acceptée du client.
4. Bootstrap concurrent/idempotent produit exactement une famille et un profil.
5. Second appareil, second profil et routes parentales refusés en invité.

**Niveau/PIN**
6. Changement de niveau invité : contrôle du profil unique, CAS/révisions famille+profil, snapshot cohérent, retry et même niveau no-op.
7. Routes PIN refusées en invité.

**Conversion**
8. Confirmation activée : email lié mais identité reste anonyme jusqu'à confirmation ; mot de passe seulement après confirmation ; refresh session puis vérification serveur de `is_anonymous === false`, `email_confirmed_at` non nul et même `user.id`.
9. Confirmation désactivée : identité non anonyme sans email confirmé reste sans droits parentaux.
10. Email existant : refus sans fusion, suppression ni altération de l'espace invité.
11. Reprise après perte de réponse/fermeture à chaque étape ; aucune finalisation prématurée ; aucun mot de passe/token brut persistant côté client.
12. Comportement des access/refresh tokens antérieurs mesuré ; ne pas annoncer révocation immédiate sans preuve.
13. Device/session révoqué refusé même si un ancien JWT reste valide.

**Quota/anti-abus**
14. Réservations concurrentes : au plus trois générations publiées par espace ; quatrième refusée.
15. Erreur technique, source illisible, timeout et retry idempotent ne provoquent pas de double débit ; publication débitée une fois.
16. Solde restant inchangé au rattachement simulé.
17. Suppression pédagogique n'efface pas les agrégats anti-abus encore requis.
18. Créations répétées et signaux réseau partagés : limites progressives sans blocage fondé uniquement sur IP.
19. Journaux sans mot de passe, token brut, photo ou contenu scolaire.

### Livrables B0

- Rapport des comportements Supabase observés, versions/configurations locales et limites.
- Tests reproductibles et traces expurgées.
- Matrice confirmé / infirmé / inconnu.
- Recommandations de contrat B1, sans code applicatif ni migration.
- Preuve que le projet distant, main et branches M160–M169 sont inchangés.

## 6. Suite proposée, non autorisée par ce document

- B1 : identité invitée et bootstrap, après revue B0 et accord explicite.
- B2 : quota invité et registre anti-abus atomiques/idempotents.
- B3 : conversion adulte et refus email existant.
- B4 : E2E L1/L2/L3, puis L4 sur appareils réels avant élargissement.
- P9 : cadrage conformité en parallèle, impérativement avant toute mise à disposition familiale.

## 7. Critères d'arrêt B0

Arrêter et rapporter le blocage si une stack locale isolée est impossible, si un secret réel/service distant/appel payant est nécessaire, si l'identité stable ou la séparation invité/adulte n'est pas démontrée, si un JWT/session révoqué accède encore aux routes sensibles, si le bootstrap concurrent duplique des ressources, ou si l'anti-abus impose une collecte intrusive/non justifiée.

## 8. Statut

- P1–P10 : décisions produit validées.
- Supabase Auth anonyme : recommandation M170-A, sous réserve des preuves B0.
- M170-A.2 : livraison documentaire validée ; aucune preuve empirique Supabase.
- B0 : prochain lot proposé, non exécuté.
- B1–B4 : non autorisés.
- Provider anonyme distant : non activé ; autorisation explicite ultérieure requise.
- Mise à disposition réelle aux familles : bloquée par P9.
