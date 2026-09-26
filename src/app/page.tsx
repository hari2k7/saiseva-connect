import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { loginAction } from "./actions";
import InstallAppButton from "@/components/InstallAppButton";

export default function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const session = getSession();

  if (session) {
    if (session.role === "convenor") {
      redirect("/dashboard");
    } else {
      redirect("/operator");
    }
  }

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
          <div className="bg-red-50 text-red-700 p-3 rounded-md mb-4 text-sm border border-red-200">
            Invalid username or password.
          </div>
        )}

        <form action={loginAction} className="space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
              Username
            </label>
            <input
              type="text"
              id="username"
              name="username"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-saffron focus:border-transparent"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-saffron focus:border-transparent"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-saffron text-white font-semibold py-2 px-4 rounded-md hover:bg-orange-500 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-saffron"
          >
            Sign In
          </button>
        </form>

        <div className="mt-6 flex justify-center">
          <InstallAppButton />
        </div>
      </div>
    </div>
  );
}
