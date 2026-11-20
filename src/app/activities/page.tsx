import { requireSession } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { query } from "@/lib/db";
import Link from "next/link";
import { redirect } from "next/navigation";
import DeleteButton from "./DeleteButton";
import ActivityFilters from "./ActivityFilters";
import { isYMD } from "@/lib/validate";

const PAGE_SIZE = 50;

export default async function ActivitiesPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const session = await requireSession();

  if (session.role !== "convenor" || !session.samithi_id) {
    redirect("/");
  }

  // Filters from the address; anything malformed is ignored.
  const one = (k: string) => (typeof searchParams[k] === "string" ? (searchParams[k] as string) : "");
  const many = (k: string) => {
    const v = searchParams[k];
    return (Array.isArray(v) ? v : v ? [v] : [])
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0 && n < 2_147_483_647)
      .slice(0, 200);
  };
  const rawPage = Number(one("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 100_000 ? rawPage : 1;
  const status = one("status") === "draft" || one("status") === "submitted" ? (one("status") as "draft" | "submitted") : "";
  const start = isYMD(one("start")) ? one("start") : "";
  const end = isYMD(one("end")) ? one("end") : "";
  const wingIds = many("wing"), categoryIds = many("category"), typeIds = many("type");
  const filtered = !!(status || start || end || wingIds.length || categoryIds.length || typeIds.length);

  const where = ["a.samithi_id = $1"];
  const params: any[] = [session.samithi_id];
  const add = (sql: string, value: unknown) => { params.push(value); where.push(sql.replace("?", `$${params.length}`)); };
  if (status) add("a.status::text = ?", status);
  if (start) add("a.activity_date >= ?::date", start);
  if (end) add("a.activity_date <= ?::date", end);
  if (wingIds.length) add("a.wing_id = ANY(?)", wingIds);
  if (categoryIds.length) add("a.category_id = ANY(?)", categoryIds);
  if (typeIds.length) add("a.activity_type_id = ANY(?)", typeIds);
  const whereSql = where.join(" AND ");

  const countRes = await query(`SELECT COUNT(*)::int AS n FROM activities a WHERE ${whereSql}`, params);
  const total: number = countRes[0]?.n ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageLink = (p: number) => {
    const qs = new URLSearchParams();
    if (start) qs.set("start", start);
    if (end) qs.set("end", end);
    if (status) qs.set("status", status);
    wingIds.forEach((v) => qs.append("wing", String(v)));
    categoryIds.forEach((v) => qs.append("category", String(v)));
    typeIds.forEach((v) => qs.append("type", String(v)));
    qs.set("page", String(p));
    return `/activities?${qs.toString()}`;
  };

  // Filter choices: current taxonomy, plus anything this Samithi used before (so old activities can be found).
  const [wings, categories, activityTypes] = await Promise.all([
    query(`SELECT id, name FROM wings WHERE is_active ORDER BY sort_order, name`),
    query(
      `SELECT c.id, c.name, c.wing_id FROM categories c
        WHERE c.is_active OR EXISTS (SELECT 1 FROM activities a WHERE a.category_id = c.id AND a.samithi_id = $1)
        ORDER BY c.sort_order, c.name`,
      [session.samithi_id]
    ),
    query(
      `SELECT t.id, t.name, t.category_id FROM activity_types t
        WHERE t.is_active OR EXISTS (SELECT 1 FROM activities a WHERE a.activity_type_id = t.id AND a.samithi_id = $1)
        ORDER BY t.sort_order, t.name`,
      [session.samithi_id]
    ),
  ]);

  const limitIdx = params.length + 1;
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
     WHERE ${whereSql}
     ORDER BY a.activity_date DESC NULLS LAST, a.submitted_at DESC NULLS LAST, a.id DESC
     LIMIT $${limitIdx} OFFSET $${limitIdx + 1}`,
    [...params, PAGE_SIZE, (page - 1) * PAGE_SIZE]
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

      <ActivityFilters
        initial={{
          start,
          end,
          status,
          wings: wingIds.map(String),
          categories: categoryIds.map(String),
          types: typeIds.map(String),
        }}
        wings={wings}
        categories={categories}
        activityTypes={activityTypes}
      />
      {filtered && (
        <p className="text-sm text-gray-600 mb-3">
          {total} {total === 1 ? "activity matches" : "activities match"} your filters.{" "}
          <Link href="/activities" className="text-maroon hover:underline">Show all</Link>
        </p>
      )}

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
            {filtered ? "No activities match these filters." : "No activities found for your Samithi."}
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
                      <Link href={`/activities/new?edit=${activity.id}`} className="text-orange-600 hover:text-orange-900">
                        {activity.status === "draft" ? "Edit Draft" : "Edit"}
                      </Link>
                      {/* Only drafts can be deleted; submitted activities can be corrected (changes are recorded). */}
                      {activity.status === "draft" ? <DeleteButton id={activity.id} /> : null}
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
            <Link href={pageLink(page - 1)} className="px-4 py-2 border border-gray-300 rounded-md bg-white hover:bg-gray-50">
              &larr; Newer
            </Link>
          ) : <span />}
          <span className="text-gray-500">Page {page} of {totalPages}</span>
          {page < totalPages ? (
            <Link href={pageLink(page + 1)} className="px-4 py-2 border border-gray-300 rounded-md bg-white hover:bg-gray-50">
              Older &rarr;
            </Link>
          ) : <span />}
        </div>
      )}
    </div>
  );
}
