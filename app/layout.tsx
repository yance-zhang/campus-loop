/*
 * Name: Louis Lei
 * Date: December 7, 2026
 * Program: CampusLoop Root Layout
 *
 * Input: Child React pages or nested layouts passed via the children prop.
 * Processing: Configures Geist and Geist Mono Google fonts, sets global metadata for CampusLoop,
 * and wraps the application tree in a responsive full-height flex container with antialiasing.
 * Output: Returns the root HTML and body elements rendering the active page content.
 * This layout provides consistent typography and base styling across all CampusLoop routes.
 */
import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "CampusLoop | Campus Marketplace",
  description: "Buy, sell, and manage second-hand items across campus with Supabase Auth.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}