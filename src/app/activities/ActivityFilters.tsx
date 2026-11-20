"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MultiSelectCheckbox } from "@/app/operator/activities/FilterForm";

type Opt = { id: number; name: string };
export type HistoryFilters = {
  start: string;
  end: string;
  status: "" | "draft" | "submitted";
  wings: string[];
  categories: string[];
  types: string[];
};

// Convenor's Activity History: one "Filters" button that opens all filters.
// Filters live in the address (?start=…&status=…&wing=…), so they survive page changes and refresh.
export default function ActivityFilters({
  initial,
  wings,
  categories,
  activityTypes,
}: {
  initial: HistoryFilters;
  wings: Opt[];
  categories: (Opt & { wing_id: number })[];
  activityTypes: (Opt & { category_id: number })[];
}) {
  const router = useRouter();
  const activeCount =
    (initial.start ? 1 : 0) + (initial.end ? 1 : 0) + (initial.status ? 1 : 0) +
    (initial.wings.length ? 1 : 0) + (initial.categories.length ? 1 : 0) + (initial.types.length ? 1 : 0);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<HistoryFilters>(initial);

  // Narrow the lists: categories of the chosen wings, types of the chosen categories.
  const catOptions = f.wings.length ? categories.filter((c) => f.wings.includes(String(c.wing_id))) : categories;
  const typeOptions = f.categories.length
    ? activityTypes.filter((t) => f.categories.includes(String(t.category_id)))
    : activityTypes.filter((t) => catOptions.some((c) => c.id === t.category_id));

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (f.start) p.set("start", f.start);
    if (f.end) p.set("end", f.end);
    if (f.status) p.set("status", f.status);
    // Drop choices that no longer fit the narrowed lists.
    f.wings.forEach((v) => p.append("wing", v));
    f.categories.filter((v) => catOptions.some((c) => String(c.id) === v)).forEach((v) => p.append("category", v));
    f.types.filter((v) => typeOptions.some((t) => String(t.id) === v)).forEach((v) => p.append("type", v));
    const qs = p.toString();
    router.push(qs ? `/activities?${qs}` : "/activities");
    setOpen(false);
  };

  const clear = () => {
    setF({ start: "", end: "", status: "", wings: [], categories: [], types: [] });
    router.push("/activities");
    setOpen(false);
  };

  return (
    <div className="mb-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md border ${
            activeCount ? "border-maroon text-maroon bg-red-50" : "border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
          }`}
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 01.8 1.6L12 10.67V15a1 1 0 01-.55.9l-2 1A1 1 0 018 16v-5.33L3.2 4.6A1 1 0 013 4z" clipRule="evenodd" />
          </svg>
          Filters{activeCount ? ` (${activeCount})` : ""}
          <svg className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>

      {open && (
        <form onSubmit={apply} className="mt-3 bg-white p-4 rounded-lg shadow-sm border border-gray-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block text-sm">
              <span className="block font-medium text-gray-700 mb-1">Start Date</span>
              <input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })}
                className="w-full border border-gray-300 rounded-md p-2 text-sm" />
            </label>
            <label className="block text-sm">
              <span className="block font-medium text-gray-700 mb-1">End Date</span>
              <input type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })}
                className="w-full border border-gray-300 rounded-md p-2 text-sm" />
            </label>
            <label className="block text-sm">
              <span className="block font-medium text-gray-700 mb-1">Status</span>
              <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as HistoryFilters["status"] })}
                className="w-full border border-gray-300 rounded-md p-2 text-sm bg-white">
                <option value="">All</option>
                <option value="draft">Drafts</option>
                <option value="submitted">Submitted</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <MultiSelectCheckbox label="Wings" options={wings} selectedValues={f.wings} onChange={(v) => setF({ ...f, wings: v })} />
            <MultiSelectCheckbox label="Categories" options={catOptions} selectedValues={f.categories.filter((v) => catOptions.some((c) => String(c.id) === v))} onChange={(v) => setF({ ...f, categories: v })} />
            <MultiSelectCheckbox label="Activity Types" options={typeOptions} selectedValues={f.types.filter((v) => typeOptions.some((t) => String(t.id) === v))} onChange={(v) => setF({ ...f, types: v })} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={clear} className="px-4 py-2 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
              Clear
            </button>
            <button type="submit" className="px-4 py-2 text-sm font-medium rounded-md text-white bg-maroon hover:bg-[#6b0000]">
              Apply Filters
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
