"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function OperatorNav() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const navLinks = [
    { href: "/operator", label: "Dashboard" },
    { href: "/operator/activities", label: "Activities" },
    { href: "/operator/reports", label: "Reports" },
    { href: "/operator/calendar", label: "Calendar" },
    { href: "/operator/settings", label: "Settings" },
  ];

  // Settings has sub-pages, so highlight it for anything under /operator/settings
  const isActive = (href: string) =>
    href === "/operator/settings" ? pathname.startsWith(href) : pathname === href;

  return (
    <>
      {/* Desktop Navigation */}
      <div className="hidden sm:-my-px sm:ml-6 sm:flex sm:space-x-8">
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`${
              isActive(link.href)
                ? "border-maroon text-gray-900"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
            } inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium`}
          >
            {link.label}
          </Link>
        ))}
      </div>

      {/* Mobile Hamburger Button */}
      <div className="-mr-2 flex items-center sm:hidden">
        <button
          onClick={() => setIsOpen(!isOpen)}
          type="button"
          className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-maroon"
          aria-expanded="false"
        >
          <span className="sr-only">Open main menu</span>
          {/* Icon when menu is closed. */}
          <svg
            className={`${isOpen ? "hidden" : "block"} h-6 w-6`}
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          {/* Icon when menu is open. */}
          <svg
            className={`${isOpen ? "block" : "hidden"} h-6 w-6`}
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Mobile Menu Panel */}
      <div className={`${isOpen ? "block" : "hidden"} sm:hidden absolute top-16 left-0 w-full bg-white shadow-lg border-b border-gray-200 z-20`}>
        <div className="pt-2 pb-3 space-y-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setIsOpen(false)}
              className={`${
                isActive(link.href)
                  ? "bg-red-50 border-maroon text-maroon"
                  : "border-transparent text-gray-500 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700"
              } block pl-3 pr-4 py-2 border-l-4 text-base font-medium`}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
