import React, { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  variant?: "hero" | "subtle";
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = "hero",
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const handlePop = (event: PopStateEvent) => {
      const state = event.state as { modal?: string } | null;
      if (state?.modal !== "install-guide") {
        setShowGuide(false);
      }
    };
    window.addEventListener("popstate", handlePop);
    return () => window.removeEventListener("popstate", handlePop);
  }, []);

  if (isInstalled) {
    return null;
  }

  const openGuide = () => {
    setShowGuide(true);
    const current = (window.history.state as Record<string, unknown> | null) ?? {};
    if (current.modal !== "install-guide") {
      const nextDepth = typeof current.depth === "number" ? current.depth + 1 : 1;
      window.history.pushState(
        { ...current, modal: "install-guide", depth: nextDepth },
        ""
      );
    }
  };

  const closeGuide = () => {
    setShowGuide(false);
    const current = (window.history.state as Record<string, unknown> | null) ?? {};
    if (current.modal === "install-guide") {
      window.history.back();
    }
  };

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    openGuide();
  };

  return (
    <>
      {variant === "hero" ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl bg-[#edf8f2] border border-[#b9d4c6] hover:border-[#0e7a53] hover:bg-[#dff2e8] text-[#0a5f41] text-[15px] font-semibold transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e7a53]"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0e7a53] hover:text-[#0a5f41] transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={closeGuide}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#d8e7df] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#edf8f2] flex items-center justify-center shrink-0">
                  <Smartphone
                    className="w-5 h-5 text-[#0e7a53]"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <h3
                    id="install-guide-title"
                    className="font-display text-lg font-bold text-[#10251c]"
                  >
                    Install MediStudy KE
                  </h3>
                  <p className="text-xs text-[#668075]">
                    Add to your home screen for quick access
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeGuide}
                aria-label="Close install instructions"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#587266] hover:bg-[#edf8f2] hover:text-[#10251c] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-[#1c352a] list-decimal pl-5 leading-relaxed">
                <li>
                  Tap the{" "}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0a5f41]">
                    Share <Share className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>{" "}
                  button in Safari.
                </li>
                <li>
                  Scroll down and tap{" "}
                  <strong className="font-semibold text-[#10251c]">
                    Add to Home Screen
                  </strong>
                  .
                </li>
                <li>
                  Tap{" "}
                  <strong className="font-semibold text-[#10251c]">Add</strong>{" "}
                  in the top-right corner to launch MediStudy KE like an app.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-[#1c352a] list-decimal pl-5 leading-relaxed">
                <li>
                  Open your browser menu (three dots{" "}
                  <strong className="font-semibold text-[#10251c]">⋮</strong> or
                  the address bar install icon).
                </li>
                <li>
                  Select{" "}
                  <strong className="font-semibold text-[#10251c]">
                    Install app
                  </strong>{" "}
                  or{" "}
                  <strong className="font-semibold text-[#10251c]">
                    Add to Home Screen
                  </strong>
                  .
                </li>
                <li>
                  Confirm to place{" "}
                  <strong className="font-semibold text-[#10251c]">
                    MediStudy
                  </strong>{" "}
                  on your screen.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={closeGuide}
              className="mt-5 w-full h-11 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
