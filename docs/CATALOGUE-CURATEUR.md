# Processus curateur du catalogue officiel — M174

## Périmètre

M174 ajoute le parcours opérationnel au registre partagé M173. Il ne crée ni moteur de publication parallèle, ni promotion automatique des quiz personnels ou historiques. Les contenus de test utilisés par les suites sont synthétiques et jetables : leur présence ne constitue aucune validation pédagogique de contenu réel.

L’espace parent comporte une entrée **Administration du catalogue**. Elle permet de soumettre une contribution, de la filtrer, d’examiner les questions et leurs preuves, de décider question par question, de publier explicitement, de révoquer, d’administrer les registrateurs et de consulter l’audit.

## Identité et permissions

Chaque route exige une session et un appareil actifs. Le registrateur est déduit de `principal.accountId` ; un `registrarId`, un validateur ou un compte fourni par le navigateur n’est jamais une preuve d’identité.

| Permission | Capacités |
| --- | --- |
| `contribute` | Soumettre une contribution et relire ses propres contributions |
| `validate_human` | Valider ou refuser humainement, sous réserve du conflit d’intérêts |
| `validate_automated` | Valider un fait simple avec preuves suffisantes, sous réserve du conflit d’intérêts |
| `revoke` | Révoquer une question incluse ou une autorisation globale |
| `administer` | Publier une version relue et administrer les registrateurs |

Le contributeur ne peut pas relire ou publier sa propre contribution. Un administrateur ne peut pas modifier sa propre habilitation. La désactivation révoque les permissions actives ; une réactivation ne les restaure pas automatiquement.

## Revue et publication

1. La contribution est privée et commence à l’état `pending`. Sa soumission ne crée aucune autorisation officielle.
2. Chaque question reçoit une empreinte SHA-256 et un historique append-only de décisions.
3. La revue porte sur la réponse **et** l’explication. Les contenus sensibles, ambigus, complexes ou contradictoires exigent un humain.
4. La validation automatisée exige deux sources de domaine concordantes, réellement indépendantes dans leur groupe et leur origine, qui corroborent la réponse et l’explication. Wikipédia ne suffit pas. Le serveur ne prétend pas vérifier la vérité ou l’indépendance réelle des sources.
5. La publication exige la permission `administer` et la confirmation `PUBLIER`. Seules les validations encore courantes sont incluses ; les questions en attente, refusées, expirées ou dont l’habilitation a été retirée sont exclues. Au moins une question valide est requise.
6. Le constructeur canonique M173 recalcule les identités, les hashes, la version immuable et le payload public. Une modification éditoriale passe par une nouvelle contribution et produit une nouvelle `quizVersion`.
7. La révocation globale exige `REVOQUER` et un motif. **La révocation d’une question incluse rend toute la variante indisponible**, conformément à M173. Les tentatives, documents et progressions personnelles sont conservés.

L’interface d’administration signale les erreurs réseau sans présenter une copie locale comme une nouvelle autorisation officielle. Les caches publics et personnels existants conservent leur politique M173.

## Classification de production M178

Les nouvelles contributions peuvent déclarer `contentProductionVersion: 1`. Ce contrat additif exige alors sur chaque question :

```json
{
  "contentClassification": {
    "level": "SIMPLE",
    "justification": "La question texte et son explication suffisent à l’objectif visé."
  }
}
```

- `SIMPLE` est le format par défaut : texte, choix, réponse, explication courte et distracteurs, sans média ni manipulation.
- `VISUEL` exige `mediaRequired: true` et au moins un média M177 valide, accessible et lié à la version de la question. Sa justification doit expliquer le bénéfice de la représentation.
- `INTERACTIF` exige `interaction: { kind: "physical-manipulation", instruction, benefit }`. Seule une manipulation physique guidée est actuellement rendue par le moteur enfant ; une animation décorative ou un type arbitraire est refusé.

La classification et sa justification font partie du hash de la question et de la version technique. Les médias sont ancrés par un `mediaDigest` sans dupliquer leur base64 dans la version technique. La revue d’une contribution M178 exige `classificationChecked: true` dans les preuves ; cela ne remplace ni la validation pédagogique humaine ni les droits.

Un curateur habilité à contribuer utilise **Créer une version corrigée**. Cette action préremplit une nouvelle contribution sans cocher l’attestation de droits. La correction doit être relue par un autre compte et produit une nouvelle `quizVersion` ; aucune question ou revue existante n’est mutée. Les contributions legacy sans `contentProductionVersion` restent acceptées sans classification ajoutée automatiquement.

## Amorçage exceptionnel du premier administrateur

Le premier administrateur doit être amorcé par le propriétaire avec une opération SQL contrôlée, après vérification hors bande de l’UUID du compte. Ce n’est pas un parcours libre-service et ce ne doit pas devenir le mode courant de gestion.

Exemple structurel à adapter et relire avant exécution dans l’environnement explicitement désigné par le propriétaire :

```sql
begin;

insert into flamquiz.catalogue_registrars(
  registrar_id, account_id, display_name, created_by
) values (
  'curator-bootstrap-a-remplacer',
  'UUID-DU-COMPTE-VERIFIE-HORS-BANDE',
  'Administrateur initial',
  'curator-bootstrap-a-remplacer'
);

insert into flamquiz.catalogue_registrar_permissions(
  registrar_id, permission, granted_by
)
select
  'curator-bootstrap-a-remplacer',
  permission,
  'curator-bootstrap-a-remplacer'
from unnest(array['contribute', 'validate_human', 'validate_automated', 'revoke', 'administer']) as permission;

commit;
```

Toute attribution ultérieure passe par l’interface d’administration et est journalisée avec son motif.

## Audit et anonymisation non arbitrée

Les validations, décisions et événements d’audit sont append-only. Les réponses HTTP du curateur excluent les identifiants de compte, de famille, de profil et les identifiants techniques sources privés.

La politique d’effacement ou d’anonymisation des contributeurs face à ces journaux **reste à arbitrer par le propriétaire**. Conserver les journaux préserve la traçabilité mais peut conserver des données personnelles ; les anonymiser peut réduire cette trace tout en affaiblissant la preuve historique. L’identité et le nom affiché du registrateur sont actuellement protégés par les déclencheurs d’immutabilité : toute anonymisation nécessitera donc une décision produit et une migration explicite. Aucun effacement silencieux n’est implémenté.

## Preuves

- `tests/l3/m174.test.js` : Auth et PostgreSQL réels, isolation, permissions, preuves, publication partielle, versions, concurrence, révocation, RLS et immutabilité.
- `runtime-app/test/integrated/m174-curator.e2e.test.js` : Chromium, backend HTTP, Auth et PostgreSQL réels, deux familles, erreur réseau, administration et captures.
- `runtime-app/test/unit/curator.test.js` et `runtime/test/runtime.test.js` : contrats du contrôleur et du client.
- Les suites M166, M169, M172 et M173 restent exécutées sans suppression ni skip.
