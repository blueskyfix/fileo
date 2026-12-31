"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { Download, Reply, Share2, Sparkles } from "lucide-react";
import { InstallApp } from "@/components/pwa/install-app";
import { sanitizeFilename } from "@/core/utils/sanitize-filename";
import {
  cardFromHash,
  cardToHash,
  greetingYear,
  MAX_MESSAGE,
  MAX_NAME,
  type Card,
} from "./lib/card";
import { CARD_HEIGHT, CARD_WIDTH, drawCard } from "./lib/draw-card";
import { drawOpening, OPENING_SECONDS } from "./lib/draw-opening";

const fieldClass =
  "mt-1.5 w-full rounded-lg border border-border bg-elevated px-3 py-2.5 text-base text-foreground";
const secondaryButtonClass =
  "inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-elevated px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-unelevated";
const primaryButtonClass =
  "inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover";

/** create : formulaire. Carte reçue : sealed (à ouvrir), opening (animation), open. */
type Phase = "create" | "sealed" | "opening" | "open";

/** `text` : les caractères à dessiner, pour charger aussi les lettres hors latin de base. */
async function loadAssets(canvas: HTMLCanvasElement, text: string) {
  const style = getComputedStyle(canvas);
  const scriptFont = style.getPropertyValue("--font-script").trim() || "cursive";
  const textFont = style.getPropertyValue("--font-card").trim() || "sans-serif";
  const logo = new Image();
  logo.src = "/logos/logo.png";
  await Promise.all([
    logo.decode(),
    // Une police absente ne doit pas empêcher la carte de s'afficher.
    ...[`400 40px ${scriptFont}`, ...[600, 700, 800].map((weight) => `${weight} 40px ${textFont}`)].map(
      (font) => document.fonts.load(font, text).catch(() => []),
    ),
  ]);
  return { logo, scriptFont, textFont };
}

