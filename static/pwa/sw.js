/* Discern intentionally uses no Cache Storage, IndexedDB, or background sync.
   All analysis, upload and expert review operations require a connection. */
"use strict";

const OFFLINE_PAGE = `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ffffff">
<title>Discern — Offline</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;
padding:24px;background:#f6f8f7;color:#18322f;font:16px/1.6 system-ui,sans-serif}
main{max-width:390px;background:white;padding:32px;border:1px solid #d2e1dd;border-radius:20px}
h1{font-size:25px;line-height:1.2;margin:20px 0 12px}p{margin:0 0 24px;color:#4a5956}
a{display:inline-block;background:#0b7a6e;color:white;padding:12px 20px;border-radius:10px;
font-weight:600;text-decoration:none}a:focus-visible{outline:3px solid #18322f;outline-offset:3px}
</style>
<main><strong>Discern</strong><h1>You're offline.</h1>
<p>Reconnect to the internet to access retinal image analysis. Discern does not save cases for offline use.</p>
<a href="/analyze">Try again</a></main></html>`;

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function isSensitive(path) {
  return ["/", "/analyze", "/api", "/case", "/admin",
    "/static/index.html", "/static/admin.html", "/static/landing.html"].includes(path)
    || ["/api/", "/case/", "/admin/", "/analyze/", "/static/landing/"].some(
      prefix => path.startsWith(prefix)
    );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Do not intercept uploads, mutations, or cross-origin traffic.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // A generic offline fallback contains no health information or case identifier.
  if (request.mode === "navigate" && !url.search &&
      (url.pathname === "/" || url.pathname === "/analyze")) {
    event.respondWith(fetch(request, { cache: "no-store" }).catch(() =>
      new Response(OFFLINE_PAGE, {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
      })
    ));
    return;
  }

  // Explicitly bypass even the ordinary HTTP cache for sensitive GETs,
  // including legacy cached case-file responses. No offline fallback.
  if (isSensitive(url.pathname)) {
    event.respondWith(fetch(request, { cache: "no-store" }));
  }
});
