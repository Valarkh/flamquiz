# M183 — Restant à faire avant une bêta familiale privée

## 1. Conclusion courte

M183 a démontré un socle testable et corrigé deux défauts du cycle quiz. Elle n'a pas levé tous les blocages de bêta. Les lots ci-dessous restent à réaliser dans l'ordre de dépendance, sans modifier le corpus de référence ni simuler les fonctions absentes.

## 2. Lot 1 — Cycle de vie des profils et des familles — priorité critique

**État initial : ABSENT / PARTIEL.**

### Travail requis

- Définir le contrat de suppression d'un profil enfant rattaché à un compte adulte : autorisation parentale, réauthentification si nécessaire, confirmation explicite et conséquences affichées.
- Implémenter la route serveur et le contrôle UI correspondants.
- Répercuter la suppression sur documents, tentatives, progression, récompenses, sessions, PIN, caches IndexedDB/localStorage et outbox, sans toucher aux autres profils ni familles.
- Empêcher une ancienne session ou une ancienne copie locale de ressusciter le profil supprimé.
- Ajouter les tests L1/L2/L3 : deux profils dans une famille, deuxième famille témoin, suppression, reconnexion, rejeu d'une ancienne opération et restauration sur un second contexte.
- Traiter séparément suppression de famille, export et purge des sauvegardes ; ces opérations ne doivent pas être déduites de la suppression d'un profil.

**Critère de sortie :** le scénario M183 n°12 passe avec Auth/PostgreSQL réels et une preuve d'isolation, sans donnée réelle.

## 3. Lot 2 — Shell hors ligne et restauration — priorité critique

**État initial : PARTIEL.** Le quiz hors ligne fonctionne, mais le diagnostic M169 mesure `net::ERR_INTERNET_DISCONNECTED` et zéro écran au rechargement complet.

### Travail requis

- Identifier les ressources du shell parent, du runtime public et du legacy nécessaires au premier rechargement hors ligne.
- Mettre en cache une version cohérente de ces ressources sans cacher les autorisations officielles comme si elles étaient fraîches.
- Conserver la distinction entre copie locale non revalidée et projection certifiée.
- Tester démarrage à froid hors ligne, quiz déjà disponible, fin de quiz, retour réseau, synchronisation et absence de doublon.
- Définir puis tester export, sauvegarde indépendante et restauration sur un second appareil de test.

**Dépendance :** respecter les grants M180/M181 et leurs fenêtres de révocation ; ne pas affaiblir le fail-closed pour rendre le shell disponible.

**Critère de sortie :** rechargement hors ligne utilisable et restauration démontrée sur deux contextes/appareils de test, avec historique cohérent.

## 4. Lot 3 — Espace parental complet — priorité haute

**État initial : PARTIEL.** La création et la gestion courante fonctionnent, mais l'administration familiale reste incomplète.

### Travail requis

- Consultation parentale de l'activité et des résultats sans permettre la modification des réponses de l'enfant.
- Export des profils, quiz, leçons personnelles, résultats, progression, récompenses et historique utile.
- Révocation des appareils/sessions et récupération de compte sur parcours réel.
- Suppression de famille avec confirmation, avertissement, export préalable lorsque possible et politique de purge.
- Preuve du rollback atomique de `POST /family`, déjà signalé comme manquant dans la roadmap.
- Tests de reconnexion, changement d'appareil et conservation après perte éventuelle d'un abonnement.

**Dépendance :** Lot 1 pour les suppressions et Lot 2 pour export/restauration.

## 5. Lot 4 — Catalogue réellement utilisable — priorité haute

**État initial : PARTIEL.** La navigation et les autorisations sont solides ; le contenu et certaines recherches restent incomplets.

### Travail requis

- Construire le lecteur de cours enfant pour les leçons éditoriales autorisées, avec états vide, erreur et hors ligne honnêtes.
- Étendre la recherche aux notions, mots-clés, chapitres et compétences réellement exposés par des contenus autorisés.
- Ajouter le filtre par type de contenu sans présenter les références comme des leçons complètes.
- Obtenir confirmation des droits, revue professionnelle, validations humaines indépendantes et bindings M174/M180 avant toute mise à disposition.
- Arbitrer la divergence documentary M182 entre formulations historiques et lots 5e draft actuellement présents.
- Conserver la séparation entre rédigé, audité, prêt pour revue, validé, droits confirmés, autorisé, disponible en bêta et publié.

