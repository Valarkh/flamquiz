# P9 — Matrice de conservation et d'effacement par finalité

**Statut :** spécification préparatoire. Les principes produit déjà validés sont distingués des durées proposées et des durées qui exigent une validation juridique/contractuelle.
**Branche :** `prep/p9-minors-compliance-20261229`.
**Aucune implémentation, purge réelle, modification de production ou activation de fournisseur distant n'est autorisée par ce document.**

## 1. Principes directeurs

1. Une durée unique ne doit pas être appliquée à toutes les données.
2. Pour chaque finalité, définir une durée en base active, un éventuel archivage intermédiaire, les accès autorisés, le déclencheur et la méthode d'effacement.
3. Ne pas conserver « au cas où ». L'archivage intermédiaire n'est admis que pour un besoin identifié ou une obligation, avec accès restreint.
4. Le retrait du consentement ou une demande d'effacement doit déclencher l'analyse et l'exécution des obligations applicables ; les éventuelles exceptions doivent être documentées.
5. Les sauvegardes techniques ne doivent pas servir de moyen de contourner un effacement. Leur cycle de rotation et la procédure de réapplication des suppressions après restauration doivent être définis.
6. La suppression doit couvrir les sous-traitants, stockages secondaires, exports et journaux concernés, selon leurs rôles et contrats.
7. Le responsable de traitement doit valider les durées finales avant ouverture réelle.

Références de méthode :
- CNIL, guide pratique des durées de conservation : https://www.cnil.fr/sites/cnil/files/atoms/files/guide_durees_de_conservation.pdf
- CNIL, cycle de vie des données : https://www.cnil.fr/fr/les-durees-de-conservation-des-donnees
- CNIL, journalisation : https://www.cnil.fr/fr/securite-tracer-les-operations
- RGPD, article 5(1)(e) et article 17.

La CNIL distingue base active, archivage intermédiaire et suppression/anonymisation. Elle indique que les journaux de sécurité sont généralement conservés sur une période glissante de six mois à un an, sauf justification particulière. Ce repère concerne les journaux, pas les données pédagogiques.

## 2. Matrice proposée

