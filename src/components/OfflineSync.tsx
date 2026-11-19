"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getQueuedActivities, removeQueuedActivity } from "@/lib/offline";

export default function OfflineSync() {
  const pathname = usePathname();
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

  // Try again after moving to another page (e.g. right after logging in),
  // but only when something is still waiting.
  useEffect(() => {
    if ((loginNeededCount > 0 || otherAccountCount > 0) && navigator.onLine) {
      syncQueue();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const syncQueue = async () => {
    try {
      const queuedItems = await getQueuedActivities();
      if (queuedItems.length === 0) return;

      let failures = 0;
      let loginNeeded = 0;
      let otherAccount = 0;
      const newlyRejected: string[] = [];

      for (const item of queuedItems) {
        try {
          const res = await fetch("/api/activities/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item),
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
      if (failures === 0 && loginNeeded === 0 && otherAccount === 0 && newlyRejected.length === 0) {
        window.location.reload();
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
