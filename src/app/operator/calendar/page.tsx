import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { redirect } from "next/navigation";
import CalendarClient from "./CalendarClient";

export default async function OperatorCalendarPage() {
  const session = await requireSession();
  
  if (session.role === "convenor") {
    redirect("/dashboard");
  }

  // Fetch all submitted activities for the calendar
  const activities = await query(`
    SELECT 
      a.id,
      a.activity_date,
      a.location_name,
      s.name AS samithi_name,
      w.name AS wing_name,
      t.name AS activity_type_name
    FROM activities a
    JOIN samithis s ON a.samithi_id = s.id
    JOIN wings w ON a.wing_id = w.id
    JOIN activity_types t ON a.activity_type_id = t.id
    WHERE a.status = 'submitted'
    ORDER BY a.activity_date DESC
  `);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center mb-2">
        <h1 className="text-2xl font-bold text-maroon">Activity Calendar</h1>
      </div>
      
      <CalendarClient initialActivities={activities} />
    </div>
  );
}
