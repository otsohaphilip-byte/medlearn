import React, { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

export const PWAUpdateBanner: React.FC = () => {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let refreshing = false;

    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    let activeRegistration: ServiceWorkerRegistration | null = null;

    const trackRegistration = (reg: ServiceWorkerRegistration) => {
      activeRegistration = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        setWaitingWorker(reg.waiting);
      }

      reg.addEventListener("updatefound", () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
            setWaitingWorker(newWorker);
          }
        });
      });
    };

    navigator.serviceWorker.getRegistration("/").then((reg) => {
      if (reg) {
        trackRegistration(reg);
        void reg.update().catch(() => {});
      }
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && activeRegistration) {
        void activeRegistration.update().catch(() => {});
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    const intervalId = window.setInterval(() => {
      if (activeRegistration) {
        void activeRegistration.update().catch(() => {});
      }
    }, 30 * 60 * 1000);

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, []);

  if (!waitingWorker) return null;

  const handleRefresh = () => {
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  };

  return (
    <div className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm">
      <button
        type="button"
        onClick={handleRefresh}
        className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0a5f41] hover:bg-[#084a33] text-white shadow-lg flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer"
      >
        <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Update available, tap to refresh</span>
      </button>
    </div>
  );
};
