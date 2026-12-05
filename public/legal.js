// Pages légales : langue et informations de l'entreprise (communes à toutes les pages).
(() => {
  "use strict";

  // À REMPLIR avant l'ouverture des ventes. Ce dépôt est public : n'écrire ici que
  // des informations destinées à être publiées sur le site.
  // Tant qu'un champ est vide, il apparaît en surbrillance « À COMPLÉTER » sur la page.
  // Un champ { fr, nl } se remplit dans les deux langues.
  const INFO = {
    exploitant: "",       // prénom et nom de la personne (indépendant en personne physique)
    societe: "",          // nom commercial
    forme_juridique: { fr: "", nl: "" }, // ex. "entreprise en personne physique" / "eenmanszaak"
    adresse: "",          // adresse géographique d'établissement
    bce: "",              // numéro d'entreprise
    tva: "",              // numéro de TVA
    email: "",            // adresse de contact publiée, qui reçoit aussi les demandes
    telephone: "",
    hebergeur: "Vercel Inc.",

    moyens_paiement: "",  // ex. "Bancontact, Visa, Mastercard via Shopify Payments"
    transporteur: "",
    fournisseur: { fr: "", nl: "" },     // nom et pays de l'expéditeur tiers, ou "aucun" / "geen"
    delai_livraison: { fr: "", nl: "" }, // ex. "5 jours ouvrables" / "5 werkdagen"
    // Tarifs relevés dans les réglages de livraison Shopify : à modifier ici s'ils changent.
    frais_livraison: {
      fr: "standard 7 €, offerte dès 70 € d’achat ; express 11 €",
      nl: "standaard € 7, gratis vanaf € 70 aankoop; express € 11"
    },
    frais_de_retour: { fr: "", nl: "" }, // à charge du client (indiquer le coût si possible) ou du vendeur

    messagerie: "",       // fournisseur de votre boîte e-mail
    duree_journaux: { fr: "", nl: "" },  // durée des journaux chez l'hébergeur
    duree_sav: { fr: "", nl: "" },       // proposition : "3 ans après la clôture de la demande"
    duree_compte: { fr: "", nl: "" },    // proposition : "3 ans" sans activité

    // Utilisés seulement si abonnements = true.
    abo_periodicite: { fr: "", nl: "" },
    abo_duree_minimale: { fr: "", nl: "" },
    abo_preavis: { fr: "", nl: "" },
    abo_reconduction: { fr: "", nl: "" },

    date_maj: { fr: "", nl: "" }
  };

  // Passer à true quand des abonnements sont réellement proposés à la vente.
  const ABONNEMENTS = false;

  const LABELS = {
    fr: {
      exploitant: "prénom et nom", societe: "nom commercial", forme_juridique: "forme juridique", adresse: "adresse",
      bce: "numéro BCE", tva: "numéro de TVA", email: "e-mail de contact", telephone: "téléphone",
      hebergeur: "hébergeur", moyens_paiement: "moyens de paiement", transporteur: "transporteur",
      fournisseur: "fournisseur expéditeur", delai_livraison: "délai de livraison", frais_livraison: "frais de livraison",
      frais_de_retour: "qui paie le retour", messagerie: "fournisseur de messagerie", duree_journaux: "durée des journaux",
      duree_sav: "durée de conservation", duree_compte: "durée d’inactivité", abo_periodicite: "périodicité et prix",
      abo_duree_minimale: "durée minimale", abo_preavis: "préavis", abo_reconduction: "reconduction", date_maj: "date"
    },
    nl: {
      exploitant: "voornaam en naam", societe: "handelsnaam", forme_juridique: "rechtsvorm", adresse: "adres",
      bce: "KBO-nummer", tva: "btw-nummer", email: "contact-e-mail", telephone: "telefoon",
      hebergeur: "hostingprovider", moyens_paiement: "betaalmiddelen", transporteur: "vervoerder",
      fournisseur: "verzendende leverancier", delai_livraison: "levertermijn", frais_livraison: "leveringskosten",
      frais_de_retour: "wie betaalt de retour", messagerie: "e-maildienst", duree_journaux: "bewaartermijn logbestanden",
      duree_sav: "bewaartermijn", duree_compte: "periode van inactiviteit", abo_periodicite: "frequentie en prijs",
      abo_duree_minimale: "minimale looptijd", abo_preavis: "opzegtermijn", abo_reconduction: "verlenging", date_maj: "datum"
    }
  };

  const I18N = {
    fr: {
      back: "Retour à la boutique", f_mentions: "Mentions légales", f_cgv: "Conditions de vente",
      f_privacy: "Confidentialité", f_cookies: "Cookies", f_withdraw: "Renoncer au contrat ici",
      f_manage: "Gérer mes cookies", todo: "À COMPLÉTER",
      draft: "Version provisoire : {n} information(s) à compléter et à faire relire avant publication.",
      name: "Nom", mail: "E-mail où recevoir l’accusé de réception", order: "Numéro de commande",
      items: "Produits concernés (laisser vide pour toute la commande)", received: "Date de réception (facultatif)",
      confirm: "Confirmer la rétractation", send: "Ouvrir ma messagerie"
    },
    nl: {
      back: "Terug naar de winkel", f_mentions: "Wettelijke vermeldingen", f_cgv: "Verkoopvoorwaarden",
      f_privacy: "Privacy", f_cookies: "Cookies", f_withdraw: "Hier de overeenkomst herroepen",
      f_manage: "Mijn cookies beheren", todo: "IN TE VULLEN",
      draft: "Voorlopige versie: {n} gegeven(s) in te vullen en na te laten kijken vóór publicatie.",
      name: "Naam", mail: "E-mailadres voor de ontvangstbevestiging", order: "Bestelnummer",
      items: "Betrokken producten (leeg laten voor de hele bestelling)", received: "Ontvangstdatum (optioneel)",
      confirm: "Herroeping bevestigen", send: "Mijn mailbox openen"
    }
  };

  const storage = {
    get() { try { return localStorage.getItem("gkecom-lang"); } catch { return null; } },
    set(value) { try { localStorage.setItem("gkecom-lang", value); } catch { /* stockage bloqué */ } }
  };
  const wanted = new URLSearchParams(location.search).get("lang") || storage.get() || navigator.language || "fr";
  let lang = wanted.toLowerCase().startsWith("nl") ? "nl" : "fr";

  const valueOf = (key, language) => (typeof INFO[key] === "object" ? INFO[key][language] : INFO[key]);

  function render() {
    const words = I18N[lang];
    document.documentElement.lang = lang;
    document.title = document.body.dataset[lang === "nl" ? "titleNl" : "titleFr"];
    document.querySelectorAll("main div[lang]").forEach((block) => { block.hidden = block.lang !== lang; });
    document.querySelectorAll("[data-i18n]").forEach((node) => { node.textContent = words[node.dataset.i18n]; });
    document.querySelectorAll("[data-lang]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
    });
    document.querySelectorAll("[data-subscriptions]").forEach((node) => { node.hidden = !ABONNEMENTS; });

    const missing = new Set();
    document.querySelectorAll("[data-f]").forEach((node) => {
      if (!ABONNEMENTS && node.closest("[data-subscriptions]")) return;
      const key = node.dataset.f;
      const blockLang = node.closest("div[lang]").lang;
      const value = valueOf(key, blockLang);
      if (value) {
        node.textContent = value;
        return;
      }
      missing.add(key);
      const mark = document.createElement("mark");
      mark.textContent = `[${I18N[blockLang].todo} : ${LABELS[blockLang][key]}]`;
      node.replaceChildren(mark);
    });
    const draft = document.getElementById("draft");
    draft.hidden = !missing.size;
    draft.textContent = words.draft.replace("{n}", missing.size);
    document.dispatchEvent(new CustomEvent("gkecom:lang", { detail: lang }));
  }

  window.GKECOM_LEGAL = { email: INFO.email, lang: () => lang };

  document.querySelectorAll("[data-lang]").forEach((button) => {
    button.addEventListener("click", () => {
      lang = button.dataset.lang;
      storage.set(lang);
      render();
    });
  });

  render();
  // Le texte est rempli après le chargement : on revient à la bonne rubrique.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
})();
