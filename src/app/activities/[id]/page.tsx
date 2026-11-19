import Link from "next/link";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import ActivityDetails, { ActivityDetailsData, ActivityLoadError, loadActivityDetails } from "@/components/ActivityDetails";

// A convenor's view of one of their own Samithi's activities (draft or submitted).
export default async function ConvenorActivityDetailPage({ params }: { params: { id: string } }) {
  const session = await requireSession();

  if (session.role !== "convenor" || !session.samithi_id) {
    redirect("/");
  }

  const activityId = Number(params.id);
  if (!Number.isInteger(activityId) || activityId <= 0 || activityId > 2147483647) {
    redirect("/activities?error=not_found");
  }

  let data: ActivityDetailsData | null;
  try {
    // Only this Samithi's activities: another Samithi's ID is treated as "not found".
    data = await loadActivityDetails(activityId, session.samithi_id);
  } catch (err) {
    console.error("ConvenorActivityDetailPage error:", err);
    return <ActivityLoadError />;
  }
  if (!data) redirect("/activities?error=not_found");

  const editButton =
    data.activity.status === "draft" ? (
      <Link
        href={`/activities/new?edit=${activityId}`}
        className="px-4 py-2 text-sm font-medium rounded-md text-white bg-orange-500 hover:bg-orange-600"
      >
        Edit Draft
      </Link>
    ) : undefined;

  return <ActivityDetails data={data} backHref="/activities" backLabel="Back to Activity History" headerAction={editButton} />;
}
