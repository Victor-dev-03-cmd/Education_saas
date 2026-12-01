"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Locale } from "@education-os/contracts";
import {
  DEFAULT_BRAND_PRIMARY,
  hexToRgbTriplet,
  type AppearanceMode,
  type DensityMode,
} from "@education-os/ui";
import { readOfflinePref, saveOfflinePref } from "@/lib/offline-db";

interface AppUiContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  appearance: AppearanceMode;
  setAppearance: (next: AppearanceMode) => void;
  density: DensityMode;
  setDensity: (next: DensityMode) => void;
  applyBrandColor: (hex: string) => void;
  isOnline: boolean;
  canInstallPwa: boolean;
  triggerInstallPwa: () => Promise<void>;
}

const AppUiContext = React.createContext<AppUiContextValue>({
  locale: "en",
  setLocale: () => {},
  appearance: "tinted",
  setAppearance: () => {},
  density: "comfortable",
  setDensity: () => {},
  applyBrandColor: () => {},
  isOnline: true,
  canInstallPwa: false,
  triggerInstallPwa: async () => {},
});

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export function useAppUi() {
  return React.useContext(AppUiContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const [locale, setLocaleState] = React.useState<Locale>("en");
  const [appearance, setAppearanceState] = React.useState<AppearanceMode>("tinted");
  const [density, setDensityState] = React.useState<DensityMode>("comfortable");
  const [isOnline, setIsOnline] = React.useState<boolean>(true);
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);

  const applyBrandColor = React.useCallback((hex: string) => {
    const safe = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : DEFAULT_BRAND_PRIMARY;
    document.documentElement.style.setProperty("--brand-primary", safe);
    document.documentElement.style.setProperty("--brand-rgb", hexToRgbTriplet(safe));
  }, []);

  React.useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    applyBrandColor(DEFAULT_BRAND_PRIMARY);

    void readOfflinePref("locale").then((saved) => {
      if (saved === "en" || saved === "ta" || saved === "si") {
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    });

    void readOfflinePref("appearance").then((saved) => {
      if (saved === "light" || saved === "tinted" || saved === "dark") {
        setAppearanceState(saved);
        document.documentElement.dataset.appearance = saved;
      }
    });

    void readOfflinePref("density").then((saved) => {
      if (saved === "comfortable" || saved === "compact") {
        setDensityState(saved);
        document.documentElement.dataset.density = saved;
      }
    });

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onInstallPrompt);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
    };
  }, [applyBrandColor]);

  const setLocale = React.useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    void saveOfflinePref("locale", next);
  }, []);

  const setAppearance = React.useCallback((next: AppearanceMode) => {
    setAppearanceState(next);
    document.documentElement.dataset.appearance = next;
    void saveOfflinePref("appearance", next);
  }, []);

  const setDensity = React.useCallback((next: DensityMode) => {
    setDensityState(next);
    document.documentElement.dataset.density = next;
    void saveOfflinePref("density", next);
  }, []);

  const triggerInstallPwa = React.useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    setDeferredPrompt(null);
  }, [deferredPrompt]);

  return (
    <QueryClientProvider client={queryClient}>
      <AppUiContext.Provider
        value={{
          locale,
          setLocale,
          appearance,
          setAppearance,
          density,
          setDensity,
          applyBrandColor,
          isOnline,
          canInstallPwa: deferredPrompt !== null,
          triggerInstallPwa,
        }}
      >
        {children}
      </AppUiContext.Provider>
    </QueryClientProvider>
  );
}
