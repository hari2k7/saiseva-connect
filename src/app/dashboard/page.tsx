import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const session = await requireSession();

  if (session.role === "operator" || session.role === "admin") {
    redirect("/operator");
  }

  const samithiRes = await query(`SELECT name FROM samithis WHERE id = $1`, [session.samithi_id]);
  const samithiName = samithiRes.length > 0 ? samithiRes[0].name : "Unknown";

  const draftRes = await query(`SELECT count(*) as count FROM activities WHERE samithi_id = $1 AND status = 'draft'`, [session.samithi_id]);
  const draftCount = parseInt(draftRes[0]?.count || "0", 10);

  return (
    <div className="max-w-4xl mx-auto p-4 py-8 flex flex-col gap-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h1 className="text-2xl font-bold text-maroon mb-2">Welcome, {session.name}</h1>
        <p className="text-gray-600">Convenor for <span className="font-medium text-gray-900">{samithiName} Samithi</span></p>
      </div>  
      
      {draftCount > 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-lg">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-yellow-700">
                You have <span className="font-bold">{draftCount}</span> draft activit{draftCount === 1 ? 'y' : 'ies'} waiting to be submitted.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link href="/activities/new" className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 hover:border-maroon hover:shadow-md transition-all group">
          <h2 className="text-lg font-semibold text-gray-900 group-hover:text-maroon mb-2">Add Activity</h2>
          <p className="text-sm text-gray-500">Submit a new activity report for your Samithi.</p>
        </Link>
        <Link href="/activities" className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 hover:border-maroon hover:shadow-md transition-all group">
          <h2 className="text-lg font-semibold text-gray-900 group-hover:text-maroon mb-2">View History</h2>
          <p className="text-sm text-gray-500">View previously submitted and drafted activities.</p>
        </Link>
        <Link href="/dashboard/reports" className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 hover:border-maroon hover:shadow-md transition-all group">
          <h2 className="text-lg font-semibold text-gray-900 group-hover:text-maroon mb-2">Build Report</h2>
          <p className="text-sm text-gray-500">Generate and export activity reports for your Samithi.</p>
        </Link>
        <Link href="/dashboard/statistics" className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 hover:border-maroon hover:shadow-md transition-all group">
          <h2 className="text-lg font-semibold text-gray-900 group-hover:text-maroon mb-2">Statistics</h2>
          <p className="text-sm text-gray-500">Your Samithi&apos;s numbers: totals, month by month, activity hours.</p>
        </Link>
      </div>
    </div>
  );
}
