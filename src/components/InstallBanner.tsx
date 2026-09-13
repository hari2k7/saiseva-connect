"use client";

import { useEffect, useState } from "react";

export default function InstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // 1. Check if already dismissed in this session
    if (sessionStorage.getItem("installBannerDismissed") === "true") {
      return;
    }

    // 2. Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      return;
    }
    // Also check iOS specific standalone
    if (("standalone" in window.navigator) && (window.navigator as any).standalone === true) {
      return;
    }

    // 3. Android/Chrome logic: listen for beforeinstallprompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsVisible(true);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // 4. iOS Safari logic: Feature detection for PWA installability on iOS
    // iOS Safari does not support beforeinstallprompt. We detect it via user agent as a fallback 
    // since reliable feature detection for "can be installed but isn't" on iOS is basically just 
    // checking if it's iOS Safari and not standalone.
    const isIosDevice = 
      /iPad|iPhone|iPod/.test(navigator.userAgent) || 
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPad Pro
    
    // Check if it's Safari (not a WebView or Chrome on iOS which behave differently for installs)
    const isSafari = /Safari/i.test(navigator.userAgent) && !/CriOS/i.test(navigator.userAgent) && !/FxiOS/i.test(navigator.userAgent);

    if (isIosDevice && isSafari && !deferredPrompt) {
      setIsIOS(true);
      setIsVisible(true);
    }

    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
  }, [deferredPrompt]);

  const handleDismiss = () => {
    sessionStorage.setItem("installBannerDismissed", "true");
    setIsVisible(false);
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsVisible(false);
      }
      setDeferredPrompt(null);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="md:hidden mt-6 bg-orange-50 border border-saffron rounded-lg p-4 shadow-sm relative">
      <button 
        onClick={handleDismiss}
        className="absolute top-2 right-2 text-gray-400 hover:text-gray-600 p-1"
        aria-label="Dismiss"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>

      <div className="flex items-start">
        <div className="flex-shrink-0 pt-1">
          <svg className="h-6 w-6 text-saffron" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
        </div>
        <div className="ml-3 pr-6">
          <h3 className="text-sm font-medium text-maroon">Install App</h3>
          <div className="mt-1 text-xs text-gray-600">
            {isIOS ? (
              <p>To install this app: tap the Share icon below, then select <strong>Add to Home Screen</strong>.</p>
            ) : (
              <button 
                onClick={handleInstallClick}
                className="mt-2 bg-saffron text-white px-3 py-1.5 rounded-md font-medium hover:bg-orange-600 transition-colors"
              >
                Install Now
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
