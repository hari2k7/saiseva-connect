"use client";

import { useState } from "react";
import { resetPasswordAction } from "./actions";

export default function ResetPasswordButton({ userId, label }: { userId: number; label: string }) {
  const [busy, setBusy] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleReset = async () => {
    if (!window.confirm(`Reset the password for ${label}?\n\nThe old password will stop working and any phone logged in to ${label} will be signed out.`)) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await resetPasswordAction(userId);
      if (result.success) setNewPassword(result.password);
      else setError(result.error);
    } catch {
      setError("Could not reset. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (newPassword) {
    return (
      <div className="p-3 rounded-md bg-green-50 border border-green-200 text-sm">
        <div className="text-gray-700">New password for {label}:</div>
        <div className="font-mono text-lg font-semibold text-gray-900 select-all my-1">{newPassword}</div>
        <div className="text-xs text-gray-500 mb-2">Note it down now. It will not be shown again.</div>
        <button type="button" onClick={() => setNewPassword(null)} className="text-sm font-medium text-gray-600 underline">
          Done
        </button>
      </div>
    );
  }

  return (
    <div className="text-right">
      <button
        type="button"
        onClick={handleReset}
        disabled={busy}
        className="text-sm font-medium text-orange-600 hover:text-orange-900 disabled:opacity-50"
      >
        {busy ? "Resetting..." : "Reset password"}
      </button>
      {error && <p className="text-sm text-red-700 mt-1" role="alert">{error}</p>}
    </div>
  );
}
