import { requireSession } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { query } from "@/lib/db";
import Link from "next/link";
import { redirect } from "next/navigation";
import DeleteButton from "./DeleteButton";

const PAGE_SIZE = 50;

export default async function ActivitiesPage({
  searchParams,
}: {
  searchParams: { error?: string; page?: string };
}) {
  const session = await requireSession();

  if (session.role !== "convenor" || !session.samithi_id) {
    redirect("/");
  }

  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 100_000 ? rawPage : 1;

  const countRes = await query(`SELECT COUNT(*)::int AS n FROM activities WHERE samithi_id = $1`, [session.samithi_id]);
  const total: number = countRes[0]?.n ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const activities = await query(
    `SELECT 
       a.id, a.status, a.activity_date, a.location_name,
       w.name AS wing_name,
       c.name AS category_name,
       t.name AS activity_type_name,
       COALESCE(a.submitted_by_name, u.name) AS submitted_by_name
     FROM activities a
     JOIN wings w ON a.wing_id = w.id
     JOIN categories c ON a.category_id = c.id
     JOIN activity_types t ON a.activity_type_id = t.id
     JOIN users u ON a.submitted_by = u.id
     WHERE a.samithi_id = $1
     ORDER BY a.activity_date DESC NULLS LAST, a.submitted_at DESC NULLS LAST, a.id DESC
     LIMIT $2 OFFSET $3`,
    [session.samithi_id, PAGE_SIZE, (page - 1) * PAGE_SIZE]
  );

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
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-maroon">Activity History</h1>
        <Link 
          href="/activities/new" 
          className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded shadow text-sm font-medium ml-4"
        >
          New Activity
        </Link>
      </div>

      {searchParams.error === "not_found" && (
        <div className="mb-4 p-4 text-sm text-red-800 rounded-lg bg-red-50" role="alert">
          Activity not found.
        </div>
      )}
      {searchParams.error === "unauthorized" && (
        <div className="mb-4 p-4 text-sm text-red-800 rounded-lg bg-red-50" role="alert">
          You are not authorized to edit this activity.
        </div>
      )}
      {searchParams.error === "not_a_draft" && (
        <div className="mb-4 p-4 text-sm text-red-800 rounded-lg bg-red-50" role="alert">
          Only draft activities can be edited.
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {activities.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No activities found for your Samithi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Activity</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted By</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {activities.map((activity) => (
                  <tr key={activity.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <Link href={`/activities/${activity.id}`} className="block hover:underline">
                        {activity.activity_date ? formatDate(activity.activity_date) : "N/A"}
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <Link href={`/activities/${activity.id}`} className="block group">
                        <div className="font-medium text-maroon group-hover:underline">{activity.activity_type_name}</div>
                        <div className="text-gray-500 text-xs">{activity.wing_name} &gt; {activity.category_name}</div>
                        {activity.location_name && (
                          <div className="text-gray-400 text-xs mt-1">@ {activity.location_name}</div>
                        )}
                      </Link>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        activity.status === "draft" ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"
                      }`}>
                        {activity.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {activity.submitted_by_name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-3">
                      <Link href={`/activities/${activity.id}`} className="text-blue-600 hover:text-blue-900">
                        View
                      </Link>
                      {activity.status === "draft" ? (
                        <>
                          <Link href={`/activities/new?edit=${activity.id}`} className="text-orange-600 hover:text-orange-900">
                            Edit Draft
                          </Link>
                          <DeleteButton id={activity.id} />
                        </>
                      ) : null}
                      {/* Only Drafts can be deleted. Submitted activities need a retraction/correction workflow later. */}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          {page > 1 ? (
            <Link href={`/activities?page=${page - 1}`} className="px-4 py-2 border border-gray-300 rounded-md bg-white hover:bg-gray-50">
              &larr; Newer
            </Link>
          ) : <span />}
          <span className="text-gray-500">Page {page} of {totalPages}</span>
          {page < totalPages ? (
            <Link href={`/activities?page=${page + 1}`} className="px-4 py-2 border border-gray-300 rounded-md bg-white hover:bg-gray-50">
              Older &rarr;
            </Link>
          ) : <span />}
        </div>
      )}
    </div>
  );
}
