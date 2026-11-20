import { query } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { redirect } from "next/navigation";
import Link from "next/link";
import { FIELD_LABELS } from "@/lib/labels";
import { logError } from "@/lib/errors";

export default async function SamithiDrillDownPage({
  params,
}: {
  params: { id: string };
}) {
  const samithiId = Number(params.id);

  if (!Number.isInteger(samithiId) || samithiId <= 0 || samithiId > 2147483647) {
    redirect("/operator?error=not_found");
  }

  let samithi, convenors, stats, wingsResult, recentActivities;

  try {
    // Fetch Samithi Details
    const samithiResult = await query(`SELECT * FROM samithis WHERE id = $1`, [samithiId]);
    if (samithiResult.length === 0) {
      redirect("/operator?error=not_found");
    }
    samithi = samithiResult[0];

    // Fetch Convenor Details
    convenors = await query(
      `SELECT name, username FROM users WHERE samithi_id = $1 AND role = 'convenor'`,
      [samithiId]
    );

    // Fetch aggregated activity stats scoped to this Samithi
    const statsResult = await query(`
      SELECT 
        COUNT(*) as total_activities,
        COALESCE(SUM(male_participants), 0) + 
        COALESCE(SUM(female_participants), 0) + 
        COALESCE(SUM(children_participants), 0) as total_participants,
        COALESCE(SUM(male_sevadals), 0) + 
        COALESCE(SUM(female_sevadals), 0) as total_sevadals
      FROM activities
      WHERE samithi_id = $1 AND status = 'submitted'
    `, [samithiId]);

    stats = statsResult[0] || { total_activities: 0, total_participants: 0, total_sevadals: 0 };

    // Fetch per-Wing counts
    wingsResult = await query(`
      SELECT w.name, COUNT(a.id) as count
      FROM wings w
      LEFT JOIN activities a ON a.wing_id = w.id AND a.samithi_id = $1 AND a.status = 'submitted'
      WHERE w.is_active = true
      GROUP BY w.id, w.name
      ORDER BY w.sort_order
    `, [samithiId]);

    // Fetch Recent Activities (Limit 10)
    recentActivities = await query(`
      SELECT 
         a.id,
         a.wing_id,
         a.category_id,
         a.activity_type_id,
         a.status, 
         a.activity_date, 
         a.location_name,
         w.name AS wing_name,
         c.name AS category_name,
         t.name AS activity_type_name,
         COALESCE(a.submitted_by_name, u.name) AS submitted_by_name
       FROM activities a
       JOIN wings w ON a.wing_id = w.id
       JOIN categories c ON a.category_id = c.id
       JOIN activity_types t ON a.activity_type_id = t.id
       JOIN users u ON a.submitted_by = u.id
       WHERE a.samithi_id = $1 AND a.status = 'submitted'
       ORDER BY a.activity_date DESC NULLS LAST, a.submitted_at DESC NULLS LAST, a.id DESC
       LIMIT 10
    `, [samithiId]);
  } catch (error: any) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }
    await logError("SamithiDrillDownPage", error);
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center space-x-4 mb-2">
          <Link href="/operator" className="text-gray-500 hover:text-gray-700">
            &larr; Back to Dashboard
          </Link>
        </div>
        <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center">
          <h2 className="text-xl font-bold text-gray-900 mb-2">Service Unavailable</h2>
          <p className="text-gray-600 mb-6">We're experiencing a temporary issue connecting to the database. Please try again later.</p>
        </div>
      </div>
    );
  }

  const totalBeneficiaries = stats.total_participants; // Beneficiaries sum

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center space-x-4 mb-2">
        <Link href="/operator" className="text-gray-500 hover:text-gray-700">
          &larr; Back to Dashboard
        </Link>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h1 className="text-2xl font-bold text-maroon mb-2">{samithi.name} Samithi</h1>
        <div className="text-gray-600 flex flex-col gap-1">
          {convenors.length > 0 ? (
            convenors.map((c: any, i: number) => (
              <p key={i}>Convenor: <span className="font-medium text-gray-900">{c.name}</span> ({c.username})</p>
            ))
          ) : (
            <p>No convenor assigned</p>
          )}
          <p>Status: {samithi.is_active ? <span className="text-green-600 font-medium">Active</span> : <span className="text-red-600 font-medium">Inactive</span>}</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">Total Activities</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{stats.total_activities}</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">{FIELD_LABELS.total_beneficiaries}</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{totalBeneficiaries}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">{FIELD_LABELS.total_sevadals}</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{stats.total_sevadals}</p>
        </div>
      </div>

      {/* Wing Breakdown */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
         <h2 className="text-lg font-semibold text-gray-800 mb-4">Activities by Wing</h2>
         <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {wingsResult.map((w: any, idx: number) => (
              <div key={idx} className="bg-gray-50 p-4 rounded-md border border-gray-100 flex justify-between items-center">
                <span className="font-medium text-gray-700">{w.name}</span>
                <span className="text-xl font-semibold text-maroon">{w.count}</span>
              </div>
            ))}
         </div>
      </div>

      {/* Recent Activities */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-lg font-semibold text-gray-800">Recent Activities</h2>
          <Link href={`/operator/activities?samithi=${samithiId}`} className="text-sm text-blue-600 hover:underline">
            View All
          </Link>
        </div>
        
        {recentActivities.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No activities have been submitted for this Samithi yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Activity</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Wing</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Location</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted By</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {recentActivities.map((activity: any) => (
                  <tr key={activity.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {activity.activity_date ? formatDate(activity.activity_date) : '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <Link href={`/operator/activities/${activity.id}`} className="font-medium text-maroon hover:underline">
                        {activity.activity_type_name}
                      </Link>
                      <div className="text-gray-500 text-xs">{activity.category_name}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {activity.wing_name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {activity.location_name || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {activity.submitted_by_name}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
