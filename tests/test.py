"""Tests du site dans un vrai navigateur (Chrome) : pages, langues, sécurité, rétractation, consentement.

Lancer depuis la racine du dépôt :  python3 tests/test.py
Prérequis : Node.js, Google Chrome, et le paquet Python « playwright ».
Shopify et l'envoi d'e-mails sont simulés : aucun appel réel n'est fait.
"""
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PORT = int(os.environ.get("PORT", "8765"))
B = f"http://127.0.0.1:{PORT}"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
SHOTS = os.environ.get("SCREENSHOT_DIR")
SHOP = "https://w4jtq0-w8.myshopify.com"
PAGES = ["", "mentions-legales.html", "cgv.html", "confidentialite.html", "cookies.html", "retractation.html"]

fails = []


def check(cond, msg):
    if not cond:
        fails.append(msg)
        print("ÉCHEC:", msg)


def get(path):
    return urllib.request.urlopen(B + path).read().decode()


def head(path):
    return urllib.request.urlopen(B + path).headers


money = {"amount": "12.90", "currencyCode": "EUR"}
product = {"id": "p1", "title": "Produit d'essai <b>gras</b>", "description": "Description <img src=x onerror=alert(1)>",
           "featuredImage": None,
           "variants": {"nodes": [{"id": "v1", "title": "Default Title", "availableForSale": True, "price": money}]}}
cart = {"id": "c1", "checkoutUrl": SHOP + "/c/1", "totalQuantity": 1, "cost": {"subtotalAmount": money},
        "lines": {"nodes": [{"id": "l1", "quantity": 1, "cost": {"totalAmount": money},
                             "merchandise": {"title": "Default Title", "product": {"title": "Produit d'essai"}, "image": None}}]}}


def shopify(route):
    q = route.request.post_data or ""
    data = {"collection": {"products": {"nodes": [product]}}} if "query Season" in q else {"cartCreate": {"cart": cart, "userErrors": []}}
    route.fulfill(status=200, content_type="application/json",
                  headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*"},
                  body=json.dumps({"data": data}))


def shot(page, name):
    if SHOTS:
        page.screenshot(path=str(Path(SHOTS) / f"{name}.png"))


