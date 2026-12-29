# P9-R6 — Sauvegardes, journaux et résidence des données Supabase : implications opérationnelles

**Date de consultation des sources :** 29 décembre 2026.  
**Portée :** documentation officielle Supabase consultée ; aucun projet Supabase Flam'Quiz hébergé n'existe/ n'a été inspecté dans cette analyse. Les conditions exactes applicables dépendront du plan, de la région, des paramètres et de l'accord effectivement souscrit.

## 1. Sauvegardes PostgreSQL et rétention publiée

La documentation Supabase indique actuellement :
- Free : pas de sauvegarde quotidienne automatique ; l'export manuel via CLI et la conservation hors site sont recommandés.
- Pro : sauvegardes quotidiennes accessibles sur 7 jours.
- Team : 14 jours.
- Enterprise : jusqu'à 30 jours.
- PITR : option payante pour les projets éligibles, avec une fenêtre de restauration configurable ; la documentation indique qu'activer PITR remplace les sauvegardes quotidiennes standard.

Sources :
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery

**Implication Flam'Quiz :** ne pas choisir une durée de conservation applicative en supposant qu'une sauvegarde sera automatiquement supprimée à la même date. Les copies sauvegardées peuvent continuer d'exister jusqu'à expiration de la fenêtre contractuelle/technique applicable. Le plan gratuit ne doit pas être considéré comme offrant une sauvegarde quotidienne managée.

## 2. Journaux de plateforme

La documentation Supabase indique une rétention des journaux API et base de données qui dépend du plan :
- Free : 1 jour ;
- Pro : 7 jours ;
- Team : 28 jours ;
- Enterprise : 90 jours.

La plateforme expose plusieurs familles de journaux (API Gateway, Postgres, Auth, Storage, PostgREST, Edge Functions, Realtime, pooler). Les événements peuvent être inspectés et exportés ; les log drains peuvent les transférer vers une destination externe.

Sources :
- https://supabase.com/docs/guides/observability/logs
- https://supabase.com/docs/guides/platform/manage-your-usage/logs

**Implication Flam'Quiz :**
- la durée des journaux de plateforme n'est pas une durée de conservation métier ;
- les exports et log drains créent des copies supplémentaires, avec leurs propres accès et rétentions ;
- avant tout test avec familles, inspecter les champs réellement journalisés (notamment chemin contenant profileId, Auth actor ID, erreurs SQL et paramètres) ;
- désactiver toute journalisation de corps, bearer, e-mail, prompt, photo ou contenu pédagogique ;
- documenter les exports, personnes autorisées, destination et suppression.

## 3. Région et transferts hors région

La FAQ Supabase précise :
- la région AWS sélectionnée héberge la base principale, Auth, Storage et les sauvegardes associées ;
- la sélection d'une région ne signifie pas que toutes les données restent exclusivement dans cette région ;
- les données de compte client, certains accès support, télémétrie, logs et métadonnées de service peuvent être traités ailleurs ;
- Supabase indique que les logs de plateforme sont ingérés et stockés dans des centres de données de l'UE ;
- le support est mondial et peut accéder aux données lorsque cela est nécessaire pour traiter une demande ou un incident ;
- les transferts vers Singapour et les États-Unis sont décrits dans la FAQ comme encadrés par les clauses contractuelles types et les mesures complémentaires correspondantes.

Sources :
- https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq
- https://supabase.com/legal/customer-resources/data-processing-addendum
- https://supabase.com/regions

Pour Flam'Quiz, une région française (Paris, `eu-west-3`) ou une autre région UE pourra être comparée au moment de créer le projet réel. Le choix de région n'est pas à faire ici et ne suffit pas à valider juridiquement le fournisseur.

## 4. Effacement et restauration : risque de résurrection

Une sauvegarde antérieure à une demande d'effacement peut contenir les données supprimées ensuite. Restaurer cette sauvegarde peut donc réintroduire des lignes déjà effacées dans l'état courant.

