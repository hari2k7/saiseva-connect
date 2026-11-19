import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import ActivityForm from "./ActivityForm";
import { photosForActivity, PhotoView } from "@/lib/photos";

export default async function NewActivityPage({
  searchParams,
}: {
  searchParams: { edit?: string; error?: string };
}) {
  const session = await requireSession();

  if (session.role !== "convenor" || !session.samithi_id) {
    redirect("/");
  }

  let wings, categories, activityTypes;
  let fieldDefinitions: any[] = [];
  let initialData = null;
  let initialPhotos: PhotoView[] = [];

  try {
    // Fetch active taxonomy
    wings = await query(`SELECT id, name FROM wings WHERE is_active = true ORDER BY name`);
    categories = await query(`SELECT id, name, wing_id FROM categories WHERE is_active = true ORDER BY name`);
    activityTypes = await query(`SELECT id, name, category_id FROM activity_types WHERE is_active = true ORDER BY name`);
    fieldDefinitions = await query(`SELECT * FROM field_definitions WHERE is_active = TRUE ORDER BY sort_order`);

    if (searchParams.edit) {
      const editId = Number(searchParams.edit);
      if (!Number.isInteger(editId) || editId <= 0 || editId > 2147483647) {
        redirect("/activities?error=invalid_id");
      }
      const res = await query(`SELECT * FROM activities WHERE id = $1`, [editId]);
      if (res.length === 0) {
        redirect("/activities?error=not_found");
      }
      if (res.length > 0) {
        const activity = res[0];
        if (activity.samithi_id !== session.samithi_id) {
          redirect("/activities?error=unauthorized");
        }
        if (activity.status !== "draft") {
          redirect("/activities?error=not_a_draft");
        }
        initialData = activity;
        initialPhotos = await photosForActivity(activity.id);
      }
    }
  } catch (error: any) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }
    console.error("NewActivityPage error:", error);
    return (
      <div className="max-w-4xl mx-auto p-4 py-8">
        <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center">
          <h2 className="text-xl font-bold text-gray-900 mb-2">Service Unavailable</h2>
          <p className="text-gray-600 mb-6">We're experiencing a temporary issue connecting to the database. Please try again later.</p>
          <Link href="/dashboard" className="px-4 py-2 bg-maroon text-white rounded-md hover:bg-maroon-600 transition-colors">
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const taxonomy = { wings, categories, activityTypes, fieldDefinitions };

  return (
    <div className="max-w-4xl mx-auto p-4 py-8">
      <div className="mb-4">
        <Link 
          href="/dashboard" 
          className="text-gray-500 hover:text-gray-700 text-sm font-medium inline-flex items-center"
        >
          &larr; Back to Home
        </Link>
      </div>
      <h1 className="text-2xl font-bold text-maroon mb-6">
        {searchParams.edit ? "Edit Draft Activity" : "New Activity"}
      </h1>
      
      {searchParams.error === "future_date" && (
        <div className="mb-4 p-4 text-sm text-red-800 rounded-lg bg-red-50" role="alert">
          The selected activity date cannot be in the future.
        </div>
      )}

      <ActivityForm
        taxonomy={taxonomy}
        initialData={initialData}
        samithiId={session.samithi_id!}
        initialPhotos={initialPhotos.map((p) => ({ publicId: p.publicId, thumb: p.thumb }))}
      />
    </div>
  );
}
