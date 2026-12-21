(() => {
  "use strict";

  // index.html is also served at /case/{id}; don't show install controls there.
  if (location.pathname !== "/" && location.pathname !== "/analyze") return;

  let deferredPrompt = null;
  const root = document.querySelector("[data-discern-install]");
  if (!root) return;
  const button = root.querySelector("button");
  const instructions = root.querySelector("[data-discern-instructions]");
  const status = root.querySelector("[data-discern-status]");
  const standalone = () => matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;

  function hideInstalled() {
    root.hidden = true;
    deferredPrompt = null;
  }

  function showInstructions() {
    instructions.hidden = false;
    button.setAttribute("aria-expanded", "true");
  }

  if (standalone()) hideInstalled();
  else root.hidden = false;

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredPrompt = event;
    if (!standalone()) root.hidden = false;
  });

  button.addEventListener("click", async () => {
    if (!deferredPrompt) {
      if (instructions.hidden) showInstructions();
      else {
        instructions.hidden = true;
        button.setAttribute("aria-expanded", "false");
      }
      return;
    }

    const prompt = deferredPrompt;
    deferredPrompt = null; // Browser prompts are single-use.
    button.disabled = true;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") status.textContent = "Installing Discern…";
      else showInstructions();
    } catch {
      showInstructions();
    } finally {
      button.disabled = false;
    }
  });

  window.addEventListener("appinstalled", hideInstalled);
  const displayMode = matchMedia("(display-mode: standalone)");
  if (displayMode.addEventListener) {
    displayMode.addEventListener("change", () => {
      if (standalone()) hideInstalled();
      else root.hidden = false;
    });
  }

  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(error => console.warn("Discern could not register its service worker:", error));
  }
})();
