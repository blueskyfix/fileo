import type { Ref } from "react";
import { useTranslations } from "next-intl";
import { greetingYear, MAX_MESSAGE, MAX_NAME, secondsUntilOpen, type Card } from "../lib/card";
import { useNow } from "../lib/use-now";

const fieldClass =
  "mt-1.5 w-full rounded-lg border border-border bg-elevated px-3 py-2.5 text-base text-foreground";

interface CardFieldsProps {
  card: Card;
  onChange: (patch: Partial<Card>) => void;
  /** Fourni par la liste de cartes, où le prénom est obligatoire. */
  toRef?: Ref<HTMLInputElement>;
}

export function CardFields({ card, onChange, toRef }: CardFieldsProps) {
  const t = useTranslations("NewYear");
  return (
    <>
      <label className="text-sm font-medium text-foreground">
        {t("toLabel")}
        <input
          className={fieldClass}
          value={card.to}
          maxLength={MAX_NAME}
          autoComplete="off"
          ref={toRef}
          required={toRef !== undefined}
          pattern=".*\S.*"
          onChange={(event) => onChange({ to: event.target.value })}
        />
      </label>
      <label className="text-sm font-medium text-foreground">
        {t("messageLabel")}
        <textarea
          className={fieldClass}
          rows={3}
          value={card.message}
          maxLength={MAX_MESSAGE}
          onChange={(event) => onChange({ message: event.target.value })}
        />
      </label>
      <label className="text-sm font-medium text-foreground">
        {t("fromLabel")}
        <input
          className={fieldClass}
          value={card.from}
          maxLength={MAX_NAME}
          autoComplete="name"
          onChange={(event) => onChange({ from: event.target.value })}
        />
      </label>
      <MidnightOption openYear={card.openYear} onChange={(openYear) => onChange({ openYear })} />
    </>
  );
}

/** Proposé seulement quand le 1er janvier souhaité est encore à venir. */
function MidnightOption({ openYear, onChange }: { openYear: number; onChange: (openYear: number) => void }) {
  const t = useTranslations("NewYear");
  const now = useNow();
  if (!now || !secondsUntilOpen(greetingYear(now), now)) return null;
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm font-medium text-foreground">
      <input
        type="checkbox"
        className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
        checked={openYear > 0}
        onChange={(event) => onChange(event.target.checked ? greetingYear(now) : 0)}
      />
      <span>
        {t("midnightLabel")}
        <span className="mt-1 block font-normal text-foreground-muted">{t("midnightHint")}</span>
      </span>
    </label>
  );
}
