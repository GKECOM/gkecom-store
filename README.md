# GKECOM — boutique en ligne

*Shop · Discover · Enjoy*

Vitrine statique (HTML, CSS, JavaScript, sans dépendances) reliée à Shopify par l’API Storefront. Français et néerlandais. Un univers par saison, plus la Saint-Valentin. Le paiement a lieu sur la page sécurisée de Shopify.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `public/index.html`, `app.js` | Boutique : produits, panier, saisons, langues |
| `public/legal.html`, `legal.js` | Mentions légales, confidentialité, CGV, rétractation |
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

- [ ] Remplir `INFO` dans `public/legal.js` et faire relire les textes.
- [ ] Mettre en place une fonction de rétractation en ligne complète, avec accusé de réception : le formulaire actuel prépare seulement un e-mail.
- [ ] Traduire les produits en néerlandais dans Shopify.
- [ ] Tester une commande de bout en bout, sur ordinateur et sur téléphone.

## Essayer en local

```sh
python3 -m http.server 8000 --directory public
```

## Publier

Importer le dépôt dans Vercel. Il n’y a pas de commande de build : le dossier `public` est servi tel quel.

## Règles

- Aucun secret dans le dépôt.
- Pas de faux avis, de faux prix barrés ni de faux comptes à rebours : c’est interdit.
