// Browser-side photo helpers, shared by the photo picker (online uploads) and the offline sync
// (photos taken without signal, uploaded later). Server-side photo code is in src/lib/photos.ts.

export type UploadTicket = { cloudName: string; apiKey: string; timestamp: number; signature: string; folder: string; type: string };

export const MAX_SIDE = 1280; // pixels; about 100-250 KB per photo after compression

// Shrinks a camera photo on the phone: fixes rotation, max 1280 px, JPEG.
// Re-encoding also drops hidden metadata such as GPS location.
export async function compressPhoto(file: Blob): Promise<Blob> {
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

// Uploads one (already compressed) photo straight to Cloudinary with a server-signed ticket.
// Returns the photo's id. A network failure throws a TypeError (no signal); other failures an Error.
export async function uploadPhoto(blob: Blob, ticket: UploadTicket): Promise<string> {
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
    const err = new Error("Upload failed. Please try again.") as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return body.public_id as string;
}
