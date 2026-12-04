// Réglages de la boutique.
// storefrontToken : facultatif. Vide = accès « sans jeton » de Shopify.
// Sinon, uniquement le jeton PUBLIC de l'API Storefront.
// Ne jamais mettre ici un jeton privé, un jeton Admin (shpat_...) ni une clé secrète.
window.GKECOM_CONFIG = {
  shop: "w4jtq0-w8.myshopify.com",
  storefrontToken: "",
  apiVersion: "2026-10",
  freeShippingFrom: 50 // en euros ; doit correspondre au tarif réglé dans Shopify
};
