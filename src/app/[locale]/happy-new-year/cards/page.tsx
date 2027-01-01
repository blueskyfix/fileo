import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { buildPageMetadata } from "@/core/seo/metadata";
import { NewYearCardList } from "@/features/new-year/card-list";
import type { AppLocale } from "@/i18n/routing";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as AppLocale, namespace: "NewYearList" });

  return buildPageMetadata({
    locale,
    path: "/happy-new-year/cards",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ogImage: `/og-new-year-${locale}.jpg`,
  });
}

export default async function NewYearCardsPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale as AppLocale);
  const t = await getTranslations("NewYearList");

  return (
    <Container className="py-6 md:py-16">
      <h1 className="text-4xl font-bold leading-tight text-foreground md:text-5xl">{t("title")}</h1>
      <p className="mb-8 mt-4 max-w-2xl text-lg text-foreground-muted">{t("subtitle")}</p>
      <NewYearCardList />
    </Container>
  );
}
