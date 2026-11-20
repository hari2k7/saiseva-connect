"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global application error:", error);
    // Report the crash so the daily health check can email it. Best effort: never blocks the page.
    try {
      fetch("/api/client-errors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: String(error?.message || "Page crashed").slice(0, 1000),
          digest: error?.digest,
          stack: String(error?.stack || "").slice(0, 3000),
          path: window.location.pathname,
        }),
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // ignore
    }
  }, [error]);

  const isNetworkError = 
    error.message.includes("ENOTFOUND") || 
    error.message.includes("ECONNREFUSED") || 
    error.message.includes("Failed to fetch") ||
    error.message.toLowerCase().includes("network") ||
    error.message.includes("fetch failed");

  return (
    <div className="min-h-[50vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center">
        <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
          <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        
        {isNetworkError ? (
          <>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Connection Error</h2>
            <p className="text-gray-600 mb-6">
              You appear to be offline, or the connection to the server failed. Please check your network connection.
            </p>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Something went wrong</h2>
            <p className="text-gray-600 mb-6">
              An unexpected error occurred while loading this page.
            </p>
          </>
        )}

        <div className="flex flex-col space-y-3">
          <button
            onClick={() => reset()}
            className="w-full bg-maroon hover:bg-red-900 text-white font-medium py-2 px-4 rounded transition-colors"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="w-full bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium py-2 px-4 rounded transition-colors"
          >
            Return to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
