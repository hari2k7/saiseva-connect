import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import OperatorNav from "./OperatorNav";

export default async function OperatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/");
  }

  if (session.role === "convenor") {
    redirect("/dashboard");
  }

  // Operators and Admins allowed
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex space-x-8">
              <div className="flex-shrink-0 flex items-center">
                <span className="text-xl font-bold text-maroon">Operator Tools</span>
              </div>
              <OperatorNav />
            </div>
            <div className="flex items-center">
              <Link 
                href="/dashboard"
                className="text-sm font-medium text-gray-500 hover:text-gray-700 mr-4"
              >
                Back to App
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}