| Catégorie | Finalité | Règle de conservation proposée | Déclencheur / action | Statut |
|---|---|---|---|---|
| Identité invitée et profil enfant pseudonyme | Permettre l'accès au profil invité | Pas d'expiration automatique après quelques jours ou semaines. Tant que l'espace est utilisé et conservé conformément à la politique finale. Ne pas prolonger indéfiniment sans réévaluation. | Demande d'effacement, perte d'accès suivie d'une demande, ou éventuelle règle d'inactivité à définir après analyse. | Principe produit validé ; durée maximale finale à valider |
| Progression, résultats, étoiles, badges, historique | Continuité pédagogique | Conservés avec le profil actif, indépendamment de l'abonnement. Le rattachement adulte ne remet pas à zéro. | Effacement demandé ou fin de la durée active finalement définie ; appliquer les exceptions légales éventuelles. | Principe produit validé ; durée maximale finale à valider |
| Quiz générés | Permettre de rejouer/réviser | Conservés tant que le profil et l'usage pédagogique le justifient. Ne pas confondre quiz généré et image source. | Suppression du quiz/profil ou fin de la durée définie. | À valider |
| Photos sources envoyées à l'IA | Générer un quiz | Minimisation forte : ne pas les conserver durablement dans la base applicative si le traitement peut fonctionner en flux/transitoire. Si stockage temporaire indispensable, durée technique courte, documentée, automatiquement purgée. | Suppression après traitement réussi/échec et expiration du délai technique strictement nécessaire ; aucune réutilisation pour entraînement sans base distincte et information/choix valides. | Exigence de conception ; durée exacte et politique fournisseur inconnues |
| Prompts et payloads IA | Génération et diagnostic | Ne pas conserver le contenu brut par défaut. Préférer des métadonnées minimales et non directement identifiantes. | Effacement en fin de besoin opérationnel ; pas de journalisation brute. | Exigence de conception |
| Réponse IA brute / quiz publié | Finaliser et fournir le quiz | Conserver uniquement ce qui est nécessaire à la publication et à l'usage du quiz. Le quiz publié relève de la catégorie pédagogique, pas du journal brut. | Suppression selon cycle du quiz/profil ; purge des copies temporaires après publication. | À valider |
| Registre technique des générations (ex. generationId, état, empreinte) | Idempotence, reprise, résolution des états incertains | Durée limitée au besoin de reprise, anti-doublon et contestation technique. Éviter les empreintes ré-identifiantes conservées sans terme. | Purge/agrégation après expiration du délai opérationnel et résolution des états. | Durée et mécanisme à spécifier |
| Quota invité et traces anti-reset | Empêcher les abus et préserver le compteur P1 | Données distinctes des données pédagogiques, minimisées et pseudonymisées. Conservation après effacement pédagogique uniquement si nécessaire, proportionnée et annoncée ; pas de conservation indéfinie. | Expiration après période anti-abus validée ; suppression/anonymisation à échéance. | Principe P1 validé ; durée, signaux et base à valider |
| Logs sécurité et accès administrateurs | Détecter incidents, abus et accès anormaux | Cible de conception : période glissante de 6 à 12 mois, selon recommandations CNIL, sauf besoin précis justifiant une autre durée. Exclure tokens, mots de passe, photos, prompts bruts et données inutiles. | Purge automatique glissante ; gel ciblé d'éléments strictement nécessaires en cas d'incident/contentieux documenté. | Repère CNIL ; périmètre et durée finale à valider |
| Journaux applicatifs de diagnostic | Résoudre erreurs et dysfonctionnements | Durée plus courte que les logs de sécurité si possible ; contenu minimisé et pseudonymisé. Fixer la durée en fonction du cycle de diagnostic réel. | Purge automatique ; pas de conservation des payloads sensibles. | Durée à définir |
| E-mail adulte et état de confirmation | Authentification et compte parent | Tant que le compte adulte est actif et nécessaire au service ; traiter séparément l'archivage éventuel de preuves. | Suppression du compte, sous réserve d'obligations distinctes. | À valider |
| Attestations de majorité/autorité parentale et preuves de consentement | Démontrer le choix et la conformité | Conserver les preuves minimales tant que le traitement concerné est actif, puis éventuellement en archivage intermédiaire restreint pendant une durée de prescription/obligation précisément validée. Ne pas conserver de pièce d'identité puisqu'aucune pièce n'est demandée dans le parcours normal. | Retrait/fin du traitement : suppression ou archivage restreint justifié ; suppression à échéance. | Durée légale exacte à instruire |
| Historique des demandes d'accès/effacement/retrait | Exécuter les droits et démontrer le traitement de la demande | Conserver seulement la trace minimale nécessaire à la gestion et à la preuve de la demande, avec accès restreint. | Échéance définie selon obligations et prescription applicables. | À valider |
| Données de facturation futures | Obligations comptables et fiscales | Les pièces comptables pouvant être soumises à une conservation légale de dix ans doivent être séparées des données pédagogiques et conservées avec accès restreint. Ne pas étendre cette durée à tout le compte. | Archivage légal restreint puis destruction à échéance. | Applicable seulement si abonnement/facturation mis en place ; à valider avec comptabilité |
| Sauvegardes et réplicas | Continuité et reprise après incident | Cycle technique documenté, limité ; les suppressions doivent être répercutées à la restauration par un registre de suppressions ou mécanisme équivalent. | Expiration par rotation ; réapplication des suppressions lors de restauration. | Exigence technique ; configuration inconnue |
| Données chez les fournisseurs IA/hébergement | Exécuter les prestations | Durées, sous-traitants ultérieurs, localisation, accès support, entraînement et suppression doivent être connus contractuellement avant tout envoi réel de données d'enfants. | Purge fournisseur ou instruction d'effacement selon contrat ; preuve de traitement de la demande. | Bloquant avant ouverture réelle |

