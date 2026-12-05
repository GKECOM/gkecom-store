// Rétractation en ligne : envoie la déclaration à /api/retractation.
// Si l'envoi automatique échoue, la page le dit et propose l'envoi par e-mail.
(() => {
  "use strict";

  const TEXT = {
    fr: {
      subject: "Rétractation — commande {order}",
      body: "Bonjour,\n\nJe vous notifie ma rétractation du contrat de vente suivant.\n\nCommande n° : {order}\nProduits concernés : {items}\nReçue le : {received}\nNom : {name}\nE-mail : {mail}\nDate : {today}\n\nMerci de confirmer la réception de cette rétractation.",
      all: "toute la commande", unknown: "non précisé",
      invalid: "Remplissez le nom, une adresse e-mail valide et le numéro de commande.",
      sending: "Envoi en cours…",
      sent: "Votre rétractation a été transmise le {date}. Un accusé de réception est envoyé à {mail}. S’il n’arrive pas, vérifiez les courriers indésirables. Conservez la copie ci-dessous.",
      noAck: "Votre rétractation a été transmise le {date}, mais l’accusé de réception n’a pas pu être envoyé à {mail}. Conservez la copie ci-dessous et contactez-nous.",
      rejected: "ATTENTION : votre rétractation n’est PAS encore envoyée, car un champ n’a pas été accepté (évitez les liens). Corrigez-le, ou envoyez le message ci-dessous par e-mail.",
      busy: "ATTENTION : votre rétractation n’est PAS encore envoyée : trop de demandes ont été faites depuis cette connexion ou pour cette adresse. Réessayez plus tard, ou envoyez le message ci-dessous par e-mail.",
      manual: "ATTENTION : votre rétractation n’est PAS encore envoyée. L’envoi automatique est indisponible. Envoyez le message ci-dessous par e-mail et gardez-en une copie.",
      noMail: "ATTENTION : votre rétractation n’est PAS envoyée. L’envoi automatique est indisponible et l’adresse e-mail du service client n’est pas encore publiée. Copiez le message ci-dessous."
    },
    nl: {
      subject: "Herroeping — bestelling {order}",
      body: "Hallo,\n\nIk deel u mee dat ik de volgende verkoopovereenkomst herroep.\n\nBestelnummer: {order}\nBetrokken producten: {items}\nOntvangen op: {received}\nNaam: {name}\nE-mail: {mail}\nDatum: {today}\n\nGelieve de ontvangst van deze herroeping te bevestigen.",
      all: "de hele bestelling", unknown: "niet vermeld",
      invalid: "Vul uw naam, een geldig e-mailadres en het bestelnummer in.",
      sending: "Bezig met verzenden…",
      sent: "Uw herroeping is verzonden op {date}. Een ontvangstbevestiging wordt naar {mail} gestuurd. Komt die niet aan, kijk dan bij ongewenste e-mail. Bewaar de kopie hieronder.",
      noAck: "Uw herroeping is verzonden op {date}, maar de ontvangstbevestiging kon niet naar {mail} worden gestuurd. Bewaar de kopie hieronder en neem contact met ons op.",
      rejected: "LET OP: uw herroeping is NOG NIET verzonden, want een veld werd niet aanvaard (vermijd links). Verbeter het, of stuur het bericht hieronder per e-mail.",
      busy: "LET OP: uw herroeping is NOG NIET verzonden: er werden te veel aanvragen gedaan vanaf deze verbinding of voor dit adres. Probeer later opnieuw of stuur het bericht hieronder per e-mail.",
      manual: "LET OP: uw herroeping is NOG NIET verzonden. Automatisch verzenden is niet beschikbaar. Stuur het bericht hieronder per e-mail en bewaar een kopie.",
      noMail: "LET OP: uw herroeping is NIET verzonden. Automatisch verzenden is niet beschikbaar en het e-mailadres van de klantendienst is nog niet gepubliceerd. Kopieer het bericht hieronder."
    }
  };

  const $ = (id) => document.getElementById(id);
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
  const form = $("withdraw");
  form.hidden = false; // sans ce script, seul le formulaire type (e-mail ou courrier) est proposé
  const button = form.querySelector("button[type=submit]");

  function show(note, body, mailto) {
    $("result").hidden = false;
    $("result-note").textContent = note;
    $("message").hidden = !body;
    $("message").value = body || "";
    $("send").hidden = !mailto;
    if (mailto) $("send").href = mailto;
    else $("send").removeAttribute("href");
    $("result-note").focus();
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const lang = window.GKECOM_LEGAL.lang();
    const words = TEXT[lang];
    const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
    if (!data.name || !data.order || !data.mail || !form.elements.mail.validity.valid) {
      show(words.invalid);
      return;
    }
    const today = new Date().toLocaleString(lang === "nl" ? "nl-BE" : "fr-BE", { timeZone: "Europe/Brussels" });
    const body = fill(words.body, {
      ...data, items: data.items || words.all, received: data.received || words.unknown, today
    });

    button.disabled = true;
    show(words.sending);
    let answer = null;
    let rejected = false;
    let busy = false;
    try {
      const response = await fetch("/api/retractation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, lang }),
        signal: AbortSignal.timeout(30000)
      });
      if (response.ok) answer = await response.json();
      rejected = response.status === 400;
      busy = response.status === 429;
    } catch (error) {
      console.error(error);
    }

    if (answer?.ok) {
      // Le bouton reste désactivé pour éviter un double envoi.
      const note = fill(answer.ack ? words.sent : words.noAck, { date: answer.date, mail: data.mail });
      show(note, `${body}\n\n${answer.date}`);
      return;
    }
    button.disabled = false;
    const email = window.GKECOM_LEGAL.email;
    const mailto = email
      ? `mailto:${email}?subject=${encodeURIComponent(fill(words.subject, data))}&body=${encodeURIComponent(body)}`
      : "";
    const note = busy ? words.busy : rejected ? words.rejected : words.manual;
    show(email ? note : words.noMail, body, mailto);
  });

  form.addEventListener("input", () => { button.disabled = false; });
  document.addEventListener("gkecom:lang", () => { $("result").hidden = true; });
})();
