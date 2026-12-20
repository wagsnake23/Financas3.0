import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download, Share, X } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

// Estado global em nível de módulo para não perder o evento beforeinstallprompt
// caso o navegador dispare antes de o AppLayout montar.
let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
let appInstalledGlobal = false;
let listenersInitialized = false;
const subscribers = new Set<() => void>();

const notifySubscribers = () => {
  subscribers.forEach((cb) => cb());
};

export function initPwaInstallListener() {
  if (listenersInitialized || typeof window === "undefined") return;
  listenersInitialized = true;

  window.addEventListener("beforeinstallprompt", (event: Event) => {
    event.preventDefault();
    deferredPromptGlobal = event as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener("appinstalled", () => {
    appInstalledGlobal = true;
    deferredPromptGlobal = null;
    notifySubscribers();
  });
}

function checkIsStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const isStandaloneMedia =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches;
  const isIosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const isAndroidTwa = document.referrer.startsWith("android-app://");
  return isStandaloneMedia || isIosStandalone || isAndroidTwa || appInstalledGlobal;
}

function checkIsIosDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isClassicIos = /iPad|iPhone|iPod/.test(ua);
  const isIpadOsDesktopUa =
    window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1;
  return isClassicIos || isIpadOsDesktopUa;
}

const IOS_DISMISS_STORAGE_KEY = "mf_pwa_ios_tip_dismissed";

export const PwaInstallPrompt: React.FC = () => {
  const isMobile = useIsMobile();
  const { pathname } = useLocation();

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    deferredPromptGlobal
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => checkIsStandalone());
  const [isPrompting, setIsPrompting] = useState(false);
  const [isIos] = useState<boolean>(() => checkIsIosDevice());
  const [iosTipOpen, setIosTipOpen] = useState(false);
  const [iosDismissed, setIosDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(IOS_DISMISS_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    initPwaInstallListener();

    const syncState = () => {
      setDeferredPrompt(deferredPromptGlobal);
      if (checkIsStandalone()) {
        setIsInstalled(true);
      }
    };

    subscribers.add(syncState);
    syncState();

    const standaloneQuery = window.matchMedia("(display-mode: standalone)");
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsInstalled(true);
        deferredPromptGlobal = null;
        setDeferredPrompt(null);
      }
    };

    if (standaloneQuery.addEventListener) {
      standaloneQuery.addEventListener("change", handleDisplayModeChange);
    } else if (standaloneQuery.addListener) {
      standaloneQuery.addListener(handleDisplayModeChange);
    }

    return () => {
      subscribers.delete(syncState);
      if (standaloneQuery.removeEventListener) {
        standaloneQuery.removeEventListener("change", handleDisplayModeChange);
      } else if (standaloneQuery.removeListener) {
        standaloneQuery.removeListener(handleDisplayModeChange);
      }
    };
  }, []);

  // Não exibir se o PWA já estiver instalado em modo standalone
  if (isInstalled) return null;

  const canUseNativeInstall = deferredPrompt !== null;
  const shouldShowIosGuide = !canUseNativeInstall && isIos && !iosDismissed;

  if (!canUseNativeInstall && !shouldShowIosGuide) return null;

  const isLancamentosMobile = isMobile && pathname.startsWith("/lancamentos");

  const containerStyle: React.CSSProperties = isMobile
    ? {
        position: "fixed",
        right: "calc(16px + env(safe-area-inset-right, 0px))",
        bottom: isLancamentosMobile
          ? "calc(108px + env(safe-area-inset-bottom, 0px))"
          : "calc(18px + env(safe-area-inset-bottom, 0px))",
      }
    : {
        position: "fixed",
        right: "20px",
        bottom: "20px",
      };

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt;
    if (!promptEvent || isPrompting) return;

    setIsPrompting(true);
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;

      // Descarta a referência do evento após utilização (requisito da spec)
      deferredPromptGlobal = null;
      setDeferredPrompt(null);

      if (outcome === "accepted") {
        appInstalledGlobal = true;
        setIsInstalled(true);
      }
    } catch {
      deferredPromptGlobal = null;
      setDeferredPrompt(null);
    } finally {
      setIsPrompting(false);
    }
  };

  const handleDismissIos = () => {
    setIosDismissed(true);
    setIosTipOpen(false);
    try {
      sessionStorage.setItem(IOS_DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignora indisponibilidade de sessionStorage
    }
  };

  // Fluxo nativo (Android Chrome, Samsung Internet, Chrome/Edge Desktop, etc.)
  if (canUseNativeInstall) {
    return (
      <div className="z-[55] animate-fade-in" style={containerStyle}>
        <button
          type="button"
          onClick={handleInstallClick}
          disabled={isPrompting}
          aria-label="Instalar aplicativo Minhas Finanças"
          className={cn(
            "inline-flex items-center gap-2 rounded-[14px] px-4 h-[40px] text-[13.5px] font-semibold text-white select-none transition-all duration-200 hover:-translate-y-[1px] active:scale-[0.97] disabled:opacity-75"
          )}
          style={{
            background: "linear-gradient(180deg, #E85B64 0%, #D94350 100%)",
            border: "1px solid rgba(190, 42, 54, 0.25)",
            boxShadow:
              "0 3px 10px rgba(217, 67, 80, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
          }}
        >
          <Download className="h-[16px] w-[16px] text-white shrink-0" strokeWidth={2.4} />
          <span className="leading-none whitespace-nowrap">Instalar App</span>
        </button>
      </div>
    );
  }

  // Fluxo manual discreto para iPhone / iPad (iOS Safari não suporta beforeinstallprompt)
  return (
    <div className="z-[55] animate-fade-in flex flex-col items-end gap-2" style={containerStyle}>
      {iosTipOpen && (
        <div
          role="dialog"
          aria-label="Como instalar no iOS"
          className="w-[272px] max-w-[calc(100vw-32px)] rounded-[16px] bg-white border border-[#D5E3F2] p-3.5 text-left"
          style={{
            boxShadow:
              "0 8px 24px -6px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(40, 126, 209, 0.08)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#263548]">
              <Share className="h-3.5 w-3.5 text-[#287ED1] shrink-0" strokeWidth={2.4} />
              <span>Adicionar à Tela de Início</span>
            </div>
            <button
              type="button"
              onClick={handleDismissIos}
              aria-label="Fechar orientação de instalação"
              className="p-0.5 rounded-md text-[#8995A5] hover:text-[#263548] hover:bg-slate-100 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
          </div>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#526174] font-medium">
            Para instalar, toque em{" "}
            <strong className="font-semibold text-[#287ED1]">Compartilhar</strong> e depois em{" "}
            <strong className="font-semibold text-[#263548]">Adicionar à Tela de Início</strong>.
          </p>
        </div>
      )}

      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={() => setIosTipOpen((prev) => !prev)}
          aria-expanded={iosTipOpen}
          aria-label="Como instalar o aplicativo no iPhone ou iPad"
          className="inline-flex items-center gap-2 rounded-[14px] px-3.5 h-[38px] text-[13px] font-semibold text-white select-none transition-all duration-200 hover:-translate-y-[1px] active:scale-[0.97]"
          style={{
            background: "linear-gradient(180deg, #E85B64 0%, #D94350 100%)",
            border: "1px solid rgba(190, 42, 54, 0.25)",
            boxShadow:
              "0 3px 10px rgba(217, 67, 80, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
          }}
        >
          <Share className="h-[15px] w-[15px] text-white shrink-0" strokeWidth={2.4} />
          <span className="leading-none whitespace-nowrap">Como Instalar</span>
        </button>
      </div>
    </div>
  );
};
