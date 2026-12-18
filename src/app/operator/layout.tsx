import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import OperatorHeader from "./OperatorHeader";

// Operator and admin area. No navbar: Home (/operator) has big buttons to every section, and every
// other page shows a slim "← Home" bar (OperatorHeader). The app's TopBar (name, Logout) is above.
export default async function OperatorLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role === "convenor") redirect("/dashboard");

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <OperatorHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
