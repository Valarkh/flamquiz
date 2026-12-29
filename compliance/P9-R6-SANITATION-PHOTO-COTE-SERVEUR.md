# P9-R6 — Limite de confiance du prétraitement photo : contrôle serveur des métadonnées

**Références :**
- P9-R2 : branche `vibe/p9-r2-photo-fail-closed-634a74`, rapport `reports/P9-R2-RAPPORT-20261229.md`.
- Baseline backend P9-R4 : `vibe/p9-r4-pre-auth-gates-634a74` @ `911b8ec3421cfa1a36df43a6ae1c809785571c47`.
- Analyse préparatoire indépendante ; aucun code applicatif modifié.

## 1. Protection effectivement livrée par P9-R2

Le navigateur legacy appelle `sanitizeImage(file)` avant le pont IA :
- décodage via `createImageBitmap` ;
- dessin dans un canvas ;
- réencodage en nouveau Blob JPEG ;
- dimension maximale 1600 px ;
- refus fail-closed en cas d'échec ;
- fermeture du bitmap.

Le rapport P9-R2 prouve sur Chromium, avec une fixture EXIF/GPS synthétique, que les octets transmis dans le parcours testé ne contiennent plus le segment APP1/marker GPS injecté. Le parcours intégré L3 avec provider simulé vérifie aussi les octets reçus par ce provider.

**C'est une protection réelle du parcours navigateur testé.**

## 2. Limite de confiance découverte côté serveur

Dans la baseline R4, `backend/src/ai.js` :
- accepte les data URLs JPEG, PNG et WebP ;
- vérifie MIME, magic bytes, poids et dimensions ;
- calcule un SHA-256 ;
- conserve les octets base64 reçus dans l'objet parsé ;
- transmet ces mêmes données au fournisseur IA.

La fonction ne décode pas puis ne réencode pas l'image et ne retire pas les métadonnées EXIF/IPTC/XMP. La route IA accepte une requête backend directe, puis appelle cette validation serveur.

**Conséquence :** un client modifié ou un appel API direct peut contourner le prétraitement canvas P9-R2 et transmettre au backend une image valide qui contient encore des métadonnées. Le backend peut alors transmettre ces octets au fournisseur. La validation de signature/dimensions M168 n'est pas une sanitation de métadonnées.

Il s'agit d'une limite de défense en profondeur, pas d'un échec du test P9-R2 : celui-ci prouve le chemin navigateur normal, pas la résistance à un client hostile.

## 3. Exigence recommandée

La frontière serveur doit devenir l'autorité finale pour les octets envoyés au fournisseur :

1. Le backend décode chaque image avec un décodeur maintenu et configuré pour refuser les formats/codages non pris en charge.
2. Il borne le nombre de pixels et les dimensions avant toute allocation mémoire non maîtrisée, avec une limite de ressources et un timeout.
3. Il réencode dans un format canonique (JPEG ou WebP, choix à mesurer) sans métadonnées EXIF/IPTC/XMP, sans profil ou commentaire inutile.
4. Il vérifie les octets canoniques produits, leurs dimensions et leur taille.
5. Il transmet exclusivement les octets réencodés au fournisseur ; jamais les octets originaux.
6. Il ne persiste ni l'original ni le fichier canonique au-delà de la requête.
7. Si le décodage/réencodage ne peut pas être prouvé, il refuse la génération sans réservation/débit de quota ni appel fournisseur.

Le réencodage serveur ne remplace pas le prétraitement client : conserver les deux réduit les transferts inutiles et protège aussi contre les clients qui contournent l'interface.

## 4. Tests obligatoires à prévoir

- JPEG avec EXIF GPS, IPTC, XMP, commentaires et profils : les marqueurs connus sont absents des octets reçus par le provider simulé.
- PNG avec chunks textuels et metadata : aucune métadonnée inutile ne subsiste après canonisation.
- WebP avec chunks metadata : absence après canonisation.
- Image tronquée, polyglotte, faux MIME, dimensions géantes, bombes de décompression, payload excessif : refus sûr et borné.
- Appel direct backend avec photo contenant EXIF : le provider simulé ne reçoit que l'image canonique, ou aucun appel en cas de refus.
- Contrôler que les octets source ne sont jamais utilisés après canonisation.
- Confirmer zéro débit/réservation et zéro appel fournisseur si le décodage/réencodage échoue.
- Vérifier les formats d'orientation : l'orientation visuelle doit être préservée sans conserver le tag EXIF Orientation.
- Exécuter L1, L2 Chromium et L3 avec Supabase/Postgres réels locaux et provider simulé ; L4 sur appareils réels ensuite.

## 5. Contraintes de conception

- Ne pas augmenter les limites d'images sans mesure mémoire.
- Ne pas installer une dépendance native lourde sans évaluer la compatibilité du runtime d'hébergement.
- Ne pas écrire les images ou empreintes dans les logs.
- Ne pas stocker de photos dans Supabase Storage par défaut ; le stockage objet est désactivé dans la configuration locale actuelle et aucun bucket applicatif n'a été repéré dans les migrations examinées.
- Le comportement doit rester simple pour l'enfant : photo refusée → message compréhensible et possibilité de réessayer, sans étape de validation parentale habituelle.
- L'échec technique ne consomme pas le quota IA, conformément à la décision produit.

## 6. Statut

- **Implémenté et testé :** sanitation navigateur P9-R2 dans le parcours normal Chromium/L3.
- **Non démontré :** sanitation côté serveur contre appels directs ou clients modifiés.
- **À concevoir :** stratégie de décodage/réencodage backend et choix de bibliothèque.
- **À implémenter :** après stabilisation R5 et intégration du gate R6, dans un lot distinct et borné.
- **Non validé :** fournisseur réel, traitement réel de photos d'enfants, conformité juridique/contractuelle.

Cette exigence ne doit pas être présentée comme déjà livrée par P9-R2.
