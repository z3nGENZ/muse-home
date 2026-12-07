import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "MUSE HOME",
  description: "Personal server management dashboard",
  viewport: "width=device-width, initial-scale=1",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-navy-950 font-sans antialiased">{children}</body>
    </html>
  );
}
