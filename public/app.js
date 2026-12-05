// Boutique GKECOM : produits et panier via l'API Storefront de Shopify.
// Le paiement se fait sur la page sécurisée de Shopify (checkoutUrl).
// Aucun texte venant de Shopify n'est injecté en HTML : uniquement textContent.
(() => {
  "use strict";

  const CFG = window.GKECOM_CONFIG;
  const SEASONS = ["printemps", "ete", "automne", "hiver", "saint-valentin"];

  const I18N = {
    fr: {
      skip: "Aller aux produits", cart: "Panier", cart_title: "Votre panier",
      s_printemps: "Printemps", s_ete: "Été", s_automne: "Automne", s_hiver: "Hiver", s_saint_valentin: "Saint-Valentin",
      hero_cta: "Voir la sélection",
      p1_t: "Livraison offerte dès {free}", p1_d: "En Belgique",
      p2_t: "14 jours pour changer d’avis", p2_d: "Votre droit légal",
      p3_t: "Garantie légale de 2 ans", p3_d: "Votre droit légal",
      price_note: "Prix en euros, taxes comprises, hors frais de livraison.",
      cart_legal: "Frais de livraison affichés avant le paiement. Livraison en Belgique uniquement.",
      collection: "La sélection", loading: "Chargement de la sélection…",
      soon: "La sélection de cette saison arrive bientôt.",
      error: "La sélection ne peut pas s’afficher pour le moment. Réessayez dans quelques minutes.",
      add: "Ajouter", add_long: "Ajouter au panier", choose: "Choisir", sold_out: "Épuisé", option: "Option",
      cart_error: "Le panier n’a pas pu être mis à jour. Réessayez.",
      empty: "Votre panier est vide.", remove: "Retirer", less: "Diminuer la quantité", more: "Augmenter la quantité",
      subtotal: "Sous-total", checkout: "Passer la commande", close: "Fermer",
      ship_left: "Plus que {amount} pour la livraison offerte.", ship_free: "Livraison offerte.",
      details: "Voir le détail",
      f_mentions: "Mentions légales", f_cgv: "Conditions de vente", f_privacy: "Confidentialité", f_withdraw: "Renoncer au contrat ici",
      f_cookies: "Cookies", f_manage: "Gérer mes cookies",
      hero: {
        printemps: ["Le printemps fait de la place.", "Ranger, trier, repartir léger : des idées pour le changement de saison."],
        ete: ["L’été se passe dehors.", "Plage, parc, jardin : de quoi profiter des beaux jours."],
        automne: ["L’automne en douceur.", "Des idées pour les journées qui raccourcissent."],
        hiver: ["L’hiver, sans se compliquer la vie.", "Des idées pour les matins froids et les soirées au chaud."],
        "saint-valentin": ["À offrir. À vivre à deux.", "Des cadeaux qui donnent surtout envie de passer du temps ensemble."]
      }
    },
    nl: {
      skip: "Naar de producten", cart: "Winkelmand", cart_title: "Je winkelmand",
      s_printemps: "Lente", s_ete: "Zomer", s_automne: "Herfst", s_hiver: "Winter", s_saint_valentin: "Valentijn",
      hero_cta: "Bekijk de selectie",
      p1_t: "Gratis levering vanaf {free}", p1_d: "In België",
      p2_t: "14 dagen bedenktijd", p2_d: "Uw wettelijk recht",
      p3_t: "2 jaar wettelijke garantie", p3_d: "Uw wettelijk recht",
      price_note: "Prijzen in euro, inclusief alle taksen, exclusief leveringskosten.",
      cart_legal: "Leveringskosten worden vóór de betaling getoond. Levering alleen in België.",
      collection: "De selectie", loading: "De selectie wordt geladen…",
      soon: "De selectie van dit seizoen komt binnenkort.",
      error: "De selectie kan nu niet worden getoond. Probeer het over enkele minuten opnieuw.",
      add: "Toevoegen", add_long: "In winkelmand", choose: "Kiezen", sold_out: "Uitverkocht", option: "Optie",
      cart_error: "De winkelmand kon niet worden bijgewerkt. Probeer opnieuw.",
      empty: "Je winkelmand is leeg.", remove: "Verwijderen", less: "Aantal verlagen", more: "Aantal verhogen",
      subtotal: "Subtotaal", checkout: "Bestellen", close: "Sluiten",
      ship_left: "Nog {amount} voor gratis levering.", ship_free: "Gratis levering.",
      details: "Details bekijken",
      f_mentions: "Wettelijke vermeldingen", f_cgv: "Verkoopvoorwaarden", f_privacy: "Privacy", f_withdraw: "Hier de overeenkomst herroepen",
      f_cookies: "Cookies", f_manage: "Mijn cookies beheren",
      hero: {
        printemps: ["De lente maakt ruimte.", "Opruimen, sorteren, licht herbeginnen: ideeën voor de seizoenswissel."],
        ete: ["De zomer speelt zich buiten af.", "Strand, park, tuin: alles om van mooie dagen te genieten."],
        automne: ["Zacht de herfst door.", "Ideeën voor de kortere dagen."],
        hiver: ["De winter zonder gedoe.", "Ideeën voor koude ochtenden en warme avonden."],
        "saint-valentin": ["Om te geven. Om samen te beleven.", "Cadeaus die vooral zin geven in tijd voor elkaar."]
      }
    }
  };

  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) {
      try { value ? localStorage.setItem(key, value) : localStorage.removeItem(key); } catch { /* stockage bloqué */ }
    }
  };

  function initialLang() {
    const fromUrl = new URLSearchParams(location.search).get("lang");
    const wanted = fromUrl || storage.get("gkecom-lang") || navigator.language || "fr";
    return wanted.toLowerCase().startsWith("nl") ? "nl" : "fr";
  }

  function seasonForDate(date = new Date()) {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    if ((month === 1 && day >= 15) || (month === 2 && day <= 14)) return "saint-valentin";
    if (month >= 3 && month <= 5) return "printemps";
    if (month >= 6 && month <= 8) return "ete";
    if (month >= 9 && month <= 11) return "automne";
    return "hiver";
  }

  const state = { lang: initialLang(), season: "hiver", cart: null, busy: false };
  const catalog = new Map(); // "fr:hiver" -> { products } ou { error: true }
  const t = (key) => I18N[state.lang][key];
  const freeFrom = () =>
    new Intl.NumberFormat(state.lang === "nl" ? "nl-BE" : "fr-BE", { style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 0 })
      .format(CFG.freeShippingFrom);
  const money = (m) =>
    new Intl.NumberFormat(state.lang === "nl" ? "nl-BE" : "fr-BE", { style: "currency", currency: m.currencyCode })
      .format(Number(m.amount));

  /* ---------- API Shopify ---------- */
  async function gql(query, variables = {}) {
    const headers = { "Content-Type": "application/json" };
    if (CFG.storefrontToken) headers["X-Shopify-Storefront-Access-Token"] = CFG.storefrontToken;
    const res = await fetch(`https://${CFG.shop}/api/${CFG.apiVersion}/graphql.json`, {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables: { language: state.lang.toUpperCase(), ...variables } })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json.errors) throw new Error(json.errors[0].message);
    return json.data;
  }

  // Un univers du site = une collection Shopify de même identifiant (printemps, ete, …).
  // Les tailles de pages restent sous la limite de complexité de l'accès sans jeton (1000).
  const PRODUCTS = `query Season($language: LanguageCode!, $handle: String!) @inContext(language: $language, country: BE) {
    collection(handle: $handle) {
      products(first: 24) { nodes {
        id title description
        featuredImage { url(transform: { maxWidth: 900 }) altText }
        variants(first: 12) { nodes { id title availableForSale price { amount currencyCode } } }
      } }
    }
  }`;

  const CART = `id checkoutUrl totalQuantity
    cost { subtotalAmount { amount currencyCode } }
    lines(first: 50) { nodes { id quantity cost { totalAmount { amount currencyCode } }
      merchandise { ... on ProductVariant { title product { title } image { url(transform: { maxWidth: 160 }) } } } } }`;

  const catalogKey = () => `${state.lang}:${state.season}`;

  async function loadProducts() {
    const key = catalogKey();
    if (catalog.get(key)?.products) return renderGrid();
    catalog.delete(key);
    renderGrid();
    try {
      const data = await gql(PRODUCTS, { handle: state.season });
      catalog.set(key, { products: data.collection?.products.nodes || [] });
    } catch (error) {
      console.error(error);
      catalog.set(key, { error: true });
    }
    renderGrid();
  }

  /* ---------- Produits ---------- */
  function renderGrid() {
    const grid = $("grid");
    const entry = catalog.get(catalogKey());
    const note = (key) => grid.replaceChildren(el("p", { className: "note", textContent: t(key) }));
    if (!entry) return note("loading");
    if (entry.error) return note("error");
    if (!entry.products.length) return note("soon");
    grid.replaceChildren(...entry.products.map(card));
  }

  function picture(product, className) {
    if (!product.featuredImage) return el("div", { className: `${className} placeholder`, textContent: "GK" });
    return el("img", {
      className, loading: "lazy", decoding: "async",
      src: product.featuredImage.url, alt: product.featuredImage.altText || product.title
    });
  }

  function priceLabel(product) {
    const variant = product.variants.nodes.find((v) => v.availableForSale) || product.variants.nodes[0];
    return variant ? money(variant.price) : "";
  }

  function card(product) {
    const variants = product.variants.nodes;
    const available = variants.some((v) => v.availableForSale);
    const open = el("button", { type: "button", className: "card-open", ariaLabel: `${t("details")} : ${product.title}` },
      picture(product, "card-img"));
    open.addEventListener("click", () => openQuick(product));

    const action = el("button", { type: "button", className: "button small", disabled: !available });
    action.textContent = !available ? t("sold_out") : variants.length > 1 ? t("choose") : t("add");
    action.addEventListener("click", () => (variants.length > 1 ? openQuick(product) : addToCart(variants[0].id)));

    return el("article", { className: "card" },
      open,
      el("h3", { textContent: product.title }),
      el("p", { className: "card-desc", textContent: product.description }),
      el("div", { className: "card-row" }, el("span", { className: "price", textContent: priceLabel(product) }), action));
  }

  function openQuick(product) {
    const variants = product.variants.nodes;
    const select = $("quick-variant");
    $("quick-media").replaceChildren(picture(product, "quick-img"));
    $("quick-title").textContent = product.title;
    $("quick-desc").textContent = product.description;
    select.replaceChildren(...variants.map((v) =>
      el("option", { value: v.id, textContent: v.title, disabled: !v.availableForSale })));
    const firstAvailable = variants.find((v) => v.availableForSale) || variants[0];
    if (firstAvailable) select.value = firstAvailable.id;
    $("quick-variant-wrap").hidden = variants.length < 2;
    const refresh = () => {
      const chosen = variants.find((v) => v.id === select.value) || firstAvailable;
      const button = $("quick-add");
      $("quick-price").textContent = chosen ? money(chosen.price) : "";
      button.disabled = !chosen?.availableForSale;
      button.textContent = chosen?.availableForSale ? t("add_long") : t("sold_out");
      button.onclick = () => { $("quick").close(); addToCart(chosen.id); };
    };
    select.onchange = refresh;
    refresh();
    $("quick").showModal();
  }

  /* ---------- Panier ---------- */
  function toast(message) {
    const node = $("toast");
    // Une fenêtre ouverte passe au-dessus de tout : le message doit être à l’intérieur.
    ([$("cart"), $("quick")].find((dialog) => dialog.open) || document.body).append(node);
    node.textContent = message;
    node.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove("show"), 3500);
  }

  async function mutateCart(name, query, variables) {
    if (state.busy) return false;
    state.busy = true;
    try {
      const data = await gql(query, variables);
      const out = data[name];
      if (out.userErrors.length) throw new Error(out.userErrors[0].message);
      state.cart = out.cart;
      storage.set("gkecom-cart", out.cart?.id);
      renderCart();
      return true;
    } catch (error) {
      console.error(error);
      toast(t("cart_error"));
      return false;
    } finally {
      state.busy = false;
    }
  }

  async function addToCart(variantId) {
    const lines = [{ merchandiseId: variantId, quantity: 1 }];
    const ok = state.cart
      ? await mutateCart("cartLinesAdd",
          `mutation Add($language: LanguageCode!, $id: ID!, $lines: [CartLineInput!]!) @inContext(language: $language) {
             cartLinesAdd(cartId: $id, lines: $lines) { cart { ${CART} } userErrors { message } } }`,
          { id: state.cart.id, lines })
      : await mutateCart("cartCreate",
          `mutation Create($language: LanguageCode!, $lines: [CartLineInput!]!) @inContext(language: $language) {
             cartCreate(input: { lines: $lines, buyerIdentity: { countryCode: BE } }) { cart { ${CART} } userErrors { message } } }`,
          { lines });
    if (ok && !$("cart").open) $("cart").showModal();
  }

  function setQuantity(lineId, quantity) {
    if (quantity < 1) {
      return mutateCart("cartLinesRemove",
        `mutation Remove($language: LanguageCode!, $id: ID!, $ids: [ID!]!) @inContext(language: $language) {
           cartLinesRemove(cartId: $id, lineIds: $ids) { cart { ${CART} } userErrors { message } } }`,
        { id: state.cart.id, ids: [lineId] });
    }
    return mutateCart("cartLinesUpdate",
      `mutation Update($language: LanguageCode!, $id: ID!, $lines: [CartLineUpdateInput!]!) @inContext(language: $language) {
         cartLinesUpdate(cartId: $id, lines: $lines) { cart { ${CART} } userErrors { message } } }`,
      { id: state.cart.id, lines: [{ id: lineId, quantity }] });
  }

  async function restoreCart() {
    const id = storage.get("gkecom-cart");
    if (id) {
      try {
        const data = await gql(
          `query Cart($language: LanguageCode!, $id: ID!) @inContext(language: $language) { cart(id: $id) { ${CART} } }`,
          { id });
        state.cart = data.cart;
        if (!data.cart) storage.set("gkecom-cart", null); // panier expiré ou déjà payé
      } catch (error) {
        console.error(error); // panne passagère : on garde l'identifiant
      }
    }
    renderCart();
  }

  function lineItem(line) {
    const { merchandise } = line;
    const step = (label, text, quantity) => {
      const button = el("button", { type: "button", className: "step", textContent: text, ariaLabel: `${label} : ${merchandise.product.title}` });
      button.addEventListener("click", () => setQuantity(line.id, quantity));
      return button;
    };
    const remove = el("button", { type: "button", className: "link", textContent: t("remove") });
    remove.addEventListener("click", () => setQuantity(line.id, 0));
    const thumb = merchandise.image
      ? el("img", { src: merchandise.image.url, alt: "", className: "thumb" })
      : el("div", { className: "thumb placeholder", textContent: "GK" });
    const variant = merchandise.title === "Default Title" ? "" : merchandise.title;
    return el("li", {},
      thumb,
      el("div", { className: "line-info" },
        el("span", { className: "line-title", textContent: merchandise.product.title }),
        el("small", { textContent: variant }),
        el("div", { className: "qty" },
          step(t("less"), "−", line.quantity - 1),
          el("span", { textContent: line.quantity }),
          step(t("more"), "+", line.quantity + 1),
          remove)),
      el("span", { className: "line-price", textContent: money(line.cost.totalAmount) }));
  }

  function renderCart() {
    const lines = state.cart?.lines.nodes || [];
    const currency = state.cart?.cost.subtotalAmount.currencyCode || "EUR";
    const subtotal = Number(state.cart?.cost.subtotalAmount.amount || 0);
    $("count").textContent = state.cart?.totalQuantity || 0;
    $("lines").replaceChildren(...(lines.length
      ? lines.map(lineItem)
      : [el("li", { className: "note", textContent: t("empty") })]));
    $("total").textContent = money({ amount: subtotal, currencyCode: currency });

    const left = CFG.freeShippingFrom - subtotal;
    const bar = $("shipping-bar");
    bar.hidden = !lines.length;
    bar.max = CFG.freeShippingFrom;
    bar.value = Math.min(subtotal, CFG.freeShippingFrom);
    $("shipping").textContent = !lines.length ? ""
      : left > 0 ? t("ship_left").replace("{amount}", money({ amount: left, currencyCode: currency }))
      : t("ship_free");

    const checkout = $("checkout");
    const ready = lines.length > 0 && state.cart.checkoutUrl.startsWith("https://");
    if (ready) checkout.href = state.cart.checkoutUrl;
    else checkout.removeAttribute("href");
    checkout.setAttribute("aria-disabled", String(!ready));
  }

  /* ---------- Saison et langue ---------- */
  function applyTexts() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll("[data-i18n]").forEach((node) => { node.textContent = t(node.dataset.i18n).replace("{free}", freeFrom()); });
    document.querySelectorAll(".close").forEach((node) => { node.ariaLabel = t("close"); });
    document.querySelectorAll("[data-lang]").forEach((node) => {
      node.setAttribute("aria-pressed", String(node.dataset.lang === state.lang));
    });
    $("collection-title").textContent = t("collection");
    applySeason();
  }

  function applySeason() {
    const [title, text] = t("hero")[state.season];
    document.documentElement.dataset.season = state.season;
    $("hero-season").textContent = t(`s_${state.season.replace("-", "_")}`);
    $("hero-title").textContent = title;
    $("hero-text").textContent = text;
    document.querySelectorAll("#seasons a").forEach((link) => {
      if (link.dataset.season === state.season) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    // Sur petit écran, garder l’onglet actif visible dans la barre qui défile.
    const nav = $("seasons");
    const active = nav.querySelector('[aria-current="page"]');
    nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }

  function seasonFromHash() {
    const hash = decodeURIComponent(location.hash.slice(1));
    return SEASONS.includes(hash) ? hash : null;
  }

  /* ---------- Démarrage ---------- */
  state.season = seasonFromHash() || seasonForDate();

  window.addEventListener("hashchange", () => {
    const season = seasonFromHash();
    if (!season) return;
    state.season = season;
    applySeason();
    loadProducts();
  });
  document.querySelectorAll("#seasons a").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault(); // évite le saut de page vers l'ancre
      history.replaceState(null, "", `#${link.dataset.season}`);
      state.season = link.dataset.season;
      applySeason();
      loadProducts();
    });
  });
  document.querySelectorAll("[data-lang]").forEach((button) => {
    button.addEventListener("click", () => {
      state.lang = button.dataset.lang;
      storage.set("gkecom-lang", state.lang);
      applyTexts();
      renderCart();
      loadProducts();
      restoreCart();
    });
  });
  $("open-cart").addEventListener("click", () => $("cart").showModal());
  $("close-cart").addEventListener("click", () => $("cart").close());
  $("close-quick").addEventListener("click", () => $("quick").close());
  for (const dialog of [$("cart"), $("quick")]) {
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  }
  $("year").textContent = new Date().getFullYear();

  applyTexts();
  renderCart();
  loadProducts();
  restoreCart();
})();
