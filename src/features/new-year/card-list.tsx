"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import { trackEvent } from "@/core/config/analytics";
import { CardFields } from "./components/card-fields";
import { primaryButtonClass, secondaryButtonClass } from "./lib/button-classes";
import { cardFromHash, cardToHash, greetingYear, secondsUntilOpen, type Card } from "./lib/card";
import { clearDraftColor, draftColor } from "./lib/draft-color";
import { cardPalette } from "./lib/draw-card";

/** Le lien contient toute la carte : c'est la seule chose à garder. */
interface SavedCard {
  hash: string;
  copied: boolean;
}

function readCards(key: string): SavedCard[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored
      .filter((item) => typeof item?.hash === "string" && cardFromHash(item.hash, ""))
      .map((item) => ({ hash: item.hash, copied: item.copied === true }));
  } catch {
    return [];
  }
}

/** Plusieurs cartes à la suite, gardées sur l'appareil, avec un lien à copier pour chacune. */
export function NewYearCardList() {
  const t = useTranslations("NewYearList");
  const defaultMessage = useTranslations("NewYear")("defaultMessage");
  const locale = useLocale();
  // Une liste par langue : le message par défaut, absent du lien, dépend de la langue.
  const storageKey = `new-year-cards-${locale}`;
  const toRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [card, setCard] = useState<Card>({ to: "", from: "", message: defaultMessage, openYear: 0, color: null });
  const [cards, setCards] = useState<SavedCard[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    function restore() {
      const saved = readCards(storageKey);
      const from = cardFromHash(saved[0]?.hash ?? "", "")?.from ?? "";
      const now = new Date();
      const year = greetingYear(now);
      const color = draftColor();
      setCards(saved);
      setCard((current) => ({ ...current, from, color, openYear: secondsUntilOpen(year, now) ? year : 0 }));
    }
    restore();
  }, [storageKey]);

  function save(next: SavedCard[], message: string) {
    setCards(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStatus(message);
    } catch {
      setStatus(t("notStored"));
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    const hash = cardToHash(card, defaultMessage);
    // Aucun prénom ni message dans la mesure ; une carte déjà dans la liste ne compte pas deux fois.
    if (!cards.some((item) => item.hash === hash)) trackEvent("card_saved");
    save(
      [{ hash, copied: false }, ...cards.filter((item) => item.hash !== hash)],
      t("saved", { name: card.to.trim() }),
    );
    // Le message repart à zéro, pour ne pas envoyer à l'un les mots écrits pour l'autre.
    clearDraftColor();
    setCard({ ...card, to: "", message: defaultMessage, color: draftColor() });
    toRef.current?.focus();
  }

  async function copy(hash: string, link: string, name: string) {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      setStatus(t("copyFailed"));
      return;
    }
    trackEvent("card_shared", { origin: "list" });
    save(
      cards.map((item) => (item.hash === hash ? { ...item, copied: true } : item)),
      t("copied", { name }),
    );
  }

  function remove(hash: string, name: string) {
    if (!window.confirm(t("confirmDelete", { name }))) return;
    save(cards.filter((item) => item.hash !== hash), t("deleted", { name }));
    headingRef.current?.focus();
  }

  return (
    <div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:items-start">
      <form onSubmit={add}>
        <div className="flex flex-col gap-5">
          <CardFields
            card={card}
            onChange={(patch) => setCard((previous) => ({ ...previous, ...patch }))}
            toRef={toRef}
          />
        </div>
        <button type="submit" className={`mt-8 ${primaryButtonClass}`}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("save")}
        </button>
        <p role="status" className="mt-3 min-h-5 text-sm text-foreground-muted">
          {status}
        </p>
      </form>

      <section>
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-foreground focus:outline-none">
          {t("listTitle", { count: cards.length })}
        </h2>
        <p className="mt-2 text-sm text-foreground-muted">{cards.length ? t("storedHere") : t("empty")}</p>
        <ul className="mt-4 flex flex-col gap-3">
          {cards.map(({ hash, copied }) => {
            const saved = cardFromHash(hash, defaultMessage);
            if (!saved) return null;
            const palette = cardPalette(saved);
            const link = `${window.location.origin}/${locale}/happy-new-year${hash}`;
            return (
              <li key={hash} className="rounded-xl border border-border bg-elevated p-4">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: palette.night }}
                  >
                    <span className="h-4 w-4 rounded-sm" style={{ backgroundColor: palette.light }} />
                  </span>
                  <p className="min-w-0 text-lg font-bold text-foreground [overflow-wrap:anywhere]">{saved.to}</p>
                </div>
                {saved.message && (
                  <p className="mt-1 line-clamp-2 text-sm text-foreground-muted [overflow-wrap:anywhere]">
                    {saved.message}
                  </p>
                )}
                <p className="mt-2 select-all truncate text-sm text-foreground-muted">{link}</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    className={copied ? secondaryButtonClass : primaryButtonClass}
                    aria-label={t("copyFor", { name: saved.to })}
                    onClick={() => copy(hash, link, saved.to)}
                  >
                    {copied ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    {copied ? t("copyAgain") : t("copy")}
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-foreground-muted transition-colors hover:text-foreground"
                    aria-label={t("deleteFor", { name: saved.to })}
                    onClick={() => remove(hash, saved.to)}
                  >
                    <Trash2 className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
