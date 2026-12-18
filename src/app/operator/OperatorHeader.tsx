"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Operator/admin pages have no navbar: Home (/operator) has big buttons, and every other page shows
// this slim bar with "← Home" and the page name, so nobody gets lost.
const SECTIONS: [string, string][] = [
  ["/operator/activities/new", "Add Activity"],
  ["/operator/activities", "Activities"],
  ["/operator/reports", "Reports"],
  ["/operator/statistics", "Statistics"],
  ["/operator/calendar", "Calendar"],
  ["/operator/samithis", "Samithi"],
  ["/operator/settings", "Settings"],
];

export default function OperatorHeader() {
  const path = usePathname() || "";
  if (path === "/operator") return null;
  const title = SECTIONS.find(([p]) => path === p || path.startsWith(p + "/"))?.[1] ?? "";
  return (
    <div className="bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center gap-3">
        <Link
          href="/operator"
          className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:border-maroon hover:text-maroon"
        >
          <span aria-hidden="true">←</span> Home
        </Link>
        {title && <span className="text-sm font-semibold text-gray-800 truncate">{title}</span>}
      </div>
    </div>
  );
}
