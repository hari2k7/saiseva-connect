import { requireSession } from "@/lib/auth";

export default function DashboardPage() {
  const session = requireSession();

  return (
    <div className="max-w-md mx-auto p-4 py-8">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h1 className="text-2xl font-bold text-maroon mb-2">Welcome, {session.name}</h1>
        <p className="text-gray-600 mb-6">You are logged in as a Convenor.</p>
        
        <div className="p-4 bg-orange-50 border border-orange-100 rounded-md">
          <p className="text-sm text-gray-700">
            Activity submission features will be available here soon.
          </p>
        </div>
      </div>
    </div>
  );
}
