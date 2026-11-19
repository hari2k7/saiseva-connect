import { requireSession } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { query } from "@/lib/db";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FIELD_LABELS } from "@/lib/labels";

export default async function ActivityDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await requireSession();
  
  if (session.role === "convenor") {
    redirect("/dashboard");
  }

  const activityId = Number(params.id);
  if (!Number.isInteger(activityId) || activityId <= 0 || activityId > 2147483647) {
    redirect("/operator/activities?error=not_found");
  }

  let res;
  let auditLogs;
  let fieldDefinitions: any[] = [];
  
  try {
    res = await query(
      `SELECT 
         a.*,
         s.name AS samithi_name,
         w.name AS wing_name,
         c.name AS category_name,
         t.name AS activity_type_name,
         COALESCE(a.submitted_by_name, u.name) AS submitted_by_name
       FROM activities a
       JOIN samithis s ON a.samithi_id = s.id
       JOIN wings w ON a.wing_id = w.id
       JOIN categories c ON a.category_id = c.id
       JOIN activity_types t ON a.activity_type_id = t.id
       JOIN users u ON a.submitted_by = u.id
       WHERE a.id = $1`,
      [activityId]
    );

    auditLogs = await query(
      `SELECT al.id, al.action, al.created_at, al.changed_by, COALESCE(al.changed_by_name, u.name) AS user_name
       FROM audit_log al
       LEFT JOIN users u ON al.changed_by = u.id
       WHERE al.entity_type = 'activity' AND al.entity_id = $1
       ORDER BY al.created_at DESC`,
      [activityId]
    );

    fieldDefinitions = await query(`SELECT * FROM field_definitions ORDER BY sort_order`);
  } catch (err) {
    return (
      <div className="max-w-4xl mx-auto p-4 py-8">
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded shadow-sm">
          <div className="flex items-center">
            <svg className="h-6 w-6 text-red-500 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <p className="text-red-700 font-medium">
              You appear to be offline, or the connection to the server failed. Please check your network connection and try again.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!res || res.length === 0) {
    redirect("/operator/activities?error=not_found");
  }

  const activity = res[0];
  
  const customFields = fieldDefinitions.filter(
    (fd) => 
      (fd.scope === 'activity_type' && String(fd.activity_type_id) === String(activity.activity_type_id)) ||
      (fd.scope === 'category' && String(fd.category_id) === String(activity.category_id)) ||
      (fd.scope === 'global')
  );

  return (
    <div className="max-w-4xl mx-auto p-4 py-8">
      <div className="mb-6">
        <Link href="/operator/activities" className="text-maroon hover:underline text-sm font-medium">
          &larr; Back to Activities
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{activity.activity_type_name}</h1>
            <p className="text-sm text-gray-500 mt-1">{activity.samithi_name}</p>
          </div>
          <span className={`px-3 py-1 inline-flex text-sm leading-5 font-semibold rounded-full ${
            activity.status === "draft" ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"
          }`}>
            {activity.status.toUpperCase()}
          </span>
        </div>

        <div className="p-6 space-y-8">
          {/* Taxonomy Section */}
          <section>
            <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Taxonomy</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <dt className="text-sm font-medium text-gray-500">Wing</dt>
                <dd className="mt-1 text-sm text-gray-900">{activity.wing_name}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Category</dt>
                <dd className="mt-1 text-sm text-gray-900">{activity.category_name}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Activity Type</dt>
                <dd className="mt-1 text-sm text-gray-900">{activity.activity_type_name}</dd>
              </div>
            </div>
          </section>

          {/* Details Section */}
          <section>
            <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <dt className="text-sm font-medium text-gray-500">Date & Time</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {activity.activity_date ? formatDate(activity.activity_date) : "N/A"}
                  {activity.activity_time ? ` at ${activity.activity_time}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Location</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {activity.location_name || "N/A"}
                  {activity.location_map_link && (
                    <a href={activity.location_map_link} target="_blank" rel="noreferrer" className="block text-blue-600 hover:underline mt-1 text-xs">
                      View Map
                    </a>
                  )}
                </dd>
              </div>
            </div>
          </section>

          {/* Participants Section */}
          <section>
            <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Beneficiaries & Sevadals</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <dt className="text-sm font-medium text-gray-500">{FIELD_LABELS.male_participants}</dt>
                <dd className="mt-1 text-lg font-semibold text-gray-900">{activity.male_participants}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">{FIELD_LABELS.female_participants}</dt>
                <dd className="mt-1 text-lg font-semibold text-gray-900">{activity.female_participants}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">{FIELD_LABELS.children_participants}</dt>
                <dd className="mt-1 text-lg font-semibold text-gray-900">{activity.children_participants}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">{FIELD_LABELS.total_beneficiaries}</dt>
                <dd className="mt-1 text-lg font-semibold text-maroon">
                  {(activity.male_participants || 0) + (activity.female_participants || 0) + (activity.children_participants || 0)}
                </dd>
              </div>
              
              <div>
                <dt className="text-sm font-medium text-gray-500">{FIELD_LABELS.male_sevadals}</dt>
                <dd className="mt-1 text-lg font-semibold text-gray-900">{activity.male_sevadals}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">{FIELD_LABELS.female_sevadals}</dt>
                <dd className="mt-1 text-lg font-semibold text-gray-900">{activity.female_sevadals}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-sm font-medium text-gray-500">Total Sevadals</dt>
                <dd className="mt-1 text-lg font-semibold text-maroon">
                  {(activity.male_sevadals || 0) + (activity.female_sevadals || 0)}
                </dd>
              </div>
            </div>
          </section>

          {/* Additional Details Section */}
          {customFields.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Additional Details</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {customFields.map((field) => (
                  <div key={field.id}>
                    <dt className="text-sm font-medium text-gray-500">{field.label}</dt>
                    <dd className="mt-1 text-sm text-gray-900">
                      {activity.custom_fields?.[field.field_key] ?? "N/A"}
                    </dd>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Remarks Section */}
          <section>
            <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Remarks</h2>
            <p className="text-sm text-gray-900 whitespace-pre-wrap">
              {activity.remarks || <span className="text-gray-400 italic">No remarks provided.</span>}
            </p>
          </section>
          
        {/* Metadata Section */}
          <section className="bg-gray-50 -mx-6 p-6 border-t border-gray-200">
            <h2 className="text-sm font-semibold text-gray-500 mb-4 uppercase tracking-wider">Metadata</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-gray-600">
              <div>
                <span className="block font-medium text-gray-500">Submitted By</span>
                {activity.submitted_by_name}
              </div>
              <div>
                <span className="block font-medium text-gray-500">Created At</span>
                {formatDateTime(activity.created_at)}
              </div>
              <div>
                <span className="block font-medium text-gray-500">Last Updated</span>
                {formatDateTime(activity.updated_at)}
              </div>
            </div>
          </section>

          {/* Audit Log History Section */}
          <section className="bg-white -mx-6 -mb-6 p-6 border-t border-gray-200">
            <h2 className="text-sm font-semibold text-gray-500 mb-4 uppercase tracking-wider">Activity History</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Action</th>
                    <th className="px-4 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">User</th>
                    <th className="px-4 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-4 text-center text-gray-500 italic">No history available</td>
                    </tr>
                  ) : (
                    auditLogs.map((log: any) => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 whitespace-nowrap text-gray-900 font-medium">
                          {log.action.replace('_', ' ').toUpperCase()}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                          {log.user_name || `User ${log.changed_by}`}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                          {formatDateTime(log.created_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
