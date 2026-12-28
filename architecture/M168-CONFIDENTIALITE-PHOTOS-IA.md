# M168 — Confidentialité, cycle de vie et sécurité des photos envoyées à l'IA

Statut : analyse préparatoire et exigences proposées ; aucune politique de conservation modifiée, aucun code modifié, aucun audit juridique ni test de production.
Référence de code : branche `feature/m166-e2e-integrated-20261228`, HEAD `608a273d394f72923bbf3b2a1b57ad05e5881a63`. Revalidation obligatoire sur le HEAD M167 accepté.
Branche documentaire : `prep/m168-ai-quality-20261228`.

## 1. Objectif et principe de minimisation

Une photo de leçon peut révéler bien plus que le contenu scolaire : prénom, nom, établissement, classe, annotations manuscrites, visage ou environnement domestique capturé accidentellement. Le traitement doit donc être conçu comme un flux temporaire de données potentiellement personnelles concernant des mineurs.

Principe cible :
- utiliser l'image uniquement pour produire le quiz demandé ;
- ne pas constituer une bibliothèque de photos d'enfants ;
- ne pas réutiliser les photos pour entraîner, évaluer ou améliorer un modèle sans base juridique et information distinctes, et sans décision explicite du responsable du service ;
- ne pas les rendre accessibles dans l'espace famille après génération ;
- ne pas les inclure dans les journaux, rapports, traces ou outils d'analytique ;
- ne pas conserver l'image source dans la base métier par défaut.

Le quiz produit est une donnée distincte de la photo source. Sa conservation relève des fonctions pédagogiques et des règles générales de conservation du compte, pas d'une autorisation implicite de conserver l'image.

## 2. Ce que le code M166 consulté permet réellement d'affirmer

### Éléments confirmés

- La route `POST /profiles/:id/ai/quiz` lit le corps JSON via `readJson(req, 18 * 1024 * 1024)`.
- `readJson` accumule les morceaux du corps dans un tableau de buffers, concatène le tout puis parse le JSON. Il ne persiste pas le corps sur disque dans le code consulté.
- `backend/src/ai.js` parse les data URLs JPEG/PNG/WebP en mémoire, vérifie le type déclaré et la taille décodée (maximum 4 MiB par image), puis transmet les données base64 au fournisseur.
- La route transmet les images à `generateQuiz`, mais l'appel ne contient pas de fonction de persistance des images.
- La publication du quiz utilise les questions et métadonnées générées ; le code consulté ne transmet pas les images source à `publishQuizVersion`.
- `sendJson` place `cache-control: no-store` sur les réponses JSON.
- Le serveur renvoie des erreurs structurées et un message générique pour les erreurs internes ; le code consulté ne sérialise pas automatiquement les corps de requête dans ces réponses.

### Éléments non établis — ne pas transformer en garanties

- L'absence de persistance dans ces fonctions ne prouve pas l'absence de copies dans les reverse proxies, systèmes d'observabilité, crash dumps, traces d'hébergement, sauvegardes, fournisseur IA ou outils tiers.
- Le code inspecté ne démontre pas une purge mémoire immédiate ni une remise à zéro cryptographique des buffers. Le ramasse-miettes JavaScript ne doit pas être présenté comme un mécanisme d'effacement garanti.
- Aucun contrat fournisseur, paramètre de rétention, politique d'entraînement, région de traitement, sous-traitant, ou délai de suppression fournisseur n'a été vérifié ici.
- Aucun inventaire complet des logs, APM, CDN, WAF, sauvegardes ou configurations de déploiement n'a été fourni.
- Le contrôle du type repose sur le data URL déclaré et le décodage base64 ; le code consulté ne démontre pas un décodage réel du fichier image ni une vérification dimensions/pixels.
- Le stockage local navigateur, caches, captures d'écran et sauvegardes système sont hors du périmètre démontré par ces fichiers backend.

Conclusion : dans le code applicatif examiné, les photos sont traitées en mémoire et ne sont pas incluses dans l'enregistrement du quiz. Ce constat est limité au chemin de code lu et ne constitue pas une garantie de suppression bout en bout.

## 3. Cycle de vie cible d'une image

