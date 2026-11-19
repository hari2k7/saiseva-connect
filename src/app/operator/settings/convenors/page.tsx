import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import ConvenorRow from "./ConvenorRow";

export default async function ConvenorsPage() {
  const session = await requireSession();
  const canEdit = session.role === "operator";

  const rows = await query(
    `SELECT s.id AS samithi_id, s.name AS samithi_name,
            u.id AS user_id, u.name, u.phone
       FROM samithis s
       LEFT JOIN users u ON u.samithi_id = s.id AND u.role = 'convenor' AND u.is_active = TRUE
      WHERE s.is_active = TRUE
      ORDER BY s.name, u.id`
  );

  return (
    <div>
      <p className="text-sm text-gray-500 mb-6">
        {canEdit
          ? "Update a Samithi's convenor when they change. Past activities keep the name of the convenor who entered them."
          : "Current convenor for each Samithi. Only the operator can make changes."}
      </p>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 divide-y divide-gray-200">
        {rows.map((r: any) => (
          <ConvenorRow
            key={`${r.samithi_id}-${r.user_id ?? "none"}`}
            samithiName={r.samithi_name}
            userId={r.user_id}
            name={r.name}
            phone={r.phone}
            canEdit={canEdit}
          />
        ))}
      </div>
    </div>
  );
}
