"use client";

import { useEffect, useRef, useState } from "react";
import { discardPendingPhotoAction, getPhotoUploadTicketAction } from "./photo-actions";
import { compressPhoto, uploadPhoto, UploadTicket } from "@/lib/photo-upload";

const LIMIT = 4; // keep in step with PHOTO_LIMIT in src/lib/photos.ts
const MAX_INPUT_BYTES = 30 * 1024 * 1024;

type Item = {
  key: string;
  preview: string;
  publicId?: string;
  // waiting = taken without signal: kept on the phone (blob) and uploaded later
  status: "uploading" | "done" | "error" | "waiting";
  error?: string;
  saved?: boolean; // already linked to this activity in the database
  blob?: Blob;     // the compressed photo, kept while it is waiting
};

// Photo picker for the activity form. Online: each photo is shrunk on the phone and uploaded straight
// to Cloudinary. Offline (new entries by a convenor only): photos are shrunk and KEPT ON THE PHONE
// ("waiting"); they upload by themselves when the signal returns, or, if the activity is saved while
// they are still waiting, they go into the offline queue with it and OfflineSync uploads them later.
export default function PhotoPicker({
  initialPhotos,
  editId,
  getRef,
  onBusyChange,
  forSamithiId,
  onCountChange,
  onWaitingChange,
}: {
  initialPhotos: { publicId: string; thumb: string }[];
  editId: number | null;
  getRef: () => string;
  onBusyChange: (busy: boolean) => void;
  // Operator adding an activity: the Samithi chosen in the form (null until one is chosen).
  // Left out (undefined) for convenors, whose Samithi comes from their login.
  forSamithiId?: number | null;
  onCountChange?: (count: number) => void;
  onWaitingChange?: (blobs: Blob[]) => void; // photos still on the phone (for saving offline)
}) {
  const [items, setItems] = useState<Item[]>(() =>
    initialPhotos.map((p) => ({ key: p.publicId, preview: p.thumb, publicId: p.publicId, status: "done", saved: true }))
  );
  const [online, setOnline] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const ticketRef = useRef<{ ticket: UploadTicket; at: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Only a convenor's NEW activity can be saved offline, so only then can photos wait on the phone.
  const canWait = editId === null && forSamithiId === undefined;

  const busy = items.some((i) => i.status === "uploading");
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);
  const needsSamithi = forSamithiId === null;
  // A ticket only allows one Samithi's folder: get a new one if the operator picks another Samithi.
  useEffect(() => { ticketRef.current = null; }, [forSamithiId]);

  const getTicket = async (): Promise<UploadTicket> => {
    // Cloudinary accepts a signature for about an hour; refresh well before that.
    if (ticketRef.current && Date.now() - ticketRef.current.at < 30 * 60 * 1000) return ticketRef.current.ticket;
    const res = await getPhotoUploadTicketAction(editId ? null : getRef(), editId, forSamithiId);
    if (!res.success) throw new Error(res.error);
    ticketRef.current = { ticket: res.ticket, at: Date.now() };
    return res.ticket;
  };

  const update = (key: string, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  // Shrinks (if needed) and uploads one photo. Without signal it waits on the phone instead (canWait).
  const upload = async (key: string, source: File | Blob, compressed = false) => {
    let blob: Blob | undefined = compressed ? source : undefined;
    try {
      if (!compressed && source.size > MAX_INPUT_BYTES) throw new Error("This photo is too large.");
      if (!blob) blob = await compressPhoto(source);
      if (canWait && !navigator.onLine) {
        update(key, { status: "waiting", blob });
        return;
      }
      const ticket = await getTicket();
      const publicId = await uploadPhoto(blob, ticket);
      update(key, { status: "done", publicId, blob: undefined });
    } catch (e: any) {
      if (e?.status === 401) ticketRef.current = null; // expired permission: get a new one next time
      if (e instanceof TypeError && canWait && blob) {
        update(key, { status: "waiting", blob }); // weak or no signal: keep it on the phone
        return;
      }
      const msg = e instanceof TypeError ? "No connection. Please try again when online." : e?.message || "Upload failed.";
      update(key, { status: "error", error: msg });
    }
  };

  // Track the connection; when the signal returns, upload the photos that were waiting.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      for (const i of itemsRef.current) {
        if (i.status === "waiting" && i.blob) {
          update(i.key, { status: "uploading" });
          upload(i.key, i.blob, true);
        }
      }
    };
    const goOffline = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const waitingBlobs = items.filter((i) => i.status === "waiting" && i.blob).map((i) => i.blob as Blob);
  const waitingKey = items.filter((i) => i.status === "waiting").map((i) => i.key).join(",");
  useEffect(() => onWaitingChange?.(waitingBlobs), [waitingKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const onFiles = (files: FileList | null) => {
    setMessage(null);
    if (!files || files.length === 0) return;
    const room = LIMIT - items.filter((i) => i.status !== "error").length;
    const chosen = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (chosen.length === 0) {
      setMessage("Please choose photo files.");
      return;
    }
    if (chosen.length > room) setMessage(`Only ${LIMIT} photos per activity. The first ${Math.max(room, 0)} were added.`);
    const accepted = chosen.slice(0, Math.max(room, 0));
    const newItems: Item[] = accepted.map((f) => ({
      key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      preview: URL.createObjectURL(f),
      status: "uploading",
    }));
    setItems((list) => [...list.filter((i) => i.status !== "error"), ...newItems]);
    newItems.forEach((item, idx) => upload(item.key, accepted[idx]));
    if (inputRef.current) inputRef.current.value = "";
  };

  const remove = (item: Item) => {
    setItems((list) => list.filter((i) => i.key !== item.key));
    // A photo that was never saved with the activity can be deleted from storage right away.
    // Saved ones are removed when the activity is saved (so Cancel/leaving keeps them).
    if (item.publicId && !item.saved) {
      discardPendingPhotoAction(item.publicId, editId ? null : getRef(), editId, forSamithiId).catch(() => undefined);
    }
  };

  const doneIds = items.filter((i) => i.status === "done" && i.publicId).map((i) => i.publicId as string);
  const count = items.filter((i) => i.status !== "error").length;
  useEffect(() => onCountChange?.(count), [count, onCountChange]);
  const canAdd = (online || canWait) && !needsSamithi;

  return (
    <div>
      <input type="hidden" name="photo_ids" value={JSON.stringify(doneIds)} />

      <div className="flex flex-wrap gap-3">
        {items.map((item) => (
          <div key={item.key} className="relative w-24 h-24 rounded-lg overflow-hidden border border-gray-200 bg-gray-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.preview} alt="Activity photo" className={`w-full h-full object-cover ${item.status === "uploading" ? "opacity-50" : ""}`} />
            {item.status === "uploading" && (
              <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-gray-800">Uploading…</span>
            )}
            {item.status === "waiting" && (
              <span className="absolute inset-x-0 bottom-0 bg-amber-500/90 text-white text-[10px] leading-tight text-center py-0.5" data-photo-waiting>
                On phone · sends later
              </span>
            )}
            {item.status === "error" && (
              <span className="absolute inset-0 flex items-center justify-center p-1 text-[11px] leading-tight text-center bg-red-50/90 text-red-700">
                {item.error}
              </span>
            )}
            {item.status !== "uploading" && (
              <button
                type="button"
                onClick={() => remove(item)}
                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-sm leading-6 text-center"
                aria-label="Remove photo"
              >
                ✕
              </button>
            )}
          </div>
        ))}

        {count < LIMIT && (
          <label
            className={`w-24 h-24 rounded-lg border-2 border-dashed flex flex-col items-center justify-center text-xs text-center ${
              canAdd ? "border-gray-300 text-gray-600 cursor-pointer hover:border-maroon hover:text-maroon" : "border-gray-200 text-gray-400 cursor-not-allowed"
            }`}
          >
            <span className="text-2xl leading-none">+</span>
            <span>Add photo</span>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              disabled={!canAdd}
              onChange={(e) => onFiles(e.target.files)}
            />
          </label>
        )}
      </div>

      <p className="text-xs text-gray-500 mt-2">
        {!online
          ? canWait
            ? "You are offline: photos are kept on this phone and sent with the activity when the signal returns."
            : "Photos can be added when you are online."
          : needsSamithi
            ? "Choose the Samithi first, then add photos."
            : `Up to ${LIMIT} photos.`}
      </p>
      {message && <p className="text-xs text-red-700 mt-1">{message}</p>}
    </div>
  );
}