server = subprocess.Popen(["node", str(ROOT / "tests" / "serve.js")], stdout=subprocess.PIPE, env={**os.environ, "PORT": str(PORT)})
server.stdout.readline()
try:
    # 0. En-têtes et fichiers publics
    h = head("/")
    csp = h["Content-Security-Policy"] or ""
    check("'unsafe-inline'" not in csp and "'unsafe-eval'" not in csp, "CSP : unsafe-inline ou unsafe-eval")
    for part in ("default-src 'none'", "script-src 'self'", "frame-ancestors 'none'", "require-trusted-types-for 'script'", "object-src 'none'"):
        check(part in csp, f"CSP sans {part}")
    for name, value in (("Strict-Transport-Security", "max-age=63072000"), ("X-Content-Type-Options", "nosniff"),
                        ("X-Frame-Options", "DENY"), ("Cross-Origin-Opener-Policy", "same-origin"),
                        ("Referrer-Policy", "strict-origin-when-cross-origin")):
        check(value in (h[name] or ""), f"en-tête {name}")
    sec = get("/.well-known/security.txt")
    expires = re.search(r"^Expires: (\d{4}-\d{2}-\d{2})", sec, re.M)
    check(bool(re.search(r"^Contact: https://", sec, re.M)) and expires, "security.txt incomplet")
    import datetime
    if expires:
        days = (datetime.date.fromisoformat(expires.group(1)) - datetime.date.today()).days
        check(days > 30, f"security.txt expire dans {days} jours : mettre à jour la date Expires")
    check("Disallow: /api/" in get("/robots.txt"), "robots.txt : /api/ non exclu")
    try:
        api_headers = head("/api/retractation")
    except urllib.error.HTTPError as e:  # GET refusé (405) : on lit les en-têtes de la réponse d'erreur
        api_headers = e.headers
    check("noindex" in (api_headers["X-Robots-Tag"] or ""), "API indexable")

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME)

        def new(width=390, height=844, locale="fr-BE"):
            ctx = browser.new_context(viewport={"width": width, "height": height}, locale=locale)
            ctx.route(SHOP + "/api/**", shopify)
            page = ctx.new_page()
            page.errors, page.external = [], []
            page.on("console", lambda m: m.type == "error" and page.errors.append(m.text))
            page.on("pageerror", lambda e: page.errors.append(str(e)))
            page.on("request", lambda r: not r.url.startswith((B, "data:")) and page.external.append(r.url))
            return ctx, page

        # 1. Toutes les pages, deux largeurs, deux langues
        for width in (390, 1280):
            for locale, lang in (("fr-BE", "fr"), ("nl-BE", "nl")):
                ctx, page = new(width, 844, locale)
                for name in PAGES:
                    page.errors.clear()
                    page.external.clear()
                    page.goto(f"{B}/{name}")
                    page.wait_for_load_state("networkidle")
                    tag = f"{name or 'index'} {width} {lang}"
                    check(page.evaluate("document.documentElement.lang") == lang, f"{tag}: langue")
                    check(not page.errors, f"{tag}: erreurs {page.errors}")
                    check(all(u.startswith(SHOP + "/") for u in page.external), f"{tag}: requêtes tierces {page.external}")
                    hrefs = page.eval_on_selector_all("footer a", "a => a.map(x => x.getAttribute('href'))")
                    for target in PAGES[1:]:
                        check(target in hrefs, f"{tag}: lien pied de page manquant {target}")
                    check(page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{tag}: débordement horizontal")
                    check(page.locator(".consent").count() == 0, f"{tag}: bandeau sans traceur")
                    check(not page.locator("footer [data-manage-cookies]").is_visible(), f"{tag}: bouton cookies visible sans traceur")
                    check(page.evaluate("document.fonts.check('600 16px Montserrat')"), f"{tag}: police")
                    check(page.evaluate("localStorage.length") == 0, f"{tag}: stockage au premier affichage")
                    if name and width == 390:
                        empty = page.eval_on_selector_all("[data-i18n]", "n => n.filter(x => !x.textContent.trim() || x.textContent === 'undefined').length")
                        check(empty == 0, f"{tag}: libellés vides")
                    if width == 390 and lang == "fr" and name in ("", "retractation.html", "confidentialite.html"):
                        shot(page, (name or "index").split(".")[0])
                ctx.close()

        # 2. Panier, et texte de Shopify jamais interprété comme du HTML
        ctx, page = new()
        page.goto(B + "/")
        page.get_by_role("button", name="Ajouter", exact=True).click()
        page.locator("#cart .cart-legal").wait_for()
        check(page.locator("#grid img[src=x], #grid b").count() == 0, "texte Shopify interprété comme du HTML")
        check(page.locator("#cart .cart-legal a").count() == 3, "panier : liens légaux")
        check(page.locator("#checkout").get_attribute("href") == cart["checkoutUrl"], "panier : lien de paiement")
        # Trusted Types : une injection de HTML par script doit être refusée par le navigateur.
        blocked = page.evaluate("() => { try { document.body.insertAdjacentHTML('beforeend', '<b>x</b>'); return 'accepté' } catch (e) { return e.name } }")
        check(blocked == "TypeError", f"Trusted Types non appliqué ({blocked})")
        shot(page, "panier")
        ctx.close()

        # 3. Rétractation de bout en bout
        for mode, expected in (("ok", "Votre rétractation a été transmise"), ("fail_ack", "n’a pas pu être envoyé"),
                               ("fail_seller", "ATTENTION"), ("unconfigured", "ATTENTION")):
            get(f"/__mode?m={mode}")
            ctx, page = new()
            page.goto(B + "/retractation.html")
            check(page.locator("#withdraw").is_visible(), "formulaire caché alors que le script est chargé")
            page.fill("[name=name]", "Client Essai")
            page.fill("[name=mail]", "client@exemple.test")
            page.fill("[name=order]", "#1001")
            page.get_by_role("button", name="Confirmer la rétractation").click()
            page.locator("#result-note").filter(has_not_text="Envoi en cours").wait_for()
            note = page.locator("#result-note").text_content()
            check(expected in note, f"rétractation {mode}: {note}")
            mails = json.loads(get("/__sent"))
            if mode == "ok":
                check([m["body"]["to"][0]["email"] for m in mails] == ["vendeur@boutique.test", "client@exemple.test"], f"destinataires {mails}")
                text = mails[1]["body"]["textContent"]
                check("Client Essai" in text and "#1001" in text and "heure de Bruxelles" in text, "contenu de l'accusé")
                check(page.locator("button[type=submit]").is_disabled(), "double envoi possible")
                check("name=" not in page.url, "données du formulaire dans l'adresse")
                shot(page, "retractation-ok")
            if mode == "unconfigured":
                check(mails == [], "envoi sans configuration")
            ctx.close()
        get("/__mode?m=ok")
        ctx, page = new()
        page.goto(B + "/retractation.html")
        page.get_by_role("button", name="Confirmer la rétractation").click()
        check("Remplissez" in page.locator("#result-note").text_content() and json.loads(get("/__sent")) == [], "champs vides acceptés")
        ctx.close()
        ctx = browser.new_context(java_script_enabled=False)
        page = ctx.new_page()
        page.goto(B + "/retractation.html")
        check(not page.locator("#withdraw").is_visible(), "formulaire visible sans JavaScript")
        ctx.close()

        # 4. La fonction, appelée directement
        def call(body, method="POST", origin=B, ctype="application/json", ip=None, site=None):
            headers = {"content-type": ctype}
            if origin:
                headers["origin"] = origin
            if ip:
                headers["x-real-ip"] = ip
            if site:
                headers["sec-fetch-site"] = site
            data = json.dumps(body).encode() if method == "POST" else None
            req = urllib.request.Request(B + "/api/retractation", method=method, data=data, headers=headers)
            try:
                return urllib.request.urlopen(req).status
            except urllib.error.HTTPError as e:
                return e.code

        good = {"name": "Zoé Dupont-Martin", "mail": "z@exemple.test", "order": "n° 1001", "items": "Dr.Martens, 2 x tasse 3.5 dl",
                "received": "", "lang": "nl"}
        cases = [("valide", call(good, ip="198.51.100.1"), 200), ("GET", call(None, method="GET"), 405),
                 ("autre origine", call(good, origin="https://ailleurs.test"), 403), ("sans origine", call(good, origin=None), 403),
                 ("autre site", call(good, site="cross-site"), 403), ("autre type", call(good, ctype="text/plain"), 403),
                 ("piège", call({**good, "website": "x"}), 400), ("lien nom", call({**good, "name": "voir https://spam.test"}), 400),
                 ("lien court", call({**good, "items": "bit.ly/abc"}), 400), ("balise", call({**good, "items": "<b>x</b>"}), 400),
                 ("mail multiple", call({**good, "mail": "a@x.test, b@x.test"}), 400), ("trop long", call({**good, "items": "x" * 301}), 400),
                 ("trop gros", call({**good, "extra": "x" * 5000}), 413), ("liste", call([good]), 400),
                 ("type faux", call({**good, "name": ["a"]}), 400), ("commande vide", call({**good, "order": ""}), 400)]
        for label, got, want in cases:
            check(got == want, f"api {label}: {got} au lieu de {want}")
        # Plafonds anti-abus : 5 envois par connexion, 3 accusés par adresse.
        codes = [call({**good, "mail": f"n{i}@exemple.test"}, ip="203.0.113.7") for i in range(6)]
        check(codes == [200] * 5 + [429], f"plafond par connexion : {codes}")
        codes = [call({**good, "mail": "cible@exemple.test"}, ip=f"192.0.2.{i}") for i in range(1, 5)]
        check(codes == [200] * 3 + [429], f"plafond par adresse : {codes}")

        # 5. Consentement, avec un outil factice
        fake = """window.GKECOM_CONFIG.trackers = [{id:'t1', category:'analytics', name:'Outil factice', provider:'Essai',
          scripts:['/__tracker.js'], start:()=>{ window.__started = true; document.cookie='_t=1; path=/'; }, cookies:['_t']}];"""
        config = (ROOT / "public" / "config.js").read_text(encoding="utf-8")
        ctx, page = new()
        hits = []
        ctx.route(B + "/config.js", lambda r: r.fulfill(content_type="text/javascript", body=config + fake))
        ctx.route(B + "/__tracker.js", lambda r: (hits.append(1), r.fulfill(content_type="text/javascript", body="window.__loaded=true")))

        def go(name=""):
            page.goto(f"{B}/{name}")
            page.wait_for_load_state("networkidle")

        started = lambda: page.evaluate("Boolean(window.__started || window.__loaded || document.cookie.includes('_t='))")
        go()
        check(page.locator(".consent").is_visible(), "bandeau absent")
        check(not hits and not started(), "traceur avant accord")
        a, r = (page.locator(".consent").get_by_role("button", name=n).bounding_box() for n in ("Tout accepter", "Tout refuser"))
        check(abs(a["width"] - r["width"]) < 1 and abs(a["height"] - r["height"]) < 1, f"boutons inégaux {a} {r}")
        styles = page.eval_on_selector_all(".consent-actions button",
                                           "b => b.map(x => { const s = getComputedStyle(x); return [s.backgroundColor, s.color, s.fontWeight, s.fontSize, s.borderColor].join() })")
        check(len(set(styles)) == 1, f"styles différents {styles}")
        shot(page, "bandeau")
        page.locator(".consent").get_by_role("button", name="Tout refuser").click()
        go()
        check(page.locator(".consent").count() == 0 and not hits and not started(), "refus non respecté")
        page.locator("footer [data-manage-cookies]").click()
        box = page.locator(".consent input[type=checkbox]")
        check(box.count() == 1 and not box.is_checked(), "case précochée ou absente")
        box.check()
        page.get_by_role("button", name="Enregistrer mes choix").click()
        page.wait_for_timeout(500)
        check(len(hits) == 1 and started(), f"accord non appliqué {hits} {page.errors}")
        go("cgv.html")
        check(len(hits) == 2 and page.locator(".consent").count() == 0, "accord non mémorisé")
        page.locator("footer [data-manage-cookies]").click()
        with page.expect_navigation():
            page.locator(".consent").get_by_role("button", name="Tout refuser").click()
        page.wait_for_load_state("networkidle")
        check(len(hits) == 2 and not started(), f"retrait non appliqué {hits}")
        page.evaluate("const s = JSON.parse(localStorage.getItem('gkecom-consent')); s.date -= 200*86400000; localStorage.setItem('gkecom-consent', JSON.stringify(s))")
        go()
        check(page.locator(".consent").is_visible(), "choix non redemandé après 6 mois")
        page.locator(".lang [data-lang=nl]").click()
        page.wait_for_timeout(200)
        check(page.locator(".consent").get_by_role("button", name="Alles weigeren").count() == 1, "bandeau non traduit")
        go("cookies.html")
        check("Outil factice" in page.locator("#tracker-list").text_content(), "liste des outils")
        ctx.close()
        browser.close()
finally:
    server.terminate()

print("\nRÉSULTAT:", "tout passe" if not fails else f"{len(fails)} échec(s)")
sys.exit(1 if fails else 0)
