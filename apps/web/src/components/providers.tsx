"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Locale } from "@education-os/contracts";
import { readOfflinePref, saveOfflinePref } from "@/lib/offline-db";

interface AppUiContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  isOnline: boolean;
  canInstallPwa: boolean;
  triggerInstallPwa: () => Promise<void>;
}

const AppUiContext = React.createContext<AppUiContextValue>({
  locale: "en",
  setLocale: () => {},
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
  const [isOnline, setIsOnline] = React.useState<boolean>(true);
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);

  React.useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void readOfflinePref("locale").then((saved) => {
      if (saved === "en" || saved === "ta" || saved === "si") {
        setLocaleState(saved);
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
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Non-fatal in unsupported/private browser contexts
      });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
    };
  }, []);

  const setLocale = React.useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    void saveOfflinePref("locale", next);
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
