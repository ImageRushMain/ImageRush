import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "../styles/globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "ImageRush - High-Performance Marketing Studio",
  description: "Create premium graphics, motion banners, and visual assets with our GPU-accelerated editor canvas.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_MARKETING_URL || (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "https://imagerush.com")),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${plusJakartaSans.className} bg-[#09090b] text-[#f5f5f5] antialiased`}>
        {/* Skip to Content for WCAG Accessibility Standards */}
        <a 
          href="#main-content" 
          id="skip-to-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-white focus:text-black focus:border focus:border-neutral-primary focus:rounded-md"
        >
          Skip to content
        </a>
        <main id="main-content" tabIndex={-1} className="outline-none">
          {children}
        </main>
      </body>
    </html>
  );
}
