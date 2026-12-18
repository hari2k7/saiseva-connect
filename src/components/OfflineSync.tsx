"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getQueuedActivities, removeQueuedActivity, updateQueuedActivity } from "@/lib/offline";
import { uploadPhoto } from "@/lib/photo-upload";

// Only one sync at a time in this tab (online event, page load and page change can overlap).
let syncInProgress = false;
// The offline copy of the New Activity form is refreshed once per app load.
let formWarmed = false;

export default function OfflineSync() {
  const pathname = usePathname();
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(true);
  const [syncFailedCount, setSyncFailedCount] = useState(0);
  const [rejected, setRejected] = useState<string[]>([]);
  const [loginNeededCount, setLoginNeededCount] = useState(0);
  const [otherAccountCount, setOtherAccountCount] = useState(0);

  useEffect(() => {
    setIsOnline(navigator.onLine);

    const handleOnline = async () => {
      setIsOnline(true);
      await syncQueue();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Initial check on mount if we're online
    if (navigator.onLine) {
      syncQueue();
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Keep a fresh copy of the New Activity form for offline use: when a convenor opens the
  // dashboard online, load the form once in the background (the service worker saves it).
  useEffect(() => {
    if (pathname !== "/dashboard" || formWarmed || !navigator.onLine) return;
    if (!("serviceWorker" in navigator) || !navigator.serviceWorker.controller) return;
    formWarmed = true;
    (async () => {
      const res = await fetch("/activities/new", { headers: { Accept: "text/html" }, credentials: "same-origin" });
      if (!res.ok || res.redirected) return;
      // Also load the page's own JS/CSS files, so the service worker has everything the form
      // needs offline even if the user never opened the form while online.
      const html = await res.text();
      const assets = Array.from(new Set(html.match(/\/_next\/static\/[^"'\s)]+/g) ?? []));
      await Promise.all(assets.map((a) => fetch(a).catch(() => undefined)));
    })().catch(() => {
      formWarmed = false;
    });
  }, [pathname]);

  // Try again after moving to another page (e.g. right after logging in),
  // but only when something is still waiting.
  useEffect(() => {
    if ((loginNeededCount > 0 || otherAccountCount > 0) && navigator.onLine) {
      syncQueue();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Runs one sync. Uses a browser lock when available so two open tabs never send the same
  // entries at the same time (the server also ignores repeats via client_ref).
  const syncQueue = async () => {
    if (syncInProgress) return;
    syncInProgress = true;
    try {
      const locks = (navigator as any).locks;
      if (locks?.request) {
        await locks.request("saiseva-offline-sync", { ifAvailable: true }, async (lock: unknown) => {
          if (lock) await runSync();
        });
      } else {
        await runSync();
      }
    } finally {
      syncInProgress = false;
    }
  };

  const runSync = async () => {
    try {
      const queuedItems = await getQueuedActivities();
      if (queuedItems.length === 0) return;

      let failures = 0;
      let loginNeeded = 0;
      let otherAccount = 0;
      const newlyRejected: string[] = [];

      for (const item of queuedItems) {
        try {
          // Photos taken offline: upload them first (into this entry's folder), then send the activity
          // with their ids. Each uploaded photo is recorded in the queue at once, so a dropped signal
          // halfway never uploads the same photo twice.
          if (Array.isArray(item.offline_photos) && item.offline_photos.length > 0) {
            const t = await fetch("/api/photos/ticket", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ref: item.client_ref, samithiId: item.queued_samithi_id }),
            });
            if (t.status === 401) { loginNeeded++; continue; }
            if (t.status === 403 || t.status === 409) { otherAccount++; continue; }
            if (!t.ok) { failures++; continue; }
            const { ticket } = await t.json();
            let ids: string[] = [];
            try { ids = JSON.parse(item.photo_ids || "[]"); } catch { ids = []; }
            while (item.offline_photos.length > 0) {
              const p = item.offline_photos[0];
              const id = await uploadPhoto(new Blob([p.data], { type: p.type || "image/jpeg" }), ticket);
              ids.push(id);
              item.offline_photos = item.offline_photos.slice(1);
              item.photo_ids = JSON.stringify(ids);
              await updateQueuedActivity(item);
            }
          }
          const { offline_photos: _photos, ...payload } = item;
          const res = await fetch("/api/activities/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          if (res.ok) {
            await removeQueuedActivity(item.id);
          } else if (res.status === 400) {
            // Invalid data (e.g. future date): retrying can never succeed, so drop it
            // and tell the user which entry to re-enter.
            const body = await res.json().catch(() => ({}));
            const where = item.location_name ? `, ${item.location_name}` : "";
            newlyRejected.push(`${item.activity_date || "no date"}${where}: ${body.error || "invalid data"}`);
            await removeQueuedActivity(item.id);
          } else if (res.status === 401) {
            // Not logged in (or login expired): keep it until they log in.
            loginNeeded++;
          } else if (res.status === 403 || res.status === 409) {
            // Logged in as a different account than the one that entered it: keep it.
            otherAccount++;
          } else {
            // Server or network trouble: keep it queued and retry later.
            failures++;
          }
        } catch (error) {
          console.error("Failed to sync item", item, error);
          failures++;
        }
      }

      setSyncFailedCount(failures);
      setLoginNeededCount(loginNeeded);
      setOtherAccountCount(otherAccount);
      if (newlyRejected.length > 0) {
        setRejected((prev) => [...prev, ...newlyRejected]);
      }

      // Refresh only if everything synced, so any message stays visible
      // A refresh, not a reload: a form the user is typing in keeps its contents.
      if (failures === 0 && loginNeeded === 0 && otherAccount === 0 && newlyRejected.length === 0) {
        router.refresh();
      }
    } catch (e) {
      console.error("Error during sync operation", e);
    }
  };

  if (rejected.length > 0) {
    return (
      <div className="bg-red-600 text-white py-2 px-4 text-sm font-medium sticky top-0 z-50" role="alert">
        <p>
          {rejected.length === 1 ? "1 offline activity was" : `${rejected.length} offline activities were`} rejected
          and not saved. Please enter {rejected.length === 1 ? "it" : "them"} again:
        </p>
        <ul className="list-disc list-inside">
          {rejected.map((r, i) => <li key={i}>{r}</li>)}
        </ul>
        <button type="button" className="underline mt-1" onClick={() => setRejected([])}>
          Dismiss
        </button>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div className="bg-yellow-500 text-white text-center py-2 text-sm font-medium sticky top-0 z-50">
        You are offline. Some features may be restricted. New activities will be saved locally.
      </div>
    );
  }

  const plural = (n: number) => (n === 1 ? "1 saved activity is" : `${n} saved activities are`);

  if (loginNeededCount > 0) {
    return (
      <div className="bg-yellow-600 text-white text-center py-2 px-4 text-sm font-medium sticky top-0 z-50">
        {plural(loginNeededCount)} waiting on this phone. Please log in to send {loginNeededCount === 1 ? "it" : "them"}.
      </div>
    );
  }

  if (otherAccountCount > 0) {
    return (
      <div className="bg-yellow-600 text-white text-center py-2 px-4 text-sm font-medium sticky top-0 z-50">
        {plural(otherAccountCount)} waiting on this phone for a different Samithi. Log in as that Samithi to send {otherAccountCount === 1 ? "it" : "them"}.
      </div>
    );
  }

  if (syncFailedCount > 0) {
    return (
      <div className="bg-red-600 text-white text-center py-2 text-sm font-medium sticky top-0 z-50 cursor-pointer" onClick={syncQueue}>
        {syncFailedCount} {syncFailedCount === 1 ? 'activity' : 'activities'} couldn't sync — tap to retry.
      </div>
    );
  }

  return null;
}
