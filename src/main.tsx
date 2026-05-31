import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./i18n";

// Auto-recover from stale lazy-chunk imports after a new deploy.
// When the browser has a cached index.html referencing chunk hashes that no
// longer exist, dynamic imports throw "Importing a module script failed" and
// the app shows a blank screen. Reload once to fetch the fresh manifest.
const RELOAD_KEY = "studentos.chunkReloaded";
const isChunkLoadError = (msg: string) =>
  /Importing a module script failed|Failed to fetch dynamically imported module|Loading chunk \d+ failed|error loading dynamically imported module/i.test(
    msg,
  );
const tryReload = (msg: string) => {
  if (!isChunkLoadError(msg)) return;
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return;
    sessionStorage.setItem(RELOAD_KEY, "1");
  } catch { /* ignore */ }
  window.location.reload();
};
window.addEventListener("error", (e) => tryReload(e.message || ""));
window.addEventListener("unhandledrejection", (e) =>
  tryReload(String((e.reason && (e.reason.message || e.reason)) || "")),
);

createRoot(document.getElementById("root")!).render(<App />);