La documentation Supabase confirme qu'un projet peut être restauré à un backup antérieur ou à un point PITR, et que les changements postérieurs au point de restauration ne sont pas inclus. La documentation précise également que les objets Storage ne sont pas inclus dans les backups PostgreSQL ; restaurer une ancienne base ne restaure pas automatiquement les objets supprimés après ce backup.

Sources :
- https://supabase.com/docs/guides/platform/backups

**Exigence architecturale à instruire :**
1. Toute procédure de restauration doit d'abord restaurer dans un environnement isolé.
2. Avant de rouvrir l'application, elle doit réappliquer les effacements intervenus après le point restauré.
3. Il faut donc étudier un registre minimal de demandes d'effacement indépendant des backups de la base restaurée, ou une procédure de rapprochement externe équivalente.
4. Ce registre de suppression est lui-même une donnée potentiellement personnelle/pseudonymisée : identifiant minimal, finalité, accès, durée et base doivent être validés avant implémentation.
5. Les objets Storage et les exports/log drains doivent avoir des procédures séparées.
6. La restauration doit être testée avec un profil synthétique effacé après la date du backup : aucune donnée ne doit redevenir accessible après remise en service.

Ne pas prétendre qu'une cascade SQL ou une suppression Auth efface les anciennes sauvegardes. Ne pas promettre une suppression immédiate de chaque copie si le service souscrit prévoit une purge différée.

## 5. Clauses contractuelles Supabase à vérifier

Le DPA public Supabase :
- qualifie généralement Supabase de sous-traitant/service provider vis-à-vis du client ;
- inclut les copies de données personnelles présentes dans les sauvegardes, journaux et dossiers support dans sa définition de Covered Data ;
- encadre les instructions, l'accès du personnel, les sous-traitants et les transferts ;
- précise que les métadonnées projet, journaux système, télémétrie et dossiers support peuvent être traités dans d'autres lieux que la région sélectionnée.

La page publique n'est pas la preuve qu'un accord a été signé par l'exploitant Flam'Quiz, ni que les réglages effectifs du projet sont connus.

## 6. Checklist à appliquer au projet réel avant toute donnée de famille

- [ ] Choisir explicitement le plan et la région, après estimation du coût total et des besoins de sauvegarde.
- [ ] Télécharger et archiver la version du DPA, la liste des sous-traitants et les documents de transfert applicables à la date de souscription.
- [ ] Vérifier les lieux de base, Auth, backups, logs, support, télémétrie, CDN et éventuels log drains.
- [ ] Relever les durées exactes dans le Dashboard et les paramètres de projet.
- [ ] Configurer les logs minimaux et tester l'absence de données enfant, tokens, prompt et photos.
- [ ] Désactiver les log drains et intégrations non nécessaires ; s'ils sont activés, les documenter comme sous-traitants/destinations supplémentaires.
- [ ] Définir le processus de suppression, y compris les backups et les objets Storage éventuels.
- [ ] Définir un protocole de restauration qui réapplique les demandes d'effacement postérieures au backup.
- [ ] Tester suppression, restauration isolée, réapplication des effacements et absence de résurrection.
- [ ] Faire vérifier le dispositif contractuel et juridique par la personne compétente avant les tests avec familles.

## 7. Conclusion et statut

- **Documenté par le fournisseur :** rétentions de backups et logs par plan, fonctionnement PITR, région principale, limites de résidence, rôle contractuel général et catégories de transferts.
- **Non observé pour Flam'Quiz :** plan, région, contrat signé, paramètres de logs, backups réels, support, exports, log drains et durée réellement configurée.
- **À concevoir :** mécanisme anti-résurrection après restauration et registre minimal d'effacements, si nécessaire.
- **À décider :** plan, région et éventuelles options payantes ; aucune dépense ni création de projet n'est autorisée par cette étude.
- **Non conclu :** conformité RGPD ou conformité mineurs.

Cette étude complète les analyses R3/R5/R6 sur l'effacement ; elle ne remplace ni le contrat réel, ni l'analyse juridique, ni les tests d'exploitation.
