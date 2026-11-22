"use client";

import { useEffect, useRef, useState } from "react";
import { discardPendingPhotoAction, getPhotoUploadTicketAction } from "./photo-actions";

const LIMIT = 3; // keep in step with PHOTO_LIMIT in src/lib/photos.ts
const MAX_SIDE = 1280; // pixels; about 100-250 KB per photo after compression
const MAX_INPUT_BYTES = 30 * 1024 * 1024;

type Ticket = { cloudName: string; apiKey: string; timestamp: number; signature: string; folder: string; type: string };
type Item = {
  key: string;
  preview: string;
  publicId?: string;
  status: "uploading" | "done" | "error";
  error?: string;
  saved?: boolean; // already linked to this activity in the database
};

// Shrinks a camera photo on the phone: fixes rotation, max 1280 px, JPEG.
// Re-encoding also drops hidden metadata such as GPS location.
async function compress(file: File): Promise<Blob> {
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
  } catch {
    source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("This file is not a photo the phone can read."));
      img.src = URL.createObjectURL(file);
    });
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare the photo.");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if ("close" in source) source.close();
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not prepare the photo."))), "image/jpeg", 0.72)
  );
}

export default function PhotoPicker({
  initialPhotos,
  editId,
  getRef,
  onBusyChange,
  forSamithiId,
  onCountChange,
}: {
  initialPhotos: { publicId: string; thumb: string }[];
  editId: number | null;
  getRef: () => string;
  onBusyChange: (busy: boolean) => void;
  // Operator adding an activity: the Samithi chosen in the form (null until one is chosen).
  // Left out (undefined) for convenors, whose Samithi comes from their login.
  forSamithiId?: number | null;
  onCountChange?: (count: number) => void;
}) {
  const [items, setItems] = useState<Item[]>(() =>
    initialPhotos.map((p) => ({ key: p.publicId, preview: p.thumb, publicId: p.publicId, status: "done", saved: true }))
  );
  const [online, setOnline] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const ticketRef = useRef<{ ticket: Ticket; at: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const busy = items.some((i) => i.status === "uploading");
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);
  const needsSamithi = forSamithiId === null;
  // A ticket only allows one Samithi's folder: get a new one if the operator picks another Samithi.
  useEffect(() => { ticketRef.current = null; }, [forSamithiId]);

  const getTicket = async (): Promise<Ticket> => {
    // Cloudinary accepts a signature for about an hour; refresh well before that.
    if (ticketRef.current && Date.now() - ticketRef.current.at < 30 * 60 * 1000) return ticketRef.current.ticket;
    const res = await getPhotoUploadTicketAction(editId ? null : getRef(), editId, forSamithiId);
    if (!res.success) throw new Error(res.error);
    ticketRef.current = { ticket: res.ticket, at: Date.now() };
    return res.ticket;
  };

  const upload = async (key: string, file: File) => {
    const update = (patch: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
    try {
      if (file.size > MAX_INPUT_BYTES) throw new Error("This photo is too large.");
      const [blob, ticket] = await Promise.all([compress(file), getTicket()]);
      const fd = new FormData();
      fd.append("file", blob, "photo.jpg");
      fd.append("api_key", ticket.apiKey);
      fd.append("timestamp", String(ticket.timestamp));
      fd.append("signature", ticket.signature);
      fd.append("folder", ticket.folder);
      fd.append("type", ticket.type);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${ticket.cloudName}/image/upload`, { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.public_id) {
        if (res.status === 401) ticketRef.current = null; // expired permission: get a new one next time
        throw new Error("Upload failed. Please try again.");
      }
      update({ status: "done", publicId: body.public_id });
    } catch (e: any) {
      const msg = e instanceof TypeError ? "No connection. Please try again when online." : e?.message || "Upload failed.";
      update({ status: "error", error: msg });
    }
  };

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
  const canAdd = online && !needsSamithi;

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
          ? "Photos can be added when you are online. The activity itself can still be saved offline."
          : needsSamithi
            ? "Choose the Samithi first, then add photos."
            : `Up to ${LIMIT} photos.`}
      </p>
      {message && <p className="text-xs text-red-700 mt-1">{message}</p>}
    </div>
  );
}
