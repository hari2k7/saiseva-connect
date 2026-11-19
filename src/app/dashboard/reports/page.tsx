import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import ReportBuilderClient from "@/app/operator/reports/ReportBuilderClient";

export default async function ConvenorReportsPage() {
  const session = await requireSession();

  if (session.role !== "convenor") {
    redirect("/");
  }

  // Fetch taxonomy and samithis
  const wings = await query(`SELECT id, name FROM wings WHERE is_active = true ORDER BY sort_order ASC`);
  const categories = await query(`SELECT id, wing_id, name FROM categories WHERE is_active = true ORDER BY sort_order ASC`);
  const activityTypes = await query(`SELECT id, category_id, name FROM activity_types WHERE is_active = true ORDER BY sort_order ASC`);
  
  // We only fetch the convenor's own samithi for the client filter names
  const samithis = await query(`SELECT id, name FROM samithis WHERE id = $1`, [session.samithi_id]);
  const fieldDefinitions = await query(`SELECT * FROM field_definitions ORDER BY sort_order`);

  return (
    <div className="max-w-7xl mx-auto p-4 py-8">
      <div className="mb-4 print:hidden">
        <Link
          href="/dashboard"
          className="text-gray-500 hover:text-gray-700 text-sm font-medium inline-flex items-center"
        >
          &larr; Back to Home
        </Link>
      </div>
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Report Builder</h1>
      <ReportBuilderClient
        wings={wings}
        categories={categories}
        activityTypes={activityTypes}
        samithis={samithis}
        fieldDefinitions={fieldDefinitions}
        isConvenorMode={true}
      />
    </div>
  );
}
