// Fonction de rétractation en ligne (Code de droit économique, art. VI.61/2) :
// transmet la déclaration au vendeur, puis envoie l'accusé de réception au client.
//
// Variables d'environnement, à créer dans les réglages Vercel (jamais dans le dépôt) :
//   BREVO_API_KEY  clé API Brevo
//   MAIL_FROM      adresse d'expédition validée dans Brevo
//   MAIL_TO        boîte e-mail du vendeur, qui reçoit les rétractations
// Sans elles, la fonction répond 503 et la page propose l'envoi par e-mail.
"use strict";

const LIMITS = { name: 100, mail: 254, order: 40, items: 300, received: 10 };
// Bloque les liens cliquables : le formulaire ne doit pas servir à envoyer du spam.
const LINK = /:\/\/|www\.|[<>]|\b[a-z0-9-]+\.[a-z]{2,}\/\S/i;
const MAIL = /^[^\s@<>,;:"()[\]]+@[^\s@<>,;:"()[\]]+\.[^\s@<>,;:"()[\]]{2,}$/;
const ORDER = /^[\p{L}\p{N}°º#_ -]+$/u;

const TEXT = {
  fr: {
    locale: "fr-BE",
    sellerSubject: "Rétractation — commande {order}",
    subject: "Accusé de réception de votre rétractation — commande {order}",
    intro: "Nous accusons réception de votre rétractation, transmise le {date} (heure de Bruxelles).",
    labels: ["Nom", "E-mail", "Commande n°", "Produits concernés", "Reçue le"],
    all: "toute la commande", unknown: "non précisé",
    outro: "Renvoyez les produits dans les 14 jours. Conservez ce message et la preuve de votre envoi.\nSi vous n’êtes pas à l’origine de cette demande, répondez à ce message.\n\nGKECOM"
  },
  nl: {
    locale: "nl-BE",
    sellerSubject: "Herroeping — bestelling {order}",
    subject: "Ontvangstbevestiging van uw herroeping — bestelling {order}",
    intro: "We bevestigen de ontvangst van uw herroeping, verzonden op {date} (Belgische tijd).",
    labels: ["Naam", "E-mail", "Bestelnummer", "Betrokken producten", "Ontvangen op"],
    all: "de hele bestelling", unknown: "niet vermeld",
    outro: "Stuur de producten binnen 14 dagen terug. Bewaar dit bericht en het verzendbewijs.\nHebt u deze aanvraag niet zelf gedaan, antwoord dan op dit bericht.\n\nGKECOM"
  }
};

const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function clean(input) {
  const data = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const value = input[key] ?? "";
    if (typeof value !== "string") return { invalid: key };
    data[key] = value.replace(/\p{Cc}+/gu, " ").trim();
    if (data[key].length > max) return { invalid: key };
  }
  if (!data.name || LINK.test(data.name)) return { invalid: "name" };
  if (!MAIL.test(data.mail)) return { invalid: "mail" };
  if (!ORDER.test(data.order)) return { invalid: "order" };
  if (LINK.test(data.items)) return { invalid: "items" };
  if (data.received && !/^\d{4}-\d{2}-\d{2}$/.test(data.received)) return { invalid: "received" };
  return { data };
}

function sameOrigin(req) {
  try {
    return new URL(req.headers.origin).host === req.headers.host;
  } catch {
    return false;
  }
}

async function send(message) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      ...message,
      sender: { email: process.env.MAIL_FROM, name: "GKECOM" },
      htmlContent: `<pre style="white-space:pre-wrap;font-family:sans-serif">${escapeHtml(message.textContent)}</pre>`
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`Brevo ${response.status}`);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const reply = (status, body) => res.status(status).json(body);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return reply(405, { ok: false, reason: "method" });
  }
  if (!sameOrigin(req) || !String(req.headers["content-type"]).startsWith("application/json")) {
    return reply(403, { ok: false, reason: "forbidden" });
  }

  let input;
  try {
    input = req.body;
  } catch {
    input = null;
  }
  if (!input || typeof input !== "object") return reply(400, { ok: false, reason: "invalid" });
  if (input.website) return reply(400, { ok: false, reason: "invalid" }); // champ piège pour robots

  const { data, invalid } = clean(input);
  if (invalid) return reply(400, { ok: false, reason: "invalid", field: invalid });

  const { BREVO_API_KEY, MAIL_FROM, MAIL_TO } = process.env;
  if (!BREVO_API_KEY || !MAIL_FROM || !MAIL_TO) return reply(503, { ok: false, reason: "not_configured" });

  const lang = input.lang === "nl" ? "nl" : "fr";
  const words = TEXT[lang];
  const date = new Intl.DateTimeFormat(words.locale, {
    dateStyle: "long", timeStyle: "medium", timeZone: "Europe/Brussels"
  }).format(new Date());
  const values = [data.name, data.mail, data.order, data.items || words.all, data.received || words.unknown];
  const colon = lang === "nl" ? ":" : " :";
  const declaration = words.labels.map((label, i) => `${label}${colon} ${values[i]}`).join("\n");
  const subject = (text) => text.replace("{order}", data.order);

  // 1) Au vendeur : c'est la preuve de réception. Un échec ici = rétractation non transmise.
  try {
    await send({
      to: [{ email: MAIL_TO }],
      replyTo: { email: data.mail },
      subject: subject(words.sellerSubject),
      textContent: `Rétractation reçue le ${date} (langue : ${lang}).\n\n${declaration}`
    });
  } catch (error) {
    console.error("retractation: envoi vendeur impossible", error.message);
    return reply(502, { ok: false, reason: "send_failed" });
  }

  // 2) Au client : accusé de réception sur support durable, avec contenu, date et heure.
  let ack = true;
  try {
    await send({
      to: [{ email: data.mail }],
      replyTo: { email: MAIL_TO },
      subject: subject(words.subject),
      textContent: `${words.intro.replace("{date}", date)}\n\n${declaration}\n\n${words.outro}`
    });
  } catch (error) {
    ack = false;
    console.error("retractation: accusé de réception non envoyé", error.message);
  }
  return reply(200, { ok: true, ack, date });
};
