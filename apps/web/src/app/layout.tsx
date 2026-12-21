import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { OnlineStatus } from "@/components/OnlineStatus";
import { SITE, meta } from "@/lib/pages";
import { THEME_SCRIPT } from "@/lib/theme";

// Geist (OFL), self-hosted from @fontsource-variable/geist (Latin). next/font adds an Arial fallback resized to
// Geist's metrics; the first paint uses that fallback and Geist follows (globals.css, fonts-ready), with no layout shift.
const geist = localFont({
  src: "../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  weight: "100 900", display: "swap", variable: "--font-geist", adjustFontFallback: "Arial",
  // Not preloaded: the text paints at once in the matched fallback, so the font is not on the critical path.
  preload: false,
});

export const metadata: Metadata = { ...meta("/"), metadataBase: new URL(SITE), manifest: "/manifest.webmanifest", icons: { icon: "/icon.svg" } };
export const viewport: Viewport = { themeColor: "#fbfaf8" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={geist.variable} suppressHydrationWarning>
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
