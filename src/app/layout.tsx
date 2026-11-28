import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope, Noto_Nastaliq_Urdu } from "next/font/google";
import { Suspense } from "react";
import { OfflineBanner, ServiceWorkerRegister } from "@/components/pwa/pwa-parts";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["opsz", "SOFT", "WONK"],
  style: ["normal", "italic"],
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const nastaliq = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  variable: "--font-nastaliq",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "WrapUp: Your world. Your news. Your WrapUp.",
    template: "%s · WrapUp",
  },
  description:
    "WrapUp is a personalized digital newspaper. Choose your interests, region and language, and read a daily edition made around you, with every story linked to its original publishers.",
  applicationName: "WrapUp",
  appleWebApp: { capable: true, title: "WrapUp", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#fffbef",
};

// Marks the document as JS-enabled before first paint so intro elements can
// start hidden without a flash (see `[data-intro]` in globals.css).
const jsFlag = "document.documentElement.classList.add('js')";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${manrope.variable} ${nastaliq.variable}`}
      // Lets Next.js turn smooth scrolling off during route changes.
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: jsFlag }} />
      </head>
      <body className="min-h-dvh text-ink">
        <OfflineBanner />
        {children}
        <Suspense fallback={null}>
          <ServiceWorkerRegister />
        </Suspense>
      </body>
    </html>
  );
}
