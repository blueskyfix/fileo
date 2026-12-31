import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import "../globals.css";
import { siteConfig } from "@/core/config/site";
import { analyticsConfig } from "@/core/config/analytics";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

// Polices dans le projet : la mise en ligne ne dépend plus de Google Fonts.
// Les fichiers « -ext » (Ł, Ŋ, Ɛ...) ne sont téléchargés que si la page contient ces lettres.
const inter = localFont({
  src: "../../fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "400 700",
});
const interExt = localFont({
  src: "../../fonts/inter-latin-ext.woff2",
  variable: "--font-inter-ext",
  weight: "400 700",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

// Police des titres : donne a FileoPDF une voix propre, Inter reste pour le texte.
const displayFace = localFont({
  src: "../../fonts/bricolage-grotesque-latin.woff2",
  variable: "--font-display-face",
  weight: "600 800",
});
const displayFaceExt = localFont({
  src: "../../fonts/bricolage-grotesque-latin-ext.woff2",
  variable: "--font-display-face-ext",
  weight: "600 800",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

const skipLinkLabel: Record<AppLocale, string> = {
  fr: "Aller au contenu",
  en: "Skip to content",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

const localizedDefaults: Record<AppLocale, { title: string; description: string; ogAlt: string }> = {
  fr: {
    title: `${siteConfig.name} | Outils PDF rapides et sécurisés`,
    description: siteConfig.description,
    ogAlt: `${siteConfig.name} — Traitez vos PDF et images sensibles directement dans votre navigateur`,
  },
  en: {
    title: `${siteConfig.name} | Fast, secure PDF tools`,
    description:
      "Merge, split, and convert your documents for free. PDFs and images are processed in your browser, never uploaded to a server.",
    ogAlt: `${siteConfig.name} — Process your sensitive PDFs and images right in your browser`,
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const appLocale = locale as AppLocale;
  const defaults = localizedDefaults[appLocale] ?? localizedDefaults.fr;

  return {
    title: {
      default: defaults.title,
      template: "%s",
    },
    description: defaults.description,
    metadataBase: new URL(siteConfig.url),
    manifest: `/manifest-${locale}.webmanifest`,
    appleWebApp: { capable: true, title: siteConfig.name },
    openGraph: {
      title: siteConfig.name,
      description: defaults.description,
      url: `${siteConfig.url}/${locale}`,
      siteName: siteConfig.name,
      images: [
        {
          url: siteConfig.ogImage,
          width: 1200,
          height: 630,
          alt: defaults.ogAlt,
        },
      ],
      locale: appLocale === "en" ? "en_US" : "fr_FR",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: siteConfig.name,
      description: defaults.description,
      images: [siteConfig.ogImage],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale as AppLocale);

  const messages = await getMessages();
  const isProd = process.env.NODE_ENV === "production";

  return (
    <html
      lang={locale}
      className={`${inter.variable} ${interExt.variable} ${displayFace.variable} ${displayFaceExt.variable}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only z-50 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          {skipLinkLabel[locale as AppLocale]}
        </a>
        <NextIntlClientProvider messages={messages}>
          {isProd && analyticsConfig.umamiWebsiteId && (
            <Script
              defer
              src="https://cloud.umami.is/script.js"
              data-website-id={analyticsConfig.umamiWebsiteId}
              strategy="lazyOnload"
            />
          )}
          {isProd && (
            <Script
              src="https://analytics.ahrefs.com/analytics.js"
              data-key="sHtLKUZNI+80zGPJZ/Lb9A"
              strategy="lazyOnload"
            />
          )}
          <Navbar />
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            {children}
          </main>
          <Footer />
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}