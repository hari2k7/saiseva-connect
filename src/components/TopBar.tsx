import { SessionUser } from "@/lib/auth";
import InstallAppButton from "./InstallAppButton";
import LogoutButton from "./LogoutButton";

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
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
