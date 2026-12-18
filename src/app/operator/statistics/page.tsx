import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { loadStatistics, resolvePeriod } from "@/lib/statistics";
import StatisticsView from "@/components/StatisticsView";
import { logError } from "@/lib/errors";

// Statistics for the operator and admin: all Samithis (including District Activity), any period.
export default async function OperatorStatisticsPage({
  searchParams,
}: {
  searchParams: { p?: string; start?: string; end?: string; wing?: string; samithi?: string; sort?: string };
}) {
  await requireSession(); // the operator layout already allows only operator/admin
  const period = resolvePeriod(searchParams.p, searchParams.start, searchParams.end);
  const id = (v?: string) => { const x = Number(v); return Number.isInteger(x) && x > 0 && x < 2147483647 ? x : null; };
  const wing = id(searchParams.wing), samithi = id(searchParams.samithi);
  const sort = ["name", "activities", "beneficiaries", "last"].includes(searchParams.sort || "") ? searchParams.sort : undefined;

  try {
    const [stats, wings, samithis] = await Promise.all([
      loadStatistics({ start: period.start, end: period.end, wingId: wing, samithiId: samithi }),
      query<{ id: number; name: string }>(`SELECT id, name FROM wings WHERE is_active ORDER BY sort_order, name`),
      query<{ id: number; name: string }>(`SELECT id, name FROM samithis WHERE is_active ORDER BY is_district DESC, name`),
    ]);
    return (
      <div>
        <h1 className="text-2xl font-bold text-maroon mb-4">Statistics</h1>
        <StatisticsView stats={stats} period={period} basePath="/operator/statistics" detailsPath="/operator/activities"
          wings={wings} samithis={samithis} chosen={{ wing, samithi, sort }} />
      </div>
    );
  } catch (error) {
    await logError("OperatorStatisticsPage", error);
    return <p className="text-red-700">Statistics could not be loaded. Please try again in a minute.</p>;
  }
}
