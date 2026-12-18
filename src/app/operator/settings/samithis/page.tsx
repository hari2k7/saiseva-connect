import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import SamithisClient, { SamithiRow } from "./SamithisClient";

// Settings → Samithis: add / rename / deactivate Samithis (operator and admin).
export default async function SamithisPage() {
  const session = await requireSession();
  const canEdit = session.role === "operator" || session.role === "admin";

  const rows = await query<SamithiRow>(
    `SELECT s.id, s.name, s.is_active AS "isActive",
            (SELECT u.name FROM users u WHERE u.samithi_id = s.id AND u.role = 'convenor' ORDER BY u.is_active DESC, u.id LIMIT 1) AS convenor,
            (SELECT count(*)::int FROM activities a WHERE a.samithi_id = s.id AND a.status = 'submitted') AS activities
       FROM samithis s
      WHERE NOT s.is_district
      ORDER BY s.is_active DESC, s.name`
  );

  return <SamithisClient rows={rows} canEdit={canEdit} />;
}
