import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { redirect } from "next/navigation";
import { todayIST } from "@/lib/validate";
import CalendarClient from "./CalendarClient";

export default async function OperatorCalendarPage({
  searchParams,
}: {
  searchParams: { month?: string };
}) {
  const session = await requireSession();

  if (session.role === "convenor") {
    redirect("/dashboard");
  }

  // One month at a time (?month=YYYY-MM), so the page stays small however many activities exist.
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(searchParams.month ?? "")
    ? (searchParams.month as string)
    : todayIST().slice(0, 7);

  const activities = await query(
    `SELECT
       a.id,
       to_char(a.activity_date, 'YYYY-MM-DD') AS activity_date,
       a.location_name,
       s.name AS samithi_name,
       w.name AS wing_name,
       t.name AS activity_type_name
     FROM activities a
     JOIN samithis s ON a.samithi_id = s.id
     JOIN wings w ON a.wing_id = w.id
     JOIN activity_types t ON a.activity_type_id = t.id
     WHERE a.status = 'submitted'
       AND a.activity_date >= to_date($1, 'YYYY-MM')
       AND a.activity_date <  to_date($1, 'YYYY-MM') + INTERVAL '1 month'
     ORDER BY a.activity_date, s.name`,
    [month]
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center mb-2">
        <h1 className="text-2xl font-bold text-maroon">Activity Calendar</h1>
      </div>

      <CalendarClient key={month} month={month} today={todayIST()} activities={activities} />
    </div>
  );
}
