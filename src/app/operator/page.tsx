import { requireSession } from "@/lib/auth";
import Link from "next/link";

export default function OperatorPage() {
  const session = requireSession();

  return (
    <div className="max-w-7xl mx-auto p-4 py-8 flex flex-col gap-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h1 className="text-2xl font-bold text-maroon mb-2">Operator Dashboard</h1>
        <p className="text-gray-600">Welcome back, {session.name} ({session.role}).</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800 mb-2">Administration</h2>
          <p className="text-sm text-gray-600 mb-4">Manage the system taxonomy including wings, categories, and activity types.</p>
          <Link href="/admin/taxonomy" className="text-saffron hover:text-[#de7c11] font-medium text-sm transition-colors">
            View Taxonomy &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
