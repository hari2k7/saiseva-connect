import "./globals.css";
import { getSession } from "@/lib/auth";
import TopBar from "@/components/TopBar";

import OfflineSync from "@/components/OfflineSync";
import { SPLASH_SCRIPT } from "@/lib/splash";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sri Sathya Sai Seva Organisations — Coimbatore District",
  description: "Manage activities, reports, and taxonomy for Sri Sathya Sai Seva Organisations",
  manifest: "/manifest.json",
  themeColor: "#f4901e",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  return (
    <html lang="en">
      <body className="text-gray-800 antialiased min-h-screen flex flex-col">
        {/* Blessing screen for the installed app; runs before the page paints (src/lib/splash.ts). */}
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} />
        <OfflineSync />
        {session && <TopBar session={session} />}
        <main className="flex-1 w-full">
          {children}
        </main>
        
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js');
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
