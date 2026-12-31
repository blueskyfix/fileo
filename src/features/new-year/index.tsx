"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { ArrowLeft, Download, Reply, Share2, Sparkles } from "lucide-react";
import { InstallApp, useInstallMode } from "@/components/pwa/install-app";
import { trackEvent } from "@/core/config/analytics";
import { sanitizeFilename } from "@/core/utils/sanitize-filename";
import {
  cardFromHash,
  cardToHash,
  formatCountdown,
  greetingYear,
  MAX_MESSAGE,
  MAX_NAME,
  secondsUntilOpen,
  type Card,
} from "./lib/card";
import { BLUE_PALETTE, CARD_HEIGHT, CARD_WIDTH, drawCard, surprisePalette } from "./lib/draw-card";
import { drawOpening, OPENING_SECONDS } from "./lib/draw-opening";
import { scheduleFireworks } from "./lib/fireworks-sound";

const fieldClass =
  "mt-1.5 w-full rounded-lg border border-border bg-elevated px-3 py-2.5 text-base text-foreground";
const secondaryButtonClass =
  "inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-elevated px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-unelevated";
const primaryButtonClass =
  "inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover";

/** Carte verrouillée reçue : l'URL est nettoyée, elle doit survivre à un rechargement avant minuit. */
const PENDING_KEY = "new-year-card";

function pendingHash(action: "read" | "clear" | { save: string }): string {
  try {
    if (action === "read") return sessionStorage.getItem(PENDING_KEY) ?? "";
    if (action === "clear") sessionStorage.removeItem(PENDING_KEY);
    else sessionStorage.setItem(PENDING_KEY, action.save);
  } catch {
    // Stockage bloqué : le lien reçu permet toujours de revenir.
  }
  return "";
}

