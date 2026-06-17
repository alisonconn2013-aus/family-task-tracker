import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Family Task Tracker",
  description: "Shared to-dos for the whole family",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
