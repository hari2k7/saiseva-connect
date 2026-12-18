import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { FIELD_LABELS } from "@/lib/labels";
import { todayIST } from "@/lib/validate";

// Operator / admin Home: greeting, this month's numbers and big buttons to every section (there is no navbar).

function greeting(): string {
  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

const ROLE_LABEL: Record<string, string> = { operator: "District Office", admin: "Administrator" };

type Tile = { href: string; label: string; hint: string; icon: string; operatorOnly?: boolean; primary?: boolean };
// Simple outline icons (24x24 paths).
const TILES: Tile[] = [
  { href: "/operator/activities", label: "Activities", hint: "Search and open all submitted activities", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/operator/activities/new", label: "Add Activity", hint: "Add an activity for a Samithi or the district", icon: "M12 5v14M5 12h14", operatorOnly: true, primary: true },
  { href: "/operator/reports", label: "Reports", hint: "Official PDF and Excel for any period", icon: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" },
  { href: "/operator/statistics", label: "Statistics", hint: "Totals, Samithi table, month by month", icon: "M5 20V10M12 20V4M19 20v-7" },
  { href: "/operator/calendar", label: "Calendar", hint: "Activities day by day", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/operator/settings", label: "Settings", hint: "Samithis, convenors, logins, categories", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4" },
];

export default async function OperatorHome() {
  const session = await requireSession();
  const month = todayIST().slice(0, 7);

  const [totals] = await query(
    `SELECT COUNT(*)::int AS activities,
            COALESCE(SUM(COALESCE(male_participants,0) + COALESCE(female_participants,0) + COALESCE(children_participants,0)), 0)::int AS beneficiaries,
            COALESCE(SUM(COALESCE(male_sevadals,0) + COALESCE(female_sevadals,0)), 0)::int AS sevadals
       FROM activities
      WHERE status = 'submitted' AND to_char(activity_date, 'YYYY-MM') = $1`,
    [month]
  );


  const tiles = TILES.filter((t) => !t.operatorOnly || session.role === "operator");
  const cards: [string, number][] = [
    ["Activities", totals?.activities ?? 0],
    [FIELD_LABELS.total_beneficiaries, totals?.beneficiaries ?? 0],
    [FIELD_LABELS.total_sevadals, totals?.sevadals ?? 0],
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-maroon">{greeting()}, {session.name}</h1>
        <p className="text-sm text-gray-500 mt-1">{ROLE_LABEL[session.role] ?? session.role}</p>
      </div>

      <section aria-labelledby="month-heading">
        <h2 id="month-heading" className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">This month</h2>
        <div className="grid grid-cols-3 gap-3">
          {cards.map(([label, value]) => (
            <div key={label} className="bg-white p-3 sm:p-5 rounded-lg shadow-sm border border-gray-200 border-t-4 border-t-maroon">
              <p className="text-xs sm:text-sm text-gray-500">{label}</p>
              <p className="mt-1 text-2xl sm:text-3xl font-semibold text-gray-900">{value.toLocaleString("en-IN")}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Sections" className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {tiles.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`group rounded-xl border p-4 sm:p-5 shadow-sm transition-all hover:shadow-md flex flex-col gap-2 min-h-[110px] ${
              t.primary ? "bg-maroon border-maroon text-white" : "bg-white border-gray-200 hover:border-maroon"
            }`}
          >
            <svg viewBox="0 0 24 24" className={`w-7 h-7 ${t.primary ? "text-white" : "text-maroon"}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={t.icon} />
            </svg>
            <span className={`text-base sm:text-lg font-semibold ${t.primary ? "text-white" : "text-gray-900 group-hover:text-maroon"}`}>{t.label}</span>
            <span className={`text-xs sm:text-sm hidden sm:block ${t.primary ? "text-red-100" : "text-gray-500"}`}>{t.hint}</span>
          </Link>
        ))}
      </section>

    </div>
  );
}
