import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ollie Coach",
  description: "Practice social situations before they happen in real life.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
