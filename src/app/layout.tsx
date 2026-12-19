import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Oswald, Syne } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: "CalibraShield — Deterministic Policy Intelligence",
  description:
    "Proof-first AI policy decision engine: pixel & metadata forensics, deterministic receipt math, custom B2B policy compiler, and auditable TypeScript verdicts.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c0c10",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${oswald.variable} ${syne.variable} min-h-screen bg-[#0c0c10] text-[#f5f5f7] antialiased selection:bg-[#d4ff00] selection:text-[#0c0c10]`}
      >
        {children}
      </body>
    </html>
  );
}
