import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Manrope, Unbounded } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { NavProgress } from "@/components/nav-progress";
import { NavWatchdog } from "@/components/nav-watchdog";
import { ScrollSleigh, SnowBackdrop } from "@/components/festive/christmas";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { siteUrl } from "@/lib/env";
import { isChristmasTheme } from "@/lib/theme";
import "./globals.css";

const unbounded = Unbounded({
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  variable: "--font-unbounded",
  display: "swap",
});
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Modulr: every module, inside out", template: "%s · Modulr" },
  description:
    "Animated explainers, short notes, formula sheets and important questions for every module of your engineering syllabus.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff4e2",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const festive = await isChristmasTheme();
  return (
    <html
      lang="en"
      className={`${unbounded.variable} ${manrope.variable} ${jetbrainsMono.variable}`}
    >
      <body className="isolate flex min-h-dvh flex-col">
        {festive ? <SnowBackdrop /> : null}
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-primary px-4 py-2 font-bold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <div
          aria-hidden="true"
          className={festive ? "scroll-progress festive" : "scroll-progress"}
        />
        {festive ? <ScrollSleigh /> : null}
        <NavWatchdog />
        {/* useSearchParams needs a Suspense boundary; the bar renders nothing until a click. */}
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <SiteHeader />
        <div id="main" className="flex flex-1 flex-col">
          {children}
        </div>
        <SiteFooter festive={festive} />
      </body>
    </html>
  );
}