export function NewYearCard() {
  const t = useTranslations("NewYear");
  const tInstall = useTranslations("Install");
  const defaultMessage = t("defaultMessage");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [card, setCard] = useState<Card>({ to: "", from: "", message: defaultMessage });
  const [phase, setPhase] = useState<Phase>("create");
  const [status, setStatus] = useState("");

  useEffect(() => {
    function openFromLink() {
      const received = cardFromHash(window.location.hash, defaultMessage);
      if (!received) return;
      setCard(received);
      setPhase("sealed");
      // Les scripts d'analyse lisent l'URL complète : on retire les prénoms et le message.
      window.history.replaceState(null, "", window.location.pathname);
    }
    openFromLink();
    window.addEventListener("hashchange", openFromLink);
    return () => window.removeEventListener("hashchange", openFromLink);
  }, [defaultMessage]);

  const to = card.to.trim();
  const toLabel = t("toLabelOnCard");
  const fromLine = card.from.trim() ? t("fromLine", { name: card.from.trim() }) : "";
  const title = t("cardTitle");

  useEffect(() => {
    let isStale = false;
    let frame = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const year = greetingYear(new Date());
    const text = { toLabel, to, title, year, message: card.message.trim(), from: fromLine };
    loadAssets(canvas, `${Object.values(text).join("")}“”fileopdf.com`)
      .then((assets) => {
        const ctx = canvas.getContext("2d");
        if (isStale || !ctx) return;
        const finish = () => {
          drawCard(ctx, text, assets);
          setPhase((current) => (current === "opening" ? "open" : current));
        };
        if (phase !== "opening" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          finish();
          return;
        }
        const start = performance.now();
        const play = () => {
          const seconds = (performance.now() - start) / 1000;
          if (seconds >= OPENING_SECONDS) {
            finish();
            return;
          }
          drawOpening(ctx, seconds, text, assets);
          frame = requestAnimationFrame(play);
        };
        play();
      })
      .catch(() => {
        if (isStale) return;
        setPhase((current) => (current === "opening" ? "open" : current));
        setStatus(t("error"));
      });
    return () => {
      isStale = true;
      cancelAnimationFrame(frame);
    };
  }, [phase, card.message, to, toLabel, fromLine, title, t]);

  function update(patch: Partial<Card>) {
    setCard((previous) => ({ ...previous, ...patch }));
    setStatus("");
  }

  async function download() {
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current!.toBlob(resolve, "image/png"),
      );
      if (!blob) throw new Error("Canvas export failed");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = sanitizeFilename(`${t("filename")} ${card.to}`, {
        fallback: t("filename"),
        extension: "png",
      });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setStatus(t("error"));
    }
  }

  async function share() {
    const url = `${window.location.origin}${window.location.pathname}${cardToHash(card, defaultMessage)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus(t("linkCopied"));
    } catch {
      setStatus(url);
    }
  }

  function open() {
    setPhase("opening");
    canvasRef.current?.focus();
  }

  /** Le destinataire devient l'expéditeur : son prénom est déjà connu. */
  function startOwn(to: string) {
    // Le titre change de place entre les deux vues : il doit exister avant de recevoir le focus.
    flushSync(() => {
      setCard({ to, from: card.to, message: defaultMessage });
      setPhase("create");
      setStatus("");
    });
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }

  const cardView = (
    <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-xl border border-border shadow-md">
      <canvas
        ref={canvasRef}
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        role="img"
        tabIndex={-1}
        aria-hidden={phase === "sealed"}
        aria-label={[to && `${toLabel} ${to}`, title, card.message, fromLine].filter(Boolean).join(". ")}
        className="block h-auto w-full focus:outline-none"
      />
      {phase === "sealed" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-8 bg-foreground p-8 text-center">
          <p className="break-words font-display text-3xl font-bold leading-tight text-white [overflow-wrap:anywhere]">
            {card.to && `${card.to}, `}
            {card.from ? t("sealedFrom", { name: card.from }) : t("sealed")}
          </p>
          <button type="button" className={primaryButtonClass} onClick={open}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {t("open")}
          </button>
        </div>
      )}
    </div>
  );
  const statusLine = (
    <p role="status" className="mt-3 min-h-5 break-all text-sm text-foreground-muted">
      {status}
    </p>
  );
  const headingClass = "font-bold leading-tight text-foreground focus:outline-none";

  if (phase !== "create") {
    const hiddenUntilOpen = phase === "open" ? "" : "invisible";
    return (
      <div className="mx-auto max-w-md">
        <h1 ref={headingRef} tabIndex={-1} className={`text-3xl md:text-4xl ${headingClass}`}>
          {t("receivedTitle")}
        </h1>
        <div className={`mb-5 mt-3 flex items-center justify-between gap-3 ${hiddenUntilOpen}`}>
          <p className="text-base text-foreground-muted">{t("receivedSubtitle")}</p>
          <button type="button" className={`shrink-0 ${secondaryButtonClass}`} onClick={download}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {t("downloadImage")}
          </button>
        </div>

        {cardView}

        <div className={hiddenUntilOpen}>
          {card.from && (
            <button
              type="button"
              className={`mt-5 w-full justify-center ${primaryButtonClass}`}
              onClick={() => startOwn(card.from)}
            >
              <Reply className="h-4 w-4" aria-hidden="true" />
              {t("reply", { name: card.from })}
            </button>
          )}
          {statusLine}

          <h2 className="mt-6 text-2xl font-bold text-foreground">{t("shareTitle")}</h2>
          <button
            type="button"
            className={`mt-3 w-full justify-center ${card.from ? secondaryButtonClass : primaryButtonClass}`}
            onClick={() => startOwn("")}
          >
            {t("createOwn")}
          </button>

          <InstallApp>
            <h2 className="mt-10 text-2xl font-bold text-foreground">{tInstall("title")}</h2>
            <p className="mb-4 mt-2 text-base text-foreground-muted">{tInstall("text")}</p>
          </InstallApp>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10 md:grid-cols-2 md:items-start">
      <div>
        <h1 ref={headingRef} tabIndex={-1} className={`text-4xl md:text-5xl ${headingClass}`}>
          {t("title")}
        </h1>
        <p className="mt-4 text-lg text-foreground-muted">{t("subtitle")}</p>

        <div className="mt-8 flex flex-col gap-5">
          <label className="text-sm font-medium text-foreground">
            {t("toLabel")}
            <input
              className={fieldClass}
              value={card.to}
              maxLength={MAX_NAME}
              autoComplete="off"
              onChange={(event) => update({ to: event.target.value })}
            />
          </label>
          <label className="text-sm font-medium text-foreground">
            {t("messageLabel")}
            <textarea
              className={fieldClass}
              rows={3}
              value={card.message}
              maxLength={MAX_MESSAGE}
              onChange={(event) => update({ message: event.target.value })}
            />
          </label>
          <label className="text-sm font-medium text-foreground">
            {t("fromLabel")}
            <input
              className={fieldClass}
              value={card.from}
              maxLength={MAX_NAME}
              autoComplete="name"
              onChange={(event) => update({ from: event.target.value })}
            />
          </label>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" className={primaryButtonClass} onClick={share}>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {t("share")}
          </button>
          <button type="button" className={secondaryButtonClass} onClick={download}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {t("downloadImage")}
          </button>
        </div>
        {statusLine}
      </div>

      {cardView}
    </div>
  );
}
