import type { Metadata } from "next";
import "./globals.css";
import { BrandedIntro } from "@/components/ui/BrandedIntro";
import { PropNexaAssistant } from "@/components/ui/PropNexaAssistant";
import { CompareProvider } from "@/components/providers/CompareProvider";

// Offline-first system font variables
const geistSans = { variable: "font-sans" };
const geistMono = { variable: "font-mono" };

export const metadata: Metadata = {
  title: {
    default: "PropNexa — Intelligent Property Discovery & Document Analysis Platform",
    template: "%s | PropNexa",
  },
  description: "Next-generation property technology platform featuring multi-criteria decision-making (MCDM) recommendation matching, reverse property search, OCR document analysis, and conflict-free visit scheduling for customers, buyers, and property owners.",
  keywords: [
    "PropNexa",
    "PropTech",
    "MCDM Recommendation Engine",
    "Weighted Sum Model",
    "Property Discovery",
    "OCR Document Analysis",
    "Reverse Requirement Matching",
    "Real Estate Platform",
    "Chennai Real Estate",
    "Bangalore Real Estate",
  ],
  authors: [{ name: "PropNexa Tech" }],
  openGraph: {
    title: "PropNexa — Property + Next-Generation Technology",
    description: "Discover verified residential, commercial, and land properties with multi-criteria recommendation matching and evidence checks.",
    url: "https://propnexa.com",
    siteName: "PropNexa",
    locale: "en_IN",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased font-sans`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  var seen = false;
                  try { seen = window.sessionStorage && window.sessionStorage.getItem('propnexa_intro_seen') === '1'; } catch(e) {}
                  if (reduced || seen || window.location.pathname !== '/') {
                    document.documentElement.classList.add('intro-done');
                  } else {
                    document.documentElement.classList.add('intro-reduced');
                  }
                } catch(e) {
                  document.documentElement.classList.add('intro-done');
                }
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#FAFCFB] text-[#0F2D4A] antialiased">
        <BrandedIntro />
        <CompareProvider>
          <div id="app-content" className="flex-1 flex flex-col min-h-full">
            {children}
          </div>
          <PropNexaAssistant />
        </CompareProvider>
      </body>
    </html>
  );
}

