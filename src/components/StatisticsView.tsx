import Link from "next/link";
import { FIELD_LABELS } from "@/lib/labels";
import { formatDate } from "@/lib/format";
import { monthLabel, Statistics, StatsPeriod } from "@/lib/statistics";

// Statistics page body, shared by the operator/admin page (all Samithis) and the convenor page (own Samithi).
// Plain links and a GET form, so it works without JavaScript and every view has its own URL.

type Option = { id: number; name: string };
type Props = {
  stats: Statistics;
  period: StatsPeriod;
  basePath: string;             // "/operator/statistics" or "/dashboard/statistics"
  detailsPath: string;          // "/operator/activities" or "/activities"
  wings: Option[];
  samithis?: Option[];          // operator only: Samithi filter
  chosen: { wing?: number | null; samithi?: number | null; sort?: string };
  forConvenor?: boolean;
};

const fmt = (v: number) => v.toLocaleString("en-IN");
const card = "bg-white p-4 rounded-lg shadow-sm border border-gray-200";
// Tighter on phones so 4 columns fit without sideways scrolling.
const th = "px-2 sm:px-3 py-2 text-left text-[11px] sm:text-xs font-semibold text-gray-600 uppercase sm:tracking-wider whitespace-nowrap";
const thNum = "px-2 sm:px-3 py-2 text-right text-[11px] sm:text-xs font-semibold text-gray-600 uppercase sm:tracking-wider whitespace-nowrap";
const td = "px-2 sm:px-3 py-2 text-[13px] sm:text-sm text-gray-800";
const tdNum = "px-2 sm:px-3 py-2 text-[13px] sm:text-sm text-gray-800 text-right tabular-nums";

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="px-4 py-3 border-b border-gray-200">
        <h2 className="font-semibold text-gray-900">{title}</h2>
        {note && <p className="text-xs text-gray-500 mt-0.5">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export default function StatisticsView({ stats, period, basePath, detailsPath, wings, samithis, chosen, forConvenor }: Props) {
  const q = (extra: Record<string, string | number | null | undefined>) => {
    const p = new URLSearchParams();
    const all = { p: period.key, start: period.key === "custom" ? period.start : undefined, end: period.key === "custom" ? period.end : undefined,
                  wing: chosen.wing ?? undefined, samithi: chosen.samithi ?? undefined, sort: chosen.sort, ...extra };
    for (const [k, v] of Object.entries(all)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
    return `${basePath}?${p.toString()}`;
  };
  const presets: [StatsPeriod["key"], string][] = [["month", "This month"], ["quarter", "This quarter"], ["fy", "This year"], ["lastfy", "Last year"]];
  const t = stats.totals;

  const sort = chosen.sort || "activities";
  const samithiRows = [...stats.samithis].sort((a, b) => {
    if (a.isDistrict !== b.isDistrict) return a.isDistrict ? -1 : 1;
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "beneficiaries") return b.beneficiaries - a.beneficiaries || a.name.localeCompare(b.name);
    if (sort === "last") return (a.lastDate ?? "").localeCompare(b.lastDate ?? "") || a.name.localeCompare(b.name); // longest without activity first
    return b.activities - a.activities || a.name.localeCompare(b.name);
  });
  const sortLink = (key: string, label: string, numeric = true) => (
    <th className={numeric ? thNum : th}>
      <Link href={q({ sort: key })} className={`hover:text-maroon ${sort === key ? "text-maroon underline" : ""}`}>{label}</Link>
    </th>
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Period and filters */}
      <div className={card}>
        <div className="flex flex-wrap gap-2">
          {presets.map(([key, label]) => (
            <Link key={key} href={q({ p: key, start: null, end: null })}
              className={`rounded-full px-3 py-1.5 text-sm font-medium border ${period.key === key ? "bg-maroon text-white border-maroon" : "bg-white text-gray-700 border-gray-300 hover:border-maroon"}`}>
              {label}
            </Link>
          ))}
        </div>
        <form method="get" action={basePath} className="mt-3 flex flex-wrap items-end gap-3 text-sm">
          <input type="hidden" name="p" value="custom" />
          <label className="flex flex-col gap-1"><span className="text-gray-600">From</span>
            <input type="date" name="start" defaultValue={period.start} className="rounded-md border border-gray-300 px-2 py-1.5" required /></label>
          <label className="flex flex-col gap-1"><span className="text-gray-600">To</span>
            <input type="date" name="end" defaultValue={period.end} className="rounded-md border border-gray-300 px-2 py-1.5" required /></label>
          <label className="flex flex-col gap-1"><span className="text-gray-600">Wing</span>
            <select name="wing" defaultValue={chosen.wing ?? ""} className="rounded-md border border-gray-300 px-2 py-1.5 bg-white">
              <option value="">All wings</option>
              {wings.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select></label>
          {samithis && (
            <label className="flex flex-col gap-1"><span className="text-gray-600">Samithi</span>
              <select name="samithi" defaultValue={chosen.samithi ?? ""} className="rounded-md border border-gray-300 px-2 py-1.5 bg-white max-w-[14rem]">
                <option value="">All Samithis</option>
                {samithis.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select></label>
          )}
          <button type="submit" className="rounded-md bg-maroon px-4 py-2 font-medium text-white hover:bg-red-900">Show</button>
        </form>
        <p className="mt-3 text-sm text-gray-700"><span className="font-semibold">{period.label}</span>
          {chosen.wing ? ` · ${wings.find((w) => w.id === chosen.wing)?.name ?? ""}` : ""}
          {chosen.samithi && samithis ? ` · ${samithis.find((s) => s.id === chosen.samithi)?.name ?? ""}` : ""}</p>
      </div>

      {forConvenor && t.drafts > 0 && (
        <Link href="/activities?status=draft" className="block rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100">
          You have <strong>{t.drafts}</strong> {t.drafts === 1 ? "draft" : "drafts"} not yet submitted. Drafts aren&apos;t counted here or seen by the district. Tap to open them.
        </Link>
      )}

      {/* Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={card}><p className="text-sm text-gray-500">Activities</p><p className="text-3xl font-semibold text-gray-900 mt-1">{fmt(t.activities)}</p></div>
        <div className={card}><p className="text-sm text-gray-500">{FIELD_LABELS.total_beneficiaries}</p><p className="text-3xl font-semibold text-gray-900 mt-1">{fmt(t.beneficiaries)}</p>
          <p className="text-xs text-gray-500 mt-1">Male {fmt(t.male)} · Female {fmt(t.female)} · Children {fmt(t.children)}</p></div>
        <div className={card}><p className="text-sm text-gray-500">{FIELD_LABELS.total_sevadals}</p><p className="text-3xl font-semibold text-gray-900 mt-1">{fmt(t.sevadals)}</p>
          <p className="text-xs text-gray-500 mt-1">Male {fmt(t.maleSevadals)} · Female {fmt(t.femaleSevadals)}</p></div>
        <div className={card}><p className="text-sm text-gray-500">Activity hours</p><p className="text-3xl font-semibold text-gray-900 mt-1">{t.activityHours.toLocaleString("en-IN", { maximumFractionDigits: 1 })}</p>
          <p className="text-xs text-gray-500 mt-1">Total length of activities, from {fmt(t.timedActivities)} of {fmt(t.activities)} with start and end time</p></div>
      </div>

      {/* By wing */}
      <Section title="By wing">
        <div className="overflow-x-auto"><table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50"><tr><th className={th}>Wing</th><th className={thNum}>Activities</th><th className={thNum}>Beneficiaries</th><th className={thNum}>Sevadals</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {stats.byWing.map((w) => <tr key={w.name}><td className={td}>{w.name}</td><td className={tdNum}>{fmt(w.activities)}</td><td className={tdNum}>{fmt(w.beneficiaries)}</td><td className={tdNum}>{fmt(w.sevadals)}</td></tr>)}
          </tbody></table></div>
      </Section>

      {/* Samithis (operator/admin) */}
      {!forConvenor && samithiRows.length > 0 && (
        <Section title="Samithis" note={`Months reported counts months with at least one activity (of ${stats.monthsInPeriod} so far in this period). Highlighted: no activity in this period. Tap a heading to sort.`}>
          <div className="overflow-x-auto"><table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50"><tr>
              {sortLink("name", "Samithi", false)}{sortLink("activities", "Activities")}{sortLink("beneficiaries", "Beneficiaries")}
              <th className={thNum}>Sevadals</th><th className={thNum}>Months reported</th>{sortLink("last", "Last activity", false)}
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {samithiRows.map((s) => (
                <tr key={s.id} className={s.activities === 0 && !s.isDistrict ? "bg-amber-50" : ""}>
                  <td className={td}><Link href={`/operator/samithis/${s.id}`} className="text-maroon hover:underline">{s.name}</Link></td>
                  <td className={tdNum}>{fmt(s.activities)}</td><td className={tdNum}>{fmt(s.beneficiaries)}</td><td className={tdNum}>{fmt(s.sevadals)}</td>
                  <td className={tdNum}>{s.isDistrict ? "—" : `${s.monthsReported} of ${stats.monthsInPeriod}`}</td>
                  <td className={`${td} whitespace-nowrap`}>{s.lastDate ? formatDate(s.lastDate) : <span className="text-amber-800">None in period</span>}</td>
                </tr>
              ))}
            </tbody></table></div>
        </Section>
      )}

      {/* Month by month */}
      <Section title="Month by month" note={stats.monthly.some((m) => m.activities === 0) ? "Highlighted: months with no activity." : undefined}>
        <div className="overflow-x-auto"><table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50"><tr><th className={th}>Month</th><th className={thNum}>Activities</th><th className={thNum}>Beneficiaries</th><th className={thNum}>Sevadals</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {stats.monthly.map((m) => (
              <tr key={m.month} className={m.activities === 0 ? "bg-amber-50" : ""}>
                <td className={`${td} whitespace-nowrap`}>{monthLabel(m.month)}{m.activities === 0 && <span className="hidden sm:inline ml-2 text-xs text-amber-800">No activity</span>}</td>
                <td className={tdNum}>{fmt(m.activities)}</td><td className={tdNum}>{fmt(m.beneficiaries)}</td><td className={tdNum}>{fmt(m.sevadals)}</td>
              </tr>
            ))}
          </tbody></table></div>
      </Section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top activity types */}
        <Section title="Top activity types">
          {stats.topTypes.length === 0 ? <p className="px-4 py-3 text-sm text-gray-500">No activities in this period.</p> : (
            <div className="overflow-x-auto"><table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50"><tr><th className={th}>Activity type</th><th className={thNum}>Activities</th><th className={thNum}>Beneficiaries</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {stats.topTypes.map((r) => (
                  <tr key={`${r.category}-${r.name}`}><td className={td}>{r.name}{r.category !== r.name && <span className="block text-xs text-gray-500">{r.category}</span>}</td>
                    <td className={tdNum}>{fmt(r.activities)}</td><td className={tdNum}>{fmt(r.beneficiaries)}</td></tr>
                ))}
              </tbody></table></div>
          )}
        </Section>

        {/* Service impact */}
        <Section title="Service impact" note="Totals of the number fields filled in for camps (e.g. tests, ECGs, surgeries).">
          {stats.impact.length === 0 ? <p className="px-4 py-3 text-sm text-gray-500">None in this period.</p> : (
            <ul className="divide-y divide-gray-100">
              {stats.impact.map((r) => (
                <li key={r.label} className="px-4 py-2 flex items-center justify-between gap-3 text-sm">
                  <span className="text-gray-800">{r.label}<span className="block text-xs text-gray-500">from {fmt(r.activities)} {r.activities === 1 ? "activity" : "activities"}</span></span>
                  <span className="font-semibold tabular-nums">{fmt(r.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      {stats.otherNames.length > 0 && (
        <Section title={'"Other" activities'} note={"Names typed under the \"Other\" category. Ones that keep coming up can be added as proper categories in Settings → Categories."}>
          <ul className="divide-y divide-gray-100">
            {stats.otherNames.map((o) => (
              <li key={o.name} className="px-4 py-2 flex items-center justify-between gap-3 text-sm"><span>{o.name}</span><span className="font-semibold tabular-nums">{fmt(o.activities)}</span></li>
            ))}
          </ul>
        </Section>
      )}

      {/* Data checks */}
      <Section title="Data checks" note="Entries that may be incomplete. Tap one to open it.">
        <ul className="divide-y divide-gray-100">
          {stats.checks.map((c) => (
            <li key={c.key} className="px-4 py-3 text-sm">
              <details>
                <summary className="flex items-center justify-between gap-3 cursor-pointer list-none">
                  <span className="text-gray-800">{c.label}</span>
                  <span className={`font-semibold tabular-nums ${c.count ? "text-amber-800" : "text-green-700"}`}>{fmt(c.count)}</span>
                </summary>
                {c.examples.length > 0 && (
                  <ul className="mt-2 space-y-1 pl-2">
                    {c.examples.map((e) => (
                      <li key={e.id}><Link href={`${detailsPath}/${e.id}`} className="text-maroon hover:underline">{formatDate(e.date)} · {e.samithi} · {e.type}</Link></li>
                    ))}
                    {c.count > c.examples.length && <li className="text-xs text-gray-500">…and {fmt(c.count - c.examples.length)} more</li>}
                  </ul>
                )}
              </details>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
