"use client";

import { useState } from "react";
import { updateConvenorAction } from "./actions";

type Props = {
  samithiName: string;
  userId: number | null;
  name: string | null;
  phone: string | null;
  canEdit: boolean;
};

const formatPhone = (p: string | null) => (p ? `${p.slice(0, 5)} ${p.slice(5)}` : "—");

export default function ConvenorRow({ samithiName, userId, name, phone, canEdit }: Props) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (formData: FormData) => {
    setSaving(true);
    setError(null);
    try {
      const result = await updateConvenorAction(formData);
      if (!result.success) {
        setError(result.error ?? "Could not save.");
        return;
      }
      setEditing(false);
    } catch {
      setError("Could not save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!userId) {
    return (
      <div className="p-4">
        <div className="font-medium text-maroon">{samithiName}</div>
        <div className="text-sm text-gray-400">No convenor account</div>
      </div>
    );
  }

  if (editing) {
    return (
      <form action={handleSave} className="p-4 bg-gray-50 space-y-3">
        <div className="font-medium text-maroon">{samithiName}</div>
        <input type="hidden" name="user_id" value={userId} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="block font-medium text-gray-700 mb-1">Convenor name</span>
            <input
              name="name"
              defaultValue={name ?? ""}
              required
              minLength={2}
              maxLength={100}
              className="w-full border border-gray-300 rounded p-2"
            />
          </label>
          <label className="block text-sm">
            <span className="block font-medium text-gray-700 mb-1">Mobile number</span>
            <input
              name="phone"
              type="tel"
              inputMode="tel"
              defaultValue={phone ?? ""}
              placeholder="10-digit mobile"
              className="w-full border border-gray-300 rounded p-2"
            />
          </label>
        </div>
        {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium rounded-md text-white bg-maroon hover:bg-[#6b0000] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
          <button
            type="button"
            onClick={() => { setEditing(false); setError(null); }}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
      <div className="sm:w-1/3 font-medium text-maroon">{samithiName}</div>
      <div className="sm:w-1/3 text-sm text-gray-900">{name}</div>
      <div className="sm:w-1/4 text-sm text-gray-600">
        {phone ? <a href={`tel:+91${phone}`} className="hover:underline">{formatPhone(phone)}</a> : "—"}
      </div>
      {canEdit && (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="sm:ml-auto self-start sm:self-auto text-sm font-medium text-orange-600 hover:text-orange-900"
        >
          Edit
        </button>
      )}
    </div>
  );
}
