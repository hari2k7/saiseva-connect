"use client";

import { logoutAction } from "@/app/actions";

// Before logging out, tell the service worker to forget the saved offline form,
// so the next person on a shared phone never gets this Samithi's form offline.
export default function LogoutButton() {
  const clearOfflineForm = () => {
    try {
      navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_OFFLINE_FORM" });
    } catch {
      // no service worker: nothing saved
    }
  };

  return (
    <form action={logoutAction} onSubmit={clearOfflineForm}>
      <button
        type="submit"
        className="text-sm font-medium text-gray-600 hover:text-saffron transition-colors"
      >
        Logout
      </button>
    </form>
  );
}
