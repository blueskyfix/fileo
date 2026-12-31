import type { Metadata } from "next";
import { Montserrat, Parisienne } from "next/font/google";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { buildPageMetadata } from "@/core/seo/metadata";
import { NewYearCard } from "@/features/new-year";
import type { AppLocale } from "@/i18n/routing";

const script = Parisienne({ variable: "--font-script", subsets: ["latin"], weight: "400" });
const cardFace = Montserrat({
  variable: "--font-card",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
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
    <Container className={`py-12 md:py-16 ${script.variable} ${cardFace.variable}`}>
      <NewYearCard />
    </Container>
  );
}