function subscribeToClock(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

/** null au rendu serveur, qui ne connaît pas l'heure du téléphone. */
function useNow(): Date | null {
  const seconds = useSyncExternalStore(
    subscribeToClock,
    () => Math.floor(Date.now() / 1000),
    () => 0,
  );
  return seconds ? new Date(seconds * 1000) : null;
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

/** Bouton d'ouverture, remplacé par un compte à rebours tant que la carte est verrouillée. */
function OpenCard({ openYear, onOpen, onCreate }: { openYear: number; onOpen: () => void; onCreate: () => void }) {
  const t = useTranslations("NewYear");
  const now = useNow();
  const seconds = now ? secondsUntilOpen(openYear, now) : 0;
  if (!seconds) {
    return (
      <button type="button" className={primaryButtonClass} onClick={onOpen}>
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        {t("open")}
      </button>
    );
  }
  return (
    <>
      <div className="text-white">
        <p className="text-base">{t("opensIn")}</p>
        <p role="timer" className="mt-1 text-5xl font-bold tabular-nums">
          {formatCountdown(seconds)}
        </p>
        <p className="mt-3 text-sm">{t("comeBack")}</p>
      </div>
      <button type="button" className={secondaryButtonClass} onClick={onCreate}>
        {t("createOwn")}
      </button>
    </>
  );
}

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
  const audioRef = useRef<AudioContext | null>(null);
  const installDialogRef = useRef<HTMLDialogElement>(null);
  const installMode = useInstallMode();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [card, setCard] = useState<Card>({ to: "", from: "", message: defaultMessage, openYear: 0 });
  const [phase, setPhase] = useState<Phase>("create");
  /** Carte reçue, gardée pour y revenir depuis le formulaire. */
  const [received, setReceived] = useState<Card | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    function openFromLink(hash: string) {
      const linkedCard = cardFromHash(hash, defaultMessage);
      if (!linkedCard) return false;
      if (secondsUntilOpen(linkedCard.openYear, new Date())) pendingHash({ save: hash });
      setCard(linkedCard);
      setReceived(linkedCard);
      setPhase("sealed");
      // Les scripts d'analyse lisent l'URL complète : on retire les prénoms et le message.
      window.history.replaceState(null, "", window.location.pathname);
      return true;
    }
    const onHashChange = () => void openFromLink(window.location.hash);
    if (!openFromLink(window.location.hash)) openFromLink(pendingHash("read"));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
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
      .then((loaded) => {
        // La couleur est une surprise : l'aperçu du formulaire reste bleu.
        const palette =
          phase === "create" ? BLUE_PALETTE : surprisePalette([to, card.from, card.message].join("\n"));
        const assets = { ...loaded, palette };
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
        const audio = audioRef.current;
        if (audio) scheduleFireworks(audio);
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
      if (phase === "opening") {
        void audioRef.current?.close().catch(() => {});
        audioRef.current = null;
      }
    };
  }, [phase, card.message, card.from, to, toLabel, fromLine, title, t]);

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

  /** Aucun prénom ni message dans la mesure, seulement d'où vient la personne. */
  function trackShare() {
    trackEvent("card_shared", { origin: received ? "received_card" : "direct" });
  }

  async function share() {
    const url = `${window.location.origin}${window.location.pathname}${cardToHash(card, defaultMessage)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        trackShare();
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      trackShare();
      setStatus(t("linkCopied"));
    } catch {
      setStatus(url);
    }
  }

  function open() {
    trackEvent("card_opened");
    pendingHash("clear");
    // Déverrouillée : le retour depuis le formulaire montrera la carte ouverte.
    setReceived({ ...card, openYear: 0 });
    // Le son doit être créé pendant le clic. S'il est indisponible, la carte s'ouvre sans lui.
    try {
      audioRef.current = new AudioContext();
    } catch {
      audioRef.current = null;
    }
    setPhase("opening");
    canvasRef.current?.focus();
  }

  function showView(nextCard: Card, nextPhase: Phase) {
    // Le titre change de place entre les deux vues : il doit exister avant de recevoir le focus.
    flushSync(() => {
      setCard(nextCard);
      setPhase(nextPhase);
      setStatus("");
    });
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }

  /** Le destinataire devient l'expéditeur : son prénom est déjà connu. */
  function startOwn(to: string) {
    showView({ to, from: card.to, message: defaultMessage, openYear: 0 }, "create");
  }

  /** Propose d'abord d'installer l'application, quand c'est possible. */
  function createOwn() {
    if (installMode === "none") {
      startOwn("");
      return;
    }
    trackEvent("app_install_offered", { mode: installMode });
    installDialogRef.current?.showModal();
  }

  const cardView = (
    <div className="relative overflow-hidden border-border shadow-md max-sm:-mx-4 sm:mx-auto sm:w-full sm:max-w-md sm:rounded-xl sm:border md:max-w-lg">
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
          <OpenCard openYear={card.openYear} onOpen={open} onCreate={createOwn} />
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
    // Pendant l'animation, la place est réservée pour que la carte ne bouge pas à la fin.
    const hiddenUntilOpen = { sealed: "hidden", opening: "invisible", open: "" }[phase];
    return (
      <div className="mx-auto max-w-md md:max-w-lg">
        <h1 ref={headingRef} tabIndex={-1} className={`mb-4 text-2xl sm:text-3xl md:text-4xl ${headingClass}`}>
          {t("receivedTitle")}
        </h1>
        <div className={`mb-4 flex items-center justify-between gap-3 ${hiddenUntilOpen}`}>
          <p className="text-base text-foreground-muted">{t("receivedSubtitle")}</p>
          <button type="button" className={`shrink-0 ${secondaryButtonClass}`} onClick={download}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {t("downloadImage")}
          </button>
        </div>

        {cardView}

        <div className={hiddenUntilOpen}>
          <h2 className="mt-5 text-2xl font-bold text-foreground">{t("shareTitle")}</h2>
          <button
            type="button"
            className={`mt-3 w-full justify-center ${primaryButtonClass}`}
            onClick={createOwn}
          >
            {t("createOwn")}
          </button>
          {card.from && (
            <button
              type="button"
              className={`mt-3 w-full justify-center ${secondaryButtonClass}`}
              onClick={() => startOwn(card.from)}
            >
              <Reply className="h-4 w-4" aria-hidden="true" />
              {t("reply", { name: card.from })}
            </button>
          )}
          {statusLine}

          <InstallApp>
            <h2 className="mt-10 text-2xl font-bold text-foreground">{tInstall("title")}</h2>
            <p className="mb-4 mt-2 text-base text-foreground-muted">{tInstall("text")}</p>
          </InstallApp>
        </div>

        {/* Quelle que soit la façon de la fermer (Échap comprise), la modale mène à la création. */}
        <dialog
          ref={installDialogRef}
          aria-labelledby="install-dialog-title"
          onClose={() => startOwn("")}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-border bg-elevated p-7 text-center text-foreground shadow-lg backdrop:bg-foreground/60"
        >
          <InstallApp stepsFirst onPrompted={() => installDialogRef.current?.close()}>
            <h2 id="install-dialog-title" className="text-2xl font-bold">
              {tInstall("dialogTitle")}
            </h2>
            <p className="mb-5 mt-2 text-base text-foreground-muted">{tInstall("dialogText")}</p>
          </InstallApp>
          <button
            type="button"
            className="mt-2 min-h-11 px-4 text-sm font-medium text-foreground-muted underline hover:text-foreground"
            onClick={() => installDialogRef.current?.close()}
          >
            {tInstall("skip")}
          </button>
        </dialog>
      </div>
    );
  }

  return (
    <div className="grid gap-10 md:grid-cols-2 md:items-start">
      <div>
        {received && (
          <button
            type="button"
            className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-foreground-muted transition-colors hover:text-foreground"
            onClick={() => showView(received, received.openYear ? "sealed" : "open")}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            {t("back")}
          </button>
        )}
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
          <MidnightOption openYear={card.openYear} onChange={(openYear) => update({ openYear })} />
        </div>

        <button type="button" className={`mt-8 ${primaryButtonClass}`} onClick={share}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          {t("share")}
        </button>
        <p className="mt-3 text-sm text-foreground-muted">{t("colorHint")}</p>
        {statusLine}
      </div>

      {cardView}
    </div>
  );
}
