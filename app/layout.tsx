import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kimi K2 Thinking Demo",
  description: "A demo app showcasing Kimi K2's extended reasoning and multi-tool capabilities",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
