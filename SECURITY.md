# Sécurité

## Signaler une faille

Merci de ne **pas** décrire la faille dans un ticket public. Utilisez l’onglet **Security** du dépôt, puis **Report a vulnerability** (signalement privé GitHub). Si ce bouton n’apparaît pas, ouvrez un ticket **sans aucun détail** pour demander un contact privé.

Le site publie aussi ces informations dans `/.well-known/security.txt` (norme RFC 9116).

## Version suivie

Seule la branche `main` est maintenue.

## Règles du dépôt

- Ce dépôt est public : aucun mot de passe, jeton privé, jeton Admin Shopify ni donnée de client.
- Les paiements et les prix sont gérés par Shopify, jamais par le code de ce site.
- Aucun texte venant de l’extérieur n’est inséré en HTML (le navigateur l’interdit aussi, grâce à « Trusted Types »).
- Aucun script tiers n’est chargé sans être déclaré dans `public/config.js` et autorisé dans `vercel.json`.
- Toute modification passe par une demande de fusion, et les tests (`tests/test.py`) doivent passer.

## Protections en place

| Où | Protection |
| --- | --- |
| Navigateur | Politique de contenu stricte (CSP) : scripts et styles du site uniquement, aucune page étrangère ne peut afficher le site dans un cadre, Trusted Types, HTTPS obligatoire (HSTS), fonctions sensibles du navigateur désactivées |
| Rétractation (`api/retractation.js`) | Appel accepté seulement depuis le site, taille limitée, champs vérifiés, liens refusés, champ piège pour robots, plafonds d’envoi par connexion, par adresse et au total, durée d’exécution limitée |
| Données | Rien n’est stocké sur le serveur ; adresses IP et e-mails gardés en mémoire seulement sous forme d’empreinte, le temps des plafonds |
| Dépôt | Recherche de secrets et blocage à l’envoi (GitHub), branche `main` protégée, tests automatiques à chaque modification |

## À régler dans les comptes (hors code)

- Double authentification (clé d’accès ou application) sur GitHub, Vercel, Shopify, Brevo, Google et Meta.
- Vercel : variables `BREVO_API_KEY`, `MAIL_FROM`, `MAIL_TO` en type « Sensitive » ; règle de limitation de fréquence sur `/api/retractation` (par exemple 10 requêtes par 10 minutes et par adresse IP, action « Deny ») ; protection des déploiements de prévisualisation laissée active.
- Brevo : clé API dédiée à ce site ; authentification du domaine d’envoi (SPF, DKIM) et enregistrement DMARC.
- Renouveler la date `Expires` de `public/.well-known/security.txt` avant son échéance (les tests le rappellent 30 jours avant).
