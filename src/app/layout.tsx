import "./globals.css";
import { getSession } from "@/lib/auth";
import TopBar from "@/components/TopBar";

export const metadata = {
  title: "SaiSeva Connect",
  description: "Activity management and reporting platform for SSSSO Coimbatore District",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = getSession();

  return (
    <html lang="en">
      <body className="text-gray-800 antialiased min-h-screen flex flex-col">
        {session && <TopBar session={session} />}
        <main className="flex-1 w-full">
          {children}
        </main>
      </body>
    </html>
  );
}
