import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Oswald } from "next/font/google";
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
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "CalibraShield — Deterministic Policy Intelligence",
  description:
    "Petrol-teal policy decision platform: isolated AI extraction, deep receipt & PDF forensics, deterministic TypeScript verification, and B2B policy management.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#041017",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${oswald.variable} min-h-screen bg-[#041017] text-[#f3f1ea] antialiased selection:bg-[#4ca3bd] selection:text-[#041017]`}
      >
        {children}
      </body>
    </html>
  );
}
