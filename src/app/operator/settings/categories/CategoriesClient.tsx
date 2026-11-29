"use client";

import { useState } from "react";
import {
  addActivityTypeAction,
  addFieldAction,
  createCategoryAction,
  removeActivityTypeAction,
  removeCategoryAction,
  removeFieldAction,
  renameActivityTypeAction,
  renameCategoryAction,
  restoreActivityTypeAction,
  restoreCategoryAction,
  restoreFieldAction,
  updateFieldAction,
  type FieldType,
} from "./actions";

export type TypeData = { id: number; name: string; isActive: boolean; used: number; typeFieldLabels: string[] };
export type FieldData = { id: number; label: string; type: FieldType; required: boolean; isActive: boolean; used: number };
export type CategoryData = { id: number; name: string; isActive: boolean; used: number; types: TypeData[]; fields: FieldData[] };
export type WingData = { id: number; name: string; categories: CategoryData[] };

type ActionResult = { success: boolean; error?: string; mode?: "deleted" | "hidden" };

const TYPE_LABELS: Record<FieldType, string> = { number: "Number", text: "Short text", textarea: "Long text", list: "List of names" };

const inputCls = "w-full border border-gray-300 rounded p-2 text-sm";
const btnPrimary = "px-3 py-2 text-sm font-medium rounded-md text-white bg-maroon hover:bg-[#6b0000] disabled:opacity-50";
const btnSecondary = "px-3 py-2 text-sm font-medium rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50";
const linkBtn = "text-sm font-medium disabled:opacity-50";

// Runs a server action with a busy flag and an error message.
function useRunner() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<ActionResult>, onOk?: (r: ActionResult) => void) => {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      if (r.success) onOk?.(r);
      else setError(r.error ?? "Could not save.");
    } catch {
      setError("Could not save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

const usedText = (n: number) => (n === 0 ? "not used yet" : n === 1 ? "used in 1 activity" : `used in ${n} activities`);

function HiddenBadge() {
  return <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-gray-200 text-gray-600">Hidden</span>;
}

function ErrorText({ error }: { error: string | null }) {
  return error ? <p className="text-sm text-red-700 mt-2" role="alert">{error}</p> : null;
}

// ---------------- Name with inline rename ----------------

function RenameForm({ initial, onSave, onCancel, busy }: { initial: string; onSave: (v: string) => void; onCancel: () => void; busy: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <form
      className="flex flex-col sm:flex-row gap-2"
      onSubmit={(e) => { e.preventDefault(); onSave(value); }}
    >
      <input value={value} onChange={(e) => setValue(e.target.value)} className={inputCls} autoFocus required minLength={2} maxLength={80} />
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving..." : "Save"}</button>
        <button type="button" onClick={onCancel} disabled={busy} className={btnSecondary}>Cancel</button>
      </div>
    </form>
  );
}

// ---------------- Activity type row ----------------

function TypeRow({ t, canEdit }: { t: TypeData; canEdit: boolean }) {
  const [renaming, setRenaming] = useState(false);
  const { busy, error, run } = useRunner();

  const remove = () => {
    const msg = t.used > 0
      ? `"${t.name}" is ${usedText(t.used)}. It will be hidden from the activity form, but past activities keep it.`
      : `Delete "${t.name}"? It has never been used.`;
    if (window.confirm(msg)) run(() => removeActivityTypeAction(t.id));
  };

  return (
    <li className="py-2">
      {renaming ? (
        <RenameForm initial={t.name} busy={busy} onCancel={() => setRenaming(false)}
          onSave={(v) => run(() => renameActivityTypeAction(t.id, v), () => setRenaming(false))} />
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className={`text-sm ${t.isActive ? "text-gray-900" : "text-gray-400 line-through"}`}>{t.name}</span>
          {!t.isActive && <HiddenBadge />}
          <span className="text-xs text-gray-400">{usedText(t.used)}</span>
          {t.typeFieldLabels.length > 0 && (
            <span className="text-xs text-gray-500">Extra fields: {t.typeFieldLabels.join(", ")}</span>
          )}
          {canEdit && (
            <span className="ml-auto flex gap-3">
              {t.isActive ? (
                <>
                  <button type="button" disabled={busy} onClick={() => setRenaming(true)} className={`${linkBtn} text-orange-600 hover:text-orange-900`}>Rename</button>
                  <button type="button" disabled={busy} onClick={remove} className={`${linkBtn} text-red-600 hover:text-red-800`}>Remove</button>
                </>
              ) : (
                <button type="button" disabled={busy} onClick={() => run(() => restoreActivityTypeAction(t.id))} className={`${linkBtn} text-green-700 hover:text-green-900`}>Restore</button>
              )}
            </span>
          )}
        </div>
      )}
      <ErrorText error={error} />
    </li>
  );
}

// ---------------- Custom field row + form ----------------

function FieldForm({
  initial, submitLabel, busy, onSubmit, onCancel,
}: {
  initial?: { label: string; type: FieldType; required: boolean };
  submitLabel: string;
  busy: boolean;
  onSubmit: (label: string, type: FieldType, required: boolean) => void;
  onCancel?: () => void;
}) {
  const [label, setLabel] = useState(initial?.label ?? "");
  const [type, setType] = useState<FieldType>(initial?.type ?? "number");
  const [required, setRequired] = useState(initial?.required ?? false);
  return (
    <form
      className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2 items-center"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(label, type, required);
        if (!initial) { setLabel(""); setType("number"); setRequired(false); }
      }}
    >
      <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Field name, e.g. No. of Books Distributed"
        className={inputCls} required minLength={2} maxLength={80} />
      <select value={type} onChange={(e) => setType(e.target.value as FieldType)} className={`${inputCls} bg-white sm:w-auto`}>
        {(Object.keys(TYPE_LABELS) as FieldType[]).map((k) => <option key={k} value={k}>{TYPE_LABELS[k]}</option>)}
      </select>
      <label className="flex items-center gap-2 text-sm text-gray-700 whitespace-nowrap">
        <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} /> Required
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving..." : submitLabel}</button>
        {onCancel && <button type="button" onClick={onCancel} disabled={busy} className={btnSecondary}>Cancel</button>}
      </div>
    </form>
  );
}

