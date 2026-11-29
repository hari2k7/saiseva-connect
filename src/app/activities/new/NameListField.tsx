"use client";

import { useState } from "react";

// A "list" field (e.g. Doctor Names): one box per name and "+ Add name" for more.
// The names are sent as ONE form value, one name per line, so online saves, the offline queue
// and the server-side checks (src/lib/activity-input.ts) handle it like any other text field.
export const LIST_MAX_ITEMS = 30;
export const LIST_ITEM_MAX = 100;

export default function NameListField({
  name,
  label,
  initialValue,
  required,
}: {
  name: string;
  label: string;
  initialValue?: string | null;
  required?: boolean;
}) {
  const initial = String(initialValue ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const [items, setItems] = useState<string[]>(initial.length ? initial : [""]);

  const set = (i: number, v: string) => setItems((list) => list.map((x, k) => (k === i ? v : x)));
  const add = () => setItems((list) => (list.length < LIST_MAX_ITEMS ? [...list, ""] : list));
  const remove = (i: number) => setItems((list) => (list.length > 1 ? list.filter((_, k) => k !== i) : [""]));
  const value = items.map((s) => s.trim()).filter(Boolean).join("\n");

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={value} />
      {items.map((item, i) => (
        <div key={i} className="flex gap-2">
          <input
            type="text"
            value={item}
            onChange={(e) => set(i, e.target.value)}
            maxLength={LIST_ITEM_MAX}
            placeholder={`${i + 1}.`}
            aria-label={`${label} ${i + 1}`}
            className="flex-1 min-w-0 border border-gray-300 rounded p-2"
            required={required && i === 0}
          />
          {(items.length > 1 || item !== "") && (
            <button
              type="button"
              onClick={() => remove(i)}
              className="px-3 text-gray-500 hover:text-red-700 border border-gray-300 rounded"
              aria-label={`Remove ${label} ${i + 1}`}
            >
              ✕
            </button>
          )}
        </div>
      ))}
      {items.length < LIST_MAX_ITEMS && (
        <button type="button" onClick={add} className="text-sm font-medium text-maroon hover:underline">
          + Add name
        </button>
      )}
    </div>
  );
}
