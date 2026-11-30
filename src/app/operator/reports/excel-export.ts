// Builds the Excel export in the browser with exceljs (loaded only when Export is clicked).
// Photos are given as their URLs ("Photo 1-3" columns, clickable); no images inside the file.
import { FIELD_LABELS } from "@/lib/labels";

type Photo = { full: string };

export type ExcelResult = { blob: Blob; rows: number; photos: number };

// "2026-11-04" -> a real Excel date (no time-zone shift).
function toExcelDate(ymd: unknown): Date | string {
  if (typeof ymd !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return (ymd as string) ?? "";
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export async function buildActivitiesExcel(
  data: any[],
  fieldDefinitions: { field_key: string; label: string; field_type?: string }[],
  onProgress?: (message: string) => void
): Promise<ExcelResult> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "SaiSeva Connect";
  wb.created = new Date();
  const ws = wb.addWorksheet("Activities", { views: [{ state: "frozen", ySplit: 1 }] });

  // Column headers: fixed columns, then one per custom field (unique names), then photos.
  const base: { header: string; get: (r: any) => unknown; width: number; date?: boolean }[] = [
    { header: "ID", get: (r) => r.id, width: 8 },
    { header: "Samithi", get: (r) => r.samithi_name, width: 22 },
    { header: "Wing", get: (r) => r.wing_name, width: 12 },
    { header: "Category", get: (r) => r.category_name, width: 22 },
    { header: "Activity Type", get: (r) => r.activity_type_name, width: 24 },
    { header: "Date", get: (r) => toExcelDate(r.activity_date), width: 12, date: true },
    { header: "Start Time", get: (r) => (r.activity_time ? String(r.activity_time).slice(0, 5) : ""), width: 10 },
    { header: "End Time", get: (r) => (r.end_time ? String(r.end_time).slice(0, 5) : ""), width: 10 },
    { header: "Location", get: (r) => r.location_name ?? "", width: 26 },
    { header: FIELD_LABELS.male_participants, get: (r) => r.male_participants ?? 0, width: 12 },
    { header: FIELD_LABELS.female_participants, get: (r) => r.female_participants ?? 0, width: 12 },
    { header: FIELD_LABELS.children_participants, get: (r) => r.children_participants ?? 0, width: 12 },
    { header: FIELD_LABELS.total_beneficiaries, get: (r) => r.total_beneficiaries ?? 0, width: 12 },
    { header: FIELD_LABELS.male_sevadals, get: (r) => r.male_sevadals ?? 0, width: 12 },
    { header: FIELD_LABELS.female_sevadals, get: (r) => r.female_sevadals ?? 0, width: 12 },
    { header: FIELD_LABELS.total_sevadals, get: (r) => r.total_sevadals ?? 0, width: 12 },
    { header: "Remarks", get: (r) => r.remarks ?? "", width: 40 },
  ];
  const used = new Set(base.map((c) => c.header));
  const seenKeys = new Set<string>();
  for (const fd of fieldDefinitions) {
    // One column per field key: e.g. "Category Name" exists in the "Other" category of every wing.
    if (seenKeys.has(fd.field_key)) continue;
    seenKeys.add(fd.field_key);
    let header = fd.label;
    for (let n = 2; used.has(header); n++) header = `${fd.label} (${n})`;
    used.add(header);
    base.push({
      header,
      get: (r) => {
        const v = r.custom_fields && r.custom_fields[fd.field_key] !== undefined ? r.custom_fields[fd.field_key] : "";
        return fd.field_type === "list" && v !== "" ? String(v).split(/\r?\n/).join(", ") : v;
      },
      width: 16,
    });
  }
  base.push({ header: "Photos", get: (r) => r.photo_count ?? 0, width: 8 });

  const maxPhotos = data.reduce((m, r) => Math.max(m, (r.photos as Photo[] | undefined)?.length ?? 0), 0);
  const firstPhotoCol = base.length + 1; // 1-based column number
  ws.columns = [
    ...base.map((c) => ({ header: c.header, width: c.width })),
    ...Array.from({ length: maxPhotos }, (_, i) => ({ header: `Photo ${i + 1}`, width: 45 })),
  ];
  const header = ws.getRow(1);
  header.font = { bold: true };
  header.alignment = { vertical: "middle", wrapText: true };
  header.height = 30;

  for (const r of data) {
    const row = ws.addRow(base.map((c) => c.get(r)));
    row.alignment = { vertical: "top", wrapText: true };
  }
  base.forEach((c, i) => {
    if (c.date) ws.getColumn(i + 1).numFmt = "dd/mm/yyyy";
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: base.length } };

  // Photos: the full-size photo URL in each "Photo N" cell, clickable. No images inside the file.
  let photos = 0;
  data.forEach((r, i) => {
    ((r.photos as Photo[] | undefined) ?? []).forEach((photo, j) => {
      const cell = ws.getRow(i + 2).getCell(firstPhotoCol + j);
      cell.value = { text: photo.full, hyperlink: photo.full };
      cell.font = { color: { argb: "FF1D4ED8" }, underline: true };
      cell.alignment = { vertical: "top", wrapText: false };
      photos++;
    });
  });

  onProgress?.("Creating the Excel file…");
  const buffer = await wb.xlsx.writeBuffer();
  return {
    blob: new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    rows: data.length,
    photos,
  };
}
