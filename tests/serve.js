// Serveur d'essai local : fichiers de public/, en-têtes de vercel.json, vraie fonction
// api/retractation.js, mais envoi d'e-mails simulé (aucun appel à Brevo).
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
const headersFor = (pathname) => config.headers
  .filter((rule) => new RegExp(`^${rule.source.replace("(.*)", ".*")}$`).test(pathname))
  .flatMap((rule) => rule.headers);
const handler = require(path.join(ROOT, "api", "retractation.js"));

let mode = "ok";
let sent = [];
global.fetch = async (url, options) => {
  const n = sent.push({ url, body: JSON.parse(options.body) });
  if (mode === "fail_seller" || (mode === "fail_ack" && n === 2)) return { ok: false, status: 500 };
  return { ok: true, status: 201 };
};

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".woff": "font/woff", ".txt": "text/plain; charset=utf-8"
};

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/__mode") {
    mode = url.searchParams.get("m");
    sent = [];
    for (const key of ["BREVO_API_KEY", "MAIL_FROM", "MAIL_TO"]) delete process.env[key];
    if (mode !== "unconfigured") {
      Object.assign(process.env, { BREVO_API_KEY: "cle-d-essai", MAIL_FROM: "from@boutique.test", MAIL_TO: "vendeur@boutique.test" });
    }
    return res.end("ok");
  }
  if (url.pathname === "/__sent") return res.end(JSON.stringify(sent));
  for (const header of headersFor(url.pathname)) res.setHeader(header.key, header.value);

  if (url.pathname === "/api/retractation") {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      try { req.body = raw ? JSON.parse(raw) : undefined; } catch { req.body = undefined; }
      res.status = (status) => { res.statusCode = status; return res; };
      res.json = (body) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(body)); };
      handler(req, res);
    });
    return;
  }

  const file = path.join(PUBLIC, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
  if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.statusCode = 404;
    return res.end("404");
  }
  res.setHeader("content-type", TYPES[path.extname(file)] || "application/octet-stream");
  res.end(fs.readFileSync(file));
}).listen(Number(process.env.PORT || 8765), "127.0.0.1", () => console.log("ready"));
