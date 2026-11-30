import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import ActivityForm from "@/app/activities/new/ActivityForm";
import { logError } from "@/lib/errors";

// The operator adds a (submitted) activity on behalf of a Samithi, e.g. one reported by phone.
// Same form as the convenors' one, plus a Samithi dropdown; online only, no drafts.
export default async function OperatorNewActivityPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const session = await requireSession();
  if (session.role !== "operator") {
    redirect("/operator/activities");
  }

  let wings, categories, activityTypes, fieldDefinitions, samithis;
  try {
    wings = await query(`SELECT id, name FROM wings WHERE is_active = true ORDER BY name`);
    categories = await query(`SELECT id, name, wing_id FROM categories WHERE is_active = true ORDER BY (lower(trim(name)) = 'other'), name`);
    activityTypes = await query(`SELECT id, name, category_id FROM activity_types WHERE is_active = true ORDER BY name`);
    fieldDefinitions = await query(`SELECT * FROM field_definitions WHERE is_active = TRUE ORDER BY sort_order`);
    samithis = await query<{ id: number; name: string }>(`SELECT id, name FROM samithis WHERE is_active = TRUE ORDER BY is_district DESC, name`);
  } catch (error) {
    await logError("OperatorNewActivityPage", error);
    return (
      <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center">
        <h2 className="text-xl font-bold text-gray-900 mb-2">Service Unavailable</h2>
        <p className="text-gray-600 mb-6">We could not load the form. Please try again in a minute.</p>
        <Link href="/operator/activities" className="px-4 py-2 bg-maroon text-white rounded-md hover:bg-maroon-600 transition-colors">
          Back to Activities
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-4">
        <Link href="/operator/activities" className="text-gray-500 hover:text-gray-700 text-sm font-medium inline-flex items-center">
          &larr; Back to Activities
        </Link>
      </div>
      <h1 className="text-2xl font-bold text-maroon mb-2">Add Activity</h1>
      <p className="text-sm text-gray-600 mb-6">
        Add an activity for a Samithi. It is submitted straight away and the Samithi sees it in its Activity History.
      </p>

      {searchParams.error === "future_date" && (
        <div className="mb-4 p-4 text-sm text-red-800 rounded-lg bg-red-50" role="alert">
          The selected activity date cannot be in the future.
        </div>
      )}

      <ActivityForm
        taxonomy={{ wings, categories, activityTypes, fieldDefinitions } as any}
        samithis={samithis}
      />
    </div>
  );
}
