import Link from "next/link";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { loadStatistics, resolvePeriod } from "@/lib/statistics";
import StatisticsView from "@/components/StatisticsView";
import { logError } from "@/lib/errors";

// Statistics for a convenor: always their own Samithi only (taken from the login, never from the URL).
export default async function ConvenorStatisticsPage({
  searchParams,
}: {
  searchParams: { p?: string; start?: string; end?: string; wing?: string };
}) {
  const session = await requireSession();
  if (session.role !== "convenor" || !session.samithi_id) redirect("/operator/statistics");
  const period = resolvePeriod(searchParams.p, searchParams.start, searchParams.end);
  const w = Number(searchParams.wing);
  const wing = Number.isInteger(w) && w > 0 && w < 2147483647 ? w : null;

  try {
    const [stats, wings, [samithi]] = await Promise.all([
      loadStatistics({ start: period.start, end: period.end, samithiId: session.samithi_id, wingId: wing, includeDrafts: true }),
      query<{ id: number; name: string }>(`SELECT id, name FROM wings WHERE is_active ORDER BY sort_order, name`),
      query<{ name: string }>(`SELECT name FROM samithis WHERE id = $1`, [session.samithi_id]),
    ]);
    return (
      <div className="max-w-5xl mx-auto p-4 py-6">
        <Link href="/dashboard" className="text-gray-500 hover:text-gray-700 text-sm font-medium">&larr; Back to Home</Link>
        <h1 className="text-2xl font-bold text-maroon mt-3 mb-4">Statistics · {samithi?.name}</h1>
        <StatisticsView stats={stats} period={period} basePath="/dashboard/statistics" detailsPath="/activities"
          wings={wings} chosen={{ wing }} forConvenor />
      </div>
    );
  } catch (error) {
    await logError("ConvenorStatisticsPage", error);
    return <p className="p-4 text-red-700">Statistics could not be loaded. Please try again in a minute.</p>;
  }
}
