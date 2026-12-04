// Pages légales : langue, informations de l'entreprise, formulaire de rétractation.
(() => {
  "use strict";

  // À REMPLIR avant l'ouverture des ventes (informations publiques exigées par la loi).
  // Tant qu'un champ est vide, il apparaît en surbrillance sur la page.
  const INFO = {
    societe: "",          // nom de l'entreprise
    forme_juridique: "",  // ex. indépendant, SRL
    adresse: "",
    bce: "",              // numéro d'entreprise
    tva: "",
    email: "",
    telephone: "",
    responsable: "",
    hebergeur: "Vercel Inc.",
    transporteur: "",
    delai_livraison: { fr: "", nl: "" },  // ex. "5 jours ouvrables" / "5 werkdagen"
    frais_livraison: { fr: "", nl: "" },
    frais_de_retour: { fr: "", nl: "" },  // à charge du client ou du vendeur
    date_maj: ""
  };

  const I18N = {
    fr: {
      title: "Informations légales — GKECOM", back: "Retour à la boutique",
      name: "Nom", mail: "E-mail utilisé pour la commande", order: "Numéro de commande",
      items: "Produits concernés (si pas toute la commande)", received: "Date de réception (si déjà reçue)",
      prepare: "Préparer ma rétractation", send: "Ouvrir ma messagerie", todo: "à compléter",
      draft: "Version provisoire : {n} information(s) à compléter et à faire relire avant publication.",
      ready: "Votre message est prêt. Envoyez-le depuis votre messagerie, ou copiez-le.",
      noMail: "L’adresse e-mail du service client n’est pas encore publiée. Copiez ce message.",
      subject: "Rétractation — commande {order}",
      body: "Bonjour,\n\nJe vous notifie ma rétractation du contrat de vente suivant.\n\nCommande n° : {order}\nProduits concernés : {items}\nReçue le : {received}\nNom : {name}\nE-mail de la commande : {mail}\nDate : {today}\n\nMerci de confirmer la réception de cette rétractation.",
      all: "toute la commande", notYet: "pas encore reçue"
    },
    nl: {
      title: "Wettelijke informatie — GKECOM", back: "Terug naar de winkel",
      name: "Naam", mail: "E-mailadres van de bestelling", order: "Bestelnummer",
      items: "Betrokken producten (indien niet de hele bestelling)", received: "Ontvangstdatum (indien al ontvangen)",
      prepare: "Mijn herroeping opstellen", send: "Mijn mailbox openen", todo: "in te vullen",
      draft: "Voorlopige versie: {n} gegeven(s) in te vullen en na te laten kijken vóór publicatie.",
      ready: "Uw bericht is klaar. Verstuur het vanuit uw mailbox of kopieer het.",
      noMail: "Het e-mailadres van de klantendienst is nog niet gepubliceerd. Kopieer dit bericht.",
      subject: "Herroeping — bestelling {order}",
      body: "Hallo,\n\nIk deel u mee dat ik de volgende verkoopovereenkomst herroep.\n\nBestelnummer: {order}\nBetrokken producten: {items}\nOntvangen op: {received}\nNaam: {name}\nE-mailadres van de bestelling: {mail}\nDatum: {today}\n\nGelieve de ontvangst van deze herroeping te bevestigen.",
      all: "de hele bestelling", notYet: "nog niet ontvangen"
    }
  };

  const storage = {
    get() { try { return localStorage.getItem("gkecom-lang"); } catch { return null; } },
    set(value) { try { localStorage.setItem("gkecom-lang", value); } catch { /* stockage bloqué */ } }
  };
  const wanted = new URLSearchParams(location.search).get("lang") || storage.get() || navigator.language || "fr";
  let lang = wanted.toLowerCase().startsWith("nl") ? "nl" : "fr";

  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
  const form = document.getElementById("withdraw");

  function render() {
    const words = I18N[lang];
    document.documentElement.lang = lang;
    document.title = words.title;
    document.querySelectorAll("main div[lang]").forEach((block) => { block.hidden = block.lang !== lang; });
    document.querySelectorAll("[data-i18n]").forEach((node) => { node.textContent = words[node.dataset.i18n]; });
    document.querySelectorAll("[data-lang]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
    });

    const missing = new Set();
    document.querySelectorAll("[data-f]").forEach((node) => {
      const key = node.dataset.f;
      const blockLang = node.closest("[lang]").lang;
      const value = typeof INFO[key] === "object" ? INFO[key][blockLang] : INFO[key];
      if (value) {
        node.textContent = value;
        return;
      }
      missing.add(key);
      const mark = document.createElement("mark");
      mark.textContent = `[${key.replaceAll("_", " ")} : ${I18N[blockLang].todo}]`;
      node.replaceChildren(mark);
    });
    const draft = document.getElementById("draft");
    draft.hidden = !missing.size;
    draft.textContent = fill(words.draft, { n: missing.size });
    document.getElementById("result").hidden = true;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const words = I18N[lang];
    const data = Object.fromEntries(new FormData(form));
    data.items = data.items || words.all;
    data.received = data.received || words.notYet;
    data.today = new Date().toLocaleDateString(lang === "nl" ? "nl-BE" : "fr-BE");
    const body = fill(words.body, data);
    const send = document.getElementById("send");

    document.getElementById("message").value = body;
    document.getElementById("result-note").textContent = INFO.email ? words.ready : words.noMail;
    send.hidden = !INFO.email;
    if (INFO.email) {
      send.href = `mailto:${INFO.email}?subject=${encodeURIComponent(fill(words.subject, data))}&body=${encodeURIComponent(body)}`;
    }
    document.getElementById("result").hidden = false;
  });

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
