"use client";

import { useEffect, useState } from "react";
import { getQueuedActivities, removeQueuedActivity } from "@/lib/offline";

export default function OfflineSync() {
  const [isOnline, setIsOnline] = useState(true);
  const [syncFailedCount, setSyncFailedCount] = useState(0);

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

      for (const item of queuedItems) {
        try {
          const res = await fetch("/api/activities/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item),
          });

          if (res.ok) {
            // Only remove on successful response
            await removeQueuedActivity(item.id);
          } else {
            failures++;
          }
        } catch (error) {
          console.error("Failed to sync item", item, error);
          failures++;
        }
      }

      setSyncFailedCount(failures);
      
      // Optionally trigger a refresh if sync was entirely successful and we had items
      if (failures === 0 && queuedItems.length > 0) {
        window.location.reload();
      }
    } catch (e) {
      console.error("Error during sync operation", e);
    }
  };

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
