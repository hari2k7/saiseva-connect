"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addSamithiAction, renameSamithiAction, setSamithiActiveAction } from "./actions";

export type SamithiRow = { id: number; name: string; isActive: boolean; convenor: string | null; activities: number };

const MIN_PASSWORD_LENGTH = 6; // same rule as src/lib/accounts.ts
const inputCls = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-maroon focus:ring-1 focus:ring-maroon";
const btnPrimary = "rounded-md bg-maroon px-4 py-2 text-sm font-medium text-white hover:bg-red-900 disabled:opacity-50";
const btnSecondary = "rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";
const linkBtn = "text-sm font-medium disabled:opacity-50";

function AddSamithiForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [samithiName, setSamithiName] = useState("");
  const [convenorName, setConvenorName] = useState("");
  const [phone, setPhone] = useState("");
  const [mode, setMode] = useState<"random" | "custom">("random");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ samithiName: string; password: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === "custom") {
      if (password.length < MIN_PASSWORD_LENGTH) return setError(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      if (password !== password.trim()) return setError("The password cannot start or end with a space.");
      if (password !== confirm) return setError("The two passwords do not match.");
    }
    setBusy(true);
    try {
      const r = await addSamithiAction({ samithiName, convenorName, phone, customPassword: mode === "custom" ? password : undefined });
      if (r.success) {
        setCreated({ samithiName: r.samithiName, password: r.password });
        router.refresh();
      } else setError(r.error);
    } catch {
      setError("Could not save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <div className="p-4 rounded-lg bg-green-50 border border-green-200 text-sm space-y-2">
        <div className="font-medium text-gray-900">{created.samithiName} has been added.</div>
        <div className="text-gray-700">Login password for its convenor:</div>
        <div className="font-mono text-lg font-semibold text-gray-900 select-all break-all">{created.password}</div>
        <div className="text-xs text-gray-500">Note it down now and send it to the convenor privately. It will not be shown again.</div>
        <button type="button" onClick={onDone} className={btnSecondary}>Done</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="p-4 rounded-lg bg-gray-50 border border-gray-200 space-y-3">
      <div className="font-semibold text-gray-900">Add a Samithi</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-sm">
          <span className="block font-medium text-gray-700 mb-1">Samithi name</span>
          <input value={samithiName} onChange={(e) => setSamithiName(e.target.value)} className={inputCls} required minLength={2} maxLength={80} autoFocus />
        </label>
        <label className="block text-sm">
          <span className="block font-medium text-gray-700 mb-1">Convenor name</span>
          <input value={convenorName} onChange={(e) => setConvenorName(e.target.value)} className={inputCls} required minLength={2} maxLength={100} />
        </label>
        <label className="block text-sm">
          <span className="block font-medium text-gray-700 mb-1">Convenor phone (optional)</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} inputMode="tel" placeholder="10-digit mobile number" />
        </label>
      </div>

      <div className="text-sm space-y-1">
        <div className="font-medium text-gray-700">Login password</div>
        <label className="flex items-center gap-2">
          <input type="radio" name="pwmode" checked={mode === "random"} onChange={() => { setMode("random"); setError(null); }} />
          Make a random password
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="pwmode" checked={mode === "custom"} onChange={() => { setMode("custom"); setError(null); }} />
          Set my own password
        </label>
      </div>
      {mode === "custom" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Password (at least ${MIN_PASSWORD_LENGTH} characters)`}
            aria-label="Password" autoComplete="new-password" className={inputCls} />
          <input type={show ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Type it again"
            aria-label="Type the password again" autoComplete="new-password" className={inputCls} />
          <label className="flex items-center gap-2 text-xs text-gray-600">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password
          </label>
        </div>
      )}

      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Adding..." : "Add Samithi"}</button>
        <button type="button" onClick={onDone} disabled={busy} className={btnSecondary}>Cancel</button>
      </div>
    </form>
  );
}

function Row({ r, canEdit }: { r: SamithiRow; canEdit: boolean }) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(r.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<{ success: boolean; error?: string }>, after?: () => void) => {
    setBusy(true); setError(null);
    try {
      const res = await fn();
      if (res.success) { after?.(); router.refresh(); } else setError(res.error || "Could not save.");
    } catch {
      setError("Could not save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const toggle = () => {
    const msg = r.isActive
      ? `Deactivate ${r.name}?\n\nIt will disappear from the login list and the forms, and its convenor will be signed out and unable to log in. Its past activities stay in all reports. You can reactivate it later.`
      : `Reactivate ${r.name}?\n\nIt will appear again in the login list and the forms, and its convenor can log in again with the same password.`;
    if (window.confirm(msg)) run(() => setSamithiActiveAction(r.id, !r.isActive));
  };

  return (
    <div className="p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
      <div className="sm:w-2/5 min-w-0">
        {renaming ? (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => renameSamithiAction(r.id, name), () => setRenaming(false)); }}>
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} required minLength={2} maxLength={80} autoFocus aria-label="New Samithi name" />
            <button type="submit" disabled={busy} className={btnPrimary}>Save</button>
            <button type="button" disabled={busy} onClick={() => { setRenaming(false); setName(r.name); setError(null); }} className={btnSecondary}>Cancel</button>
          </form>
        ) : (
          <div className={`font-medium ${r.isActive ? "text-maroon" : "text-gray-400 line-through"}`}>
            {r.name}
            {!r.isActive && <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-gray-200 text-gray-600 no-underline">Inactive</span>}
          </div>
        )}
      </div>
      <div className="sm:w-2/5 text-sm text-gray-600">
        Convenor: {r.convenor || "—"} · {r.activities} {r.activities === 1 ? "activity" : "activities"}
      </div>
      {canEdit && !renaming && (
        <div className="sm:ml-auto flex gap-4">
          <button type="button" disabled={busy} onClick={() => setRenaming(true)} className={`${linkBtn} text-orange-600 hover:text-orange-900`}>Rename</button>
          <button type="button" disabled={busy} onClick={toggle} className={`${linkBtn} ${r.isActive ? "text-red-600 hover:text-red-800" : "text-green-700 hover:text-green-900"}`}>
            {r.isActive ? "Deactivate" : "Reactivate"}
          </button>
        </div>
      )}
      {error && <p className="text-sm text-red-700 w-full" role="alert">{error}</p>}
    </div>
  );
}

export default function SamithisClient({ rows, canEdit }: { rows: SamithiRow[]; canEdit: boolean }) {
  const [adding, setAdding] = useState(false);
  const active = rows.filter((r) => r.isActive).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">{active} active {active === 1 ? "Samithi" : "Samithis"}{rows.length > active ? `, ${rows.length - active} inactive` : ""}</p>
        {canEdit && !adding && <button type="button" onClick={() => setAdding(true)} className={btnPrimary}>+ Add Samithi</button>}
      </div>
      {!canEdit && <p className="text-sm text-gray-500">Only the operator or the admin can make changes.</p>}
      {adding && <AddSamithiForm onDone={() => setAdding(false)} />}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 divide-y divide-gray-200">
        {rows.map((r) => <Row key={r.id} r={r} canEdit={canEdit} />)}
      </div>
    </div>
  );
}
