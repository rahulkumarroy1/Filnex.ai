import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from '@vercel/analytics/next';
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Filnex — Find Your Next Movie",
  description: "Discover your next favorite movie with personalized recommendations, trailers, ratings, OTT availability, and dubbed language support.",
  keywords: "movie recommendations, Filnex, mood2movie, Rotten Tomatoes ratings, IMDb, where to stream, Netflix, Next.js movie app, dubbed support",
  authors: [{ name: "Filnex Team" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
  }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-[#020204] text-slate-100 flex flex-col no-scrollbar" suppressHydrationWarning>
        {children}
        <Analytics />
      </body>
    </html>
  );
}


