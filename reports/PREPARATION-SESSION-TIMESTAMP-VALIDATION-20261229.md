# Préparation — validation des horodatages de session

Branche : `prep/session-timestamp-validation-20261229`
Base : `43c9b02519ad6dd2049e36daf5bb267dcb5d5782` (M171).

## Constat
Le protocole de session doit comparer la fraîcheur de sessions locales et distantes. Les horodatages doivent être strictement valides et leur représentation doit permettre un ordre chronologique cohérent, y compris lorsque deux sources fournissent des offsets ISO différents.

## Correction isolée
- Validation d'un timestamp ISO date/heure avec secondes et suffixe UTC ou offset.
- Rejet des dates calendaires impossibles que `Date.parse` peut normaliser (ex. 31 février).
- Normalisation des timestamps acceptés en UTC canonique dans `sessionStamp`, pour préserver l'ordre chronologique entre offsets.
- Métadonnées de message (`v`, `type`, `profileId`) protégées contre un écrasement par le payload appelant.

## Tests et preuve
La CI exécute l'ensemble des tests runtime : **105 réussites, 0 échec, 0 skip** (sur le commit code précédent au dernier ajustement de nettoyage des tests ; nouvelle exécution en cours) sur le dernier commit.
[Run CI](https://github.com/Valarkh/flamquiz/actions/runs/52546315106)

## Limites
Cette contribution reste une correction locale du protocole et de ses validations. Elle ne modifie pas la stratégie de réconciliation du store, la persistance, les contrats backend ni l'authentification. Aucun test L2/L3/L4 n'est revendiqué.
