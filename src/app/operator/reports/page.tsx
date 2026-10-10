import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { redirect } from "next/navigation";
import ReportBuilderClient from "./ReportBuilderClient";

export default async function ReportsPage() {
  const session = requireSession();

  if (session.role === "convenor") {
    redirect("/dashboard");
  }

  // Fetch taxonomy and samithis
  const wings = await query(`SELECT id, name FROM wings WHERE is_active = true ORDER BY sort_order ASC`);
  const categories = await query(`SELECT id, wing_id, name FROM categories WHERE is_active = true ORDER BY sort_order ASC`);
  const activityTypes = await query(`SELECT id, category_id, name FROM activity_types WHERE is_active = true ORDER BY sort_order ASC`);
  const samithis = await query(`SELECT id, name FROM samithis WHERE is_active = true ORDER BY name ASC`);
  const fieldDefinitions = await query(`SELECT * FROM field_definitions ORDER BY sort_order`);
  
  // Fetch saved reports for this operator
  const savedReports = await query(
    `SELECT id, name, filter_config, created_at 
     FROM saved_reports 
     WHERE created_by = $1 
     ORDER BY created_at DESC`,
    [session.id]
  );

  return (
    <div className="max-w-7xl mx-auto p-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Report Builder</h1>
      <ReportBuilderClient 
        wings={wings}
        categories={categories}
        activityTypes={activityTypes}
        samithis={samithis}
        savedReports={savedReports}
        fieldDefinitions={fieldDefinitions}
      />
    </div>
  );
}