## 3. Décisions produit déjà acquises à ne pas remettre en débat

- L'espace invité ne doit pas expirer automatiquement après quelques jours ou semaines simplement parce que le parent n'a pas créé de compte ou pris un abonnement.
- L'enfant retrouve son profil et sa progression sur le même appareil, sous réserve que les données locales d'accès soient présentes et que l'espace soit toujours conservé.
- L'abonnement ne conditionne pas la conservation des acquis déjà obtenus.
- Le rattachement adulte ne remet pas la progression à zéro.
- Si l'espace invité est perdu avant rattachement (effacement du stockage local, réinstallation ou perte de l'appareil), la récupération reste impossible selon P4.
- Ces décisions n'écartent ni le droit à l'effacement, ni une politique de conservation proportionnée, ni les obligations légales.

## 4. Points techniques obligatoires pour Vibe

1. Inventorier les tables, colonnes, buckets, journaux, événements, sauvegardes et fournisseurs réels ; associer chaque élément à une finalité de la matrice.
2. Ajouter un registre documentaire des durées approuvées, versionné et rattaché à la finalité, pas une constante globale « retentionDays ».
3. Prévoir des tâches de purge sélective, idempotentes, observables et testables en mode dry-run avant toute activation.
4. Distinguer suppression logique, suppression effective en base active, archivage restreint et expiration des sauvegardes.
5. Empêcher les cascades SQL de supprimer des preuves légalement nécessaires, tout en empêchant qu'elles conservent des données pédagogiques après effacement.
6. Mettre en place une procédure de suppression chez les sous-traitants, et suivre les réponses/échecs.
7. Vérifier que les logs n'incluent pas de données sensibles ou contenus de photos/prompt.
8. Tester l'effacement complet d'un espace invité et d'un compte adulte, le retrait de consentement IA, l'effacement d'un quiz isolé, la suppression d'une photo temporaire, la purge des logs à échéance et la restauration d'une sauvegarde après effacement.
9. Ne pas implémenter une purge automatique des profils/progressions avant que le responsable de traitement ait approuvé la durée applicable et les modalités d'information.
10. Aucun fournisseur distant, secret réel, dépense, migration destructive ou purge réelle ne peut être activé sans autorisation expresse.

## 5. Questions bloquantes avant activation réelle

- Qui est juridiquement le responsable de traitement et quelle structure portera l'exploitation ?
- Quel fournisseur IA sera retenu, dans quelle région, avec quelle rétention, quels usages secondaires et quelles garanties d'effacement ?
- Quelle durée d'inactivité, si une durée maximale est nécessaire, est proportionnée pour un espace invité qui peut rester plusieurs mois sans abonnement ?
- Quelle durée de preuve est nécessaire pour les attestations et consentements, au regard des traitements et prescriptions effectivement applicables ?
- Quels cycles de sauvegarde et de réplication sont configurés chez les hébergeurs ?
- Une AIPD est-elle requise au regard du traitement réel, des mineurs, des photos et du fournisseur retenu ?

## 6. Références et limites

- CNIL, guide pratique des durées de conservation : la durée doit être déterminée par finalité ; le RGPD ne donne pas une durée chiffrée universelle.
- CNIL, « Sécurité : tracer les opérations » : période glissante de six mois à un an généralement recommandée pour les journaux, sous réserve d'une justification particulière.
- CNIL, principes RGPD : les données en base active ne sont conservées que le temps nécessaire ; archivage intermédiaire séparé et restreint lorsqu'il est justifié.
- Les durées comptables, fiscales, de prescription et de preuve doivent être confirmées selon le statut juridique, les contrats et les traitements effectivement retenus.

Ce document est une base de conception et non un avis juridique. Il ne rend pas P9 conforme à lui seul. La validation par le responsable de traitement et un conseil compétent reste nécessaire avant tout traitement réel de données d'enfants.
