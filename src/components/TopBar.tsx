import { SessionUser } from "@/lib/auth";
import { logoutAction } from "@/app/actions";
import InstallAppButton from "./InstallAppButton";

export default function TopBar({ session }: { session: SessionUser }) {
  return (
    <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <div className="flex flex-col">
          <span className="font-semibold text-maroon text-sm leading-tight hidden sm:block">Sri Sathya Sai Seva Organisations — Coimbatore District</span>
          <span className="font-semibold text-maroon text-sm leading-tight sm:hidden">SSSSO Coimbatore</span>
          <span className="text-xs text-gray-500 capitalize">{session.name} • {session.role}</span>
        </div>
        <div className="flex items-center gap-4">
          <InstallAppButton />
          <form action={logoutAction}>
            <button 
              type="submit" 
              className="text-sm font-medium text-gray-600 hover:text-saffron transition-colors"
            >
              Logout
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
