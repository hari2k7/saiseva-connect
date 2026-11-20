import { requireSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import ActivityDetails, { ActivityDetailsData, ActivityLoadError, loadActivityDetails } from "@/components/ActivityDetails";
import { logError } from "@/lib/errors";

export default async function ActivityDetailPage({ params }: { params: { id: string } }) {
  const session = await requireSession();

  if (session.role === "convenor") {
    redirect("/dashboard");
  }

  const activityId = Number(params.id);
  if (!Number.isInteger(activityId) || activityId <= 0 || activityId > 2147483647) {
    redirect("/operator/activities?error=not_found");
  }

  let data: ActivityDetailsData | null;
  try {
    data = await loadActivityDetails(activityId, null, { submittedOnly: true });
  } catch (err) {
    await logError("Operator ActivityDetailPage", err);
    return <ActivityLoadError />;
  }
  if (!data) redirect("/operator/activities?error=not_found");

  return <ActivityDetails data={data} backHref="/operator/activities" backLabel="Back to Activities" />;
}
