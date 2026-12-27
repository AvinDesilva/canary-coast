import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-fraunces-face",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta-face",
});

export const viewport: Viewport = {
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Canary Coast — Harris County Housing Safety Scores",
  description:
    "A map-based web app overlaying Harris County housing listings with environmental safety scores derived from cancer prevalence and flood zone risk.",
  openGraph: {
    title: "Canary Coast",
    description:
      "Harris County housing listings overlaid with FEMA flood zone classifications and Harris County cancer incidence data.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${jakarta.variable}`}>
      <body className="antialiased">
        {children}
        <footer className="fixed bottom-0 left-0 z-20 p-2" style={{ fontSize: "9px" }}>
          <Link
            href="/info"
            className="text-alice-blue/30 hover:text-alice-blue/60 underline transition-colors"
          >
            More Info
          </Link>
        </footer>
      </body>
    </html>
  );
}
