import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerSW } from "virtual:pwa-register";
import { initPwaInstallListener } from "./components/PwaInstallPrompt";

// Captura antecipadamente o evento beforeinstallprompt antes da montagem das rotas
initPwaInstallListener();

createRoot(document.getElementById("root")!).render(<App />);

// Registra o Service Worker (gerado pelo vite-plugin-pwa)
registerSW({ immediate: true });
