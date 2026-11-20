import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { redirect } from "next/navigation";
import InstallAppButton from "@/components/InstallAppButton";
import LoginForm, { LoginAccount } from "./LoginForm";
import { logError } from "@/lib/errors";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string; account?: string };
}) {
  const session = await getSession();

  if (session) {
    if (session.role === "convenor") {
      redirect("/dashboard");
    } else {
      redirect("/operator");
    }
  }

  let accounts: LoginAccount[] = [];
  let loadFailed = false;
  try {
    accounts = await query<LoginAccount>(
      `SELECT u.id,
              CASE WHEN u.role = 'convenor' THEN s.name ELSE u.name END AS label,
              u.role
         FROM users u
         LEFT JOIN samithis s ON s.id = u.samithi_id
        WHERE u.is_active = TRUE
          AND (u.role <> 'convenor' OR s.is_active = TRUE)
        ORDER BY (u.role <> 'convenor'), label`
    );
  } catch (error) {
    await logError("LoginPage accounts", error);
    loadFailed = true;
  }

  const failedAccount = accounts.find((a) => String(a.id) === searchParams.account);

  return (
    <div className="max-w-xl mx-auto p-4 flex flex-col justify-center min-h-[calc(100vh-3.5rem)]">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="text-center mb-6">
          <img
            src="/icon.png"
            alt="Sri Sathya Sai Seva Organisations Logo"
            className="w-24 h-24 mx-auto mb-4 object-contain"
          />

          <h1 className="text-xl sm:text-2xl font-bold text-maroon">
            <span className="whitespace-nowrap">
              Sri Sathya Sai Seva Organisations
            </span>
            <br />
            Coimbatore District
          </h1>

          <p className="text-gray-500 mt-1">Please sign in to continue</p>
        </div>

        {searchParams.error === "invalid" && (
          <div className="bg-red-50 text-red-700 p-3 rounded-md mb-4 text-sm border border-red-200" role="alert">
            Wrong password{failedAccount ? ` for ${failedAccount.label}` : ""}. Please check with the District Operator.
          </div>
        )}
        {(searchParams.error === "server" || loadFailed) && (
          <div className="bg-red-50 text-red-700 p-3 rounded-md mb-4 text-sm border border-red-200" role="alert">
            Could not reach the server. Please try again in a minute.
          </div>
        )}

        <LoginForm accounts={accounts} initialAccountId={failedAccount ? String(failedAccount.id) : ""} />

        <div className="mt-6 flex justify-center">
          <InstallAppButton />
        </div>
      </div>
    </div>
  );
}
