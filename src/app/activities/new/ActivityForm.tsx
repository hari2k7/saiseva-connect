"use client";

import { saveActivityAction } from "@/app/actions";
import { useCallback, useRef, useState } from "react";
import PhotoPicker from "./PhotoPicker";
import NameListField from "./NameListField";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { newClientRef, queueActivitySubmission } from "@/lib/offline";
import { FIELD_LABELS } from "@/lib/labels";

type TaxonomyItem = { id: number; name: string };
type FieldDefinition = {
  id: number;
  scope: string;
  category_id: number | null;
  activity_type_id: number | null;
  field_key: string;
  label: string;
  field_type: string;
  is_required: boolean;
  options: any;
  sort_order: number;
};

type TaxonomyData = {
  wings: TaxonomyItem[];
  categories: (TaxonomyItem & { wing_id: number })[];
  activityTypes: (TaxonomyItem & { category_id: number })[];
  fieldDefinitions: FieldDefinition[];
};

type ActivityFormProps = {
  taxonomy: TaxonomyData;
  initialData?: any;
  samithiId?: number;
  initialPhotos?: { publicId: string; thumb: string }[];
  // Operator mode: the operator picks the Samithi from this list. Submit only (no drafts) and online only.
  samithis?: { id: number; name: string }[];
};

function SubmitButtons({ isEditing, isSubmitted, photosBusy, submitOnly }: { isEditing: boolean; isSubmitted: boolean; photosBusy: boolean; submitOnly?: boolean }) {
  const { pending } = useFormStatus();
  // While a photo is still uploading, saving would leave it out.
  const blocked = pending || photosBusy;

  // The operator adds submitted activities only (drafts belong to Samithis).
  if (submitOnly) {
    return (
      <div className="flex justify-end">
        <button
          type="submit"
          name="action_status"
          value="submitted"
          disabled={blocked}
          className="px-6 py-2 bg-maroon text-white rounded hover:bg-red-900 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Submitting..." : photosBusy ? "Uploading photos..." : "Submit Activity"}
        </button>
      </div>
    );
  }

  // A submitted activity stays submitted: one button, no "Save Draft".
  if (isSubmitted) {
    return (
      <div className="flex justify-end">
        <button
          type="submit"
          name="action_status"
          value="submitted"
          disabled={blocked}
          className="px-6 py-2 bg-maroon text-white rounded hover:bg-red-900 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Saving..." : photosBusy ? "Uploading photos..." : "Save Changes"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex justify-end space-x-4">
      <button
        type="submit"
        name="action_status"
        value="draft"
        disabled={blocked}
        className="px-6 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {pending ? "Saving..." : photosBusy ? "Uploading photos..." : "Save Draft"}
      </button>
      <button
        type="submit"
        name="action_status"
        value="submitted"
        disabled={blocked}
        className="px-6 py-2 bg-maroon text-white rounded hover:bg-red-900 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {pending ? "Submitting..." : photosBusy ? "Uploading photos..." : "Submit Activity"}
      </button>
    </div>
  );
}

