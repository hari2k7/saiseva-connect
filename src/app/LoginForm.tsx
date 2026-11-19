"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { loginAction } from "./actions";

export type LoginAccount = { id: number; label: string; role: "convenor" | "operator" | "admin" };

const LAST_ACCOUNT_KEY = "saiseva:last-account";

function SubmitButton({ onDone }: { onDone: () => void }) {
  const { pending } = useFormStatus();
  // When a sign-in attempt finishes without leaving the page (wrong password), empty the
  // password box. Otherwise the old attempt stays hidden behind the dots and the next
  // try is typed after it, so it fails again.
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending) onDone();
    wasPending.current = pending;
  }, [pending, onDone]);
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full bg-saffron text-white font-semibold py-2 px-4 rounded-md hover:bg-orange-500 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-saffron disabled:opacity-60"
    >
      {pending ? "Signing in..." : "Sign In"}
    </button>
  );
}

export default function LoginForm({
  accounts,
  initialAccountId,
}: {
  accounts: LoginAccount[];
  initialAccountId: string;
}) {
  const [accountId, setAccountId] = useState(initialAccountId);
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const clearPassword = useCallback(() => {
    if (passwordRef.current) {
      passwordRef.current.value = "";
      passwordRef.current.focus();
    }
  }, []);

  // Pre-select the account this phone last used (only if none was chosen already).
  useEffect(() => {
    if (initialAccountId) return;
    try {
      const saved = localStorage.getItem(LAST_ACCOUNT_KEY);
      if (saved && accounts.some((a) => String(a.id) === saved)) setAccountId(saved);
    } catch {
      // storage unavailable (private mode etc.) — just start empty
    }
  }, [accounts, initialAccountId]);

  const rememberAccount = () => {
    try {
      if (accountId) localStorage.setItem(LAST_ACCOUNT_KEY, accountId);
    } catch {
      // ignore
    }
  };

  const samithis = accounts.filter((a) => a.role === "convenor");
  const district = accounts.filter((a) => a.role !== "convenor");
  const selected = accounts.find((a) => String(a.id) === accountId);
  // Samithi passwords are numeric for now, so show the number pad on phones.
  const numericPad = selected?.role === "convenor";

  return (
    <form action={loginAction} onSubmit={rememberAccount} className="space-y-4">
      <div>
        <label htmlFor="user_id" className="block text-sm font-medium text-gray-700 mb-1">
          Samithi / Account
        </label>
        <select
          id="user_id"
          name="user_id"
          required
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-saffron focus:border-transparent"
        >
          <option value="" disabled>Select your Samithi…</option>
          <optgroup label="Samithis">
            {samithis.map((a) => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </optgroup>
          {district.length > 0 && (
            <optgroup label="District">
              {district.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
          Password
        </label>
        <div className="flex gap-2">
          <input
            ref={passwordRef}
            type={showPassword ? "text" : "password"}
            id="password"
            name="password"
            required
            autoComplete="current-password"
            inputMode={numericPad ? "numeric" : "text"}
            autoCapitalize="none"
            autoCorrect="off"
            className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-saffron focus:border-transparent"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="px-3 py-2 text-sm font-medium text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
            aria-pressed={showPassword}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      <SubmitButton onDone={clearPassword} />
    </form>
  );
}
