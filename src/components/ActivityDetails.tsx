// Activity details, shared by the operator page (/operator/activities/[id]) and the
// convenor page (/activities/[id]) so both always show the same information.
import Link from "next/link";
import type { ReactNode } from "react";
import { query } from "@/lib/db";
import { photosForActivity, PhotoView } from "@/lib/photos";
import { formatDate, formatDateTime } from "@/lib/format";
import { FIELD_LABELS } from "@/lib/labels";

export type ActivityDetailsData = {
  activity: any;
  customFields: any[];
  photos: PhotoView[];
  auditLogs: any[];
};

// samithiId: when given (convenor), only that Samithi's activity is returned.
// submittedOnly: operators/admins never see drafts (a draft belongs to its Samithi until submitted).
// Returns null when not found / not allowed; throws on database trouble.
export async function loadActivityDetails(
  activityId: number,
  samithiId: number | null,
  opts: { submittedOnly?: boolean } = {}
): Promise<ActivityDetailsData | null> {
  const res = await query(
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
     WHERE a.id = $1 AND ($2::int IS NULL OR a.samithi_id = $2) AND (NOT $3::boolean OR a.status = 'submitted')`,
    [activityId, samithiId, !!opts.submittedOnly]
  );
  if (res.length === 0) return null;
  const activity = res[0];

  const [auditLogs, fieldDefinitions, photos] = await Promise.all([
    query(
      `SELECT al.id, al.action, al.created_at, al.changed_by, al.field_name, al.old_value, al.new_value,
              COALESCE(al.changed_by_name, u.name) AS user_name
       FROM audit_log al
       LEFT JOIN users u ON al.changed_by = u.id
       WHERE al.entity_type = 'activity' AND al.entity_id = $1
       ORDER BY al.created_at DESC`,
      [activityId]
    ),
    query(`SELECT * FROM field_definitions ORDER BY sort_order`),
    photosForActivity(activityId),
  ]);

  // Every field that applies to this activity (including ones hidden later, so old values still show).
  const customFields = fieldDefinitions.filter(
    (fd: any) =>
      (fd.scope === "activity_type" && String(fd.activity_type_id) === String(activity.activity_type_id)) ||
      (fd.scope === "category" && String(fd.category_id) === String(activity.category_id)) ||
      fd.scope === "global"
  );

  return { activity, customFields, photos, auditLogs };
}

export function ActivityLoadError() {
  return (
    <div className="max-w-4xl mx-auto p-4 py-8">
      <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded shadow-sm">
        <p className="text-red-700 font-medium">
          You appear to be offline, or the connection to the server failed. Please check your network connection and try again.
        </p>
      </div>
    </div>
  );
}

export default function ActivityDetails({
  data,
  backHref,
  backLabel,
  headerAction,
}: {
  data: ActivityDetailsData;
  backHref: string;
  backLabel: string;
  headerAction?: ReactNode;
}) {
  const { activity, customFields, photos, auditLogs } = data;

  return (
    <div className="max-w-4xl mx-auto p-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link href={backHref} className="text-maroon hover:underline text-sm font-medium">
          &larr; {backLabel}
        </Link>
        {headerAction}
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center gap-4">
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
          <section>
            <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Taxonomy</h2>
            <dl className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <dt className="text-sm font-medium text-gray-500">Wing</dt>
                <dd className="mt-1 text-sm text-gray-900">{activity.wing_name}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Category</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {activity.category_name}
                  {/* "Other" category: the name the convenor typed (migration 2026-11-30_other_category) */}
                  {activity.custom_fields?.other_category_name ? ` (${activity.custom_fields.other_category_name})` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Activity Type</dt>
                <dd className="mt-1 text-sm text-gray-900">{activity.activity_type_name}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Details</h2>
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <dt className="text-sm font-medium text-gray-500">Date & Time</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {activity.activity_date ? formatDate(activity.activity_date) : "N/A"}
                  {activity.activity_time ? `, ${String(activity.activity_time).slice(0, 5)}` : ""}
                  {activity.end_time ? ` to ${String(activity.end_time).slice(0, 5)}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Location</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {activity.location_name || "N/A"}
                  {activity.location_map_link && /^https?:\/\//i.test(activity.location_map_link) && (
                    <a href={activity.location_map_link} target="_blank" rel="noreferrer" className="block text-blue-600 hover:underline mt-1 text-xs">
                      View Map
                    </a>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Beneficiaries & Sevadals</h2>
            <dl className="grid grid-cols-2 md:grid-cols-4 gap-6">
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
                <dt className="text-sm font-medium text-gray-500">{FIELD_LABELS.total_sevadals}</dt>
                <dd className="mt-1 text-lg font-semibold text-maroon">
                  {(activity.male_sevadals || 0) + (activity.female_sevadals || 0)}
                </dd>
              </div>
            </dl>
          </section>

          {customFields.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Additional Details</h2>
              <dl className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {customFields.map((field: any) => (
                  <div key={field.id}>
                    <dt className="text-sm font-medium text-gray-500">{field.label}</dt>
                    <dd className="mt-1 text-sm text-gray-900 whitespace-pre-line">{activity.custom_fields?.[field.field_key] ?? "N/A"}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {photos.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Photos ({photos.length})</h2>
              <div className="flex flex-wrap gap-3">
                {photos.map((p, i) => (
                  <a key={p.publicId} href={p.full} target="_blank" rel="noopener noreferrer"
                     className="block w-28 h-28 sm:w-32 sm:h-32 rounded-lg overflow-hidden border border-gray-200 hover:border-maroon">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.thumb} alt={`Activity photo ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
                  </a>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-lg font-semibold text-maroon border-b pb-2 mb-4">Remarks</h2>
            <p className="text-sm text-gray-900 whitespace-pre-wrap">
              {activity.remarks || <span className="text-gray-400 italic">No remarks provided.</span>}
            </p>
          </section>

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
                        <td className="px-4 py-3 text-gray-900">
                          <span className="font-medium">{log.action.replace(/_/g, " ").toUpperCase()}</span>
                          {log.field_name && (
                            <div className="text-xs text-gray-600 mt-0.5 break-words">
                              {log.field_name}: <span className="line-through text-gray-400">{log.old_value}</span> → {log.new_value}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-gray-500">{log.user_name || `User ${log.changed_by}`}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-gray-500">{formatDateTime(log.created_at)}</td>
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
