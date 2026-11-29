import { query } from "@/lib/db";
import WingChart from "./WingChart";
import { FIELD_LABELS } from "@/lib/labels";
import { todayIST } from "@/lib/validate";
import { fyLabel, fyRange, fyStartYear, FyPeriod } from "@/lib/fiscal";

export default async function OperatorPage() {
  // 1. Total Samithis
  const samithisResult = await query(`SELECT COUNT(*) as count FROM samithis WHERE is_active = true AND NOT is_district`);
  const totalSamithis = parseInt(samithisResult[0]?.count || "0", 10);

  // 2. Activity Counts (All-time, Month, Quarter, Year)
  // Only submitted activities? The spec doesn't specify, but usually we only count 'submitted' activities.
  // Periods use India's date and the Organisation year (April to March), not the server's
  // UTC date or the calendar year. FY quarters: Q1 Apr-Jun, Q2 Jul-Sep, Q3 Oct-Dec, Q4 Jan-Mar.
  const today = todayIST();
  const fy = fyStartYear(today);
  const month = today.slice(0, 7);
  const quarter = (["Q1", "Q2", "Q3", "Q4"] as FyPeriod[])
    .map((q) => fyRange(fy, q, today))
    .find((r) => r.start <= today && today <= r.end)!;
  const year = fyRange(fy, "FY", today);
  const activitiesResult = await query(
    `SELECT
       COUNT(*) as all_time,
       COUNT(*) FILTER (WHERE to_char(activity_date, 'YYYY-MM') = $1) as this_month,
       COUNT(*) FILTER (WHERE activity_date BETWEEN $2::date AND $3::date) as this_quarter,
       COUNT(*) FILTER (WHERE activity_date BETWEEN $4::date AND $5::date) as this_year
     FROM activities
     WHERE status = 'submitted'`,
    [month, quarter.start, quarter.end, year.start, year.end]
  );
  const fyName = fyLabel(fy);
  
  const stats = activitiesResult[0] || { all_time: 0, this_month: 0, this_quarter: 0, this_year: 0 };

  // 3. Participants, Beneficiaries, Sevadals
  // Beneficiaries is explicitly defined as the sum of male, female, and children participants.
  const peopleResult = await query(`
    SELECT 
      COALESCE(SUM(male_participants), 0) as male_p,
      COALESCE(SUM(female_participants), 0) as female_p,
      COALESCE(SUM(children_participants), 0) as children_p,
      COALESCE(SUM(male_sevadals), 0) as male_s,
      COALESCE(SUM(female_sevadals), 0) as female_s
    FROM activities
    WHERE status = 'submitted'
  `);
  
  const pData = peopleResult[0] || { male_p: 0, female_p: 0, children_p: 0, male_s: 0, female_s: 0 };
  const totalParticipants = parseInt(pData.male_p) + parseInt(pData.female_p) + parseInt(pData.children_p);
  const totalBeneficiaries = totalParticipants; // As requested, Beneficiaries = total participants
  const totalSevadals = parseInt(pData.male_s) + parseInt(pData.female_s);

  // 4. Wing-wise breakdown
  const wingsResult = await query(`
    SELECT w.name, COUNT(a.id) as count
    FROM wings w
    LEFT JOIN activities a ON a.wing_id = w.id AND a.status = 'submitted'
    WHERE w.is_active = true
    GROUP BY w.id, w.name
    ORDER BY w.sort_order
  `);

  const wingData = wingsResult.map((w: any) => ({
    name: w.name,
    count: parseInt(w.count, 10)
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-maroon">District Dashboard</h1>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">Total Samithis</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{totalSamithis}</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">{FIELD_LABELS.total_beneficiaries}</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{totalBeneficiaries}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">{FIELD_LABELS.total_sevadals}</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{totalSevadals}</p>
        </div>
      </div>

      {/* Activity Stats & Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Activity Timeframes */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 flex flex-col justify-center space-y-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-2 border-b pb-2">Activities Overview</h2>
          
          <div className="flex justify-between items-center">
            <span className="text-gray-600">This Month</span>
            <span className="text-xl font-medium text-gray-900">{stats.this_month}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-600">This Quarter</span>
            <span className="text-xl font-medium text-gray-900">{stats.this_quarter}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-600">This Year <span className="text-xs text-gray-400">({fyName})</span></span>
            <span className="text-xl font-medium text-gray-900">{stats.this_year}</span>
          </div>
          <div className="flex justify-between items-center pt-4 border-t border-gray-100">
            <span className="text-gray-800 font-medium">All Time</span>
            <span className="text-2xl font-bold text-maroon">{stats.all_time}</span>
          </div>
        </div>

        {/* Wing Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Activities by Wing</h2>
          <WingChart data={wingData} />
        </div>
      </div>
      
    </div>
  );
}
