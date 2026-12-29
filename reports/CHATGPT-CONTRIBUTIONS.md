# Registre des contributions ChatGPT — garde-fou taille réponse fournisseur IA

Ce registre décrit uniquement la contribution présente sur cette branche.

## Limitation du corps de réponse fournisseur — 2026-12-29

- **Branche :** `prep/ai-provider-response-size-guard-20261229`
- **Base :** M171 `43c9b02519ad6dd2049e36daf5bb267dcb5d5782`
- **Fichiers :** `backend/src/ai.js`, `backend/test/ai.test.js`, `.github/workflows/ai-provider-response-size-guard.yml`, `reports/PREPARATION-AI-PROVIDER-RESPONSE-SIZE-GUARD-20261229.md`, ce registre.
- **Objectif :** borner la mémoire consommée par une réponse HTTP fournisseur anormalement volumineuse.
- **Comportement :** contrôle anticipé de Content-Length, comptage réel du flux, plafond technique de 1 Mio, annulation du flux au dépassement, décodage UTF-8 strict (pas de remplacement silencieux d'octets invalides), puis parsing JSON.
- **Tests :** lecture fragmentée valide, rejet Content-Length anticipé sans lecture, dépassement réel sans en-tête avec annulation.
- **Périmètre exclu :** aucun changement de route, Auth, quota, repository, schéma, migration, outbox ou P9.
- **Limites :** tests synthétiques uniquement, aucun fournisseur réel ; le plafond est un garde-fou technique, pas une décision produit.
- **Statut :** contribution isolée, non intégrée ; revue Vibe non effectuée.
