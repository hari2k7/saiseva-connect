"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

export default function CalendarClient({ initialActivities }: { initialActivities: any[] }) {
  const [currentDate, setCurrentDate] = useState<Date | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  useEffect(() => {
    setCurrentDate(new Date());
    setSelectedDate(new Date());
  }, []);

  if (!currentDate) {
    return <div className="p-8 text-center text-gray-500 animate-pulse">Loading calendar...</div>;
  }

  // Ensure current date stays cleanly at start of month for calendar rendering
  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sunday

  // Helper to format Date objects as 'YYYY-MM-DD' for comparison
  const formatYMD = (d: Date) => {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  // Group activities by date string
  const groupedByDate: Record<string, any[]> = {};
  initialActivities.forEach(act => {
    if (!act.activity_date) return;
    const dateStr = formatYMD(new Date(act.activity_date));
    if (!groupedByDate[dateStr]) {
      groupedByDate[dateStr] = [];
    }
    groupedByDate[dateStr].push(act);
  });

  const nextMonth = () => setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
  const prevMonth = () => setCurrentDate(new Date(currentYear, currentMonth - 1, 1));

  // Determine activities for selected date
  let selectedActivities: any[] = [];
  if (selectedDate) {
    selectedActivities = groupedByDate[formatYMD(selectedDate)] || [];
  }

  // Group selected activities by Samithi
  const selectedGroupedBySamithi: Record<string, any[]> = {};
  selectedActivities.forEach(act => {
    if (!selectedGroupedBySamithi[act.samithi_name]) {
      selectedGroupedBySamithi[act.samithi_name] = [];
    }
    selectedGroupedBySamithi[act.samithi_name].push(act);
  });

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Calendar Grid */}
      <div className="w-full lg:w-2/3 bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex justify-between items-center mb-6">
          <button onClick={prevMonth} className="px-4 py-2 border rounded hover:bg-gray-50 text-gray-700">
            &larr; Prev
          </button>
          <h2 className="text-xl font-semibold text-gray-800">
            {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
          </h2>
          <button onClick={nextMonth} className="px-4 py-2 border rounded hover:bg-gray-50 text-gray-700">
            Next &rarr;
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} className="text-center font-medium text-gray-500 text-sm py-2">
              {d}
            </div>
          ))}

          {/* Empty slots for start of month */}
          {Array.from({ length: firstDayOfMonth }).map((_, i) => (
            <div key={`empty-${i}`} className="h-24 bg-gray-50 rounded-lg border border-transparent"></div>
          ))}

          {/* Days of month */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const thisDate = new Date(currentYear, currentMonth, dayNum);
            const dateStr = formatYMD(thisDate);
            const activitiesCount = groupedByDate[dateStr]?.length || 0;
            const isSelected = selectedDate && formatYMD(selectedDate) === dateStr;
            const isToday = formatYMD(new Date()) === dateStr;

            return (
              <div 
                key={dayNum} 
                onClick={() => setSelectedDate(thisDate)}
                className={`h-24 p-2 rounded-lg border transition-colors cursor-pointer flex flex-col items-center justify-start ${
                  isSelected 
                    ? 'border-maroon bg-red-50' 
                    : 'border-gray-200 hover:border-maroon/50 hover:bg-gray-50'
                }`}
              >
                <div className={`text-sm font-medium w-8 h-8 flex items-center justify-center rounded-full ${isToday ? 'bg-maroon text-white' : 'text-gray-700'}`}>
                  {dayNum}
                </div>
                {activitiesCount > 0 && (
                  <div className="mt-auto mb-1">
                    <span className="inline-block px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full font-semibold">
                      {activitiesCount} {activitiesCount === 1 ? 'act' : 'acts'}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Date Details */}
      <div className="w-full lg:w-1/3 bg-white p-6 rounded-lg shadow-sm border border-gray-200 sticky top-20">
        <h3 className="text-lg font-semibold text-gray-900 border-b pb-2 mb-4">
          {selectedDate ? selectedDate.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'Select a date'}
        </h3>

        {selectedDate && selectedActivities.length === 0 ? (
          <p className="text-gray-500 italic">No submitted activities on this date.</p>
        ) : (
          <div className="space-y-6">
            {Object.keys(selectedGroupedBySamithi).map(samithiName => (
              <div key={samithiName}>
                <h4 className="font-semibold text-maroon mb-2">{samithiName}</h4>
                <ul className="space-y-3">
                  {selectedGroupedBySamithi[samithiName].map(act => (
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
