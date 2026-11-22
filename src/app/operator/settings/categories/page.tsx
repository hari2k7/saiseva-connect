import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import CategoriesClient, { CategoryData, WingData } from "./CategoriesClient";

export default async function CategoriesPage() {
  const session = await requireSession();
  const canEdit = session.role === "admin" || session.role === "operator";

  const [wings, categories, types, fields] = await Promise.all([
    query(`SELECT id, name FROM wings WHERE is_active = TRUE ORDER BY sort_order, name`),
    query(
      `SELECT c.id, c.wing_id, c.name, c.is_active,
              (SELECT COUNT(*)::int FROM activities a WHERE a.category_id = c.id) AS used
         FROM categories c
        ORDER BY c.sort_order, c.name`
    ),
    query(
      `SELECT t.id, t.category_id, t.name, t.is_active,
              (SELECT COUNT(*)::int FROM activities a WHERE a.activity_type_id = t.id) AS used
         FROM activity_types t
        ORDER BY t.sort_order, t.name`
    ),
    query(
      `SELECT f.id, f.scope, f.category_id, f.activity_type_id, f.label, f.field_type, f.is_required, f.is_active,
              (SELECT COUNT(*)::int FROM activities a WHERE a.custom_fields ? f.field_key) AS used
         FROM field_definitions f
        WHERE f.scope IN ('category', 'activity_type')
        ORDER BY f.sort_order, f.id`
    ),
  ]);

  const data: WingData[] = wings.map((w: any) => ({
    id: w.id,
    name: w.name,
    categories: categories
      .filter((c: any) => c.wing_id === w.id)
      .map((c: any): CategoryData => ({
        id: c.id,
        name: c.name,
        isActive: c.is_active,
        used: c.used,
        types: types
          .filter((t: any) => t.category_id === c.id)
          .map((t: any) => ({
            id: t.id,
            name: t.name,
            isActive: t.is_active,
            used: t.used,
            typeFieldLabels: fields
              .filter((f: any) => f.scope === "activity_type" && f.activity_type_id === t.id && f.is_active)
              .map((f: any) => f.label),
          })),
        fields: fields
          .filter((f: any) => f.scope === "category" && f.category_id === c.id)
          .map((f: any) => ({
            id: f.id,
            label: f.label,
            type: f.field_type,
            required: f.is_required,
            isActive: f.is_active,
            used: f.used,
          })),
      })),
  }));

  return (
    <div>
      {!canEdit && (
        <p className="text-sm text-gray-500 mb-6">Only the admin or the operator can make changes.</p>
      )}
      <CategoriesClient wings={data} canEdit={canEdit} />
    </div>
  );
}
