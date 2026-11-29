import { query } from "@/lib/db";
import { formatDate } from "@/lib/format";
import Link from "next/link";
import FilterForm from "./FilterForm";
import { isYMD } from "@/lib/validate";
import { getSession } from "@/lib/auth";

const RESULTS_PER_PAGE = 20;

export default async function OperatorActivitiesPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  // Extract parameters
  // Anything malformed in the URL is ignored rather than sent to the database.
  const rawPage = Number(searchParams.page);
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 100_000 ? rawPage : 1;
  const offset = (page - 1) * RESULTS_PER_PAGE;

  const startDate = isYMD(searchParams.start_date) ? searchParams.start_date : null;
  const endDate = isYMD(searchParams.end_date) ? searchParams.end_date : null;

  // Multi-selects can be string or string[] in Next.js searchParams
  const getArray = (param: string | string[] | undefined): string[] => {
    if (!param) return [];
    if (Array.isArray(param)) return param;
    return [param];
  };

  const ids = (p: string | string[] | undefined) =>
    getArray(p).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2_147_483_647).slice(0, 200);
  const samithisIds = ids(searchParams.samithi);
  const wingsIds = ids(searchParams.wing);
  const categoriesIds = ids(searchParams.category);
  const activityTypesIds = ids(searchParams.activity_type);

  // Build dynamic SQL query
  // Operators only ever see submitted activities; drafts belong to the Samithi until submitted.
  let whereClauses: string[] = ["a.status = 'submitted'"];
  let values: any[] = [];
  let paramIndex = 1;

  if (startDate) {
    whereClauses.push(`a.activity_date >= $${paramIndex}`);
    values.push(startDate);
    paramIndex++;
  }
  if (endDate) {
    whereClauses.push(`a.activity_date <= $${paramIndex}`);
    values.push(endDate);
    paramIndex++;
  }
  if (samithisIds.length > 0) {
    whereClauses.push(`a.samithi_id = ANY($${paramIndex})`);
    values.push(samithisIds);
    paramIndex++;
  }
  if (wingsIds.length > 0) {
    whereClauses.push(`a.wing_id = ANY($${paramIndex})`);
    values.push(wingsIds);
    paramIndex++;
  }
  if (categoriesIds.length > 0) {
    whereClauses.push(`a.category_id = ANY($${paramIndex})`);
    values.push(categoriesIds);
    paramIndex++;
  }
  if (activityTypesIds.length > 0) {
    whereClauses.push(`a.activity_type_id = ANY($${paramIndex})`);
    values.push(activityTypesIds);
    paramIndex++;
  }

  const whereSql = whereClauses.join(" AND ");

  // Count total for pagination
  const countResult = await query(`
    SELECT COUNT(a.id) as total
    FROM activities a
    WHERE ${whereSql}
  `, values);
  
  const totalResults = parseInt(countResult[0]?.total || "0", 10);
  const totalPages = Math.ceil(totalResults / RESULTS_PER_PAGE);

  // Fetch paginated results
  const activities = await query(`
    SELECT 
       a.id, 
       a.samithi_id,
       a.wing_id,
       a.category_id,
       a.activity_type_id,
       a.status, 
       a.activity_date, 
       a.location_name,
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
     WHERE ${whereSql}
     ORDER BY a.activity_date DESC NULLS LAST, a.submitted_at DESC NULLS LAST, a.id DESC
     LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
  `, [...values, RESULTS_PER_PAGE, offset]);

  // Fetch Taxonomy & Samithis for the FilterForm
  const wings = await query(`SELECT id, name FROM wings WHERE is_active = true ORDER BY name`);
  const categories = await query(`SELECT id, name, wing_id FROM categories WHERE is_active = true ORDER BY name`);
  const activityTypes = await query(`SELECT id, name, category_id FROM activity_types WHERE is_active = true ORDER BY name`);
  const taxonomy = { wings, categories, activityTypes };

  const samithis = await query(`SELECT id, name FROM samithis WHERE is_active = true ORDER BY is_district DESC, name`);
  const session = await getSession();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center mb-2">
        <h1 className="text-2xl font-bold text-maroon">Activity Search</h1>
        {session?.role === "operator" && (
          <Link
            href="/operator/activities/new"
            className="px-4 py-2 bg-maroon text-white rounded-md text-sm font-medium hover:bg-red-900 transition-colors"
          >
            + Add Activity
          </Link>
        )}
      </div>

      <FilterForm taxonomy={taxonomy} samithis={samithis} />

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <p className="text-sm text-gray-500">
            Showing {activities.length} of {totalResults} result{totalResults !== 1 ? 's' : ''}
          </p>
        </div>
        
        {activities.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No activities match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Samithi</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Activity</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Wing</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted By</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {activities.map((activity: any) => (
                  <tr key={activity.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {activity.activity_date ? formatDate(activity.activity_date) : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      <Link href={`/operator/samithis/${activity.samithi_id}`} className="hover:underline text-blue-600">
                        {activity.samithi_name}
                      </Link>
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
                      {activity.submitted_by_name}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
            {(() => {
              const buildParams = (targetPage: number) => {
                const p = new URLSearchParams();
                Object.entries(searchParams).forEach(([k, v]) => {
                  if (k !== 'page' && v) {
                    if (Array.isArray(v)) {
                      v.forEach(val => p.append(k, val));
                    } else {
                      p.append(k, v);
                    }
                  }
                });
                p.set('page', targetPage.toString());
                return `?${p.toString()}`;
              };

              return (
                <>
                  <Link 
                    href={buildParams(page - 1)}
                    className={`px-4 py-2 border rounded-md text-sm font-medium ${page <= 1 ? 'pointer-events-none text-gray-400 bg-gray-50' : 'text-gray-700 bg-white hover:bg-gray-50'}`}
                  >
                    Previous
                  </Link>
                  <span className="text-sm text-gray-700">
                    Page {page} of {totalPages}
                  </span>
                  <Link 
                    href={buildParams(page + 1)}
                    className={`px-4 py-2 border rounded-md text-sm font-medium ${page >= totalPages ? 'pointer-events-none text-gray-400 bg-gray-50' : 'text-gray-700 bg-white hover:bg-gray-50'}`}
                  >
                    Next
                  </Link>
                </>
              );
            })()}
          </div>
        )}
      </div>

    </div>
  );
}