export default function ActivityForm({ taxonomy, initialData, samithiId, initialPhotos = [], samithis }: ActivityFormProps) {
  const isOperator = !!samithis;
  const [chosenSamithi, setChosenSamithi] = useState<string>("");
  const [photoCount, setPhotoCount] = useState(0);
  const [wingId, setWingId] = useState<string>(initialData?.wing_id?.toString() || "");
  const [categoryId, setCategoryId] = useState<string>(initialData?.category_id?.toString() || "");
  const [activityTypeId, setActivityTypeId] = useState<string>(initialData?.activity_type_id?.toString() || "");
  const router = useRouter();

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredCategories = taxonomy.categories.filter((c) => c.wing_id.toString() === wingId);
  const filteredTypes = taxonomy.activityTypes.filter((t) => t.category_id.toString() === categoryId);
  
  const customFields = taxonomy.fieldDefinitions.filter(
    (fd) => 
      (fd.scope === 'activity_type' && fd.activity_type_id?.toString() === activityTypeId) ||
      (fd.scope === 'category' && fd.category_id?.toString() === categoryId) ||
      (fd.scope === 'global')
  );

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  // One ID per new entry, kept across retries, so the server never saves the same entry twice
  // (e.g. the first try reached the server but the reply was lost on a weak connection).
  const clientRefRef = useRef<string | null>(null);
  // Photos of a new entry are uploaded into a folder named after this same ID, so it is
  // created as soon as the first photo is added (and reused when the form is saved).
  const getClientRef = useCallback(() => {
    if (!clientRefRef.current) clientRefRef.current = newClientRef();
    return clientRefRef.current;
  }, []);
  const [photosBusy, setPhotosBusy] = useState(false);
  // Photos taken without signal, still on the phone (PhotoPicker "waiting"). Saved with the entry
  // in the offline queue; OfflineSync uploads them before sending the activity.
  const waitingPhotosRef = useRef<Blob[]>([]);
  const onWaitingChange = useCallback((blobs: Blob[]) => { waitingPhotosRef.current = blobs; }, []);

  const saveOffline = async (formData: FormData, status: string, note: string) => {
    const payload: Record<string, any> = Object.fromEntries(formData.entries());
    payload.status = status;
    // Remember which Samithi this was entered for, so a shared phone can't sync it under another one.
    payload.queued_samithi_id = String(samithiId);
    // Photos still on the phone go with the entry (stored as bytes, which every phone browser keeps safely).
    const waiting = waitingPhotosRef.current;
    if (waiting.length > 0) {
      payload.offline_photos = await Promise.all(waiting.map(async (b) => ({ type: b.type || "image/jpeg", data: await b.arrayBuffer() })));
      note = `${note} ${waiting.length} ${waiting.length === 1 ? "photo is" : "photos are"} kept on this phone and will be sent with it.`;
    }
    try {
      await queueActivitySubmission(payload);
      alert(note);
      router.push("/dashboard");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save offline.");
    }
  };

  const handleAction = async (formData: FormData) => {
    setErrorMsg(null);
    const status = formData.get("action_status") as "draft" | "submitted" || "submitted";
    const isEdit = !!initialData?.id;
    if (!isEdit) {
      if (!clientRefRef.current) clientRefRef.current = newClientRef();
      formData.set("client_ref", clientRefRef.current);
    }

    // Same time rules as the server (src/lib/activity-input.ts), checked here too so an offline
    // entry is never queued with an end time before its start time.
    const startT = String(formData.get("activity_time") || "").slice(0, 5);
    const endT = String(formData.get("end_time") || "").slice(0, 5);
    if (endT && !startT) { setErrorMsg("Please enter the start time too."); return; }
    if (endT && startT && endT <= startT) { setErrorMsg("The end time must be after the start time."); return; }

    if (isOperator && !navigator.onLine) {
      setErrorMsg("You are offline. Adding an activity for a Samithi needs an internet connection.");
      return;
    }

    if (!navigator.onLine) {
      if (isEdit) {
        setErrorMsg("Editing requires an internet connection.");
        return;
      }
      await saveOffline(formData, status, "Saved offline. Will sync when back online.");
      return;
    }

    // Online, but some photos are still waiting on the phone (the signal dropped while choosing them):
    // save the whole entry on the phone so those photos aren't lost; it sends itself when the signal is better.
    if (!isEdit && !isOperator && waitingPhotosRef.current.length > 0) {
      await saveOffline(formData, status, "Weak connection: saved on this phone.");
      return;
    }

    try {
      let result: any = await saveActivityAction(status, formData);
      // Same Samithi already has an activity of this type on this date: ask before saving another.
      if (result && !result.success && Array.isArray(result.duplicate) && result.duplicate.length > 0) {
        const typeName = taxonomy.activityTypes.find((t) => t.id.toString() === activityTypeId)?.name ?? "this type";
        const date = String(formData.get("activity_date") || "").split("-").reverse().join("/");
        const list = result.duplicate
          .map((d: any) => `• ${d.location || "(no location)"}${d.by ? ` – ${d.by}` : ""}${d.status === "draft" ? " (draft)" : ""}`)
          .join("\n");
        const ok = window.confirm(
          `An activity of this type on this date already exists for this Samithi:\n\n${typeName}, ${date}\n${list}\n\nIs this a different activity? Press OK to save it anyway, or Cancel to go back.`
        );
        if (!ok) return;
        formData.set("confirm_duplicate", "1");
        result = await saveActivityAction(status, formData);
      }
      if (result && !result.success) {
        setErrorMsg(result.error || "Could not save. Please try again.");
      }
    } catch (err: any) {
      console.error("Action error:", err);
      // The phone says it's online but the request never got through (weak signal).
      // Keep the entry on the phone instead of losing it.
      if (isOperator && err instanceof TypeError) {
        setErrorMsg("The connection dropped. Please check it and tap Submit again (it will not be saved twice).");
        return;
      }
      if (!isEdit && err instanceof TypeError) {
        await saveOffline(formData, status, "Weak connection: saved on this phone. It will be sent automatically when the connection is better.");
        return;
      }
      setErrorMsg("An unexpected error occurred. Please try again.");
    }
  };

  return (
    <form action={handleAction} className="space-y-6">
      {errorMsg && (
        <div className="p-4 text-sm text-red-800 rounded-lg bg-red-50" role="alert">
          {errorMsg}
        </div>
      )}
      {initialData?.id && <input type="hidden" name="id" value={initialData.id} />}

      {isOperator && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-xl font-semibold text-maroon mb-4">Samithi</h2>
          <label htmlFor="samithi_id" className="block text-sm font-medium text-gray-700 mb-1">Which Samithi held this activity?</label>
          <select
            id="samithi_id"
            name={photoCount > 0 ? undefined : "samithi_id"}
            className="w-full md:w-1/2 border border-gray-300 rounded p-2 disabled:bg-gray-100"
            value={chosenSamithi}
            onChange={(e) => setChosenSamithi(e.target.value)}
            disabled={photoCount > 0}
            required
          >
            <option value="">Select Samithi</option>
            {samithis!.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          {/* A disabled select is not sent with the form, so send the value separately. */}
          {photoCount > 0 && <input type="hidden" name="samithi_id" value={chosenSamithi} />}
<p className="text-xs text-gray-500 mt-1">For an activity done in common for the whole district, choose District Activity.</p>
          {photoCount > 0 && (
            <p className="text-xs text-gray-500 mt-1">Remove the photos to choose a different Samithi.</p>
          )}
        </div>
      )}
      
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-maroon mb-4">Taxonomy</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Wing</label>
            <select
              name="wing_id"
              className="w-full border border-gray-300 rounded p-2"
              value={wingId}
              onChange={(e) => {
                setWingId(e.target.value);
                setCategoryId("");
                setActivityTypeId("");
              }}
              required
            >
              <option value="">Select Wing</option>
              {taxonomy.wings.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select
              name="category_id"
              className="w-full border border-gray-300 rounded p-2"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                // A category with just one activity type (e.g. "Other") picks it straight away.
                const only = taxonomy.activityTypes.filter((t) => t.category_id.toString() === e.target.value);
                setActivityTypeId(only.length === 1 ? only[0].id.toString() : "");
              }}
              required
              disabled={!wingId}
            >
              <option value="">Select Category</option>
              {filteredCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Activity Type</label>
            <select
              name="activity_type_id"
              className="w-full border border-gray-300 rounded p-2"
              value={activityTypeId}
              onChange={(e) => setActivityTypeId(e.target.value)}
              required
              disabled={!categoryId}
            >
              <option value="">Select Type</option>
              {filteredTypes.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-maroon mb-4">Details</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input
              type="date"
              name="activity_date"
              max={today}
              defaultValue={initialData?.activity_date ? new Date(initialData.activity_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : ""}
              className="w-full border border-gray-300 rounded p-2"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="activity_time" className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
              <input
                id="activity_time"
                type="time"
                name="activity_time"
                defaultValue={initialData?.activity_time ? String(initialData.activity_time).slice(0, 5) : ""}
                className="w-full border border-gray-300 rounded p-2"
              />
            </div>
            <div>
              <label htmlFor="end_time" className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
              <input
                id="end_time"
                type="time"
                name="end_time"
                defaultValue={initialData?.end_time ? String(initialData.end_time).slice(0, 5) : ""}
                className="w-full border border-gray-300 rounded p-2"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Location Name</label>
            <input
              type="text"
              name="location_name"
              defaultValue={initialData?.location_name || ""}
              className="w-full border border-gray-300 rounded p-2"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Location Map Link</label>
            <input
              type="url"
              name="location_map_link"
              defaultValue={initialData?.location_map_link || ""}
              className="w-full border border-gray-300 rounded p-2"
            />
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-maroon mb-4">Beneficiaries & Sevadals</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{FIELD_LABELS.male_participants}</label>
            <input type="number" min="0" name="male_participants" defaultValue={initialData?.male_participants || 0} className="w-full border border-gray-300 rounded p-2" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{FIELD_LABELS.female_participants}</label>
            <input type="number" min="0" name="female_participants" defaultValue={initialData?.female_participants || 0} className="w-full border border-gray-300 rounded p-2" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{FIELD_LABELS.children_participants}</label>
            <input type="number" min="0" name="children_participants" defaultValue={initialData?.children_participants || 0} className="w-full border border-gray-300 rounded p-2" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{FIELD_LABELS.male_sevadals}</label>
            <input type="number" min="0" name="male_sevadals" defaultValue={initialData?.male_sevadals || 0} className="w-full border border-gray-300 rounded p-2" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{FIELD_LABELS.female_sevadals}</label>
            <input type="number" min="0" name="female_sevadals" defaultValue={initialData?.female_sevadals || 0} className="w-full border border-gray-300 rounded p-2" />
          </div>
        </div>
      </div>



      {customFields.length > 0 && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-xl font-semibold text-maroon mb-4">Additional Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customFields.map((field) => (
              <div key={field.id}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {field.label}
                </label>
                {field.field_type === 'number' && (
                  <input
                    type="number"
                    min="0"
                    name={`custom_${field.field_key}`}
                    defaultValue={initialData?.custom_fields?.[field.field_key] || ""}
                    className="w-full border border-gray-300 rounded p-2"
                    required={field.is_required}
                  />
                )}
                {field.field_type === 'text' && (
                  <input
                    type="text"
                    name={`custom_${field.field_key}`}
                    defaultValue={initialData?.custom_fields?.[field.field_key] || ""}
                    className="w-full border border-gray-300 rounded p-2"
                    required={field.is_required}
                  />
                )}
                {field.field_type === 'list' && (
                  <NameListField
                    name={`custom_${field.field_key}`}
                    label={field.label}
                    initialValue={initialData?.custom_fields?.[field.field_key]}
                    required={field.is_required}
                  />
                )}
                {field.field_type === 'textarea' && (
                  <textarea
                    name={`custom_${field.field_key}`}
                    defaultValue={initialData?.custom_fields?.[field.field_key] || ""}
                    className="w-full border border-gray-300 rounded p-2 h-24"
                    required={field.is_required}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-maroon mb-4">Photos</h2>
        <PhotoPicker
          initialPhotos={initialPhotos}
          editId={initialData?.id ?? null}
          getRef={getClientRef}
          onBusyChange={setPhotosBusy}
          onWaitingChange={onWaitingChange}
          forSamithiId={isOperator ? (chosenSamithi ? Number(chosenSamithi) : null) : undefined}
          onCountChange={setPhotoCount}
        />
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-maroon mb-4">Remarks</h2>
        <textarea
          name="remarks"
          defaultValue={initialData?.remarks || ""}
          className="w-full border border-gray-300 rounded p-2 h-24"
        />
      </div>

      <SubmitButtons isEditing={!!initialData?.id} isSubmitted={initialData?.status === "submitted"} photosBusy={photosBusy} submitOnly={isOperator} />
    </form>
  );
}
