import { requireSession } from "@/lib/auth";
import { query } from "@/lib/db";
import ResetPasswordButton from "./ResetPasswordButton";

function formatLastLogin(d: Date | null): string {
  if (!d) return "Never";
  return new Date(d).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function LoginsPage() {
  const session = await requireSession();
  const canReset = session.role === "operator";

  const accounts = await query(
    `SELECT u.id, u.role, u.last_login_at, (u.password_hash IS NOT NULL) AS has_password,
            CASE WHEN u.role = 'convenor' THEN s.name ELSE u.name END AS label
       FROM users u
       LEFT JOIN samithis s ON s.id = u.samithi_id
      WHERE u.is_active = TRUE
      ORDER BY (u.role <> 'convenor'), label`
  );

  return (
    <div>
      <p className="text-sm text-gray-500 mb-6">
        {canReset
          ? "If a convenor forgets the password, reset it here. The new password is shown once; pass it on by phone. Phones still using the old password are signed out."
          : "Login accounts and when they were last used. Only the operator can reset passwords."}
      </p>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 divide-y divide-gray-200">
        {accounts.map((a: any) => (
          <div key={a.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <div className="sm:w-1/3">
              <div className="font-medium text-maroon">{a.label}</div>
              {a.role !== "convenor" && <div className="text-xs text-gray-400 capitalize">{a.role}</div>}
            </div>
            <div className="sm:w-1/3 text-sm text-gray-600">
              Last login: {formatLastLogin(a.last_login_at)}
              {!a.has_password && <span className="ml-2 text-red-600">(no password set)</span>}
            </div>
            <div className="sm:ml-auto">
              {canReset && a.role === "convenor" && <ResetPasswordButton userId={a.id} label={a.label} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
