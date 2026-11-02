import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { BrandedIntro } from "@/components/ui/BrandedIntro";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "PropNexa — Smart Property Management & Verified Listings",
    template: "%s | PropNexa",
  },
  description: "Next-generation property technology platform featuring multi-criteria decision-making (MCDM) recommendation matching, evidence-backed title moderation, and remote property management for owners, NRIs, tenants, and buyers.",
  keywords: [
    "PropNexa",
    "PropTech",
    "MCDM Recommendation Engine",
    "Weighted Sum Model",
    "Verified Properties",
    "Title Evidence Moderation",
    "Reverse Requirement Matching",
    "NRI Property Management",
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
                  if (reduced) {
                    document.documentElement.classList.add('intro-reduced');
                  }
                  document.documentElement.classList.add('intro-pending');
                } catch(e) {
                  document.documentElement.classList.add('intro-pending');
                }
              })();
            `,
          }}
        />
        <noscript>
          <style>{`
            html.intro-pending #app-content { opacity: 1 !important; visibility: visible !important; pointer-events: auto !important; }
            html.intro-pending #branded-intro-container { display: none !important; }
          `}</style>
        </noscript>
      </head>
      <body className="min-h-full flex flex-col bg-[#FAFCFB] text-[#0F2D4A] antialiased">
        <BrandedIntro />
        <div id="app-content" className="flex-1 flex flex-col min-h-full">
          {children}
        </div>
      </body>
    </html>
  );
}

