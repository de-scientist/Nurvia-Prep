"use client";

import * as React from "react";
import { Download, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createPwaInstallScheduler,
  DISMISS_MS,
  SNOOZE_MS,
  type PwaInstallScheduler,
} from "./pwa-install-scheduler";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export type BrowserInstallPlatform = "ios-safari" | "chromium" | "other";

export function detectInstallPlatform(): BrowserInstallPlatform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome/i.test(ua);
  if (isIos && isSafari) return "ios-safari";
  if (/Chrome|Edg|Android/i.test(ua)) return "chromium";
  return "other";
}

interface PwaInstallContextValue {
  isInstalled: boolean;
  canPromptNatively: boolean;
  platform: BrowserInstallPlatform;
  promptInstall: () => Promise<"accepted" | "dismissed" | "manual-instructions">;
  showManualInstructions: boolean;
  setShowManualInstructions: React.Dispatch<React.SetStateAction<boolean>>;
}

const PwaInstallContext = React.createContext<PwaInstallContextValue | null>(null);

export function usePwaInstall() {
  const ctx = React.useContext(PwaInstallContext);
  if (!ctx) {
    throw new Error("usePwaInstall must be used within PwaInstallProvider");
  }
  return ctx;
}

export function PwaInstallProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = React.useState(false);
  const [platform, setPlatform] = React.useState<BrowserInstallPlatform>("other");
  const [showContextualPrompt, setShowContextualPrompt] = React.useState(false);
  const [showManualInstructions, setShowManualInstructions] = React.useState(false);

  const schedulerRef = React.useRef<PwaInstallScheduler | null>(null);
  const isInstalledRef = React.useRef(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    setPlatform(detectInstallPlatform());

    const checkInstalled = () => {
      const standaloneMatch = window.matchMedia?.("(display-mode: standalone)")?.matches;
      const iosStandalone = (window.navigator as { standalone?: boolean }).standalone === true;
      return Boolean(standaloneMatch || iosStandalone);
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => undefined);
    }

    if (checkInstalled()) {
      isInstalledRef.current = true;
      setIsInstalled(true);
      return;
    }

    let safeStorage: Storage | null = null;
    try {
      safeStorage = window.localStorage;
    } catch {
      safeStorage = null;
    }

    const scheduler = createPwaInstallScheduler({
      storage: safeStorage,
      isInstalled: () => isInstalledRef.current || checkInstalled(),
      onVisibilityChange: (visible) => {
        setShowContextualPrompt(visible);
      },
    });
    schedulerRef.current = scheduler;

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      isInstalledRef.current = true;
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowManualInstructions(false);
      scheduler.handleInstalled();
      setShowContextualPrompt(false);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        scheduler.handleTabVisible();
      }
    };

    const onStorage = (e: StorageEvent) => {
      scheduler.handleStorageChange(e.key);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("storage", onStorage);

    scheduler.start();

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("storage", onStorage);
      scheduler.destroy();
      if (schedulerRef.current === scheduler) {
        schedulerRef.current = null;
      }
    };
  }, []);

  const dismissContextual = React.useCallback((durationMs: number) => {
    schedulerRef.current?.snooze(durationMs);
    setShowContextualPrompt(false);
  }, []);

  const promptInstall = React.useCallback(async (): Promise<
    "accepted" | "dismissed" | "manual-instructions"
  > => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        setDeferredPrompt(null);
        if (choice.outcome === "accepted") {
          isInstalledRef.current = true;
          setIsInstalled(true);
          schedulerRef.current?.handleInstalled();
          setShowContextualPrompt(false);
          return "accepted";
        }
        return "dismissed";
      } catch {
        setDeferredPrompt(null);
        setShowManualInstructions(true);
        return "manual-instructions";
      }
    }
    setShowManualInstructions(true);
    return "manual-instructions";
  }, [deferredPrompt]);

  const handleContextualInstall = React.useCallback(() => {
    schedulerRef.current?.dismissPermanently();
    setShowContextualPrompt(false);
    void promptInstall();
  }, [promptInstall]);

  const value = React.useMemo<PwaInstallContextValue>(
    () => ({
      isInstalled,
      canPromptNatively: Boolean(deferredPrompt),
      platform,
      promptInstall,
      showManualInstructions,
      setShowManualInstructions,
    }),
    [isInstalled, deferredPrompt, platform, promptInstall, showManualInstructions]
  );

  return (
    <PwaInstallContext.Provider value={value}>
      {children}

      {/* Non-intrusive Contextual Installation Prompt */}
      {showContextualPrompt && !isInstalled && (
        <aside
          data-testid="pwa-contextual-prompt"
          aria-label="Install QuizNurse App"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[min(360px,calc(100vw-1.5rem))] rounded-2xl border border-brand-teal/35 bg-surface p-4 shadow-xl text-foreground"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-teal/15 text-brand-teal">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="font-brand text-xs font-bold text-foreground">
                  Install QuizNurse App
                </h3>
                <p className="text-[11px] text-foreground-secondary leading-relaxed">
                  Add QuizNurse to your home screen or desktop for faster access to your Study Planner, Flashcards, and daily practice.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissContextual(DISMISS_MS)}
              aria-label="Dismiss install prompt"
              className="p-1 rounded-md text-foreground-muted hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <Button
              type="button"
              size="sm"
              data-testid="pwa-contextual-install-btn"
              onClick={handleContextualInstall}
              className="h-7 text-[11px] bg-brand-teal hover:bg-brand-tealDark text-white"
            >
              <Download className="w-3 h-3 mr-1" />
              Install
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => dismissContextual(SNOOZE_MS)}
              className="h-7 text-[11px]"
            >
              Install Later
            </Button>
            <button
              type="button"
              onClick={() => dismissContextual(DISMISS_MS)}
              className="text-[11px] text-foreground-muted hover:text-foreground ml-auto"
            >
              Dismiss
            </button>
          </div>
        </aside>
      )}

      {/* Honest Browser-Specific Manual Instructions Modal */}
      {showManualInstructions && !isInstalled && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install QuizNurse Instructions"
          data-testid="pwa-manual-instructions-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <h3 className="font-brand text-base font-bold text-foreground">
                  Add QuizNurse to Your Device
                </h3>
                <p className="text-xs text-foreground-secondary">
                  Your current browser does not support a one-click install prompt. Follow these quick steps:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManualInstructions(false)}
                aria-label="Close installation instructions"
                className="p-1 rounded-md text-foreground-muted hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {platform === "ios-safari" ? (
              <ol className="list-decimal pl-4 space-y-1.5 text-xs text-foreground-secondary">
                <li>
                  Tap the <strong className="text-foreground">Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-foreground">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-foreground">Add</strong> to place QuizNurse on your home screen.
                </li>
              </ol>
            ) : (
              <ol className="list-decimal pl-4 space-y-1.5 text-xs text-foreground-secondary">
                <li>
                  Open your browser menu (⋮ or browser address bar icon).
                </li>
                <li>
                  Select <strong className="text-foreground">Install QuizNurse</strong>,{" "}
                  <strong className="text-foreground">Install App</strong>, or{" "}
                  <strong className="text-foreground">Add to Home Screen</strong>.
                </li>
                <li>
                  Confirm to launch QuizNurse in its own dedicated window.
                </li>
              </ol>
            )}

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={() => setShowManualInstructions(false)}
                className="bg-brand-teal hover:bg-brand-tealDark text-white"
              >
                Got it
              </Button>
            </div>
          </div>
        </div>
      )}
    </PwaInstallContext.Provider>
  );
}
