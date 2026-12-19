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
    "Petrol-teal editorial policy decision platform: isolated LLM extraction, multimodal receipt & PDF forensics, deterministic TypeScript verification, and B2B policy management.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a2a38",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${oswald.variable} min-h-screen bg-[#e7e6e2] text-[#071e28] antialiased selection:bg-[#1e6077] selection:text-white`}
      >
        {children}
      </body>
    </html>
  );
}
