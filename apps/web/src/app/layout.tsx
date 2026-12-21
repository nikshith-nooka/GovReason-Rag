import type { Metadata, Viewport } from "next";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { OnlineStatus } from "@/components/OnlineStatus";
import { SITE, meta } from "@/lib/pages";
import { THEME_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = { ...meta("/"), metadataBase: new URL(SITE), manifest: "/manifest.webmanifest", icons: { icon: "/icon.svg" } };
export const viewport: Viewport = { themeColor: "#f7f7f5" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        <OnlineStatus />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
