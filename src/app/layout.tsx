// Root Application Layout — QuizNurse Design System
import "./globals.css";
import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { LeftSidebarProvider } from "@/lib/contexts/panel/layout/includes/sidebar/LeftSidebarContext";
import { RightSidebarProvider } from "@/lib/contexts/panel/layout/includes/sidebar/RightSidebarContext";
import { ThemeProvider } from "@/lib/contexts/panel/layout/theme/PanelThemeContext";
import { THEME_PREHYDRATION_SCRIPT } from "@/lib/theme/theme-storage";
import { AuthProvider } from "@/components/auth/auth-provider";
import { AiTutorProvider } from "@/components/ai-tutor/AiTutorContext";
import { PwaInstallProvider } from "@/components/pwa/PwaInstallProvider";
import { FeedbackProvider } from "@/lib/feedback/feedback-context";
import { AppInitializationSplash, RouteTransitionBar } from "@/components/shared/feedback";
import {
  QUIZNURSE_OG_IMAGE_URL,
  QUIZNURSE_ORG_NAME,
  QUIZNURSE_SITE_URL,
  buildOrganizationJsonLd,
  buildPriorityDestinationsItemListJsonLd,
  buildWebSiteJsonLd,
} from "@/lib/seo/quiznurse-seo";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-brand",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-ui",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#245558",
};

export const metadata: Metadata = {
  metadataBase: new URL(QUIZNURSE_SITE_URL),
  title: {
    default: "QuizNurse | RN & LPN Nursing Practice Exams and Exam Preparation",
    template: "%s | QuizNurse",
  },
  description:
    "Prepare for nursing school examinations with QuizNurse. Explore RN and LPN practice exams, ATI and HESI resources, nursing study guides, exit exam preparation, and structured learning tools.",
  applicationName: QUIZNURSE_ORG_NAME,
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/brand/quiznurse/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/quiznurse/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/brand/quiznurse/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/quiznurse/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/brand/quiznurse/favicon.ico", sizes: "any" },
    ],
    shortcut: "/brand/quiznurse/favicon.ico",
    apple: [
      { url: "/brand/quiznurse/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.json",
  openGraph: {
    title: "QuizNurse | RN & LPN Nursing Practice Exams and Exam Preparation",
    description:
      "Prepare for nursing school examinations with QuizNurse. Explore RN and LPN practice exams, ATI and HESI resources, nursing study guides, exit exam preparation, and structured learning tools.",
    url: QUIZNURSE_SITE_URL,
    siteName: QUIZNURSE_ORG_NAME,
    images: [
      {
        url: QUIZNURSE_OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: "QuizNurse | RN & LPN Nursing Practice Exams and Exam Preparation",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "QuizNurse | RN & LPN Nursing Practice Exams and Exam Preparation",
    description:
      "Prepare for nursing school examinations with QuizNurse. Explore RN and LPN practice exams, ATI and HESI resources, nursing study guides, exit exam preparation, and structured learning tools.",
    images: [QUIZNURSE_OG_IMAGE_URL],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const globalJsonLd = [
    buildOrganizationJsonLd(),
    buildWebSiteJsonLd(),
    buildPriorityDestinationsItemListJsonLd(),
  ];

  return (
    <html lang="en" suppressHydrationWarning className={`light ${plusJakartaSans.variable} ${inter.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_PREHYDRATION_SCRIPT }} />
      </head>
      <body className="antialiased bg-background text-foreground selection:bg-[#245558] selection:text-white transition-colors duration-200">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(globalJsonLd) }}
        />
        <ThemeProvider>
          <FeedbackProvider>
            <AuthProvider>
              <LeftSidebarProvider>
                <RightSidebarProvider>
                  <Suspense fallback={null}>
                    <RouteTransitionBar />
                  </Suspense>
                  <AppInitializationSplash />
                  <AiTutorProvider>
                    <PwaInstallProvider>{children}</PwaInstallProvider>
                  </AiTutorProvider>
                </RightSidebarProvider>
              </LeftSidebarProvider>
            </AuthProvider>
          </FeedbackProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
