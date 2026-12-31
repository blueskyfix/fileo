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

  const guides = [
    { title: t("nowTitle"), steps: [t("now1"), t("now2"), t("now3")], note: t("nowNote") },
    { title: t("planTitle"), steps: [t("plan1"), t("plan2"), t("plan3")], note: t("planNote") },
  ];

  return (
    <Container className="py-6 md:py-16">
      <h1 className="text-4xl font-bold leading-tight text-foreground md:text-5xl">{t("title")}</h1>
      <p className="mt-4 max-w-2xl text-lg text-foreground-muted">{t("subtitle")}</p>
      <a
        href="#midnight"
        className="mb-6 mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary underline"
      >
        {t("guideLink")}
      </a>

      <NewYearCardList />

      <section id="midnight" className="mt-14 scroll-mt-24">
        <h2 className="text-3xl font-bold text-foreground">{t("guideTitle")}</h2>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          {guides.map(({ title, steps, note }) => (
            <div key={title}>
              <h3 className="text-xl font-bold text-foreground">{title}</h3>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-base text-foreground">
                {steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="mt-3 text-sm text-foreground-muted">{note}</p>
            </div>
          ))}
        </div>
      </section>
    </Container>
  );
}
