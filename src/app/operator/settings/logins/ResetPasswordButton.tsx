"use client";

import { useState } from "react";
import { resetPasswordAction } from "./actions";

const MIN_PASSWORD_LENGTH = 6; // also in actions.ts

export default function ResetPasswordButton({ userId, label }: { userId: number; label: string }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"random" | "custom">("random");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setOpen(false); setMode("random"); setPassword(""); setConfirm(""); setShow(false); setError(null);
  };

  const handleReset = async () => {
    setError(null);
    if (mode === "custom") {
      if (password.length < MIN_PASSWORD_LENGTH) return setError(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      if (password !== password.trim()) return setError("The password cannot start or end with a space.");
      if (password !== confirm) return setError("The two passwords do not match.");
    }
    if (!window.confirm(`Reset the password for ${label}?\n\nThe old password will stop working and any phone logged in to ${label} will be signed out.`)) {
      return;
    }
    setBusy(true);
    try {
      const result = await resetPasswordAction(userId, mode === "custom" ? password : undefined);
      if (result.success) {
        close();
        setNewPassword(result.password);
      } else setError(result.error);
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
        <div className="font-mono text-lg font-semibold text-gray-900 select-all my-1 break-all">{newPassword}</div>
        <div className="text-xs text-gray-500 mb-2">Note it down now. It will not be shown again.</div>
        <button type="button" onClick={() => setNewPassword(null)} className="text-sm font-medium text-gray-600 underline">
          Done
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="text-right">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-sm font-medium text-orange-600 hover:text-orange-900"
        >
          Reset password
        </button>
      </div>
    );
  }

  const inputClass = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500";

  return (
    <div className="p-3 rounded-md bg-gray-50 border border-gray-200 text-sm w-full sm:w-80 space-y-3">
      <div className="font-medium text-gray-800">New password for {label}</div>
      <div className="space-y-1">
        <label className="flex items-center gap-2">
          <input type="radio" name={`mode-${userId}`} checked={mode === "random"} onChange={() => { setMode("random"); setError(null); }} />
          Make a random password
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name={`mode-${userId}`} checked={mode === "custom"} onChange={() => { setMode("custom"); setError(null); }} />
          Set my own password
        </label>
      </div>

      {mode === "custom" && (
        <div className="space-y-2">
          <input
            type={show ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={`New password (at least ${MIN_PASSWORD_LENGTH} characters)`}
            autoComplete="new-password"
            aria-label="New password"
            className={inputClass}
          />
          <input
            type={show ? "text" : "password"}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Type it again"
            autoComplete="new-password"
            aria-label="Type the new password again"
            className={inputClass}
          />
          <label className="flex items-center gap-2 text-xs text-gray-600">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
            Show password
          </label>
        </div>
      )}

      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}

      <div className="flex gap-3 justify-end">
        <button type="button" onClick={close} disabled={busy} className="text-sm font-medium text-gray-600 disabled:opacity-50">
          Cancel
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={busy}
          className="rounded-md bg-orange-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-50"
        >
          {busy ? "Resetting..." : "Reset password"}
        </button>
      </div>
    </div>
  );
}