**Critère de sortie :** un enfant ouvre une vraie leçon autorisée, la retrouve par recherche/filtre et lance son quiz sans contenu fictif.

## 6. Lot 5 — Validation du fournisseur IA réel — priorité haute

**État initial : PARTIEL.** Seuls les fournisseurs simulés et le vrai backend ont été testés.

### Travail requis

- Faire approuver séparément le fournisseur, le modèle, le compte de test, le quota et le coût maximal par le propriétaire.
- Vérifier les paramètres, images, structure, nombre de questions, choix, corrections et explications sur le service réel.
- Mesurer latence et coût avec un journal minimisé, sans prompt, image ou donnée d'enfant dans les artefacts.
- Démontrer qu'un échec technique ne consomme pas le quota et qu'une reprise ne double ni appel ni publication.
- Vérifier contractuellement et techniquement la rétention/suppression des photos.
- Conserver la distinction entre test simulé, fournisseur de test et fournisseur réel dans le rapport.

**Critère de sortie :** un parcours réel autorisé et borné réussit, et les scénarios d'échec réels sont documentés sans dépense incontrôlée.

## 7. Lot 6 — CI et check Cloudflare — priorité haute

**État initial : BLOQUÉ pour le check externe.**

- Récupérer les logs du build Cloudflare `3801d5ae-ba00-41ef-82a4-adc46f6aa119` associé au HEAD de base.
- Identifier la cause réelle avant toute modification de configuration.
- Rejouer les deux workflows GitHub et le check externe sur le SHA final M183.
- Conserver les URL de runs et les artefacts TAP dans la PR.
- Aucun déploiement correctif sans autorisation distincte.

**Critère de sortie :** cause documentée et check vert, ou blocage externe explicitement accepté par le propriétaire avec motif et risque.

## 8. Lot 7 — Appareils, accessibilité et bêta — priorité moyenne après les lots 1 à 6

- Tester sur appareils physiques modestes et au moins deux contextes navigateurs réels.
- Revoir les rognages visibles sur l'ancien écran de résultat et le bord du catalogue synthétique.
- Vérifier navigation clavier, lecteur d'écran, contraste, réduction des animations et compréhension par un enfant.
- Compléter les captures du parcours parent et des corrections sur plusieurs résolutions mobiles.
- Terminer l'audit P9 global, les arbitrages juridiques, la restauration et les procédures de support/incident.
- Organiser ensuite une bêta familiale privée limitée, avec consentement et données de test appropriés.

## 9. Dépendances et ordre proposé

| Ordre | Lot | Dépend de | Preuve attendue |
|---:|---|---|---|
| 1 | Suppression profil/famille | Contrat parental et modèle de données | Scénario 12 L2/L3 réel et isolation témoin |
| 2 | Shell hors ligne/restauration | Contrats M180/M181 préservés | Rechargement à froid et restauration multi-contexte |
| 3 | Espace parental | Lots 1 et 2 | Export, révocation, rollback et suppression démontrables |
| 4 | Catalogue réel | Droits, revue et bindings | Leçon réelle autorisée ouverte, recherchée et jouée |
| 5 | IA réelle | Autorisation fournisseur/coût distincte | Succès et échecs réels bornés, quota exact |
| 6 | CI Cloudflare | Logs externes | Runs finaux verts ou blocage arbitré |
| 7 | Bêta privée | Lots 1 à 6 et P9 | Validation propriétaire explicite |

Le lot CI peut être investigué en parallèle sans modifier les fichiers applicatifs. Les lots catalogue et IA ne doivent pas commencer par une publication ou une dépense implicite.

## 10. Conditions minimales pour reconsidérer la bêta

- Aucun scénario essentiel ne reste **ABSENT** ou **BLOQUÉ**, notamment suppression de profil et restauration.
- Le cycle Parent → profils → leçon réelle autorisée → quiz → corrections → progression → reconnexion est validé avec preuves.
- Le shell hors ligne et la synchronisation sans doublon sont démontrés sur appareils représentatifs.
- Les contenus utilisés en bêta ont droits, revue et autorisations traçables.
- Le fournisseur IA réel est borné et ses échecs ne consomment pas indûment le quota.
- Les workflows et le check de publication sont verts ou leur blocage est formellement arbitré.
- La conformité P9, la sécurité, le support et la procédure de retour arrière sont validés.
- Le propriétaire donne une autorisation explicite de bêta privée. **M183 ne constitue pas cette autorisation.**
