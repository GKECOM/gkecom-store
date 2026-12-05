// Consentement aux traceurs (analyse d'audience, publicité).
// Les outils sont déclarés dans config.js. Tant que la liste est vide : aucun bandeau,
// rien n'est chargé ni enregistré. Aucun outil n'est chargé avant l'accord.
(() => {
  "use strict";

  const KEY = "gkecom-consent";
  const SIX_MONTHS = 182 * 24 * 3600 * 1000;
  const CATEGORIES = ["analytics", "ads"];
  const trackers = (window.GKECOM_CONFIG?.trackers || []).filter((t) => t?.id && CATEGORIES.includes(t.category));
  const categories = CATEGORIES.filter((c) => trackers.some((t) => t.category === c));
  // Ajouter ou changer un outil redemande l'accord.
  const version = trackers.map((t) => `${t.id}:${t.category}`).sort().join(",");

  const TEXT = {
    fr: {
      title: "Vos choix de cookies",
      intro: "Avec votre accord, nous utilisons des outils pour : {list}. Rien n’est chargé avant votre choix. Vous pourrez le changer à tout moment avec « Gérer mes cookies » en bas de page.",
      analytics: "mesurer l’audience", ads: "la publicité",
      refuse: "Tout refuser", accept: "Tout accepter", choose: "Choisir", save: "Enregistrer mes choix",
      more: "En savoir plus", provider: "Fournisseur", duration: "Durée",
      none: "Aucun outil de mesure d’audience ou de publicité n’est actif sur ce site."
    },
    nl: {
      title: "Uw cookiekeuzes",
      intro: "Met uw toestemming gebruiken we tools voor: {list}. Niets wordt geladen vóór uw keuze. U kunt die altijd wijzigen via „Mijn cookies beheren” onderaan de pagina.",
      analytics: "publieksmeting", ads: "reclame",
      refuse: "Alles weigeren", accept: "Alles aanvaarden", choose: "Kiezen", save: "Mijn keuzes opslaan",
      more: "Meer informatie", provider: "Aanbieder", duration: "Duur",
      none: "Er is geen tool voor publieksmeting of reclame actief op deze website."
    }
  };

  const language = () => (document.documentElement.lang === "nl" ? "nl" : "fr");
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  let memory = null; // utilisé si le stockage est bloqué
  function read() {
    let saved = memory;
    try { saved = JSON.parse(localStorage.getItem(KEY)) || memory; } catch { /* stockage bloqué */ }
    const valid = saved && saved.version === version && Date.now() - saved.date < SIX_MONTHS;
    return valid ? saved.choices : null;
  }
  function write(choices) {
    memory = { version, date: Date.now(), choices };
    try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* stockage bloqué */ }
  }

  // La CSP n'accepte comme adresse de script que celles passées par cette règle,
  // et la règle n'accepte que les scripts déclarés dans config.js.
  const declared = new Set(trackers.flatMap((t) => t.scripts || []));
  let policy = null;
  function scriptUrl(src) {
    if (!declared.has(src)) throw new TypeError("Script non déclaré dans config.js");
    if (!window.trustedTypes) return src;
    policy ||= window.trustedTypes.createPolicy("gkecom-consent", {
      createScriptURL: (url) => {
        if (!declared.has(url)) throw new TypeError("Script non déclaré dans config.js");
        return url;
      }
    });
    return policy.createScriptURL(src);
  }

  const loaded = new Set();
  function load(choices) {
    for (const tracker of trackers) {
      if (!choices[tracker.category] || loaded.has(tracker.id)) continue;
      loaded.add(tracker.id);
      try { tracker.start?.(); } catch (error) { console.error(error); }
      for (const src of tracker.scripts || []) {
        const script = document.createElement("script");
        script.async = true;
        try {
          script.src = scriptUrl(src);
          document.head.append(script);
        } catch (error) {
          console.error(error);
        }
      }
    }
  }

  function forgetCookies(choices) {
    const names = trackers.filter((t) => !choices[t.category]).flatMap((t) => t.cookies || []);
    const parts = location.hostname.split(".");
    const domains = [""].concat(parts.map((_, i) => parts.slice(i).join(".")));
    for (const name of names) {
      for (const domain of domains) {
        document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ""}`;
      }
    }
  }

  let banner = null;
  let detailed = false;

  function decide(choices) {
    const withdrawn = trackers.some((t) => loaded.has(t.id) && !choices[t.category]);
    write(choices);
    forgetCookies(choices);
    close();
    // Un script déjà exécuté ne peut pas être arrêté : on recharge la page.
    if (withdrawn) location.reload();
    else load(choices);
  }

  const all = (value) => Object.fromEntries(categories.map((c) => [c, value]));

  function describe(category) {
    const words = TEXT[language()];
    return trackers.filter((t) => t.category === category).map((t) => el("li", {
      textContent: `${t.name} : ${t.purpose?.[language()] || words[category]}. ${words.provider} : ${t.provider}. ${words.duration} : ${t.duration?.[language()] || "—"}.`
    }));
  }

  function draw() {
    const words = TEXT[language()];
    const current = read() || all(false);
    const button = (text, action) => {
      const node = el("button", { type: "button", className: "consent-btn", textContent: text });
      node.addEventListener("click", action);
      return node;
    };
    const boxes = {};
    const details = detailed ? categories.map((category) => {
      boxes[category] = el("input", { type: "checkbox", checked: Boolean(current[category]) });
      return el("div", { className: "consent-cat" },
        el("label", {}, boxes[category], el("strong", { textContent: words[category] })),
        el("ul", {}, ...describe(category)));
    }) : [];

    banner.replaceChildren(
      el("h2", { textContent: words.title }),
      el("p", { textContent: words.intro.replace("{list}", categories.map((c) => words[c]).join(", ")) }),
      el("p", {}, el("a", { href: "cookies.html", textContent: words.more })),
      ...details,
      el("div", { className: "consent-actions" },
        // « Refuser » et « Accepter » : même niveau, même taille, même style.
        button(words.refuse, () => decide(all(false))),
        button(words.accept, () => decide(all(true))),
        detailed
          ? button(words.save, () => decide(Object.fromEntries(categories.map((c) => [c, boxes[c].checked]))))
          : button(words.choose, () => { detailed = true; draw(); })));
  }

  function open(withDetails) {
    detailed = withDetails;
    if (!banner) {
      banner = el("section", { className: "consent" });
      banner.setAttribute("role", "region");
      banner.setAttribute("aria-label", "Cookies");
      document.body.append(banner);
    }
    draw();
  }

  function close() {
    banner?.remove();
    banner = null;
  }

  // Liste des outils sur la page Cookies.
  function drawList() {
    const target = document.getElementById("tracker-list");
    if (!target) return;
    const words = TEXT[language()];
    target.replaceChildren(...(categories.length
      ? categories.flatMap((c) => [el("h3", { textContent: words[c] }), el("ul", {}, ...describe(c))])
      : [el("p", { textContent: words.none })]));
  }

  function refresh() {
    drawList();
    if (banner) draw();
  }

  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  drawList();

  if (!trackers.length) return;
  document.querySelectorAll("[data-manage-cookies]").forEach((node) => {
    node.hidden = false;
    node.addEventListener("click", () => open(true));
  });
  const choices = read();
  if (choices) load(choices);
  else open(false);
})();
