"""Discern PWA routes and HTTP privacy headers; no ML dependencies."""
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse

NO_STORE = {
    "Cache-Control": "private, no-store, max-age=0",
    "CDN-Cache-Control": "no-store",
    "Vercel-CDN-Cache-Control": "no-store",
    "Pragma": "no-cache",
    "Expires": "0",
}


def _private_path(path: str) -> bool:
    # Also protect the landing page's demonstration/field-test media.
    return (
        path in {
            "/", "/analyze", "/admin", "/case", "/api",
            "/static/index.html", "/static/admin.html", "/static/landing.html",
        }
        or path.startswith(("/api/", "/case/", "/admin/", "/analyze/", "/static/landing/"))
    )


def install_discern_pwa(app: FastAPI, root: Path) -> None:
    """Call once before mounting /static. Existing handlers remain unchanged."""
    assets = root / "static" / "pwa"

    @app.get("/manifest.webmanifest", include_in_schema=False)
    async def discern_manifest():
        return FileResponse(
            assets / "manifest.webmanifest",
            media_type="application/manifest+json",
            headers={"Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff"},
        )

    @app.get("/sw.js", include_in_schema=False)
    async def discern_worker():
        # Root URL gives the worker root scope. No CDN or browser stale script.
        return FileResponse(
            assets / "sw.js",
            media_type="application/javascript",
            headers={**NO_STORE, "Service-Worker-Allowed": "/", "X-Content-Type-Options": "nosniff"},
        )

    @app.middleware("http")
    async def discourage_sensitive_caching(request: Request, call_next):
        response = await call_next(request)
        if _private_path(request.url.path):
            # Override app.py's old private max-age=86400 for case image files.
            for name, value in NO_STORE.items():
                response.headers[name] = value
            # Avoid passing case URLs, including identifiers, in outgoing referrers.
            response.headers["Referrer-Policy"] = "no-referrer"
            for name in ("ETag", "Last-Modified"):
                if name in response.headers:
                    del response.headers[name]
        return response
