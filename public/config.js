// Réglages de la boutique.
// storefrontToken : facultatif. Vide = accès « sans jeton » de Shopify.
// Sinon, uniquement le jeton PUBLIC de l'API Storefront.
// Ne jamais mettre ici un jeton privé, un jeton Admin (shpat_...) ni une clé secrète.
window.GKECOM_CONFIG = {
  shop: "w4jtq0-w8.myshopify.com",
  storefrontToken: "",
  apiVersion: "2026-10",
  freeShippingFrom: 70, // en euros ; doit correspondre au tarif réglé dans Shopify

  // Outils de mesure d'audience ou de publicité. Vide = aucun bandeau, rien n'est chargé.
  // Ne jamais coller leur code dans les pages HTML : les déclarer ici pour qu'ils
  // ne démarrent qu'après accord. Puis autoriser leurs domaines dans vercel.json
  // (Content-Security-Policy) et mettre à jour les pages Cookies et Confidentialité.
  // Si l'outil modifie la page d'une manière bloquée par « Trusted Types » (erreur
  // dans la console), demander l'avis d'un développeur avant d'assouplir la CSP. Exemple :
  // {
  //   id: "mesure", category: "analytics",        // "analytics" ou "ads"
  //   name: "Nom de l'outil", provider: "Société qui le fournit",
  //   purpose: { fr: "mesurer l'audience", nl: "publiek meten" },
  //   duration: { fr: "13 mois", nl: "13 maanden" },
  //   scripts: ["https://exemple.invalid/outil.js"], // chargés après accord
  //   start: () => {},                             // initialisation, après accord
  //   cookies: ["_nom"]                            // effacés en cas de retrait
  // }
  trackers: []
};