function FieldRow({ f, canEdit }: { f: FieldData; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const { busy, error, run } = useRunner();

  const remove = () => {
    const msg = f.used > 0
      ? `"${f.label}" has data in ${f.used === 1 ? "1 activity" : `${f.used} activities`}. It will be hidden from the activity form, but past values stay in reports.`
      : `Delete the field "${f.label}"? No activity has used it.`;
    if (window.confirm(msg)) run(() => removeFieldAction(f.id));
  };

  return (
    <li className="py-2">
      {editing ? (
        <FieldForm initial={f} submitLabel="Save" busy={busy} onCancel={() => setEditing(false)}
          onSubmit={(l, t, r) => run(() => updateFieldAction(f.id, l, t, r), () => setEditing(false))} />
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className={`text-sm ${f.isActive ? "text-gray-900" : "text-gray-400 line-through"}`}>{f.label}</span>
          {!f.isActive && <HiddenBadge />}
          <span className="text-xs text-gray-500">{TYPE_LABELS[f.type] ?? f.type}{f.required ? " · required" : ""}</span>
          <span className="text-xs text-gray-400">{usedText(f.used)}</span>
          {canEdit && (
            <span className="ml-auto flex gap-3">
              {f.isActive ? (
                <>
                  <button type="button" disabled={busy} onClick={() => setEditing(true)} className={`${linkBtn} text-orange-600 hover:text-orange-900`}>Edit</button>
                  <button type="button" disabled={busy} onClick={remove} className={`${linkBtn} text-red-600 hover:text-red-800`}>Remove</button>
                </>
              ) : (
                <button type="button" disabled={busy} onClick={() => run(() => restoreFieldAction(f.id))} className={`${linkBtn} text-green-700 hover:text-green-900`}>Restore</button>
              )}
            </span>
          )}
        </div>
      )}
      <ErrorText error={error} />
    </li>
  );
}

// ---------------- Category ----------------

function CategoryCard({ c, canEdit }: { c: CategoryData; canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newType, setNewType] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const cat = useRunner();
  const typeAdd = useRunner();
  const fieldAdd = useRunner();

  const activeTypes = c.types.filter((t) => t.isActive);
  const activeFields = c.fields.filter((f) => f.isActive);
  const hiddenCount = c.types.length - activeTypes.length + (c.fields.length - activeFields.length);
  const types = showHidden ? c.types : activeTypes;
  const fields = showHidden ? c.fields : activeFields;

  const remove = () => {
    const msg = c.used > 0
      ? `"${c.name}" is ${usedText(c.used)}.\n\nIt will be hidden from the activity form. Past activities and reports keep it, and you can restore it later.`
      : `Delete "${c.name}" with its activity types and custom fields?\n\nIt has never been used, so nothing else is affected. This cannot be undone.`;
    if (window.confirm(msg)) cat.run(() => removeCategoryAction(c.id));
  };

  return (
    <div className="px-4 sm:px-6 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 text-left" aria-expanded={open}>
          <span className="text-gray-400 text-xs w-3">{open ? "▼" : "▶"}</span>
          <span className={`font-medium ${c.isActive ? "text-gray-900" : "text-gray-400 line-through"}`}>{c.name}</span>
        </button>
        {!c.isActive && <HiddenBadge />}
        <span className="text-xs text-gray-500">
          {activeTypes.length} {activeTypes.length === 1 ? "type" : "types"}
          {activeFields.length > 0 && ` · ${activeFields.length} custom ${activeFields.length === 1 ? "field" : "fields"}`}
          {" · "}{usedText(c.used)}
        </span>
        {canEdit && (
          <span className="ml-auto flex gap-3">
            {c.isActive ? (
              <>
                <button type="button" disabled={cat.busy} onClick={() => { setOpen(true); setRenaming(true); }} className={`${linkBtn} text-orange-600 hover:text-orange-900`}>Rename</button>
                <button type="button" disabled={cat.busy} onClick={remove} className={`${linkBtn} text-red-600 hover:text-red-800`}>Remove</button>
              </>
            ) : (
              <button type="button" disabled={cat.busy} onClick={() => cat.run(() => restoreCategoryAction(c.id))} className={`${linkBtn} text-green-700 hover:text-green-900`}>Restore</button>
            )}
          </span>
        )}
      </div>
      <ErrorText error={cat.error} />

      {open && (
        <div className="mt-3 ml-5 space-y-5">
          {renaming && (
            <RenameForm initial={c.name} busy={cat.busy} onCancel={() => setRenaming(false)}
              onSave={(v) => cat.run(() => renameCategoryAction(c.id, v), () => setRenaming(false))} />
          )}

          <section>
            <h4 className="text-sm font-semibold text-gray-700">Activity types</h4>
            <ul className="divide-y divide-gray-100">
              {types.map((t) => <TypeRow key={t.id} t={t} canEdit={canEdit && c.isActive} />)}
            </ul>
            {canEdit && c.isActive && (
              <form className="flex flex-col sm:flex-row gap-2 mt-2"
                onSubmit={(e) => { e.preventDefault(); typeAdd.run(() => addActivityTypeAction(c.id, newType), () => setNewType("")); }}>
                <input value={newType} onChange={(e) => setNewType(e.target.value)} placeholder="New activity type" className={inputCls} required minLength={2} maxLength={80} />
                <button type="submit" disabled={typeAdd.busy} className={btnSecondary}>{typeAdd.busy ? "Adding..." : "Add type"}</button>
              </form>
            )}
            <ErrorText error={typeAdd.error} />
          </section>

          <section>
            <h4 className="text-sm font-semibold text-gray-700">Custom fields</h4>
            <p className="text-xs text-gray-500">Shown under &quot;Additional Details&quot; for every activity in this category.</p>
            {fields.length === 0 ? (
              <p className="text-sm text-gray-400 italic py-2">No custom fields.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {fields.map((f) => <FieldRow key={f.id} f={f} canEdit={canEdit && c.isActive} />)}
              </ul>
            )}
            {canEdit && c.isActive && (
              <div className="mt-2">
                <FieldForm submitLabel="Add field" busy={fieldAdd.busy}
                  onSubmit={(l, t, r) => fieldAdd.run(() => addFieldAction(c.id, l, t, r))} />
                <ErrorText error={fieldAdd.error} />
              </div>
            )}
          </section>

          {hiddenCount > 0 && (
            <button type="button" onClick={() => setShowHidden((v) => !v)} className="text-xs text-gray-500 underline">
              {showHidden ? "Hide removed items" : `Show ${hiddenCount} removed ${hiddenCount === 1 ? "item" : "items"}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------- Add category ----------------

function AddCategoryForm({ wingId, onDone }: { wingId: number; onDone: () => void }) {
  const [name, setName] = useState("");
  const [typesText, setTypesText] = useState("");
  const { busy, error, run } = useRunner();

  return (
    <form
      className="px-4 sm:px-6 py-4 bg-gray-50 space-y-3"
      onSubmit={(e) => { e.preventDefault(); run(() => createCategoryAction(wingId, name, typesText), onDone); }}
    >
      <label className="block text-sm">
        <span className="block font-medium text-gray-700 mb-1">Category name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} required minLength={2} maxLength={80} autoFocus />
      </label>
      <label className="block text-sm">
        <span className="block font-medium text-gray-700 mb-1">Activity types (one per line, optional)</span>
        <textarea value={typesText} onChange={(e) => setTypesText(e.target.value)} className={`${inputCls} h-24`}
          placeholder={"Leave empty if the category has no separate types;\none type with the category's name is created."} />
      </label>
      <p className="text-xs text-gray-500">You can add custom fields after creating the category.</p>
      <ErrorText error={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Creating..." : "Create category"}</button>
        <button type="button" onClick={onDone} disabled={busy} className={btnSecondary}>Cancel</button>
      </div>
    </form>
  );
}

// ---------------- Page ----------------

export default function CategoriesClient({ wings, canEdit }: { wings: WingData[]; canEdit: boolean }) {
  const [addingTo, setAddingTo] = useState<number | null>(null);
  const [showHiddenCats, setShowHiddenCats] = useState(false);
  const hiddenCats = wings.reduce((n, w) => n + w.categories.filter((c) => !c.isActive).length, 0);

  return (
    <div className="space-y-6">
      {hiddenCats > 0 && (
        <button type="button" onClick={() => setShowHiddenCats((v) => !v)} className="text-sm text-gray-500 underline">
          {showHiddenCats ? "Hide removed categories" : `Show ${hiddenCats} removed ${hiddenCats === 1 ? "category" : "categories"}`}
        </button>
      )}

      {wings.map((w) => {
        const cats = showHiddenCats ? w.categories : w.categories.filter((c) => c.isActive);
        return (
          <div key={w.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <div className="bg-gray-50 px-4 sm:px-6 py-3 border-b border-gray-200 flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-gray-800">{w.name} Wing</h2>
              {canEdit && addingTo !== w.id && (
                <button type="button" onClick={() => setAddingTo(w.id)} className={btnSecondary}>+ Add category</button>
              )}
            </div>
            {addingTo === w.id && <AddCategoryForm wingId={w.id} onDone={() => setAddingTo(null)} />}
            <div className="divide-y divide-gray-100">
              {cats.length === 0 ? (
                <div className="px-6 py-4 text-gray-500 italic text-sm">No categories.</div>
              ) : (
                cats.map((c) => <CategoryCard key={c.id} c={c} canEdit={canEdit} />)
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
