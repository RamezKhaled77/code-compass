import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { AuthProvider } from "@/shared/components/auth/AuthProvider";
import { Toaster } from "@/shared/components/ui/sonner";

import "./globals.css";

export const metadata: Metadata = {
  title: "Code Compass",
  description: "Code Compass application",
  authors: [{ name: "Your Name" }],
  openGraph: {
    title: "Code Compass",
    description: "Code Compass application",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    site: "@your-twitter-handle",
  },
  icons: { icon: "/favicon.ico" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;700&display=swap"
        />
      </head>
      <body>
        <AuthProvider>{children}</AuthProvider>
        <Toaster />
      </body>
    </html>
  );
}
