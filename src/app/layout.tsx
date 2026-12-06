import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const APP_BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://www.shaperadar.com";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#171717",
};

export const metadata: Metadata = {
  metadataBase: new URL(APP_BASE_URL),
  title: {
    default: "Shape Radar — Your Goals. Your Body. Your Plan.",
    template: "%s · Shape Radar"
  },
  description:
    "Personalized workout and nutrition planning for adults 18+. Automated double progression, 700+ exercises, and macro-aligned meal planning.",
  alternates: {
    canonical: "./"
  },
  openGraph: {
    type: "website",
    siteName: "Shape Radar",
    title: "Shape Radar — Personalized Workout & Nutrition OS",
    description:
      "Science-backed progressive overload training, injury-aware substitutions, and personalized meal plans built for home or gym.",
    url: APP_BASE_URL,
    images: [{ url: "/images/brand/icon-180.png", width: 180, height: 180, alt: "Shape Radar" }]
  },
  twitter: {
    card: "summary",
    title: "Shape Radar — Your Goals. Your Body. Your Plan.",
    description: "Personalized training & nutrition operating system with progressive overload."
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Shape Radar",
  },
  icons: {
    icon: "/images/brand/icon-32.png",
    apple: "/images/brand/icon-180.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`dark ${dmSans.variable} h-full`}>
      <body className="min-h-[100dvh] flex flex-col font-sans antialiased selection:bg-sr-brand selection:text-white">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
