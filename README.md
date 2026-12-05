# GKECOM — boutique en ligne

*Shop · Discover · Enjoy*

Vitrine statique (HTML, CSS, JavaScript, sans dépendances, plus une fonction serveur pour la rétractation) reliée à Shopify par l’API Storefront. Français et néerlandais. Un univers par saison, plus la Saint-Valentin. Le paiement a lieu sur la page sécurisée de Shopify.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `public/index.html`, `app.js` | Boutique : produits, panier, saisons, langues |
| `public/mentions-legales.html`, `cgv.html`, `confidentialite.html`, `cookies.html`, `retractation.html` | Pages légales (FR et NL) |
| `public/legal.js` | Informations de l’entreprise (`INFO`) et langue des pages légales |
| `public/retractation.js`, `api/retractation.js` | Rétractation en ligne avec accusé de réception |
| `public/consent.js` | Consentement aux outils d’audience et de publicité |
| `public/fonts/` | Police Montserrat hébergée sur le site (licence OFL) |
| `public/.well-known/security.txt` | Contact pour signaler une faille (à renouveler chaque année) |
| `tests/` | Tests dans Chrome, lancés aussi par GitHub à chaque modification |
| `public/config.js` | Réglages (boutique, jeton public facultatif, seuil de livraison offerte) |
| `vercel.json` | Publication sur Vercel et en-têtes de sécurité |

## Relier la boutique Shopify

1. Prendre un forfait Shopify payant (un compte d’essai ne peut pas vendre).
2. Passer les produits au statut **Actif** et publier les produits **et** les collections sur le canal de vente utilisé par le site.
3. Chaque onglet du site affiche la collection de même identifiant : `printemps`, `ete`, `automne`, `hiver`, `saint-valentin`. Les 24 premiers produits sont affichés. L’onglet ouvert par défaut suit la date (Saint-Valentin du 15 janvier au 14 février).
4. Si les produits n’apparaissent pas : créer un jeton **public** Storefront (canal *Headless*) et le coller dans `public/config.js`.
5. Régler dans Shopify la livraison offerte à partir du même montant que `freeShippingFrom` (70 € actuellement).

Si le domaine de la boutique change, adapter aussi `connect-src` dans `vercel.json`.

## Avant d’ouvrir les ventes

- [ ] Remplir `INFO` dans `public/legal.js` (le dépôt est public : uniquement des informations destinées à la publication) et faire relire les textes, en français et en néerlandais.
- [ ] Activer l’envoi des e-mails de rétractation (ci-dessous), puis faire un essai réel.
- [ ] Ajouter la notice harmonisée sur la garantie légale (règlement d’exécution (UE) 2025/1960), à partir du fichier officiel.
- [ ] Indiquer dans chaque description de produit le fabricant (nom, adresses postale et électronique), les avertissements et les éventuelles exceptions à la rétractation.
- [ ] Mettre les mêmes conditions et politiques dans Shopify (la page de paiement renvoie vers celles de Shopify).
- [ ] Traduire les produits en néerlandais dans Shopify.
- [ ] Tester une commande de bout en bout, sur ordinateur et sur téléphone.
- [ ] Faire les réglages de sécurité des comptes listés dans `SECURITY.md`.

## Rétractation en ligne

La page envoie la déclaration à `api/retractation.js`, qui l’envoie à la boutique puis envoie un accusé de réception au client, avec la date et l’heure. L’envoi passe par [Brevo](https://www.brevo.com) (aucune dépendance à installer).

1. Créer un compte Brevo, valider l’adresse d’expédition et créer une clé API.
2. Dans Vercel, ajouter les variables `BREVO_API_KEY`, `MAIL_FROM` (adresse validée) et `MAIL_TO` (boîte qui reçoit les demandes), puis redéployer.
3. Ajouter dans le pare-feu Vercel une limite de fréquence sur `/api/retractation` : le formulaire est public et envoie un e-mail à l’adresse saisie.
4. Conserver les e-mails reçus : ils servent de preuve.

Tant que ce n’est pas fait, la page dit clairement que rien n’est envoyé et propose l’envoi par e-mail. Ce repli **ne suffit pas** pour ouvrir les ventes.

## Outils d’audience et de publicité

Aucun n’est actif. Les déclarer dans `trackers` (`public/config.js`) : un bandeau apparaît alors, et rien n’est chargé avant l’accord. Ensuite : autoriser leurs domaines dans la `Content-Security-Policy` de `vercel.json`, mettre à jour les pages Cookies et Confidentialité, et tester. L’accord donné ici n’est pas transmis à la page de paiement Shopify : le réglage de confidentialité de Shopify s’y applique séparément.

## Abonnements

La vitrine ne vend pas encore d’abonnement. Le jour venu : adapter le panier, remplir les champs `abo_…` et passer `ABONNEMENTS` à `true` dans `public/legal.js` pour afficher les clauses.

## Essayer en local

```sh
python3 -m http.server 8000 --directory public
```

## Tester

```sh
python3 tests/test.py
```

Les tests ouvrent chaque page dans Chrome (français, néerlandais, téléphone, ordinateur) et vérifient les liens légaux, l’absence de requête vers un tiers, les en-têtes de sécurité, la rétractation et le consentement. Shopify et les e-mails sont simulés. GitHub les relance à chaque modification (onglet **Actions**) : ne fusionnez pas une modification marquée d’une croix rouge.

## Publier

Importer le dépôt dans Vercel. Il n’y a pas de commande de build : le dossier `public` est servi tel quel et `api/` devient une fonction serveur. L’offre gratuite « Hobby » de Vercel est réservée à un usage non commercial : une boutique demande une offre payante.

## Règles

- Aucun secret dans le dépôt.
- Pas de faux avis, de faux prix barrés ni de faux comptes à rebours : c’est interdit.
