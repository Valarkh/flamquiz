# Contrat fonctionnel — sélection du profil enfant et PIN

> **Statut :** proposition technique de travail dérivée de DEC-031 ; à valider avant implémentation.
> **Périmètre :** appareil familial partagé, sélection du profil actif, attribution des activités, PIN facultatif et contrôle parental.
> **Hors périmètre :** authentification parentale (M149/M151), moteur de fin de quiz M153, fournisseur backend, migration et intégration au HTML actif.

## 1. Modèle de session

- Une session authentifiée appartient au compte parent et à une seule famille.
- La session parentale ne change pas lorsque l'utilisateur passe d'un profil enfant à un autre.
- L'application conserve un `activeChildProfileId` dans le contexte local de navigation.
- Ce contexte ne constitue pas une preuve d'identité enfant ; il indique simplement le profil actuellement utilisé sur l'appareil familial.
- Chaque opération métier est attribuée explicitement à un identifiant stable de profil enfant. Le serveur vérifie que ce profil appartient à la famille de la session.
- Aucun identifiant de profil fourni par le client ne suffit à accéder à une autre famille.

## 2. Sélection et changement de profil

1. Le sélecteur affiche les profils enfants de la famille déjà chargés par la session parentale.
2. L'enfant choisit son profil.
3. Si aucun PIN n'est actif sur ce profil, l'espace s'ouvre immédiatement.
4. Si un PIN est actif, l'application demande le PIN avant d'ouvrir l'espace.
5. Après ouverture, toutes les nouvelles opérations utilisent explicitement le profil actif.
6. Le changement de profil remplace le contexte actif ; il ne copie, ne déplace ni ne fusionne aucune donnée.

Le sélecteur doit être disponible depuis l'espace enfant sans passer par les réglages parentaux. Les fonctions de gestion familiale restent inaccessibles depuis cet espace.

## 3. PIN

- Le PIN est facultatif et propre à chaque profil.
- L'enfant peut choisir de l'activer et de le configurer selon une UX adaptée à son âge.
- Le PIN ne doit jamais être stocké en clair ; prévoir un dérivé cryptographique adapté et une limitation des essais.
- Le PIN protège l'ouverture du profil dans l'usage quotidien ; il n'est pas présenté comme une authentification forte et ne remplace pas les contrôles serveur.
- Le parent dispose d'une action explicite « Supprimer le code PIN » après accès à son espace parental authentifié.
- La suppression du PIN est une opération de sécurité distincte, journalisée sans enregistrer le secret, et sans effet sur les données pédagogiques.
- Un oubli de PIN ne doit pas obliger à supprimer ou recréer le profil.
- Le comportement en cas d'essais erronés, le délai de blocage, la longueur et le protocole de stockage restent à arbitrer avant développement.

## 4. Attribution et intégrité des données

- Chaque quiz, tentative, résultat, récompense, événement de progression et préférence enfant est rattaché à un `childProfileId` stable.
- Une opération créée dans le profil A ne peut jamais être réattribuée au profil B par simple changement du sélecteur après coup.
- Lors d'un changement de profil, toute opération en cours doit être terminée ou explicitement mise en pause avant le changement ; aucun résultat ne doit être écrit dans le mauvais profil.
- Les opérations en attente de synchronisation conservent le profil auquel elles ont été créées.
- Les règles d'idempotence, de révision, de conflits et de snapshots du moteur M153 demeurent sous la responsabilité de M153 ; ce contrat ne les redéfinit pas.

## 5. Autorisations

- Le parent authentifié peut gérer les profils et supprimer leur PIN.
- Le profil actif ne donne aucun droit de gestion parentale.
- La sélection libre entre profils de la même famille est une règle produit explicite de l'appareil familial partagé, pas une permission de franchissement inter-familles.
- Le serveur doit vérifier l'appartenance du profil à la famille de la session pour chaque lecture et écriture.
- Les requêtes vers une autre famille sont refusées sans révéler l'existence ni le contenu de ses profils.
- Les fonctions de facturation, de gestion de compte, de suppression de famille, de restauration et de révocation des appareils restent réservées au parent.

## 6. Scénarios d'acceptation

1. Sans PIN, l'enfant A ouvre le sélecteur et choisit le profil B sans intervention parentale.
2. Avec PIN, le profil B ne s'ouvre qu'après saisie du code correct.
3. Le PIN de B n'empêche pas l'ouverture d'un profil A sans PIN.
4. Le parent supprime le PIN de B ; B devient accessible sans code et aucune donnée n'est modifiée.
5. Un quiz commencé dans A puis suivi d'un changement vers B ne peut pas enregistrer son résultat dans B.
6. Une opération créée dans A hors ligne conserve A comme destinataire lors de la synchronisation ultérieure.
7. Une tentative de lecture/écriture d'un profil d'une autre famille est refusée côté serveur.
8. Le changement de profil ne permet jamais d'accéder aux fonctions parentales.
9. Deux profils portant le même prénom restent distinguables par leur identité stable et leur avatar/autre repère d'interface.

## 7. Preuves attendues

- **L0 :** contrats, invariants et tests déterministes documentés.
- **L1 :** prototype isolé et tests simulés, sans prétendre valider l'autorisation backend.
- **L2 :** tests navigateur réels, notamment changement de profil pendant/entre activités et persistance locale.
- **L3 :** tests backend réel multi-profils et multi-familles, y compris requêtes manipulées.
- **L4 :** validation sur appareils réels en usage familial.

Aucune preuve de ces niveaux n'est revendiquée par ce document.
