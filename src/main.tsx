import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./i18n";
import { initPaddle } from "./lib/paddle";

// Initialize Paddle.js early so checkout is instant when the user clicks upgrade.
initPaddle().catch((err) => {
  // eslint-disable-next-line no-console
  console.warn("[Paddle] Early init failed (will retry at checkout):", err);
});

createRoot(document.getElementById("root")!).render(<App />);

