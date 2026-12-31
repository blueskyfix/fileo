import type { Metadata } from "next";
import localFont from "next/font/local";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { buildPageMetadata } from "@/core/seo/metadata";
import { NewYearCard } from "@/features/new-year";
import type { AppLocale } from "@/i18n/routing";

const script = localFont({
  src: "../../../fonts/parisienne-latin.woff2",
  variable: "--font-script",
  weight: "400",
});
const cardFace = localFont({
  src: "../../../fonts/montserrat-latin.woff2",
  variable: "--font-card",
  weight: "600 800",
});
const cardFaceExt = localFont({
  src: "../../../fonts/montserrat-latin-ext.woff2",
  variable: "--font-card-ext",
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

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as AppLocale, namespace: "NewYear" });

  return buildPageMetadata({
    locale,
    path: "/happy-new-year",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ogTitle: t("ogTitle"),
    ogImage: `/og-new-year-${locale}.jpg`,
  });
}

export default async function HappyNewYearPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale as AppLocale);

  return (
    <Container className={`py-6 md:py-16 ${script.variable} ${cardFace.variable} ${cardFaceExt.variable}`}>
      <NewYearCard />
    </Container>
  );
}
