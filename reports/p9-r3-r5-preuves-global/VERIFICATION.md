# Vérification croisée des preuves P9-R3 / P9-R5

## Correspondance des ensembles

| Passe exécutée | Dossier de preuves | Artefacts | Manifeste original | Manifeste figé à utiliser |
|---|---|---:|---|---|
| `02047cecca0763b89f243d828576890b1534cd36` | `reports/p9-r3-r5-preuves-02047ce/` | 30 fichiers dans le dossier | 30 entrées, dont le rapport principal vivant | `SHA256SUMS-02047ce-FIGE` — 30 entrées |
| `9544cdcfb5b6cc4fbf1243ba09bc5cff8f6fab99` | `reports/p9-r3-r5-preuves-9544cdc/` | 24 fichiers retrouvés, dont 23 fichiers de charge utile et le manifeste | 23 entrées | `SHA256SUMS-9544cdc-FIGE` — 23 entrées |

Les identités et l’environnement sont dans `execution-identity.json`. Les sept TAP de suites de la passe `9544cdc…` sont byte-différents de ceux de la passe `02047ce…` ; ils ne sont pas des copies renommées.

## Commandes de contrôle

Depuis la racine du dépôt :

```bash
cd reports/p9-r3-r5-preuves-9544cdc
sha256sum -c SHA256SUMS
# 23 entrées de la passe 9544cdc

cd ../p9-r3-r5-preuves-global
sha256sum -c SHA256SUMS-02047ce-FIGE
# 30 entrées de la passe 02047ce, rapport figé inclus

sha256sum -c SHA256SUMS-9544cdc-FIGE
# 23 entrées de la passe 9544cdc

cd ..
sha256sum -c p9-r3-r5-preuves-global/SHA256SUMS
# Manifeste global couvrant les deux ensembles et les métadonnées
```

## Préservation du rapport `02047ce…`

Le `SHA256SUMS` original de `reports/p9-r3-r5-preuves-02047ce/` référence `../P9-R3-R5-MODERNISATION-20270102.md`. Comme le rapport principal vivant est complété par la mission d’archivage, ce chemin ne doit plus être utilisé pour vérifier la version historique.

La version exacte antérieure est conservée dans :

- `reports/p9-r3-r5-preuves-global/P9-R3-R5-MODERNISATION-02047ce.md` ;
- SHA-256 : `200edb7f43d8412c454df7f7a37efd7f3e5270565212ff6cabbefbbcf218c317`.

Le manifeste original reste présent et inchangé. `SHA256SUMS-02047ce-FIGE` reprend ses 30 empreintes en remplaçant uniquement le chemin du rapport par cette copie figée. Une différence sur le rapport vivant ne doit donc pas être interprétée comme une altération des TAP ou JSON de la passe `02047ce…`.

## Scans et vérifications conservés

- `verification-manifeste-02047ce-avant-rapport.txt` : 30 empreintes valides avant l’édition du rapport vivant.
- `verification-manifeste-9544cdc-source.txt` : 23 empreintes valides sur les artefacts retrouvés.
- `verification-securite-9544cdc-final.txt` : scan final de la passe `9544cdc…`, 24 fichiers et 0 finding.
- `verification-securite.txt` : scan du paquet d’archivage avant création du manifeste global.

Aucun test n’a été relancé pendant l’archivage. Les fichiers ont été copiés byte-for-byte depuis les artefacts de la dernière exécution, puis comparés à leur source.
