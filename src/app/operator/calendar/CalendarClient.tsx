"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type CalendarActivity = {
  id: number;
  activity_date: string; // YYYY-MM-DD
  location_name: string | null;
  samithi_name: string;
  wing_name: string;
  activity_type_name: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

// month: "YYYY-MM" (the month shown); today: "YYYY-MM-DD" in IST. Dates are plain strings
// end to end, so the browser's time zone can never shift an activity to another day.
export default function CalendarClient({
  month,
  today,
  activities,
}: {
  month: string;
  today: string;
  activities: CalendarActivity[];
}) {
  const router = useRouter();
  const [year, monthNum] = month.split("-").map(Number); // monthNum: 1-12
  const [selectedDate, setSelectedDate] = useState<string>(today.startsWith(month) ? today : `${month}-01`);

  const daysInMonth = new Date(year, monthNum, 0).getDate();
  const firstDayOfMonth = new Date(year, monthNum - 1, 1).getDay(); // 0 is Sunday
  const monthLabel = new Date(year, monthNum - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });

  const groupedByDate: Record<string, CalendarActivity[]> = {};
  for (const act of activities) {
    (groupedByDate[act.activity_date] ??= []).push(act);
  }

  const goMonth = (delta: number) => {
    const d = new Date(year, monthNum - 1 + delta, 1);
    router.push(`/operator/calendar?month=${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  };

  const selectedActivities = groupedByDate[selectedDate] || [];
  const selectedGroupedBySamithi: Record<string, CalendarActivity[]> = {};
  for (const act of selectedActivities) {
    (selectedGroupedBySamithi[act.samithi_name] ??= []).push(act);
  }

  const [sy, sm, sd] = selectedDate.split("-").map(Number);
  const selectedLabel = new Date(sy, sm - 1, sd).toLocaleDateString("en-IN", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Calendar Grid */}
      <div className="w-full lg:w-2/3 bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex justify-between items-center mb-6">
          <button onClick={() => goMonth(-1)} className="px-4 py-2 border rounded hover:bg-gray-50 text-gray-700">
            &larr; Prev
          </button>
          <h2 className="text-xl font-semibold text-gray-800">{monthLabel}</h2>
          <button onClick={() => goMonth(1)} className="px-4 py-2 border rounded hover:bg-gray-50 text-gray-700">
            Next &rarr;
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="text-center font-medium text-gray-500 text-xs sm:text-sm py-2">
              {d}
            </div>
          ))}

          {/* Empty slots for start of month */}
          {Array.from({ length: firstDayOfMonth }).map((_, i) => (
            <div key={`empty-${i}`} className="h-16 sm:h-24 bg-gray-50 rounded-lg border border-transparent"></div>
          ))}

          {/* Days of month */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const dateStr = `${month}-${pad(dayNum)}`;
            const activitiesCount = groupedByDate[dateStr]?.length || 0;
            const isSelected = selectedDate === dateStr;
            const isToday = today === dateStr;

            return (
              <button
                type="button"
                key={dayNum}
                onClick={() => setSelectedDate(dateStr)}
                className={`h-16 sm:h-24 p-1 sm:p-2 rounded-lg border transition-colors flex flex-col items-center justify-start ${
                  isSelected
                    ? "border-maroon bg-red-50"
                    : "border-gray-200 hover:border-maroon/50 hover:bg-gray-50"
                }`}
              >
                <span className={`text-sm font-medium w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-full ${isToday ? "bg-maroon text-white" : "text-gray-700"}`}>
                  {dayNum}
                </span>
                {activitiesCount > 0 && (
                  <span className="mt-auto mb-1 inline-block px-1.5 sm:px-2 py-0.5 sm:py-1 bg-green-100 text-green-800 text-xs rounded-full font-semibold">
                    {activitiesCount}
                    <span className="hidden sm:inline"> {activitiesCount === 1 ? "act" : "acts"}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Date Details */}
      <div className="w-full lg:w-1/3 bg-white p-6 rounded-lg shadow-sm border border-gray-200 lg:sticky lg:top-20">
        <h3 className="text-lg font-semibold text-gray-900 border-b pb-2 mb-4">{selectedLabel}</h3>

        {selectedActivities.length === 0 ? (
          <p className="text-gray-500 italic">No submitted activities on this date.</p>
        ) : (
          <div className="space-y-6">
            {Object.keys(selectedGroupedBySamithi).map((samithiName) => (
              <div key={samithiName}>
                <h4 className="font-semibold text-maroon mb-2">{samithiName}</h4>
                <ul className="space-y-3">
                  {selectedGroupedBySamithi[samithiName].map((act) => (
                    <li key={act.id} className="text-sm bg-gray-50 p-3 rounded border border-gray-100">
                      <Link href={`/operator/activities/${act.id}`} className="font-medium text-gray-900 hover:text-maroon hover:underline block">
                        {act.activity_type_name}
                      </Link>
                      <div className="text-gray-500 mt-1">
                        {act.wing_name}
                        {act.location_name && ` • ${act.location_name}`}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