1. **Sélection** : la photo reste sur l'appareil tant que l'utilisateur n'a pas confirmé la génération. Montrer clairement les images choisies et permettre leur retrait avant envoi.
2. **Préparation locale** : limiter formats, nombre, dimensions, pixels et poids ; retirer les métadonnées EXIF/GPS lors d'un ré-encodage si le navigateur le permet de façon fiable. Ne pas altérer le contenu pédagogique lisible.
3. **Transport** : HTTPS uniquement ; authentifier famille, profil et appareil ; appliquer limite de taille avant accumulation complète si possible ; refuser les types incohérents.
4. **Traitement backend** : traiter dans un flux temporaire, sans écriture disque volontaire ; ne jamais écrire la photo, data URL, prompt complet ou contenu fournisseur dans les logs.
5. **Transmission fournisseur** : transmettre uniquement les images sélectionnées et le prompt minimal ; aucun nom d'enfant, e-mail, identifiant de famille ou identifiant de profil dans le prompt sauf nécessité démontrée.
6. **Fin du traitement** : abandonner les références aux buffers et ne pas les réutiliser ; ne pas prétendre à un effacement mémoire déterministe. Vérifier les contrôles de rétention et suppression côté fournisseur.
7. **Résultat** : ne conserver que le quiz validé et les métadonnées strictement nécessaires à son usage. Pas d'image source dans la version publiée ni dans les snapshots de famille.
8. **Incident/échec** : ne pas conserver la photo pour faciliter le diagnostic. Demander une nouvelle sélection si nécessaire ; utiliser un identifiant d'opération et des codes d'erreur non sensibles.

## 4. Données autorisées dans les journaux

Journaliser des métadonnées minimales :
- identifiant d'opération aléatoire ;
- horodatages et durée ;
- version du service, fournisseur/modèle sous forme non secrète ;
- nombre d'images, types autorisés, tailles et dimensions, sans contenu ;
- statut final et code d'erreur normalisé ;
- consommation de tokens/coût si nécessaire ;
- famille/profil sous identifiants internes pseudonymisés seulement si nécessaire au quota, avec contrôle d'accès et rétention définie.

Ne jamais journaliser :
- image binaire, base64, data URL, miniature ou URL temporaire ;
- prompt complet si celui-ci peut contenir des informations personnelles ;
- texte OCR ou transcription brute extraite de la leçon ;
- réponses complètes du modèle ou contenu du quiz dans les logs techniques ;
- bearer token, clé API, cookie, secret, e-mail ou nom d'enfant ;
- corps HTTP complet ou en-têtes d'authentification.

Les logs d'accès HTTP doivent exclure les corps et secrets. Vérifier les reverse proxies et services d'observabilité : la règle doit être appliquée à chaque couche, pas uniquement dans le code Node.

## 5. Fournisseur IA : exigences avant tout appel réel

Avant d'activer un fournisseur en production ou d'exécuter une campagne payante, obtenir et examiner les documents contractuels et paramètres actuels :
- rôle du fournisseur dans le traitement et accord de traitement des données applicable ;
- utilisation ou non des entrées/sorties pour entraînement ou amélioration ;
- rétention par défaut, options de rétention réduite et exceptions de sécurité/abus ;
- région de traitement et éventuels transferts internationaux ;
- sous-traitants et conditions de suppression ;
- modalités de traitement des demandes de droits et incidents ;
- journaux fournisseur, identifiants de requête et durée de conservation ;
- paramètres précis à configurer pour le modèle/API réellement utilisé.

Ne pas supposer que deux produits ou endpoints du même fournisseur ont les mêmes conditions. Ne pas écrire « aucune conservation » ou « pas d'entraînement » dans l'interface tant que le contrat et la configuration active ne le démontrent pas.

Aucun choix fournisseur/modèle, secret, appel réel ou dépense n'est autorisé par cette préparation.

## 6. Photos de mineurs et information des familles

Avant ouverture publique, faire valider par la personne compétente :
- information compréhensible du parent sur les images envoyées, le fournisseur, les finalités, la durée et les droits ;
- rôle du parent et règles applicables lorsque l'enfant utilise l'appareil ;
- base juridique et conditions spécifiques aux services destinés aux enfants ;
- minimisation et nécessité de chaque donnée collectée ;
- éventuelle analyse d'impact si le traitement envisagé et le contexte l'exigent ;
- contrats de sous-traitance, transferts et sécurité ;
- procédure de demande d'accès, suppression, rectification et incident.

Le présent document est une spécification technique, pas un avis juridique ni une conclusion de conformité RGPD. Ne pas demander aux enfants de photographier volontairement des visages, documents d'identité ou informations privées. Ajouter une consigne simple demandant de cadrer uniquement la leçon et de masquer les informations personnelles visibles lorsque cela ne nuit pas à l'exercice.

## 7. Sécurité technique et contrôles

- HTTPS obligatoire entre application, backend et fournisseur.
- Vérifier l'authentification et l'appartenance du profil avant tout appel IA.
- Valider format réel, dimensions, nombre de pixels et taille décodée ; rejeter les fichiers malformés et décompression pathologique.
- Limiter taille de corps en streaming et arrêter la lecture dès dépassement ; le plafond JSON de 18 MiB doit être cohérent avec les limites base64 et les trois images maximales.
- Ré-encoder les images dans un format sûr lorsque la qualité pédagogique est préservée ; retirer EXIF/GPS.
- Désactiver les caches de réponses et s'assurer que les CDN/proxies ne mettent jamais en cache les requêtes/réponses contenant les images.
- Configurer des délais et annulations côté serveur ; une annulation navigateur ne prouve pas l'arrêt fournisseur.
- Appliquer permissions minimales et secrets côté serveur uniquement.
- Ne pas exposer les images via URL publique, stockage objet public ou lien non signé.
- Éviter les traces d'erreur contenant objets requête/réponse complets.
- Séparer l'environnement de test des données de familles réelles.

