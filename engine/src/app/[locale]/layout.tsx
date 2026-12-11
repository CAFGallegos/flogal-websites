import type { Viewport } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#050A12" };

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  // Every page is rendered per request: the host picks the company and the CSP nonce changes.
  await connection();
  const { locale } = await params;

  return (
    <html lang={locale === "es" ? "es" : "en"}>
      <head>
        <link rel="preload" href="/shared/fonts/Satoshi-Bold.otf" as="font" type="font/otf" crossOrigin="anonymous" />
        <link rel="preload" href="/shared/fonts/Satoshi-Regular.otf" as="font" type="font/otf" crossOrigin="anonymous" />
        {/* The wordmark and the text-page titles are 900 on every page: preloaded so they do not swap in late and shift the page. */}
        <link rel="preload" href="/shared/fonts/Satoshi-Black.otf" as="font" type="font/otf" crossOrigin="anonymous" />
        {/* Order matters (docs/design-standard.md 8.1): glass.css is last. */}
        <link rel="stylesheet" href="/shared/css/tokens.css" />
        <link rel="stylesheet" href="/shared/css/flogalhq-shell.css" />
        <link rel="stylesheet" href="/templates/trucking-company-v1.css" />
        <link rel="stylesheet" href="/theme.css" />
        <link rel="stylesheet" href="/shared/css/glass.css" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body>{children}</body>
    </html>
  );
}
