import React from 'react';
import { FIELD_LABELS } from "@/lib/labels";

type ReportViewProps = {
  reportData: any;
  filters: any;
  page: number;
  onPageChange: (newPage: number) => void;
  fullDetails?: any[]; // Passed when printing
};

export default function ReportView({ reportData, filters, page, onPageChange, fullDetails }: ReportViewProps) {
  if (!reportData) return null;

  const { summary, breakdowns, details, pagination } = reportData;
  const totalPages = Math.ceil(pagination.total / pagination.limit);

  // Helper to format date range
  const dateRangeStr = filters.startDate || filters.endDate 
    ? `${filters.startDate || 'Beginning'} to ${filters.endDate || 'Present'}`
    : 'All Time';

  return (
    <>
      {/* ================================================== */}
      {/* SCREEN VIEW (Hidden during print via globals.css)   */}
      {/* ================================================== */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 mt-8 print-hidden">
        
        {/* Header */}
        <div className="p-8 pb-0">
          <div className="text-center border-b pb-6 mb-6">
            <h1 className="text-3xl font-bold text-gray-900">Sri Sathya Sai Seva Organisations</h1>
            <h2 className="text-xl font-semibold text-gray-700 mt-1">Coimbatore District</h2>
            <h3 className="text-lg font-medium text-maroon mt-4">Activity Report</h3>
            <div className="mt-4 text-sm text-gray-500">Period: {dateRangeStr}</div>
          </div>

          {/* Summary Totals */}
          <div className="mb-8">
            <h4 className="text-lg font-semibold text-gray-800 border-b pb-2 mb-4">Summary Totals</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-gray-50 p-4 rounded-md">
                <div className="text-sm text-gray-500">Total Activities</div>
                <div className="text-2xl font-bold text-gray-900">{summary.total_activities}</div>
              </div>
              <div className="bg-gray-50 p-4 rounded-md">
                <div className="text-sm text-gray-500">{FIELD_LABELS.total_beneficiaries}</div>
                <div className="text-2xl font-bold text-gray-900">{summary.total_beneficiaries}</div>
                <div className="text-xs text-gray-500 mt-1">
                  {summary.male_participants} M | {summary.female_participants} F | {summary.children_participants} C
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded-md">
                <div className="text-sm text-gray-500">{FIELD_LABELS.total_sevadals}</div>
                <div className="text-2xl font-bold text-gray-900">{summary.total_sevadals}</div>
                <div className="text-xs text-gray-500 mt-1">
                  {summary.male_sevadals} M | {summary.female_sevadals} F
                </div>
              </div>
            </div>
          </div>

          {/* Breakdowns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            {breakdowns.wing.length > 0 && (
              <div>
                <h4 className="text-lg font-semibold text-gray-800 border-b pb-2 mb-4">Activities by Wing</h4>
                <table className="w-full text-sm text-left">
                  <tbody>
                    {breakdowns.wing.map((w: any) => (
                      <tr key={w.name} className="border-b last:border-0">
                        <td className="py-2 font-medium">{w.name}</td>
                        <td className="py-2 text-right">{w.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {breakdowns.samithi.length > 0 && (
              <div>
                <h4 className="text-lg font-semibold text-gray-800 border-b pb-2 mb-4">Activities by Samithi</h4>
                <table className="w-full text-sm text-left">
                  <tbody>
                    {breakdowns.samithi.map((s: any) => (
                      <tr key={s.name} className="border-b last:border-0">
                        <td className="py-2 font-medium">{s.name}</td>
                        <td className="py-2 text-right">{s.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Paginated Detailed Activities Table */}
        <div className="p-8 pt-0">
          <h4 className="text-lg font-semibold text-gray-800 border-b pb-2 mb-4">Detailed Activities (Page {page} of {totalPages})</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b">
                  <th className="py-3 px-4 font-medium text-gray-600">Date</th>
                  <th className="py-3 px-4 font-medium text-gray-600">Samithi</th>
                  <th className="py-3 px-4 font-medium text-gray-600">Wing / Category</th>
                  <th className="py-3 px-4 font-medium text-gray-600">Activity Type</th>
                  <th className="py-3 px-4 font-medium text-gray-600 text-right">Beneficiaries</th>
                  <th className="py-3 px-4 font-medium text-gray-600 text-right">Sevadals</th>
                </tr>
              </thead>
              <tbody>
                {details.map((activity: any) => (
                  <tr key={activity.id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4 whitespace-nowrap">
                      {activity.activity_date ? new Date(activity.activity_date).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="py-3 px-4">{activity.samithi_name}</td>
                    <td className="py-3 px-4 text-gray-500">
                      {activity.wing_name} <br/>
                      <span className="text-xs">{activity.category_name}</span>
                    </td>
                    <td className="py-3 px-4">{activity.activity_type_name}</td>
                    <td className="py-3 px-4 text-right font-medium">{activity.total_beneficiaries}</td>
                    <td className="py-3 px-4 text-right font-medium">{activity.total_sevadals}</td>
                  </tr>
                ))}
                {details.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-500">
                      No activities found for the selected criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="px-8 py-4 border-t border-gray-200 flex items-center justify-between">
            <span className="text-sm text-gray-700">
              Showing page <span className="font-semibold">{page}</span> of <span className="font-semibold">{totalPages}</span>
            </span>
            <div className="inline-flex rounded-md shadow-sm">
              <button
                onClick={() => onPageChange(page - 1)}
                disabled={page === 1}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-l-md hover:bg-gray-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => onPageChange(page + 1)}
                disabled={page === totalPages}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-l-0 border-gray-300 rounded-r-md hover:bg-gray-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>


      {/* ================================================== */}
      {/* PRINT VIEW (Hidden on screen, shown in print)      */}
      {/* Uses explicit classes defined in globals.css @media print */}
      {/* ================================================== */}
      {fullDetails && (
        <div className="print-only">
          <div className="print-report-header">
            <h1>Sri Sathya Sai Seva Organisations</h1>
            <h2>Coimbatore District</h2>
            <p>Activity Report</p>
            <p>Period: {dateRangeStr}</p>
          </div>

          <div className="print-summary-grid">
            <div className="print-summary-box">
              <h4>Total Activities</h4>
              <div className="value">{summary.total_activities}</div>
            </div>
            <div className="print-summary-box">
              <h4>{FIELD_LABELS.total_beneficiaries}</h4>
              <div className="value">{summary.total_beneficiaries}</div>
              <div className="subtext">{summary.male_participants} M | {summary.female_participants} F | {summary.children_participants} C</div>
            </div>
            <div className="print-summary-box">
              <h4>{FIELD_LABELS.total_sevadals}</h4>
              <div className="value">{summary.total_sevadals}</div>
              <div className="subtext">{summary.male_sevadals} M | {summary.female_sevadals} F</div>
            </div>
          </div>

          <div className="print-breakdown-grid">
            {breakdowns.wing.length > 0 && (
              <div className="print-breakdown-col">
                <div className="print-section-title">Activities by Wing</div>
                <table className="print-table">
                  <tbody>
                    {breakdowns.wing.map((w: any) => (
                      <tr key={w.name}>
                        <td>{w.name}</td>
                        <td style={{textAlign: 'right'}}>{w.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            
            {breakdowns.samithi.length > 0 && (
              <div className="print-breakdown-col">
                <div className="print-section-title">Activities by Samithi</div>
                <table className="print-table">
                  <tbody>
                    {breakdowns.samithi.map((s: any) => (
                      <tr key={s.name}>
                        <td>{s.name}</td>
                        <td style={{textAlign: 'right'}}>{s.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="page-break-before">
            <div className="print-section-title">Detailed Activities ({fullDetails.length} total)</div>
            <table className="print-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Samithi</th>
                  <th>Wing / Category</th>
                  <th>Activity Type</th>
                  <th>Beneficiaries</th>
                  <th>Sevadals</th>
                </tr>
              </thead>
              <tbody>
                {fullDetails.map((activity: any) => (
                  <tr key={activity.id}>
                    <td>
                      {activity.activity_date ? new Date(activity.activity_date).toLocaleDateString() : 'N/A'}
                    </td>
                    <td>{activity.samithi_name}</td>
                    <td>
                      {activity.wing_name}<br/>
                      <span style={{fontSize: '0.85em', color: '#555'}}>{activity.category_name}</span>
                    </td>
                    <td>{activity.activity_type_name}</td>
                    <td style={{textAlign: 'right'}}>{activity.total_beneficiaries}</td>
                    <td style={{textAlign: 'right'}}>{activity.total_sevadals}</td>
                  </tr>
                ))}
                {fullDetails.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{textAlign: 'center'}}>No activities found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