## 8. Suppression et demandes parentales

La conception cible doit distinguer :
- suppression du quiz : supprime les données pédagogiques du quiz selon le contrat d'export/suppression ;
- suppression du profil/famille : supprime ou anonymise les données liées dans les systèmes actifs et programme l'expiration des sauvegardes selon la politique documentée ;
- photo source : non conservée dans la base métier par défaut ; si une couche technique ou fournisseur la conserve temporairement, la durée et le mécanisme de purge doivent être documentés ;
- logs de sécurité : minimisés et à durée limitée ; les identifiants pseudonymisés ne sont pas automatiquement anonymes.

Une demande de suppression ne peut pas promettre l'effacement instantané de toutes les sauvegardes ou journaux si l'architecture ne le permet pas. Expliquer précisément les délais et exceptions avant lancement.

## 9. Tests de confidentialité à intégrer à M168

Tests déterministes sans fournisseur réel :
1. Le corps image n'est jamais écrit dans les tables métier.
2. La publication quiz ne contient ni data URL ni base64.
3. Les logs applicatifs et erreurs ne contiennent ni photo, ni prompt brut, ni token.
4. Les logs proxy/APM sont configurés sans corps de requête et vérifiés sur environnement de test.
5. Les réponses et erreurs ont `cache-control: no-store`.
6. Les fichiers malformés, types falsifiés, images surdimensionnées et dimensions extrêmes sont refusés avant appel fournisseur.
7. Le dépassement du corps HTTP interrompt la lecture sans accumuler le reste.
8. Les images d'une famille ne sont jamais accessibles à une autre famille.
9. Aucun identifiant personnel n'est ajouté au prompt sans justification.
10. Le quiz sauvegardé demeure jouable après abandon des buffers sources ; aucune photo n'est nécessaire à sa lecture.
11. Les événements de diagnostic ne contiennent que des métadonnées autorisées.
12. Une erreur fournisseur n'entraîne pas de persistance involontaire de l'image ou de sa représentation encodée.
13. Les mécanismes de suppression/expiration sont testés pour chaque stockage identifié, y compris les files d'attente et systèmes d'observabilité.
14. Une revue de configuration confirme la politique de rétention effective du fournisseur sélectionné avant activation.

Tests avec fournisseur réel uniquement après validation contractuelle, technique et financière. Ne pas utiliser de photos personnelles d'enfants pour les tests initiaux.

## 10. Inventaire de preuves requis après M167

Vibe devra relever, sans présumer :
- tous les composants client qui lisent, redimensionnent, convertissent, prévisualisent ou mettent en cache les photos ;
- le parcours exact des octets jusqu'au backend et au fournisseur ;
- stockage temporaire éventuel, fichiers temporaires, logs, traces, CDN et proxies ;
- configuration fournisseur réellement active et documentation contractuelle correspondante ;
- politique de conservation de chaque couche et procédure de purge ;
- champs réellement persistés dans quiz_versions et snapshots ;
- fonctionnement de la suppression parentale et de la suppression de famille ;
- éventuelle télémétrie navigateur.

Chaque constat devra être étiqueté `CONFIRMED`, `NOT_FOUND_IN_SCOPE` ou `UNKNOWN`. Une recherche limitée au dépôt ne peut pas certifier la configuration d'un hébergeur ou d'un fournisseur.

## 11. Ordre de travail recommandé

1. Revalider le flux photo sur le HEAD M167 accepté.
2. Faire l'inventaire des couches de stockage/logs et du fournisseur réellement configuré.
3. Appliquer la minimisation et la validation réelle des images.
4. Garantir l'exclusion des corps sensibles des logs, caches et traces.
5. Documenter les conditions et durées fournisseur avant activation.
6. Tester absence de persistance et suppression sur les couches identifiées.
7. Faire valider les informations familles, contrats et obligations réglementaires avant ouverture publique.

## 12. Statut et limites

État : **PREPARED**. Le code M166 examiné montre un traitement applicatif en mémoire et aucune transmission des images à la fonction de publication du quiz. Il ne démontre pas l'effacement mémoire, l'absence de rétention dans l'infrastructure ou chez le fournisseur, ni la conformité juridique complète. Aucun correctif, test, purge ou contrôle contractuel n'est déclaré effectué. Revalider après M167.
