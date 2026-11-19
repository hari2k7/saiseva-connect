"use client";

import { useEffect, useState } from "react";
import { getQueuedActivities, removeQueuedActivity } from "@/lib/offline";

export default function OfflineSync() {
  const [isOnline, setIsOnline] = useState(true);
  const [syncFailedCount, setSyncFailedCount] = useState(0);
  const [rejected, setRejected] = useState<string[]>([]);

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

  const syncQueue = async () => {
    try {
      const queuedItems = await getQueuedActivities();
      if (queuedItems.length === 0) return;

      let failures = 0;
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
          } else {
            // Auth, server or network trouble: keep it queued and retry later.
            failures++;
          }
        } catch (error) {
          console.error("Failed to sync item", item, error);
          failures++;
        }
      }

      setSyncFailedCount(failures);
      if (newlyRejected.length > 0) {
        setRejected((prev) => [...prev, ...newlyRejected]);
      }

      // Refresh if everything synced; skip it when there are rejections so the message stays visible
      if (failures === 0 && newlyRejected.length === 0) {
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

  if (syncFailedCount > 0) {
    return (
      <div className="bg-red-600 text-white text-center py-2 text-sm font-medium sticky top-0 z-50 cursor-pointer" onClick={syncQueue}>
        {syncFailedCount} {syncFailedCount === 1 ? 'activity' : 'activities'} couldn't sync — tap to retry.
      </div>
    );
  }

  return null;
}
