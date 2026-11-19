"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SETTINGS_TABS } from "./tabs";

export default function SettingsTabs() {
  const pathname = usePathname();

  return (
    <div className="border-b border-gray-200 mb-6 overflow-x-auto">
      <nav className="-mb-px flex space-x-6" aria-label="Settings sections">
        {SETTINGS_TABS.map((tab) => {
          const active = pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`${
                active
                  ? "border-maroon text-maroon"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              } whitespace-nowrap py-2 px-1 border-b-2 text-sm font-medium`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
