import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "./landing.css";
import "./landing-v2.css";
import "./landing-wl.css";
import { BRAND, BRAND_PAGE_TITLE } from "@/lib/brand";

export const metadata: Metadata = {
  title: BRAND_PAGE_TITLE,
  applicationName: BRAND.name,
  description: BRAND.description,
  icons: { icon: BRAND.favicon, shortcut: BRAND.favicon, apple: BRAND.favicon },
  openGraph: {
    title: BRAND_PAGE_TITLE,
    description: BRAND.description,
    url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    siteName: BRAND.name,
    images: [{ url: BRAND.logo, width: 1254, height: 1254, type: "image/webp", alt: `${BRAND.name} logo` }],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: BRAND_PAGE_TITLE,
    description: BRAND.description,
    images: [BRAND.logo],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#060814",
  colorScheme: "dark",
};

export default function LandingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      {children}
    </>
  );
}
