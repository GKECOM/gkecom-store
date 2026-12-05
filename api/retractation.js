// Fonction de rétractation en ligne (Code de droit économique, art. VI.61/2) :
// transmet la déclaration au vendeur, puis envoie l'accusé de réception au client.
//
// Variables d'environnement, à créer dans les réglages Vercel, type « Sensitive »
// (jamais dans le dépôt) :
//   BREVO_API_KEY  clé API Brevo
//   MAIL_FROM      adresse d'expédition validée dans Brevo
//   MAIL_TO        boîte e-mail du vendeur, qui reçoit les rétractations
// Sans elles, la fonction répond 503 et la page propose l'envoi par e-mail.
"use strict";

const crypto = require("crypto");

const MAX_BODY = 4096; // octets : une déclaration tient largement dedans
const LIMITS = { name: 100, mail: 254, order: 40, items: 300, received: 10 };
// Bloque les liens cliquables : le formulaire ne doit pas servir à envoyer du spam.
const LINK = /:\/\/|www\.|[<>]|\b[a-z0-9-]+\.[a-z]{2,}\/\S/i;
const MAIL = /^[^\s@<>,;:"()[\]]+@[^\s@<>,;:"()[\]]+\.[^\s@<>,;:"()[\]]{2,}$/;
const ORDER = /^[\p{L}\p{N}°º#_ -]+$/u;

// Anti-abus : le formulaire envoie un e-mail à l'adresse saisie. Ces plafonds,
// gardés en mémoire par instance, complètent la règle de limitation du pare-feu Vercel.
const WINDOWS = {
  ip: { max: 5, ms: 10 * 60 * 1000 },   // 5 envois par connexion et par 10 minutes
  to: { max: 3, ms: 60 * 60 * 1000 },   // 3 accusés par adresse et par heure
  all: { max: 50, ms: 60 * 60 * 1000 }  // 50 envois par heure au total
};
const hits = new Map();
// Les adresses IP et e-mail ne sont gardées qu'en empreinte, avec un sel propre à l'instance.
const SALT = crypto.randomBytes(16);
const fingerprint = (kind, value) =>
  `${kind}:${crypto.createHmac("sha256", SALT).update(value).digest("base64url").slice(0, 22)}`;

function wait(checks, now) {
  let retry = 0;
  for (const [kind, value] of checks) {
    const { max, ms } = WINDOWS[kind];
    const recent = (hits.get(fingerprint(kind, value)) || []).filter((t) => now - t < ms);
    if (recent.length >= max) retry = Math.max(retry, Math.ceil((ms - (now - recent[0])) / 1000));
  }
  return retry;
}

function record(checks, now) {
  for (const [kind, value] of checks) {
    const key = fingerprint(kind, value);
    const { ms } = WINDOWS[kind];
    hits.set(key, (hits.get(key) || []).filter((t) => now - t < ms).concat(now));
  }
  if (hits.size > 5000) {
    // Mémoire bornée : on oublie les plus anciennes entrées.
    for (const key of [...hits.keys()].slice(0, 1000)) hits.delete(key);
  }
}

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
    // Retire les caractères de contrôle et invisibles (sens d'écriture, espaces de largeur nulle).
    data[key] = value.replace(/[\p{Cc}\p{Cf}]+/gu, " ").trim();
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
  // Un navigateur envoie « same-origin » quand la page du site appelle la fonction.
  const site = req.headers["sec-fetch-site"];
  if (site && site !== "same-origin") return false;
  try {
    return new URL(req.headers.origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return String(req.headers["x-real-ip"] || forwarded || req.socket?.remoteAddress || "inconnue");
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
  if (Number(req.headers["content-length"] || 0) > MAX_BODY) return reply(413, { ok: false, reason: "too_large" });

  let input;
  try {
    input = req.body;
  } catch {
    input = null;
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return reply(400, { ok: false, reason: "invalid" });
  if (JSON.stringify(input).length > MAX_BODY) return reply(413, { ok: false, reason: "too_large" });
  if (input.website) return reply(400, { ok: false, reason: "invalid" }); // champ piège pour robots

  const { data, invalid } = clean(input);
  if (invalid) return reply(400, { ok: false, reason: "invalid", field: invalid });

  const { BREVO_API_KEY, MAIL_FROM, MAIL_TO } = process.env;
  if (!BREVO_API_KEY || !MAIL_FROM || !MAIL_TO) return reply(503, { ok: false, reason: "not_configured" });

  const now = Date.now();
  const checks = [["ip", clientIp(req)], ["to", data.mail.toLowerCase()], ["all", "*"]];
  const retry = wait(checks, now);
  if (retry) {
    res.setHeader("Retry-After", String(retry));
    console.warn("retractation: plafond anti-abus atteint");
    return reply(429, { ok: false, reason: "busy" });
  }
  record(checks, now);

  const lang = input.lang === "nl" ? "nl" : "fr";
  const words = TEXT[lang];
  const date = new Intl.DateTimeFormat(words.locale, {
    dateStyle: "long", timeStyle: "medium", timeZone: "Europe/Brussels"
  }).format(new Date(now));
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
