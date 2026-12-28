# Runtime independent — état de la tranche 1

Dernière mise à jour : 28 décembre 2026.

- Configuration publique versionnée ; accepte uniquement une clé Supabase publishable ou un JWT dont le rôle est `anon`.
- Auth parentale e-mail/mot de passe déléguée à Supabase Auth ; la politique de mot de passe reste celle du fournisseur configuré.
- API client avec bearer et appareil enrôlé.
- Les secrets fournisseur et la clé service_role sont interdits côté navigateur.
- Le mode IA reste `unconfigured` par défaut.
- Tests unitaires exécutés dans GitHub Actions : 16/16 sur le commit initial de la tranche 1 ; un correctif de validation de clé et de politique de mot de passe est ensuite commité sur cette branche et doit encore être rejoué.
- Pas encore d'intégration au HTML, pas de tests navigateur, pas de backend distant, pas de comptes réels, pas de déploiement.
