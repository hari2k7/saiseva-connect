"use client";

import { useEffect, useState } from "react";

export default function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // 1. Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      return;
    }
    // Also check iOS specific standalone
    if (("standalone" in window.navigator) && (window.navigator as any).standalone === true) {
      return;
    }

    // 2. Android/Chrome logic: listen for beforeinstallprompt
    const handleBeforeInstallPrompt = (e: Event) => {
      console.log("beforeinstallprompt event fired!");
      e.preventDefault();
      setDeferredPrompt(e);
      setIsVisible(true);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // 3. iOS Safari logic: Feature detection for PWA installability on iOS
    const isIosDevice = 
      /iPad|iPhone|iPod/.test(navigator.userAgent) || 
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    
    const isSafari = /Safari/i.test(navigator.userAgent) && !/CriOS/i.test(navigator.userAgent) && !/FxiOS/i.test(navigator.userAgent);

    if (isIosDevice && isSafari && !deferredPrompt) {
      setIsIOS(true);
      setIsVisible(true);
    }

    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
  }, [deferredPrompt]);

  const handleInstallClick = async () => {
    if (isIOS) {
      alert("To install this app on your iPhone/iPad:\n\n1. Tap the Share icon at the bottom of your screen.\n2. Scroll down and select 'Add to Home Screen'.");
      return;
    }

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
    <button 
      onClick={handleInstallClick}
      className="flex items-center gap-2 bg-saffron text-white px-3 py-1.5 rounded-md font-medium hover:bg-orange-600 transition-colors shadow-sm text-sm"
    >
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
      </svg>
      Install App
    </button>
  );
}
